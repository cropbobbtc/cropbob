import {
    OP_NET,
    Blockchain,
    Calldata,
    BytesWriter,
    Address,
    Revert,
    AddressMemoryMap,
    StoredAddress,
    encodeSelector,
    SELECTOR_BYTE_LENGTH,
    ADDRESS_BYTE_LENGTH,
    U256_BYTE_LENGTH,
} from '@btc-vision/btc-runtime/runtime';
import { u256 } from '@btc-vision/as-bignum/assembly';

/**
 * BobGold OP20 contract address (hex, 32 bytes).
 * Update this after deploying BobGold.ts, then redeploy CropBobGame.
 */
const BOBGOLD_ADDRESS: string = '8ae129b27dadad65dd0d382be854355f4b102f91d4a12a4b92db954521b89aff';

/** Selector for BobGold.mintByGame(address,uint256) */
const MINT_BY_GAME_SELECTOR: u32 = encodeSelector('mintByGame(address,uint256)');

/** Selector for BobGold.transferFrom(address,address,uint256) */
const TRANSFER_FROM_SELECTOR: u32 = encodeSelector('transferFrom(address,address,uint256)');

/** Selector for BobGold.setMinter(address) — used by transferMinting() */
const SET_MINTER_SELECTOR: u32 = encodeSelector('setMinter(address)');

// Crop growth days by crop index (0=empty, 1=tomato … 12=sweetpotato)
// Must match frontend CROP_ORDER: tomato,orange,strawberry,grapes,banana,mango,wheat,carrot,onion,potato,corn,sweetpotato
const CROP_GROWTH_DAYS: u8[] = [0, 4, 5, 5, 6, 7, 8, 2, 3, 3, 3, 6, 5];

// Fixed harvest yield per crop index (0=empty, 1=tomato … 12=sweetpotato)
const CROP_YIELD: u8[] = [0, 2, 3, 3, 4, 3, 2, 4, 4, 3, 3, 5, 3];

// Seed cost per crop index (coins)
const CROP_SEED_COST: u64[] = [0, 5, 6, 8, 9, 10, 12, 2, 2, 3, 3, 4, 6];

// Base sell price per crop index (coins per unit)
const CROP_BASE_PRICE: u64[] = [0, 12, 14, 18, 20, 22, 28, 5, 6, 7, 8, 10, 15];

// Days without water before crop dies
const DROUGHT_DAYS: u8 = 2;
const DROUGHT_DAYS_UPGRADED: u8 = 4;

// Max plots per farm level [fLvl 0..4] — must match frontend FARM_UPG
const FARM_PLOT_COUNTS: u32[] = [9, 16, 25, 36, 48];

// Farm upgrade costs per level [0=start(free), 1, 2, 3, 4]
const FARM_UPG_COSTS: u64[] = [0, 400, 800, 1600, 3200];

// Upgrade costs
const DR_COST: u64 = 1000; // Drought Resistance
const CB_COST: u64 = 1500; // Compost Bin
// Yield Boost per level [lvl 0..4]: costs to BUY the next level
// Each level adds +10% yield (additive), max +50% at level 5
const YB_COSTS: u64[] = [500, 1000, 2000, 4000, 8000];

// Skill point prices [purchase 0..6]
const SP_PRICES: u64[] = [2000, 4000, 8000, 16000, 16000, 16000, 50000];
// Days between skill point unlocks
const SP_INTERVAL: u32 = 15;

// Gear upgrade costs: [rare=3000, epic=9000, mythic=18000]
const GEAR_COSTS: u64[] = [3000, 9000, 18000];

// Vault deposits [vault 0..3]
const VAULT_DEPOSITS: u64[] = [1000, 10000, 25000, 65000];
// Vault lock durations (days)
const VAULT_DAYS: u32[] = [10, 30, 50, 100];
// Vault base interest × 1000 (to avoid floats): 5%, 10%, 30%, 80%
const VAULT_INTEREST_MILLE: u32[] = [50, 100, 300, 800];
// Vault cooldown (days after claiming)
const VAULT_CD: u32 = 7;

// ── Skill tree prereq table (treeIdx, nodeIdx, prereqNodeIdx, minRank, isOr)
// Tree0 (fruits): node indices 0-9 match TREE1_NODES order in cropBobContract.ts
// Tree1 (veggies): node indices 0-9 match TREE2_NODES order
// Tree2 (juice):  node indices 0-5 match TREE3_NODES order
// Max ranks: tree0/tree1 nodes [0]=1,[1]=1,[2]=1,[3]=1,[4]=1,[5]=3,[6]=3,[7]=3,[8]=3,[9]=1
//            tree2 nodes [0]=1,[1]=1,[2]=1,[3]=3,[4]=3,[5]=1
const TREE_MAX_RANKS_01: u8[] = [1, 1, 1, 1, 1, 3, 3, 3, 3, 1];
const TREE_MAX_RANKS_2:  u8[] = [1, 1, 1, 3, 3, 1];

// Slot5 bit layout (49 plots max, 245 bits used):
//   bits   0–48:  watered flags (1 bit per plot)
//   bits  49–97:  dead flags (1 bit per plot)
//   bits  98–146: dww_lo (bit 0 of days-without-water per plot)
//   bits 147–195: dww_hi (bit 1 of days-without-water per plot)
//   bits 196–244: fertilized flags (1 bit per plot) — set by removeDead if hasCB; cleared by harvestAll

/**
 * CropBobGame — on-chain save system for Crop Bob.
 *
 * Each player's progress is stored in five u256 slots:
 *
 * Slot 1 — core stats (bits 0–202)
 * Slot 2 — gear + skill trees (bits 0–63) + plots 32–48 (bits 64–199)
 * Slot 3 — plots 0–31 (32 × 8 bits)
 * Slot 4 — inventory + vault state:
 *   bits   0–83   inventory (12 crops × 7 bits each, max 127 per crop)
 *   bits  84–251  vaults (4 × 42 bits each):
 *                   bits 0–17:  amount (18-bit, max 262143)
 *                   bits 18–19: status (0=idle,1=locked,2=claimable,3=cooldown)
 *                   bits 20–30: lockDay (11-bit, max 2047)
 *                   bits 31–41: cooldownEnd (11-bit, max 2047)
 * Slot 5 — per-plot watered/dead/dww flags (see Slot5 bit layout above)
 */
@final
export class CropBobGame extends OP_NET {
    private readonly slot1Map: AddressMemoryMap;
    private readonly slot2Map: AddressMemoryMap;
    private readonly slot3Map: AddressMemoryMap;
    private readonly slot4Map: AddressMemoryMap;
    private readonly slot5Map: AddressMemoryMap;
    /** Deployer identity — only this address may call transferMinting(). */
    private readonly deployerStore: StoredAddress;

    public constructor() {
        super();
        this.slot1Map    = new AddressMemoryMap(Blockchain.nextPointer);
        this.slot2Map    = new AddressMemoryMap(Blockchain.nextPointer);
        this.slot3Map    = new AddressMemoryMap(Blockchain.nextPointer);
        this.slot4Map    = new AddressMemoryMap(Blockchain.nextPointer);
        this.slot5Map    = new AddressMemoryMap(Blockchain.nextPointer);
        this.deployerStore = new StoredAddress(Blockchain.nextPointer);
    }

    /**
     * Called once at deployment. Stores the deployer identity for transferMinting auth.
     * @param calldata - first 32 bytes = deployer MLDSA key hash
     */
    public override onDeployment(calldata: Calldata): void {
        const deployer: Address = calldata.readAddress();
        this.deployerStore.value = deployer;
    }

    /**
     * Transfer BobGold minting rights to a new game contract address.
     * Only callable by the original deployer.
     * Call this before deploying a new CropBobGame to preserve player BGOLD balances.
     *
     * @param calldata - newGame (Address) — the new CropBobGame contract address
     * @returns success (bool)
     */
    @method({ name: 'newGame', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public transferMinting(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(this.deployerStore.value)) {
            throw new Revert('Not authorised: caller is not the deployer');
        }
        const newGame: Address = calldata.readAddress();

        const bobGold: Address = Address.fromString(BOBGOLD_ADDRESS);
        const setMinterCalldata = new BytesWriter(SELECTOR_BYTE_LENGTH + ADDRESS_BYTE_LENGTH);
        setMinterCalldata.writeSelector(SET_MINTER_SELECTOR);
        setMinterCalldata.writeAddress(newGame);

        const result = Blockchain.call(bobGold, setMinterCalldata);
        if (!result.success) throw new Revert('BobGold setMinter failed');

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    // ─── Plot helpers ──────────────────────────────────────────────────────────
    // 8 bits per plot: high nibble = cropType (0=empty,1-12), low nibble = growthStep (0-14=growing, 15=ready)
    // i < 32:  slot3 bits [i*8 .. i*8+7]
    // i >= 32: slot2 bits [64 + (i-32)*8 .. 64 + (i-32)*8+7]

    /**
     * Get the plot byte for plot index i.
     * @param slot2 - slot2 u256 (gear+trees at bits 0-63, plots 32-48 at bits 64+)
     * @param slot3 - slot3 u256 (plots 0-31 at bits 0-255)
     * @param i - plot index (0-48)
     * @returns 8-bit plot byte: high nibble=cropType, low nibble=growthStep
     */
    private getPlot(slot2: u256, slot3: u256, i: u32): u8 {
        if (i < 32) {
            if (i < 8) {
                return u8((slot3.lo1 >> (u64(i) * 8)) & u64(0xff));
            } else if (i < 16) {
                return u8((slot3.lo2 >> (u64(i - 8) * 8)) & u64(0xff));
            } else if (i < 24) {
                return u8((slot3.hi1 >> (u64(i - 16) * 8)) & u64(0xff));
            } else {
                return u8((slot3.hi2 >> (u64(i - 24) * 8)) & u64(0xff));
            }
        } else {
            const j: u32 = i - 32;
            if (j < 8) {
                return u8((slot2.lo2 >> (u64(j) * 8)) & u64(0xff));
            } else if (j < 16) {
                return u8((slot2.hi1 >> (u64(j - 8) * 8)) & u64(0xff));
            } else {
                return u8((slot2.hi2 >> (u64(j - 16) * 8)) & u64(0xff));
            }
        }
    }

    /**
     * Set the plot byte for plot index i (modifies slot2/slot3 in-place).
     * @param slot2 - slot2 u256 reference
     * @param slot3 - slot3 u256 reference
     * @param i - plot index (0-48)
     * @param val - 8-bit plot byte to write
     */
    private setPlot(slot2: u256, slot3: u256, i: u32, val: u8): void {
        const v: u64 = u64(val);
        if (i < 32) {
            if (i < 8) {
                const s: u64 = u64(i) * 8;
                slot3.lo1 = (slot3.lo1 & ~(u64(0xff) << s)) | (v << s);
            } else if (i < 16) {
                const s: u64 = u64(i - 8) * 8;
                slot3.lo2 = (slot3.lo2 & ~(u64(0xff) << s)) | (v << s);
            } else if (i < 24) {
                const s: u64 = u64(i - 16) * 8;
                slot3.hi1 = (slot3.hi1 & ~(u64(0xff) << s)) | (v << s);
            } else {
                const s: u64 = u64(i - 24) * 8;
                slot3.hi2 = (slot3.hi2 & ~(u64(0xff) << s)) | (v << s);
            }
        } else {
            const j: u32 = i - 32;
            if (j < 8) {
                const s: u64 = u64(j) * 8;
                slot2.lo2 = (slot2.lo2 & ~(u64(0xff) << s)) | (v << s);
            } else if (j < 16) {
                const s: u64 = u64(j - 8) * 8;
                slot2.hi1 = (slot2.hi1 & ~(u64(0xff) << s)) | (v << s);
            } else {
                const s: u64 = u64(j - 16) * 8;
                slot2.hi2 = (slot2.hi2 & ~(u64(0xff) << s)) | (v << s);
            }
        }
    }

    // ─── Slot5 accessors ──────────────────────────────────────────────────────
    // watered[i] = bit i        (0-48, all in lo1)
    // dead[i]    = bit 49+i     (49-97: lo1 bits 49-63 for i=0-14, lo2 bits 0-33 for i=15-48)
    // dww_lo[i]  = bit 98+i     (98-146: lo2 bits 34-63 for i=0-29, hi1 bits 0-18 for i=30-48)
    // dww_hi[i]  = bit 147+i    (147-195: hi1 bits 19-63 for i=0-44, hi2 bits 0-3 for i=45-48)

    /**
     * Get the watered flag for plot i.
     * @param slot5 - slot5 u256
     * @param i - plot index (0-48)
     * @returns true if plot is watered
     */
    private getWatered(slot5: u256, i: u32): bool {
        return bool((slot5.lo1 >> u64(i)) & 1);
    }

    /**
     * Set the watered flag for plot i (modifies slot5 in-place, returns slot5).
     * @param slot5 - slot5 u256 reference
     * @param i - plot index (0-48)
     * @param v - new watered value
     * @returns slot5 (same reference)
     */
    private setWatered(slot5: u256, i: u32, v: bool): u256 {
        if (v) {
            slot5.lo1 |= (u64(1) << u64(i));
        } else {
            slot5.lo1 &= ~(u64(1) << u64(i));
        }
        return slot5;
    }

    /**
     * Get the dead flag for plot i.
     * @param slot5 - slot5 u256
     * @param i - plot index (0-48)
     * @returns true if plot is dead
     */
    private getDead(slot5: u256, i: u32): bool {
        const bit: u64 = u64(49) + u64(i);
        if (bit < 64) {
            return bool((slot5.lo1 >> bit) & 1);
        } else {
            return bool((slot5.lo2 >> (bit - 64)) & 1);
        }
    }

    /**
     * Set the dead flag for plot i (modifies slot5 in-place, returns slot5).
     * @param slot5 - slot5 u256 reference
     * @param i - plot index (0-48)
     * @param v - new dead value
     * @returns slot5 (same reference)
     */
    private setDead(slot5: u256, i: u32, v: bool): u256 {
        const bit: u64 = u64(49) + u64(i);
        if (bit < 64) {
            if (v) {
                slot5.lo1 |= (u64(1) << bit);
            } else {
                slot5.lo1 &= ~(u64(1) << bit);
            }
        } else {
            const s: u64 = bit - 64;
            if (v) {
                slot5.lo2 |= (u64(1) << s);
            } else {
                slot5.lo2 &= ~(u64(1) << s);
            }
        }
        return slot5;
    }

    /**
     * Get the days-without-water (0-3) for plot i.
     * @param slot5 - slot5 u256
     * @param i - plot index (0-48)
     * @returns dww value (0-3)
     */
    private getDww(slot5: u256, i: u32): u8 {
        const loBit: u64 = u64(98) + u64(i);
        const hiBit: u64 = u64(147) + u64(i);
        let lo: u64;
        let hi: u64;

        if (loBit < 128) {
            lo = (slot5.lo2 >> (loBit - 64)) & 1;
        } else {
            lo = (slot5.hi1 >> (loBit - 128)) & 1;
        }

        if (hiBit < 192) {
            hi = (slot5.hi1 >> (hiBit - 128)) & 1;
        } else {
            hi = (slot5.hi2 >> (hiBit - 192)) & 1;
        }

        return u8(lo | (hi << 1));
    }

    /**
     * Set the days-without-water for plot i (modifies slot5 in-place, returns slot5).
     * @param slot5 - slot5 u256 reference
     * @param i - plot index (0-48)
     * @param v - new dww value (0-3)
     * @returns slot5 (same reference)
     */
    private setDww(slot5: u256, i: u32, v: u8): u256 {
        const loBit: u64 = u64(98) + u64(i);
        const hiBit: u64 = u64(147) + u64(i);
        const loVal: u64 = u64(v) & 1;
        const hiVal: u64 = u64(v >> 1) & 1;

        if (loBit < 128) {
            const s: u64 = loBit - 64;
            slot5.lo2 = (slot5.lo2 & ~(u64(1) << s)) | (loVal << s);
        } else {
            const s: u64 = loBit - 128;
            slot5.hi1 = (slot5.hi1 & ~(u64(1) << s)) | (loVal << s);
        }

        if (hiBit < 192) {
            const s: u64 = hiBit - 128;
            slot5.hi1 = (slot5.hi1 & ~(u64(1) << s)) | (hiVal << s);
        } else {
            const s: u64 = hiBit - 192;
            slot5.hi2 = (slot5.hi2 & ~(u64(1) << s)) | (hiVal << s);
        }

        return slot5;
    }

    // ─── Slot5 fertilized accessors ────────────────────────────────────────────

    /**
     * Get the fertilized flag for plot i.
     * Fertilized plots grant +25% yield on the next harvest.
     * @param slot5 - slot5 u256
     * @param i - plot index (0-48)
     * @returns true if plot is fertilized
     */
    private getFertilized(slot5: u256, i: u32): bool {
        const s: u64 = u64(4) + u64(i);
        return bool((slot5.hi2 >> s) & 1);
    }

    /**
     * Set the fertilized flag for plot i (modifies slot5 in-place, returns slot5).
     * @param slot5 - slot5 u256 reference
     * @param i - plot index (0-48)
     * @param v - new fertilized value
     * @returns slot5 (same reference)
     */
    private setFertilized(slot5: u256, i: u32, v: bool): u256 {
        const s: u64 = u64(4) + u64(i);
        if (v) {
            slot5.hi2 |= (u64(1) << s);
        } else {
            slot5.hi2 &= ~(u64(1) << s);
        }
        return slot5;
    }

    // ─── Slot1 coin helpers ────────────────────────────────────────────────────

    /**
     * Read 64-bit coin balance from slot1 bits 32–95.
     * @param slot1 - slot1 u256
     * @returns coin balance as u64
     */
    private getCoins(slot1: u256): u64 {
        const coinsLow32: u64 = slot1.lo1 >> 32;
        const coinsHigh32: u64 = slot1.lo2 & u64(0xFFFFFFFF);
        return (coinsHigh32 << 32) | coinsLow32;
    }

    /**
     * Write 64-bit coin balance back into slot1 bits 32–95.
     * @param slot1 - slot1 u256 to update
     * @param newCoins - new coin balance
     * @returns updated slot1
     */
    private setCoins(slot1: u256, newCoins: u64): u256 {
        const newLo1: u64 = (slot1.lo1 & u64(0xFFFFFFFF)) | (newCoins << 32);
        const newLo2: u64 = (slot1.lo2 & ~u64(0xFFFFFFFF)) | (newCoins >> 32);
        return new u256(newLo1, newLo2, slot1.hi1, slot1.hi2);
    }

    /**
     * Read the tree3 discount (as mille = 0–1000) from slot2 bits 52–63.
     * Tree3 node order: J1_DISCOUNT(0), J2_DISC_BANK(1), J3_DISC_BANK2(2), J4_VAULT_FOCUS(3), J4_BALANCED(4), J5_ALL_BOOST(5)
     * Discount computation (mille = discount × 1000):
     *   J1_DISCOUNT   rank1: +100  (10%)
     *   J2_DISC_BANK  rank1: +100  (10%)
     *   J3_DISC_BANK2 rank1: +100  (10%)
     *   J4_BALANCED   rank1: +100, rank2: +200, rank3: +300 (cumulative from rank)
     * @param slot2 - slot2 u256
     * @returns discount in mille (0–1000, where 1000 = 100%)
     */
    private getDiscountMille(slot2: u256): u32 {
        // bits 52–63 of slot2.lo1 (gear=12b + tree1=20b + tree2=20b = bit52 start of tree3)
        let disc: u32 = 0;
        const j1: u32 = u32(slot2.lo1 >> 52) & 3;
        const j2: u32 = u32(slot2.lo1 >> 54) & 3;
        const j3: u32 = u32(slot2.lo1 >> 56) & 3;
        // J4_VAULT_FOCUS (index 3, bits 58-59): no discount effect
        const j4b: u32 = u32(slot2.lo1 >> 60) & 3; // J4_BALANCED (index 4, bits 60-61)
        // J5_ALL_BOOST (index 5, bits 62-63): no discount effect
        if (j1 > 0) disc += 100;
        if (j2 > 0) disc += 100;
        if (j3 > 0) disc += 100;
        // J4_BALANCED: cumulative scaled ranks [100, 200, 300]
        if (j4b == 1) disc += 100;
        else if (j4b == 2) disc += 200;
        else if (j4b >= 3) disc += 300;
        return disc;
    }

    /**
     * Apply discount to a cost: cost * (1000 - discountMille) / 1000, min 1.
     * @param cost - raw cost
     * @param discMille - discount in mille (0–1000)
     * @returns discounted cost (min 1)
     */
    private applyDiscount(cost: u64, discMille: u32): u64 {
        if (discMille >= 1000) return 1;
        const discounted: u64 = (cost * u64(1000 - discMille) + 500) / 1000;
        return discounted < 1 ? 1 : discounted;
    }

    /**
     * Read bank interest bonus (mille) from tree3 slot2 nodes.
     * J2_DISC_BANK   rank1: +100
     * J3_DISC_BANK2  rank1: +200
     * J4_VAULT_FOCUS rank1: +100, rank2: +300, rank3: +700
     * J4_BALANCED    rank1: +100, rank2: +200, rank3: +300
     * @param slot2 - slot2 u256
     * @returns bank interest bonus in mille
     */
    private getBankInterestMille(slot2: u256): u32 {
        let bib: u32 = 0;
        const j2: u32 = u32(slot2.lo1 >> 54) & 3;
        const j3: u32 = u32(slot2.lo1 >> 56) & 3;
        const j4a: u32 = u32(slot2.lo1 >> 58) & 3; // J4_VAULT_FOCUS
        const j4b: u32 = u32(slot2.lo1 >> 60) & 3; // J4_BALANCED
        if (j2 > 0) bib += 100;
        if (j3 > 0) bib += 200;
        // J4_VAULT_FOCUS scaled: [100, 300, 700]
        if (j4a == 1) bib += 100;
        else if (j4a == 2) bib += 300;
        else if (j4a >= 3) bib += 700;
        // J4_BALANCED scaled: [100, 200, 300]
        if (j4b == 1) bib += 100;
        else if (j4b == 2) bib += 200;
        else if (j4b >= 3) bib += 300;
        return bib;
    }

    // ─── Slot2 gear/tree bit accessors ────────────────────────────────────────

    /**
     * Get gear tier (0=none,1=rare,2=epic,3=mythic) for a gear slot (0-5).
     * @param slot2 - slot2 u256
     * @param slotIdx - gear slot index (0-5)
     * @returns gear tier (0-3)
     */
    private getGearTier(slot2: u256, slotIdx: u32): u8 {
        return u8((slot2.lo1 >> (u64(slotIdx) * 2)) & 3);
    }

    /**
     * Set gear tier for a gear slot.
     * @param slot2 - slot2 u256 reference
     * @param slotIdx - gear slot index (0-5)
     * @param tier - new tier (0-3)
     * @returns updated slot2
     */
    private setGearTier(slot2: u256, slotIdx: u32, tier: u8): u256 {
        const s: u64 = u64(slotIdx) * 2;
        slot2.lo1 = (slot2.lo1 & ~(u64(3) << s)) | (u64(tier) << s);
        return slot2;
    }

    /**
     * Get skill tree node rank (0-3) from slot2.
     * Tree0 nodes: bits 12–31 (10 nodes × 2 bits)
     * Tree1 nodes: bits 32–51 (10 nodes × 2 bits)
     * Tree2 nodes: bits 52–63 (6 nodes × 2 bits, tree2 node 3+ overflow into hi bits — no, max 12b fits in lo1)
     * @param slot2 - slot2 u256
     * @param treeIdx - tree index (0, 1, or 2)
     * @param nodeIdx - node index within the tree
     * @returns node rank (0-3)
     */
    private getTreeNodeRank(slot2: u256, treeIdx: u32, nodeIdx: u32): u8 {
        let bitOffset: u64;
        if (treeIdx == 0) {
            bitOffset = u64(12) + u64(nodeIdx) * 2; // bits 12-31
        } else if (treeIdx == 1) {
            bitOffset = u64(32) + u64(nodeIdx) * 2; // bits 32-51
        } else {
            bitOffset = u64(52) + u64(nodeIdx) * 2; // bits 52-63
        }
        return u8((slot2.lo1 >> bitOffset) & u64(3));
    }

    /**
     * Set skill tree node rank in slot2.
     * @param slot2 - slot2 u256 reference
     * @param treeIdx - tree index (0, 1, or 2)
     * @param nodeIdx - node index within the tree
     * @param rank - new rank (0-3)
     * @returns updated slot2
     */
    private setTreeNodeRank(slot2: u256, treeIdx: u32, nodeIdx: u32, rank: u8): u256 {
        let bitOffset: u64;
        if (treeIdx == 0) {
            bitOffset = u64(12) + u64(nodeIdx) * 2;
        } else if (treeIdx == 1) {
            bitOffset = u64(32) + u64(nodeIdx) * 2;
        } else {
            bitOffset = u64(52) + u64(nodeIdx) * 2;
        }
        slot2.lo1 = (slot2.lo1 & ~(u64(3) << bitOffset)) | (u64(rank) << bitOffset);
        return slot2;
    }

    /**
     * Check if skill tree prereqs for a given node are satisfied.
     * Encodes all prereqs from the frontend skill tree definitions.
     * @param slot2 - slot2 u256 (for tree node ranks)
     * @param treeIdx - 0=fruits, 1=veggies, 2=juice
     * @param nodeIdx - node index within the tree
     * @returns true if prereqs satisfied, error message otherwise
     */
    private checkSkillPrereqs(slot2: u256, treeIdx: u32, nodeIdx: u32): string {
        if (treeIdx == 0) {
            // Tree0 (Smoothie Factory) prereqs:
            // 0=T1_ALL_PRICE: no prereq
            // 1=T2_BERRY_PRICE: needs node0 rank>=1
            // 2=T2_TROPICAL_PRICE: needs node0 rank>=1
            // 3=T3_BERRY_PRICE: needs node1 rank>=1
            // 4=T3_TROPICAL_PRICE: needs node2 rank>=1
            // 5=T4_STRAWBERRY_FOCUS: needs node3 rank>=1; exGroup=tier4_berry (excl with node6)
            // 6=T4_GRAPES_BANANA: needs node3 rank>=1; exGroup=tier4_berry (excl with node5)
            // 7=T4_TOMATO_ORANGE: needs node4 rank>=1; exGroup=tier4_tropical (excl with node8)
            // 8=T4_MANGO_FOCUS: needs node4 rank>=1; exGroup=tier4_tropical (excl with node7)
            // 9=T5_ALL_GROWTH: needs ANY of node5/6/7/8 at maxRank(3) [OR prereqs]
            if (nodeIdx == 1 || nodeIdx == 2) {
                if (this.getTreeNodeRank(slot2, 0, 0) < 1) return 'Need Market Mastery rank 1';
            } else if (nodeIdx == 3) {
                if (this.getTreeNodeRank(slot2, 0, 1) < 1) return 'Need Berry Broker rank 1';
            } else if (nodeIdx == 4) {
                if (this.getTreeNodeRank(slot2, 0, 2) < 1) return 'Need Tropical Trader rank 1';
            } else if (nodeIdx == 5 || nodeIdx == 6) {
                if (this.getTreeNodeRank(slot2, 0, 3) < 1) return 'Need Berry Expert rank 1';
                // exclusivity: 5 and 6 are mutually exclusive
                const other: u32 = nodeIdx == 5 ? 6 : 5;
                if (this.getTreeNodeRank(slot2, 0, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 7 || nodeIdx == 8) {
                if (this.getTreeNodeRank(slot2, 0, 4) < 1) return 'Need Tropical Expert rank 1';
                // exclusivity: 7 and 8 are mutually exclusive
                const other: u32 = nodeIdx == 7 ? 8 : 7;
                if (this.getTreeNodeRank(slot2, 0, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 9) {
                const anyT4Max: bool = (
                    this.getTreeNodeRank(slot2, 0, 5) >= 3 ||
                    this.getTreeNodeRank(slot2, 0, 6) >= 3 ||
                    this.getTreeNodeRank(slot2, 0, 7) >= 3 ||
                    this.getTreeNodeRank(slot2, 0, 8) >= 3
                );
                if (!anyT4Max) return 'Need Tier 4 at MAX rank';
            }
        } else if (treeIdx == 1) {
            // Tree1 (Veggie Master) prereqs:
            // 0=V1_ALL_GROWTH: no prereq
            // 1=V2_ROOT_GROWTH: needs node0 rank>=1; exGroup=v_tier2_branch (excl with node2)
            // 2=V2_GRAIN_GROWTH: needs node0 rank>=1; exGroup=v_tier2_branch (excl with node1)
            // 3=V3_ROOT_GROWTH: needs node1 rank>=1
            // 4=V3_GRAIN_GROWTH: needs node2 rank>=1
            // 5=V4_ONION_FOCUS: needs node3 rank>=1; exGroup=v_tier4_root (excl with node6)
            // 6=V4_POTATO_CORN: needs node3 rank>=1; exGroup=v_tier4_root (excl with node5)
            // 7=V4_WHEAT_CARROT: needs node4 rank>=1; exGroup=v_tier4_grain (excl with node8)
            // 8=V4_SWEETPOTATO_FOCUS: needs node4 rank>=1; exGroup=v_tier4_grain (excl with node7)
            // 9=V5_ALL_PRICE: needs ANY of node5/6/7/8 at maxRank(3) [OR prereqs]
            if (nodeIdx == 1 || nodeIdx == 2) {
                if (this.getTreeNodeRank(slot2, 1, 0) < 1) return 'Need Green Thumb rank 1';
                const other: u32 = nodeIdx == 1 ? 2 : 1;
                if (this.getTreeNodeRank(slot2, 1, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 3) {
                if (this.getTreeNodeRank(slot2, 1, 1) < 1) return 'Need Root Whisperer rank 1';
            } else if (nodeIdx == 4) {
                if (this.getTreeNodeRank(slot2, 1, 2) < 1) return 'Need Grain Guardian rank 1';
            } else if (nodeIdx == 5 || nodeIdx == 6) {
                if (this.getTreeNodeRank(slot2, 1, 3) < 1) return 'Need Root Expert rank 1';
                const other: u32 = nodeIdx == 5 ? 6 : 5;
                if (this.getTreeNodeRank(slot2, 1, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 7 || nodeIdx == 8) {
                if (this.getTreeNodeRank(slot2, 1, 4) < 1) return 'Need Grain Expert rank 1';
                const other: u32 = nodeIdx == 7 ? 8 : 7;
                if (this.getTreeNodeRank(slot2, 1, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 9) {
                const anyT4Max: bool = (
                    this.getTreeNodeRank(slot2, 1, 5) >= 3 ||
                    this.getTreeNodeRank(slot2, 1, 6) >= 3 ||
                    this.getTreeNodeRank(slot2, 1, 7) >= 3 ||
                    this.getTreeNodeRank(slot2, 1, 8) >= 3
                );
                if (!anyT4Max) return 'Need Tier 4 at MAX rank';
            }
        } else if (treeIdx == 2) {
            // Tree2 (The Juice) prereqs:
            // 0=J1_DISCOUNT: no prereq
            // 1=J2_DISC_BANK: needs node0 rank>=1
            // 2=J3_DISC_BANK2: needs node1 rank>=1
            // 3=J4_VAULT_FOCUS: needs node2 rank>=1; exGroup=j_tier4 (excl with node4)
            // 4=J4_BALANCED: needs node2 rank>=1; exGroup=j_tier4 (excl with node3)
            // 5=J5_ALL_BOOST: needs ANY of node3/4 at maxRank(3) [OR prereqs]
            if (nodeIdx == 1) {
                if (this.getTreeNodeRank(slot2, 2, 0) < 1) return 'Need Bargain Hunter rank 1';
            } else if (nodeIdx == 2) {
                if (this.getTreeNodeRank(slot2, 2, 1) < 1) return 'Need Smart Investor rank 1';
            } else if (nodeIdx == 3 || nodeIdx == 4) {
                if (this.getTreeNodeRank(slot2, 2, 2) < 1) return 'Need Financial Guru rank 1';
                const other: u32 = nodeIdx == 3 ? 4 : 3;
                if (this.getTreeNodeRank(slot2, 2, other) > 0) return 'Locked by exclusive choice';
            } else if (nodeIdx == 5) {
                const anyT4Max: bool = (
                    this.getTreeNodeRank(slot2, 2, 3) >= 3 ||
                    this.getTreeNodeRank(slot2, 2, 4) >= 3
                );
                if (!anyT4Max) return 'Need Tier 4 at MAX rank';
            }
        }
        return '';
    }

    // ─── Slot4 inventory accessors ────────────────────────────────────────────
    // 12 crops × 7 bits = 84 bits (bits 0-83)
    // Crops 0-8 fit fully in lo1; crop 9 spans lo1/lo2 boundary; crops 10-11 in lo2

    /**
     * Get the inventory count for a crop.
     * @param slot4 - slot4 u256
     * @param cropIdx - crop inventory index (0-11)
     * @returns count (0-127)
     */
    private getInvCount(slot4: u256, cropIdx: u32): u8 {
        const start: u64 = u64(cropIdx) * 7;
        const end: u64 = start + 7;
        if (end <= 64) {
            return u8((slot4.lo1 >> start) & u64(0x7f));
        } else if (start >= 64) {
            return u8((slot4.lo2 >> (start - 64)) & u64(0x7f));
        } else {
            // Crop 9 spans lo1/lo2 boundary (start=63, end=70)
            const bitsInLo1: u64 = u64(64) - start;
            const bitsInLo2: u64 = u64(7) - bitsInLo1;
            const lo: u64 = (slot4.lo1 >> start) & ((u64(1) << bitsInLo1) - 1);
            const hi: u64 = slot4.lo2 & ((u64(1) << bitsInLo2) - 1);
            return u8(lo | (hi << bitsInLo1));
        }
    }

    /**
     * Set the inventory count for a crop (modifies slot4 in-place, returns slot4).
     * @param slot4 - slot4 u256 reference
     * @param cropIdx - crop inventory index (0-11)
     * @param count - new count (0-127)
     * @returns slot4 (same reference)
     */
    private setInvCount(slot4: u256, cropIdx: u32, count: u8): u256 {
        const start: u64 = u64(cropIdx) * 7;
        const end: u64 = start + 7;
        const v: u64 = u64(count) & u64(0x7f);

        if (end <= 64) {
            const mask: u64 = ~(u64(0x7f) << start);
            slot4.lo1 = (slot4.lo1 & mask) | (v << start);
        } else if (start >= 64) {
            const s: u64 = start - 64;
            const mask: u64 = ~(u64(0x7f) << s);
            slot4.lo2 = (slot4.lo2 & mask) | (v << s);
        } else {
            // Crop 9 spans lo1/lo2 boundary (start=63, end=70)
            const bitsInLo1: u64 = u64(64) - start;
            const bitsInLo2: u64 = u64(7) - bitsInLo1;
            const loMask: u64 = ~(((u64(1) << bitsInLo1) - 1) << start);
            slot4.lo1 = (slot4.lo1 & loMask) | ((v & ((u64(1) << bitsInLo1) - 1)) << start);
            const hiMask: u64 = ~((u64(1) << bitsInLo2) - 1);
            slot4.lo2 = (slot4.lo2 & hiMask) | (v >> bitsInLo1);
        }

        return slot4;
    }

    // ─── Public methods ────────────────────────────────────────────────────────

    /**
     * Save the calling player's game state.
     * @param slot1 — core stats
     * @param slot2 — gear + skill trees + plots 32–48
     * @param slot3 — plots 0–31
     * @param slot4 — inventory + vault state
     */
    @method(
        { name: 'slot1', type: ABIDataTypes.UINT256 },
        { name: 'slot2', type: ABIDataTypes.UINT256 },
        { name: 'slot3', type: ABIDataTypes.UINT256 },
        { name: 'slot4', type: ABIDataTypes.UINT256 },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public saveState(calldata: Calldata): BytesWriter {
        if (Blockchain.tx.sender != Blockchain.tx.origin) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        const s1: u256 = calldata.readU256();
        const s2: u256 = calldata.readU256();
        const s3: u256 = calldata.readU256();
        const s4: u256 = calldata.readU256();

        this.slot1Map.set(caller, s1);
        this.slot2Map.set(caller, s2);
        this.slot3Map.set(caller, s3);
        this.slot4Map.set(caller, s4);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Read any player's saved state (public read, returns 5 slots).
     * @param player — address to look up
     */
    @method({ name: 'player', type: ABIDataTypes.ADDRESS })
    @returns(
        { name: 'slot1', type: ABIDataTypes.UINT256 },
        { name: 'slot2', type: ABIDataTypes.UINT256 },
        { name: 'slot3', type: ABIDataTypes.UINT256 },
        { name: 'slot4', type: ABIDataTypes.UINT256 },
        { name: 'slot5', type: ABIDataTypes.UINT256 },
    )
    public getState(calldata: Calldata): BytesWriter {
        const player: Address = calldata.readAddress();

        const writer = new BytesWriter(160);
        writer.writeU256(this.slot1Map.get(player));
        writer.writeU256(this.slot2Map.get(player));
        writer.writeU256(this.slot3Map.get(player));
        writer.writeU256(this.slot4Map.get(player));
        writer.writeU256(this.slot5Map.get(player));
        return writer;
    }

    /**
     * Water all eligible crops on the caller's farm.
     * Sets watered=true for every non-dead, non-ready plot that has a crop.
     * Call this before sleep() to ensure crops grow.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public waterAll(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        const slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);
        const slot3: u256 = this.slot3Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        // Extract fLvl from slot1 bits 160-167 (hi1 bits 32-39)
        const fLvl: u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxFLvl: u32 = u32(FARM_PLOT_COUNTS.length - 1);
        const plotCount: u32 = FARM_PLOT_COUNTS[fLvl < maxFLvl ? fLvl : maxFLvl];

        for (let i: u32 = 0; i < plotCount; i++) {
            const plotByte: u8 = this.getPlot(slot2, slot3, i);
            const cropType: u8 = plotByte >> 4;
            const growthStep: u8 = plotByte & u8(0x0f);
            const dead: bool = this.getDead(slot5, i);
            if (cropType > 0 && growthStep < 15 && !dead) {
                slot5 = this.setWatered(slot5, i, true);
            }
        }

        this.slot5Map.set(caller, slot5);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Harvest all ready crops on the caller's farm.
     * Clears ready plots, adds yields to inventory (slot4), clears slot5 bits.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public harvestAll(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        const slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);
        let slot3: u256 = this.slot3Map.get(caller);
        let slot4: u256 = this.slot4Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        const fLvl: u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxFLvl: u32 = u32(FARM_PLOT_COUNTS.length - 1);
        const plotCount: u32 = FARM_PLOT_COUNTS[fLvl < maxFLvl ? fLvl : maxFLvl];
        // Yield Boost level (slot1 hi1 bits 41-45 = global bits 169-173)
        const ybl: u32 = u32((slot1.hi1 >> 41) & u64(0x1f));
        // Read hasCB flag (bit 174 = hi1 bit 46) for Compost Bin fertilized bonus
        const hasCB: bool = bool((slot1.hi1 >> 46) & u64(1));
        let harvested: bool = false;

        for (let i: u32 = 0; i < plotCount; i++) {
            const plotByte: u8 = this.getPlot(slot2, slot3, i);
            const cropType: u8 = (plotByte >> 4) & u8(0x0f);
            const growthStep: u8 = plotByte & u8(0x0f);

            if (cropType > 0 && growthStep == 15) {
                // Crop is ready — harvest it
                const cropInvIdx: u32 = u32(cropType) - 1;
                const baseYield: u32 = u32(CROP_YIELD[cropType]);
                // Apply Compost Bin fertilizer bonus (+25%) if plot is fertilized
                const fertMult: u32 = (hasCB && this.getFertilized(slot5, i)) ? 5 : 4;
                // Combined: baseYield * fertMult/4 * (10 + ybl)/10
                const boostedYield: u32 = (baseYield * fertMult * (10 + ybl)) / 40;
                const cur: u8 = this.getInvCount(slot4, cropInvIdx);
                const sum: u32 = u32(cur) + boostedYield;
                const newCount: u8 = u8(sum > 127 ? 127 : sum);
                slot4 = this.setInvCount(slot4, cropInvIdx, newCount);
                // Clear plot to empty
                this.setPlot(slot2, slot3, i, 0);
                // Clear slot5 bits for this plot
                slot5 = this.setWatered(slot5, i, false);
                slot5 = this.setDead(slot5, i, false);
                slot5 = this.setDww(slot5, i, 0);
                slot5 = this.setFertilized(slot5, i, false);
                harvested = true;
            }
        }

        if (harvested) {
            this.slot2Map.set(caller, slot2);
            this.slot3Map.set(caller, slot3);
            this.slot4Map.set(caller, slot4);
            this.slot5Map.set(caller, slot5);
        }

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Advance the game day on-chain.
     * Processes growth for all plots: watered crops grow, unwatered lose drought counter,
     * crops die after DROUGHT_DAYS unwatered nights.
     * Increments the day counter in slot1.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public sleep(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);
        let slot3: u256 = this.slot3Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        const fLvl: u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxFLvl: u32 = u32(FARM_PLOT_COUNTS.length - 1);
        const plotCount: u32 = FARM_PLOT_COUNTS[fLvl < maxFLvl ? fLvl : maxFLvl];

        // Read hasDR flag (bit 168 = hi1 bit 40) for Drought Resistance
        const hasDR: bool = bool((slot1.hi1 >> 40) & u64(1));
        const droughtThreshold: u8 = hasDR ? DROUGHT_DAYS_UPGRADED : DROUGHT_DAYS;

        for (let i: u32 = 0; i < plotCount; i++) {
            const plotByte: u8 = this.getPlot(slot2, slot3, i);
            const cropType: u8 = (plotByte >> 4) & u8(0x0f);
            let growthStep: u8 = plotByte & u8(0x0f);

            if (cropType == 0) {
                // Empty plot — clear any stale bits (preserve fertilized)
                slot5 = this.setWatered(slot5, i, false);
                slot5 = this.setDead(slot5, i, false);
                slot5 = this.setDww(slot5, i, 0);
                continue;
            }

            if (growthStep == 0) {
                // Freshly planted — reset stale dead/dww bits
                slot5 = this.setDead(slot5, i, false);
                slot5 = this.setDww(slot5, i, 0);
                if (this.getWatered(slot5, i)) {
                    growthStep = 1;
                    if (growthStep >= CROP_GROWTH_DAYS[cropType]) growthStep = 15;
                    this.setPlot(slot2, slot3, i, u8((u32(cropType) << 4) | u32(growthStep)));
                    slot5 = this.setWatered(slot5, i, false);
                } else {
                    slot5 = this.setDww(slot5, i, 1);
                    slot5 = this.setWatered(slot5, i, false);
                }
                continue;
            }

            if (this.getDead(slot5, i)) {
                // Dead plot — consume watered bit if present
                slot5 = this.setWatered(slot5, i, false);
                continue;
            }

            if (growthStep == 15) {
                // Ready for harvest — clear watered bit
                slot5 = this.setWatered(slot5, i, false);
                continue;
            }

            // Growing crop (growthStep 1..14)
            if (this.getWatered(slot5, i)) {
                growthStep++;
                if (growthStep >= CROP_GROWTH_DAYS[cropType]) growthStep = 15;
                this.setPlot(slot2, slot3, i, u8((u32(cropType) << 4) | u32(growthStep)));
                slot5 = this.setDww(slot5, i, 0);
                slot5 = this.setWatered(slot5, i, false);
            } else {
                const newDww: u8 = u8(u32(this.getDww(slot5, i)) + 1);
                if (newDww >= droughtThreshold) {
                    slot5 = this.setDead(slot5, i, true);
                } else {
                    slot5 = this.setDww(slot5, i, newDww);
                }
                slot5 = this.setWatered(slot5, i, false);
            }
        }

        // Increment day (bits 0–31 of slot1.lo1)
        const currentDay: u64 = slot1.lo1 & u64(0xffffffff);
        const newDay: u64 = currentDay + 1;

        // First join (day 0→1): initialize chosenTree bits to 255 (null sentinel).
        // Bits 191-198: hi1 bit 63 = bit 0, hi2 bits 0-6 = bits 1-7.
        // Without this, uninitialized zeros read as tree index 0 (Smoothie Factory).
        let newHi1: u64 = slot1.hi1;
        let newHi2: u64 = slot1.hi2;
        if (currentDay == 0) {
            // Set bit 63 of hi1 (bit 0 of chosenTree = 1)
            newHi1 = newHi1 | (u64(1) << 63);
            // Set bits 0-6 of hi2 (bits 1-7 of chosenTree = 0x7f)
            newHi2 = newHi2 | u64(0x7f);
        }

        slot1 = new u256(
            (slot1.lo1 & ~u64(0xffffffff)) | (newDay & u64(0xffffffff)),
            slot1.lo2,
            newHi1,
            newHi2,
        );

        this.slot1Map.set(caller, slot1);
        this.slot2Map.set(caller, slot2);
        this.slot3Map.set(caller, slot3);
        this.slot5Map.set(caller, slot5);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Plant a seed on a specific plot.
     * Deducts the seed cost from coins, writes the crop to the plot with growthStep=0.
     *
     * @param calldata — plotIndex (u8, 0-48), cropType (u8, 1-12)
     * @returns success (bool)
     */
    @method(
        { name: 'plotIndex', type: ABIDataTypes.UINT8 },
        { name: 'cropType',  type: ABIDataTypes.UINT8 },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public plantSeed(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const plotIndex: u8 = calldata.readU8();
        const cropType: u8 = calldata.readU8();

        if (cropType < 1 || cropType > 12) throw new Revert('Invalid crop type');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);
        let slot3: u256 = this.slot3Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        // Validate plot index against farm level
        const fLvl: u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxFLvl: u32 = u32(FARM_PLOT_COUNTS.length - 1);
        const plotCount: u32 = FARM_PLOT_COUNTS[fLvl < maxFLvl ? fLvl : maxFLvl];
        if (u32(plotIndex) >= plotCount) throw new Revert('Plot index out of range');

        // Check plot is empty
        const existing: u8 = this.getPlot(slot2, slot3, u32(plotIndex));
        if (existing != 0) throw new Revert('Plot not empty');

        // New-player starter bonus: any player with 0 coins gets 100 to start
        let coins: u64 = this.getCoins(slot1);
        if (coins == 0) {
            coins = u64(100);
            slot1 = this.setCoins(slot1, coins);
            // Mint 10 BGOLD to the player's wallet as first-mint welcome gift
            const bgWelcome: Address = Address.fromString(BOBGOLD_ADDRESS);
            const welcomeMint = new BytesWriter(SELECTOR_BYTE_LENGTH + ADDRESS_BYTE_LENGTH + U256_BYTE_LENGTH);
            welcomeMint.writeSelector(MINT_BY_GAME_SELECTOR);
            welcomeMint.writeAddress(caller);
            welcomeMint.writeU256(u256.fromU64(10));
            Blockchain.call(bgWelcome, welcomeMint); // non-fatal if set-minter not yet confirmed
        }

        // Deduct seed cost
        const seedCost: u64 = CROP_SEED_COST[cropType];
        if (coins < seedCost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - seedCost);

        // Write crop to plot (cropType in high nibble, growthStep=0 in low nibble)
        this.setPlot(slot2, slot3, u32(plotIndex), u8((u32(cropType) << 4) | 0));
        // Clear any stale slot5 bits for this plot
        slot5 = this.setWatered(slot5, u32(plotIndex), false);
        slot5 = this.setDead(slot5, u32(plotIndex), false);
        slot5 = this.setDww(slot5, u32(plotIndex), 0);

        this.slot1Map.set(caller, slot1);
        this.slot2Map.set(caller, slot2);
        this.slot3Map.set(caller, slot3);
        this.slot5Map.set(caller, slot5);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Plant multiple seeds in a single transaction (up to 48 plots).
     *
     * Encoding: each (plotIndex, cropType) pair occupies 16 bits —
     *   bits 0–7  = plotIndex (u8)
     *   bits 8–15 = cropType  (u8, 1–12)
     * seeds1 holds pairs 0–15 (16 pairs × 16 bits = 256 bits)
     * seeds2 holds pairs 16–31
     * seeds3 holds pairs 32–47
     * count = total number of pairs (1–48)
     *
     * @param calldata — count (u8), seeds1 (u256), seeds2 (u256), seeds3 (u256)
     * @returns success (bool)
     */
    @method(
        { name: 'count',  type: ABIDataTypes.UINT8   },
        { name: 'seeds1', type: ABIDataTypes.UINT256  },
        { name: 'seeds2', type: ABIDataTypes.UINT256  },
        { name: 'seeds3', type: ABIDataTypes.UINT256  },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public plantSeeds(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const count:  u8   = calldata.readU8();
        const seeds1: u256 = calldata.readU256();
        const seeds2: u256 = calldata.readU256();
        const seeds3: u256 = calldata.readU256();

        if (count == 0)  throw new Revert('No seeds to plant');
        if (count > 48)  throw new Revert('Too many seeds');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);
        let slot3: u256 = this.slot3Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        const fLvl:     u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxFLvl:  u32 = u32(FARM_PLOT_COUNTS.length - 1);
        const plotCount: u32 = FARM_PLOT_COUNTS[fLvl < maxFLvl ? fLvl : maxFLvl];

        // New-player starter bonus: any player with 0 coins gets 100 to start
        let coins: u64 = this.getCoins(slot1);
        if (coins == 0) {
            coins = u64(100);
            slot1 = this.setCoins(slot1, coins);
            const bgWelcome: Address = Address.fromString(BOBGOLD_ADDRESS);
            const welcomeMint = new BytesWriter(SELECTOR_BYTE_LENGTH + ADDRESS_BYTE_LENGTH + U256_BYTE_LENGTH);
            welcomeMint.writeSelector(MINT_BY_GAME_SELECTOR);
            welcomeMint.writeAddress(caller);
            welcomeMint.writeU256(u256.fromU64(10));
            Blockchain.call(bgWelcome, welcomeMint);
        }

        for (let i: u32 = 0; i < u32(count); i++) {
            // Extract pair from the correct u256 and 16-bit slot within it.
            // Each u256 = 4 × u64 (lo1, lo2, hi1, hi2); each u64 fits 4 pairs.
            // localPairIdx = i mod 16  (0–15 within the current seeds param)
            // component    = localPairIdx / 4  (which u64 word)
            // localShift   = (localPairIdx mod 4) * 16  (bit offset within that word)
            let pair: u32;
            const localPairIdx: u32 = i & 15;           // i mod 16
            const component: u32    = localPairIdx >> 2; // 0=lo1,1=lo2,2=hi1,3=hi2
            const localShift: u32   = (localPairIdx & 3) * 16;

            let word: u64;
            if (i < 16) {
                if      (component == 0) word = seeds1.lo1;
                else if (component == 1) word = seeds1.lo2;
                else if (component == 2) word = seeds1.hi1;
                else                     word = seeds1.hi2;
            } else if (i < 32) {
                if      (component == 0) word = seeds2.lo1;
                else if (component == 1) word = seeds2.lo2;
                else if (component == 2) word = seeds2.hi1;
                else                     word = seeds2.hi2;
            } else {
                if      (component == 0) word = seeds3.lo1;
                else if (component == 1) word = seeds3.lo2;
                else if (component == 2) word = seeds3.hi1;
                else                     word = seeds3.hi2;
            }
            pair = u32((word >> u64(localShift)) & u64(0xffff));

            const plotIndex: u8 = u8(pair & 0xff);
            const cropType:  u8 = u8((pair >> 8) & 0xff);

            if (cropType < 1 || cropType > 12)     throw new Revert('Invalid crop type');
            if (u32(plotIndex) >= plotCount)        throw new Revert('Plot index out of range');

            const existing: u8 = this.getPlot(slot2, slot3, u32(plotIndex));
            if (existing != 0) throw new Revert('Plot not empty');

            const seedCost: u64 = CROP_SEED_COST[cropType];
            if (coins < seedCost) throw new Revert('Insufficient coins');
            coins -= seedCost;
            slot1 = this.setCoins(slot1, coins);

            this.setPlot(slot2, slot3, u32(plotIndex), u8((u32(cropType) << 4) | 0));
            slot5 = this.setWatered(slot5, u32(plotIndex), false);
            slot5 = this.setDead(slot5, u32(plotIndex), false);
            slot5 = this.setDww(slot5, u32(plotIndex), 0);
        }

        this.slot1Map.set(caller, slot1);
        this.slot2Map.set(caller, slot2);
        this.slot3Map.set(caller, slot3);
        this.slot5Map.set(caller, slot5);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Remove a dead crop from a plot.
     * Clears the plot byte and slot5 flags for the specified plot.
     *
     * @param calldata — plotIndex (u8, 0-48)
     * @returns success (bool)
     */
    @method({ name: 'plotIndex', type: ABIDataTypes.UINT8 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public removeDead(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const plotIndex: u8 = calldata.readU8();
        const caller: Address = Blockchain.tx.sender;
        const slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);
        let slot3: u256 = this.slot3Map.get(caller);
        let slot5: u256 = this.slot5Map.get(caller);

        // Check the plot is actually dead
        const plotByte: u8 = this.getPlot(slot2, slot3, u32(plotIndex));
        if (plotByte == 0) throw new Revert('Plot is already empty');
        if (!this.getDead(slot5, u32(plotIndex))) throw new Revert('Crop is not dead');

        // Clear plot and slot5 bits
        this.setPlot(slot2, slot3, u32(plotIndex), 0);
        slot5 = this.setWatered(slot5, u32(plotIndex), false);
        slot5 = this.setDead(slot5, u32(plotIndex), false);
        slot5 = this.setDww(slot5, u32(plotIndex), 0);

        // Compost Bin: if owned, fertilize this plot for the next crop
        const hasCB: bool = bool((slot1.hi1 >> 46) & u64(1));
        if (hasCB) {
            slot5 = this.setFertilized(slot5, u32(plotIndex), true);
        }

        this.slot2Map.set(caller, slot2);
        this.slot3Map.set(caller, slot3);
        this.slot5Map.set(caller, slot5);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Sell all inventory of a specific crop type.
     * Adds base sell price × quantity to coins.
     *
     * @param calldata — cropType (u8, 1-12)
     * @returns success (bool)
     */
    @method({ name: 'cropType', type: ABIDataTypes.UINT8 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public sellCrops(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const cropType: u8 = calldata.readU8();
        if (cropType < 1 || cropType > 12) throw new Revert('Invalid crop type');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot4: u256 = this.slot4Map.get(caller);

        const cropInvIdx: u32 = u32(cropType) - 1;
        const count: u8 = this.getInvCount(slot4, cropInvIdx);
        if (count == 0) throw new Revert('No crops to sell');

        const basePrice: u64 = CROP_BASE_PRICE[cropType];
        const revenue: u64 = basePrice * u64(count);

        // Add coins
        const coins: u64 = this.getCoins(slot1);
        slot1 = this.setCoins(slot1, coins + revenue);

        // Update earned stat (bits 96–159 of slot1)
        const earnedLo: u64 = slot1.lo2 >> 32;
        const earnedHi: u64 = slot1.hi1 & u64(0xFFFFFFFF);
        const earned: u64 = (earnedHi << 32) | earnedLo;
        const newEarned: u64 = earned + revenue;
        const newLo2: u64 = (slot1.lo2 & u64(0xFFFFFFFF)) | (newEarned << 32);
        const newHi1: u64 = (slot1.hi1 & ~u64(0xFFFFFFFF)) | (newEarned >> 32);
        slot1 = new u256(slot1.lo1, newLo2, newHi1, slot1.hi2);

        // Clear inventory
        slot4 = this.setInvCount(slot4, cropInvIdx, 0);

        this.slot1Map.set(caller, slot1);
        this.slot4Map.set(caller, slot4);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Upgrade the caller's farm to the next level.
     * Deducts the (discounted) upgrade cost from coins, increments fLvl.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public upgradeFarm(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);

        const fLvl: u32 = u32((slot1.hi1 >> u64(32)) & u64(0xff));
        const maxLevel: u32 = u32(FARM_PLOT_COUNTS.length - 1);
        if (fLvl >= maxLevel) throw new Revert('Farm already at max level');

        const rawCost: u64 = FARM_UPG_COSTS[fLvl + 1];
        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(rawCost, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        // Increment fLvl (bits 160-167 = hi1 bits 32-39)
        const newFLvl: u64 = u64(fLvl + 1) & u64(0xff);
        const newHi1: u64 = (slot1.hi1 & ~(u64(0xff) << 32)) | (newFLvl << 32);
        slot1 = new u256(slot1.lo1, slot1.lo2, newHi1, slot1.hi2);

        this.slot1Map.set(caller, slot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Purchase a skill point (up to 7 total, one available every SP_INTERVAL days).
     * Deducts the (discounted) cost from coins.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public buySkillPoint(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);

        // Read day (bits 0-31)
        const day: u32 = u32(slot1.lo1 & u64(0xffffffff));
        // Read skillPtsBought (bits 183-190 = hi1 bits 55-62)
        const skillPtsBought: u32 = u32((slot1.hi1 >> 55) & u64(0xff));
        // Read skillPts (bits 175-182 = hi1 bits 47-54)
        const skillPts: u32 = u32((slot1.hi1 >> 47) & u64(0xff));

        if (skillPtsBought >= 7) throw new Revert('All 7 skill points purchased');

        // Check interval: skillPtsBought + 1 points must have unlocked
        const maxAvailable: u32 = day / SP_INTERVAL;
        if (skillPtsBought >= maxAvailable) {
            throw new Revert('Next skill point not yet unlocked');
        }

        const priceIdx: u32 = skillPtsBought < u32(SP_PRICES.length) ? skillPtsBought : u32(SP_PRICES.length - 1);
        const rawCost: u64 = SP_PRICES[priceIdx];
        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(rawCost, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        // Increment skillPts (bits 175-182 = hi1 bits 47-54)
        const newSP: u64 = u64(skillPts + 1) & u64(0xff);
        // Increment skillPtsBought (bits 183-190 = hi1 bits 55-62)
        const newSPB: u64 = u64(skillPtsBought + 1) & u64(0xff);
        let newHi1: u64 = slot1.hi1;
        newHi1 = (newHi1 & ~(u64(0xff) << 47)) | (newSP << 47);
        newHi1 = (newHi1 & ~(u64(0xff) << 55)) | (newSPB << 55);
        slot1 = new u256(slot1.lo1, slot1.lo2, newHi1, slot1.hi2);

        this.slot1Map.set(caller, slot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Spend a skill point on a skill tree node.
     * Validates prereqs, exclusivity, and tree commitment.
     * On first spend, locks the player into the chosen tree.
     *
     * @param calldata — treeIdx (u8: 0=fruits, 1=veggies, 2=juice), nodeIdx (u8: 0-9 or 0-5)
     * @returns success (bool)
     */
    @method(
        { name: 'treeIdx', type: ABIDataTypes.UINT8 },
        { name: 'nodeIdx', type: ABIDataTypes.UINT8 },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public spendSkillPoint(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const treeIdx: u8 = calldata.readU8();
        const nodeIdx: u8 = calldata.readU8();

        if (treeIdx > 2) throw new Revert('Invalid tree index');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);

        // Read skillPts (bits 175-182 = hi1 bits 47-54)
        const skillPts: u32 = u32((slot1.hi1 >> 47) & u64(0xff));
        if (skillPts == 0) throw new Revert('No skill points available');

        // Read chosenTree (bits 191-198 = hi1 bit 63 + hi2 bits 0-6)
        // hi1 bits 63: bit 0 of chosenTree; hi2 bits 0-6: bits 1-7 of chosenTree
        // Actually: bit 191 = hi1 bit 63 (191-128=63), bits 192-198 = hi2 bits 0-6
        const chosenTreeLo: u64 = (slot1.hi1 >> 63) & u64(1);
        const chosenTreeHi: u64 = slot1.hi2 & u64(0x7f);
        const chosenTreeRaw: u32 = u32(chosenTreeLo | (chosenTreeHi << 1));
        const chosenTreeIsNull: bool = chosenTreeRaw == 255;

        // Check tree commitment
        if (!chosenTreeIsNull && chosenTreeRaw != u32(treeIdx)) {
            throw new Revert('Already committed to a different tree');
        }

        // Validate nodeIdx bounds
        let maxNode: u32;
        if (u32(treeIdx) < 2) {
            maxNode = u32(TREE_MAX_RANKS_01.length - 1);
        } else {
            maxNode = u32(TREE_MAX_RANKS_2.length - 1);
        }
        if (u32(nodeIdx) > maxNode) throw new Revert('Invalid node index');

        // Check max rank
        const currentRank: u8 = this.getTreeNodeRank(slot2, u32(treeIdx), u32(nodeIdx));
        let maxRank: u8;
        if (u32(treeIdx) < 2) {
            maxRank = TREE_MAX_RANKS_01[u32(nodeIdx)];
        } else {
            maxRank = TREE_MAX_RANKS_2[u32(nodeIdx)];
        }
        if (currentRank >= maxRank) throw new Revert('Node at max rank');

        // Check prereqs and exclusivity
        const prereqError: string = this.checkSkillPrereqs(slot2, u32(treeIdx), u32(nodeIdx));
        if (prereqError.length > 0) throw new Revert(prereqError);

        // If first spend, set chosenTree
        if (chosenTreeIsNull) {
            const newChosenTree: u64 = u64(treeIdx) & u64(0xff);
            // bits 191-198: hi1 bit 63 = bit 0, hi2 bits 0-6 = bits 1-7
            const bit63lo: u64 = newChosenTree & 1;
            const bits1to7: u64 = (newChosenTree >> 1) & u64(0x7f);
            slot1 = new u256(
                slot1.lo1, slot1.lo2,
                (slot1.hi1 & ~(u64(1) << 63)) | (bit63lo << 63),
                (slot1.hi2 & ~u64(0x7f)) | bits1to7,
            );
        }

        // Increment node rank
        slot2 = this.setTreeNodeRank(slot2, u32(treeIdx), u32(nodeIdx), currentRank + 1);

        // Decrement skillPts
        const newSP: u64 = u64(skillPts - 1) & u64(0xff);
        const newHi1: u64 = (slot1.hi1 & ~(u64(0xff) << 47)) | (newSP << 47);
        slot1 = new u256(slot1.lo1, slot1.lo2, newHi1, slot1.hi2);

        this.slot1Map.set(caller, slot1);
        this.slot2Map.set(caller, slot2);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Purchase or upgrade gear for a specific slot.
     * Deducts the (discounted) gear cost and sets the gear tier in slot2.
     *
     * @param calldata — slotIdx (u8: 0=head,1=chest,2=waist,3=wrist,4=legs,5=feet), tierIdx (u8: 0=rare,1=epic,2=mythic)
     * @returns success (bool)
     */
    @method(
        { name: 'slotIdx', type: ABIDataTypes.UINT8 },
        { name: 'tierIdx', type: ABIDataTypes.UINT8 },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public buyGear(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const slotIdx: u8 = calldata.readU8();
        const tierIdx: u8 = calldata.readU8();

        if (slotIdx > 5) throw new Revert('Invalid gear slot');
        if (tierIdx > 2) throw new Revert('Invalid gear tier');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot2: u256 = this.slot2Map.get(caller);

        // Check current tier — must be buying exactly one tier higher
        const currentTier: u8 = this.getGearTier(slot2, u32(slotIdx));
        const targetTier: u8 = u8(u32(tierIdx) + 1); // tierIdx 0=rare(1), 1=epic(2), 2=mythic(3)
        if (currentTier >= targetTier) throw new Revert('Gear already at this tier or higher');
        if (targetTier != currentTier + 1) throw new Revert('Must upgrade tiers in order');

        const rawCost: u64 = GEAR_COSTS[tierIdx];
        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(rawCost, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        slot2 = this.setGearTier(slot2, u32(slotIdx), targetTier);

        this.slot1Map.set(caller, slot1);
        this.slot2Map.set(caller, slot2);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Lock a vault — deposit coins and start earning interest.
     *
     * @param calldata — vaultIdx (u8: 0-3)
     * @returns success (bool)
     */
    @method({ name: 'vaultIdx', type: ABIDataTypes.UINT8 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public lockVault(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const vaultIdx: u8 = calldata.readU8();
        if (vaultIdx > 3) throw new Revert('Invalid vault index');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        let slot4: u256 = this.slot4Map.get(caller);

        // Read current day
        const day: u32 = u32(slot1.lo1 & u64(0xffffffff));

        // Read vault state from slot4 (bits 84 + vaultIdx*42)
        const vBase: u64 = u64(84) + u64(vaultIdx) * 42;
        const vaultBits: u64 = this.readSlot4Bits(slot4, vBase, 42);
        const status: u32 = u32((vaultBits >> 18) & u64(3));

        if (status != 0 && status != 3) throw new Revert('Vault not available');

        // Check cooldown expired if in cooldown
        if (status == 3) {
            const cooldownEnd: u32 = u32((vaultBits >> 31) & u64(0x7ff));
            if (day < cooldownEnd) throw new Revert('Vault still in cooldown');
        }

        const deposit: u64 = VAULT_DEPOSITS[vaultIdx];
        const coins: u64 = this.getCoins(slot1);
        if (coins < deposit) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - deposit);

        // Write vault: amount=deposit, status=1(locked), lockDay=day, cooldownEnd=0
        const amt18: u64 = deposit > 262143 ? 262143 : deposit;
        const lockDay11: u64 = u64(day) & u64(0x7ff);
        const newVaultBits: u64 = amt18 | (u64(1) << 18) | (lockDay11 << 20) | (u64(0) << 31);
        slot4 = this.writeSlot4Bits(slot4, vBase, 42, newVaultBits);

        this.slot1Map.set(caller, slot1);
        this.slot4Map.set(caller, slot4);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Claim a matured vault — receive deposit + interest, enter cooldown.
     *
     * @param calldata — vaultIdx (u8: 0-3)
     * @returns success (bool)
     */
    @method({ name: 'vaultIdx', type: ABIDataTypes.UINT8 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public claimVault(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const vaultIdx: u8 = calldata.readU8();
        if (vaultIdx > 3) throw new Revert('Invalid vault index');

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);
        let slot4: u256 = this.slot4Map.get(caller);

        const day: u32 = u32(slot1.lo1 & u64(0xffffffff));
        const vBase: u64 = u64(84) + u64(vaultIdx) * 42;
        const vaultBits: u64 = this.readSlot4Bits(slot4, vBase, 42);

        const amount: u64 = vaultBits & u64(0x3ffff);      // bits 0-17
        const status: u32 = u32((vaultBits >> 18) & u64(3)); // bits 18-19
        const lockDay: u32 = u32((vaultBits >> 20) & u64(0x7ff)); // bits 20-30

        if (status != 1 && status != 2) throw new Revert('Vault not locked');

        // Check maturity
        const vaultDays: u32 = VAULT_DAYS[vaultIdx];
        if (day - lockDay < vaultDays) throw new Revert('Vault not yet matured');

        // Compute payout: base interest + tree3 bank interest bonus
        const baseInterestMille: u32 = VAULT_INTEREST_MILLE[vaultIdx];
        const bibMille: u32 = this.getBankInterestMille(slot2);
        const totalInterestMille: u32 = baseInterestMille + bibMille;
        // payout = amount * (1000 + totalInterestMille) / 1000
        const payout: u64 = (amount * u64(1000 + totalInterestMille)) / 1000;

        // Add coins
        const coins: u64 = this.getCoins(slot1);
        slot1 = this.setCoins(slot1, coins + payout);

        // Update earned: payout - amount
        const profit: u64 = payout > amount ? payout - amount : 0;
        const earnedLo: u64 = slot1.lo2 >> 32;
        const earnedHi: u64 = slot1.hi1 & u64(0xFFFFFFFF);
        const earned: u64 = (earnedHi << 32) | earnedLo;
        const newEarned: u64 = earned + profit;
        const newLo2: u64 = (slot1.lo2 & u64(0xFFFFFFFF)) | (newEarned << 32);
        const newHi1_e: u64 = (slot1.hi1 & ~u64(0xFFFFFFFF)) | (newEarned >> 32);
        slot1 = new u256(slot1.lo1, newLo2, newHi1_e, slot1.hi2);

        // Write vault: status=3(cooldown), cooldownEnd=day+VAULT_CD
        const cooldownEnd11: u64 = u64(day + VAULT_CD) & u64(0x7ff);
        // amount=0, status=3, lockDay=0, cooldownEnd=day+VAULT_CD
        const newVaultBits: u64 = (u64(3) << 18) | (cooldownEnd11 << 31);
        slot4 = this.writeSlot4Bits(slot4, vBase, 42, newVaultBits);

        this.slot1Map.set(caller, slot1);
        this.slot4Map.set(caller, slot4);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Purchase the Drought Resistance upgrade.
     * Deducts the (discounted) cost and sets hasDR=true.
     * Crops survive 4 days without water instead of 2.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public buyDroughtResist(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);

        // Check hasDR (bit 168 = hi1 bit 40)
        const hasDR: bool = bool((slot1.hi1 >> 40) & u64(1));
        if (hasDR) throw new Revert('Drought Resistance already purchased');

        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(DR_COST, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        // Set hasDR bit (hi1 bit 40)
        slot1 = new u256(slot1.lo1, slot1.lo2, slot1.hi1 | (u64(1) << 40), slot1.hi2);

        this.slot1Map.set(caller, slot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Purchase or upgrade the Yield Boost upgrade (up to level 5).
     * Each level adds +10% to harvest yield (additive, max +50% at level 5).
     * Deducts the (discounted) cost and increments ybl (stored in slot1 hi1 bits 41-45).
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public buyYieldBoost(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);

        // Read ybl (Yield Boost level, bits 169-173 = hi1 bits 41-45)
        const ybl: u32 = u32((slot1.hi1 >> 41) & u64(0x1f));
        if (ybl >= u32(YB_COSTS.length)) throw new Revert('Yield Boost already at max level');

        const rawCost: u64 = YB_COSTS[ybl];
        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(rawCost, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        // Increment ybl (hi1 bits 41-45)
        const newYbl: u64 = u64(ybl + 1) & u64(0x1f);
        const newHi1: u64 = (slot1.hi1 & ~(u64(0x1f) << 41)) | (newYbl << 41);
        slot1 = new u256(slot1.lo1, slot1.lo2, newHi1, slot1.hi2);

        this.slot1Map.set(caller, slot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Purchase the Compost Bin upgrade.
     * Deducts the (discounted) cost and sets hasCB=true.
     * Dead crops become fertilizer: next harvest on that plot gets +25% yield.
     *
     * @returns success (bool)
     */
    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public buyCompostBin(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const caller: Address = Blockchain.tx.sender;
        let slot1: u256 = this.slot1Map.get(caller);
        const slot2: u256 = this.slot2Map.get(caller);

        // Check hasCB (bit 174 = hi1 bit 46)
        const hasCB: bool = bool((slot1.hi1 >> 46) & u64(1));
        if (hasCB) throw new Revert('Compost Bin already purchased');

        const discMille: u32 = this.getDiscountMille(slot2);
        const cost: u64 = this.applyDiscount(CB_COST, discMille);

        const coins: u64 = this.getCoins(slot1);
        if (coins < cost) throw new Revert('Insufficient coins');
        slot1 = this.setCoins(slot1, coins - cost);

        // Set hasCB bit (hi1 bit 46)
        slot1 = new u256(slot1.lo1, slot1.lo2, slot1.hi1 | (u64(1) << 46), slot1.hi2);

        this.slot1Map.set(caller, slot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    // ─── Slot4 bit helpers (for vault read/write) ──────────────────────────────

    /**
     * Read `bits` bits starting at `startBit` from slot4.
     * @param slot4 - slot4 u256
     * @param startBit - starting bit position (0-255)
     * @param bits - number of bits to read (max 63)
     * @returns extracted bits as u64
     */
    private readSlot4Bits(slot4: u256, startBit: u64, bits: u64): u64 {
        const mask: u64 = bits >= 64 ? u64(-1) : ((u64(1) << bits) - 1);
        // startBit determines which limb
        if (startBit < 64) {
            // Fully in lo1 or spans lo1/lo2
            const avail: u64 = u64(64) - startBit;
            if (bits <= avail) {
                return (slot4.lo1 >> startBit) & mask;
            } else {
                const lo: u64 = slot4.lo1 >> startBit;
                const hi: u64 = slot4.lo2 << avail;
                return (lo | hi) & mask;
            }
        } else if (startBit < 128) {
            const s: u64 = startBit - 64;
            const avail: u64 = u64(64) - s;
            if (bits <= avail) {
                return (slot4.lo2 >> s) & mask;
            } else {
                const lo: u64 = slot4.lo2 >> s;
                const hi: u64 = slot4.hi1 << avail;
                return (lo | hi) & mask;
            }
        } else if (startBit < 192) {
            const s: u64 = startBit - 128;
            const avail: u64 = u64(64) - s;
            if (bits <= avail) {
                return (slot4.hi1 >> s) & mask;
            } else {
                const lo: u64 = slot4.hi1 >> s;
                const hi: u64 = slot4.hi2 << avail;
                return (lo | hi) & mask;
            }
        } else {
            const s: u64 = startBit - 192;
            return (slot4.hi2 >> s) & mask;
        }
    }

    /**
     * Write `bits` bits at `startBit` into slot4.
     * @param slot4 - slot4 u256 reference
     * @param startBit - starting bit position (0-255)
     * @param bits - number of bits to write (max 63)
     * @param value - value to write
     * @returns updated slot4
     */
    private writeSlot4Bits(slot4: u256, startBit: u64, bits: u64, value: u64): u256 {
        const mask: u64 = bits >= 64 ? u64(-1) : ((u64(1) << bits) - 1);
        const v: u64 = value & mask;

        if (startBit < 64) {
            const avail: u64 = u64(64) - startBit;
            slot4.lo1 = (slot4.lo1 & ~(mask << startBit)) | (v << startBit);
            if (bits > avail) {
                const bitsInLo2: u64 = bits - avail;
                const mask2: u64 = (u64(1) << bitsInLo2) - 1;
                slot4.lo2 = (slot4.lo2 & ~mask2) | (v >> avail);
            }
        } else if (startBit < 128) {
            const s: u64 = startBit - 64;
            const avail: u64 = u64(64) - s;
            slot4.lo2 = (slot4.lo2 & ~(mask << s)) | (v << s);
            if (bits > avail) {
                const bitsInHi1: u64 = bits - avail;
                const mask2: u64 = (u64(1) << bitsInHi1) - 1;
                slot4.hi1 = (slot4.hi1 & ~mask2) | (v >> avail);
            }
        } else if (startBit < 192) {
            const s: u64 = startBit - 128;
            const avail: u64 = u64(64) - s;
            slot4.hi1 = (slot4.hi1 & ~(mask << s)) | (v << s);
            if (bits > avail) {
                const bitsInHi2: u64 = bits - avail;
                const mask2: u64 = (u64(1) << bitsInHi2) - 1;
                slot4.hi2 = (slot4.hi2 & ~mask2) | (v >> avail);
            }
        } else {
            const s: u64 = startBit - 192;
            slot4.hi2 = (slot4.hi2 & ~(mask << s)) | (v << s);
        }
        return slot4;
    }

    /**
     * Convert in-game gold coins to BGOLD tokens.
     * Deducts `amount` from the caller's coin balance (stored in slot1 bits 32–95)
     * and calls BobGold.mintByGame to send tokens to the caller.
     *
     * @param calldata — amount (u256, must fit in u64)
     * @returns success (bool)
     */
    @method({ name: 'amount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public withdrawGold(calldata: Calldata): BytesWriter {
        // Direct calls only — block contract-to-contract to prevent output replay
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const amount: u256 = calldata.readU256();

        // Amount must fit in u64 (max coin value)
        if (amount.lo2 != 0 || amount.hi1 != 0 || amount.hi2 != 0) {
            throw new Revert('Amount out of range');
        }
        const amountU64: u64 = amount.lo1;
        if (amountU64 == 0) throw new Revert('Amount must be > 0');

        const caller: Address = Blockchain.tx.sender;
        const slot1: u256 = this.slot1Map.get(caller);

        // Extract coins from bits 32–95 of slot1
        // slot1.lo1 holds bits 0–63: day (0–31) + coinsLow32 (32–63)
        // slot1.lo2 holds bits 64–127: coinsHigh32 (64–95) + earned low (96–127)
        const coinsLow32: u64 = slot1.lo1 >> 32;
        const coinsHigh32: u64 = slot1.lo2 & u64(0xFFFFFFFF);
        const coins: u64 = (coinsHigh32 << 32) | coinsLow32;

        if (amountU64 > coins) throw new Revert('Insufficient coins');

        const newCoins: u64 = coins - amountU64;

        // Re-encode coins back into slot1
        const newLo1: u64 = (slot1.lo1 & u64(0xFFFFFFFF)) | (newCoins << 32);
        const newLo2: u64 = (slot1.lo2 & ~u64(0xFFFFFFFF)) | (newCoins >> 32);
        const newSlot1 = new u256(newLo1, newLo2, slot1.hi1, slot1.hi2);
        this.slot1Map.set(caller, newSlot1);

        // Cross-contract: BobGold.mintByGame(caller, amount)
        const bobGold: Address = Address.fromString(BOBGOLD_ADDRESS);
        const mintCalldata = new BytesWriter(SELECTOR_BYTE_LENGTH + ADDRESS_BYTE_LENGTH + U256_BYTE_LENGTH);
        mintCalldata.writeSelector(MINT_BY_GAME_SELECTOR);
        mintCalldata.writeAddress(caller);
        mintCalldata.writeU256(amount);

        const result = Blockchain.call(bobGold, mintCalldata);
        if (!result.success) throw new Revert('BobGold mintByGame failed');

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Convert BGOLD tokens to in-game gold coins.
     * The caller must have called BobGold.increaseAllowance(cropBobGameAddress, amount) first.
     * Calls BobGold.transferFrom(caller, this, amount) then adds coins to the save.
     *
     * @param calldata — amount (u256, must fit in u64)
     * @returns success (bool)
     */
    @method({ name: 'amount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public depositGold(calldata: Calldata): BytesWriter {
        // Direct calls only
        if (!Blockchain.tx.sender.equals(Blockchain.tx.origin)) {
            throw new Revert('Direct calls only');
        }

        const amount: u256 = calldata.readU256();

        if (amount.lo2 != 0 || amount.hi1 != 0 || amount.hi2 != 0) {
            throw new Revert('Amount out of range');
        }
        const amountU64: u64 = amount.lo1;
        if (amountU64 == 0) throw new Revert('Amount must be > 0');

        const caller: Address = Blockchain.tx.sender;

        // Cross-contract: BobGold.transferFrom(caller, this.address, amount)
        const bobGold: Address = Address.fromString(BOBGOLD_ADDRESS);
        const tfCalldata = new BytesWriter(SELECTOR_BYTE_LENGTH + ADDRESS_BYTE_LENGTH + ADDRESS_BYTE_LENGTH + U256_BYTE_LENGTH);
        tfCalldata.writeSelector(TRANSFER_FROM_SELECTOR);
        tfCalldata.writeAddress(caller);
        tfCalldata.writeAddress(Blockchain.contractAddress);
        tfCalldata.writeU256(amount);

        const result = Blockchain.call(bobGold, tfCalldata);
        if (!result.success) throw new Revert('BobGold transferFrom failed');

        // Add coins to the player's save
        const slot1: u256 = this.slot1Map.get(caller);
        const coinsLow32: u64 = slot1.lo1 >> 32;
        const coinsHigh32: u64 = slot1.lo2 & u64(0xFFFFFFFF);
        const coins: u64 = (coinsHigh32 << 32) | coinsLow32;
        const newCoins: u64 = coins + amountU64;

        const newLo1: u64 = (slot1.lo1 & u64(0xFFFFFFFF)) | (newCoins << 32);
        const newLo2: u64 = (slot1.lo2 & ~u64(0xFFFFFFFF)) | (newCoins >> 32);
        const newSlot1 = new u256(newLo1, newLo2, slot1.hi1, slot1.hi2);
        this.slot1Map.set(caller, newSlot1);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }
}
