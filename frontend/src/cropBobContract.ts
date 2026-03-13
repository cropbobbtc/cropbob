import { getContract, JSONRpcProvider, BitcoinInterfaceAbi, ABIDataTypes, BitcoinAbiTypes, OP_NET_ABI } from 'opnet';
import { Network } from '@btc-vision/bitcoin';
import { Address } from '@btc-vision/transaction';

// ─── CONTRACT ADDRESSES ────────────────────────────────────────────────────────
export const CROP_BOB_CONTRACT_ADDRESS =
    'opt1sqpq755stl44qg5fsf5tvjtuzseh8fd0whggw3dwu';

/**
 * The 32-byte internal OPNet identity of CropBobGame (= Blockchain.selfAddress in the contract).
 * Source: cbResult.contractPubKey from signDeployment, stored in deployed-addresses.json.
 * Used as the `spender` in BobGold.increaseAllowance / allowance calls.
 */
export const CROP_BOB_CONTRACT_HEX =
    '2e7fdddf48381d31a3d5c0043b8216f95af9a9d5e88c376eeff627151b3ab813';

/** Update after deploying BobGold.ts */
export const BOBGOLD_CONTRACT_ADDRESS = 'opt1sqrleelrdhglpm85dthmrfce998mpmydm2yefxqs9';

// ─── ABI ──────────────────────────────────────────────────────────────────────
export const CROP_BOB_ABI: BitcoinInterfaceAbi = [
    {
        name: 'saveState',
        inputs: [
            { name: 'slot1', type: ABIDataTypes.UINT256 },
            { name: 'slot2', type: ABIDataTypes.UINT256 },
            { name: 'slot3', type: ABIDataTypes.UINT256 },
            { name: 'slot4', type: ABIDataTypes.UINT256 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'getState',
        inputs: [{ name: 'player', type: ABIDataTypes.ADDRESS }],
        outputs: [
            { name: 'slot1', type: ABIDataTypes.UINT256 },
            { name: 'slot2', type: ABIDataTypes.UINT256 },
            { name: 'slot3', type: ABIDataTypes.UINT256 },
            { name: 'slot4', type: ABIDataTypes.UINT256 },
            { name: 'slot5', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'waterAll',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'harvestAll',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'sleep',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'plantSeed',
        inputs: [
            { name: 'plotIndex', type: ABIDataTypes.UINT8 },
            { name: 'cropType',  type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        // Batch plant: up to 48 (plotIndex, cropType) pairs packed into 3 u256 slots.
        // Each pair = 16 bits: bits 0–7 = plotIndex, bits 8–15 = cropType.
        // seeds1 holds pairs 0–15, seeds2 holds 16–31, seeds3 holds 32–47.
        name: 'plantSeeds',
        inputs: [
            { name: 'count',  type: ABIDataTypes.UINT8   },
            { name: 'seeds1', type: ABIDataTypes.UINT256  },
            { name: 'seeds2', type: ABIDataTypes.UINT256  },
            { name: 'seeds3', type: ABIDataTypes.UINT256  },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'removeDead',
        inputs: [{ name: 'plotIndex', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'sellCrops',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'upgradeFarm',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buySkillPoint',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'spendSkillPoint',
        inputs: [
            { name: 'treeIdx', type: ABIDataTypes.UINT8 },
            { name: 'nodeIdx', type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyGear',
        inputs: [
            { name: 'slotIdx', type: ABIDataTypes.UINT8 },
            { name: 'tierIdx', type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'lockVault',
        inputs: [{ name: 'vaultIdx', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'claimVault',
        inputs: [{ name: 'vaultIdx', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyAutoWater',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyYieldBoost',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyAutoPlant',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'setAutoPlantCrop',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'withdrawGold',
        inputs: [{ name: 'amount', type: ABIDataTypes.UINT256 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'depositGold',
        inputs: [{ name: 'amount', type: ABIDataTypes.UINT256 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    ...OP_NET_ABI,
];

// ─── BOBGOLD ABI ──────────────────────────────────────────────────────────────
// IMPORTANT: OP20 methods that write BytesWriter(0) must declare outputs: []
// Declaring them as BOOL causes "read beyond buffer length" when the SDK
// tries to decode 1 byte from a 0-byte response.
export const BOBGOLD_ABI: BitcoinInterfaceAbi = [
    {
        name: 'balanceOf',
        inputs: [{ name: 'account', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'balance', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        // OP20.transfer returns BytesWriter(0) — no output bytes
        name: 'transfer',
        inputs: [
            { name: 'to', type: ABIDataTypes.ADDRESS },
            { name: 'value', type: ABIDataTypes.UINT256 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        // OP20.transferFrom returns BytesWriter(0) — no output bytes
        name: 'transferFrom',
        inputs: [
            { name: 'from', type: ABIDataTypes.ADDRESS },
            { name: 'to', type: ABIDataTypes.ADDRESS },
            { name: 'value', type: ABIDataTypes.UINT256 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        // OP20.increaseAllowance returns BytesWriter(0) — no output bytes
        name: 'increaseAllowance',
        inputs: [
            { name: 'spender', type: ABIDataTypes.ADDRESS },
            { name: 'value', type: ABIDataTypes.UINT256 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        // OP20.decreaseAllowance returns BytesWriter(0) — no output bytes
        name: 'decreaseAllowance',
        inputs: [
            { name: 'spender', type: ABIDataTypes.ADDRESS },
            { name: 'value', type: ABIDataTypes.UINT256 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        // OP20.allowance returns UINT256 (correct)
        name: 'allowance',
        inputs: [
            { name: 'owner', type: ABIDataTypes.ADDRESS },
            { name: 'spender', type: ABIDataTypes.ADDRESS },
        ],
        outputs: [{ name: 'remaining', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'mintByGame',
        inputs: [
            { name: 'to', type: ABIDataTypes.ADDRESS },
            { name: 'amount', type: ABIDataTypes.UINT256 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    ...OP_NET_ABI,
];

// ─── PROVIDER SINGLETON ────────────────────────────────────────────────────────
const providers = new Map<string, JSONRpcProvider>();

function rpcUrl(network: Network): string {
    if (network.bech32 === 'bc')   return 'https://mainnet.opnet.org';
    if (network.bech32 === 'opt')  return 'https://testnet.opnet.org';
    if (network.bech32 === 'bcrt') return 'http://localhost:9001';
    throw new Error('Unsupported network');
}

function networkKey(network: Network): string {
    if (network.bech32 === 'bc')  return 'mainnet';
    if (network.bech32 === 'opt') return 'testnet';
    return 'regtest';
}

export function getProvider(network: Network): JSONRpcProvider {
    const key = networkKey(network);
    if (!providers.has(key)) {
        providers.set(key, new JSONRpcProvider({ url: rpcUrl(network), network }));
    }
    return providers.get(key)!;
}

// ─── STATE ENCODING CONSTANTS ─────────────────────────────────────────────────
const TREE1_NODES = [
    'T1_ALL_PRICE', 'T2_BERRY_PRICE', 'T2_TROPICAL_PRICE', 'T3_BERRY_PRICE',
    'T3_TROPICAL_PRICE', 'T4_STRAWBERRY_FOCUS', 'T4_GRAPES_BANANA',
    'T4_TOMATO_ORANGE', 'T4_MANGO_FOCUS', 'T5_ALL_GROWTH',
] as const;

const TREE2_NODES = [
    'V1_ALL_GROWTH', 'V2_ROOT_GROWTH', 'V2_GRAIN_GROWTH', 'V3_ROOT_GROWTH',
    'V3_GRAIN_GROWTH', 'V4_ONION_FOCUS', 'V4_POTATO_CORN', 'V4_WHEAT_CARROT',
    'V4_SWEETPOTATO_FOCUS', 'V5_ALL_PRICE',
] as const;

const TREE3_NODES = [
    'J1_DISCOUNT', 'J2_DISC_BANK', 'J3_DISC_BANK2',
    'J4_VAULT_FOCUS', 'J4_BALANCED', 'J5_ALL_BOOST',
] as const;

const GEAR_SLOT_ORDER = ['head', 'chest', 'waist', 'wrist', 'legs', 'feet'] as const;
const GEAR_TIER_VALUES = [null, 'rare', 'epic', 'mythic'] as const;

// Crop order for plots AND inventory — must stay stable
export const CROP_ORDER = [
    'tomato', 'orange', 'strawberry', 'grapes', 'banana', 'mango',
    'wheat', 'carrot', 'onion', 'potato', 'corn', 'sweetpotato',
] as const;

// Vault status for encoding
const VAULT_STATUS_ARRAY = ['idle', 'locked', 'claimable', 'cooldown'] as const;

// ─── INTERFACES ───────────────────────────────────────────────────────────────
export type GearRecord = Record<string, string | null>;
export type TreeRecord = Record<string, number>;

export interface PlotState {
    crop: string | null;
    growthDay: number;
    ready: boolean;
    watered: boolean;
    dww: number;
    dead: boolean;
}

export interface VaultState {
    status: 'idle' | 'locked' | 'claimable' | 'cooldown';
    amount: number;
    lockDay: number;
    cooldownEnd: number;
}

export interface ChainGameState {
    day: number;
    coins: number;
    earned: number;
    fLvl: number;
    hasAW: boolean;
    ahLv: number;
    hasAP: boolean;
    apCrop: string | null;
    skillPts: number;
    skillPtsBought: number;
    chosenTree: number | null;
    gear: GearRecord;
    tree1: TreeRecord;
    tree2: TreeRecord;
    tree3: TreeRecord;
    plots: PlotState[];
    /** Crop key → count (max 127, no spoilage) */
    inv: Record<string, number>;
    vaults: VaultState[];
}

// ─── PLOT ENCODING ────────────────────────────────────────────────────────────
// 8 bits per plot:  high nibble = crop type (0=empty, 1–12=CROP_ORDER idx+1)
//                   low  nibble = growth (0–14=floor(growthDay), 15=ready)
// Slot 3 bits   0–255: plots  0–31
// Slot 2 bits 64–199:  plots 32–48

function encodePlot(plot: PlotState): number {
    if (!plot.crop || plot.dead) return 0;
    const cropIdx = CROP_ORDER.indexOf(plot.crop as typeof CROP_ORDER[number]);
    if (cropIdx < 0) return 0;
    const cropNibble = (cropIdx + 1) & 0xf;
    const growNibble = plot.ready ? 15 : Math.min(14, Math.round(plot.growthDay)) & 0xf;
    return (cropNibble << 4) | growNibble;
}

function decodePlot(byte: number): PlotState {
    if (byte === 0) {
        return { crop: null, growthDay: 0, ready: false, watered: false, dww: 0, dead: false };
    }
    const cropNibble = (byte >> 4) & 0xf;
    const growNibble = byte & 0xf;
    const cropKey = cropNibble >= 1 && cropNibble <= 12 ? CROP_ORDER[cropNibble - 1] : null;
    const ready = growNibble === 15;
    return { crop: cropKey ?? null, growthDay: ready ? 99 : growNibble, ready, watered: false, dww: 0, dead: false };
}

// ─── SLOT 4 ENCODING ─────────────────────────────────────────────────────────
// Inventory: 12 crops × 7 bits = 84 bits  (bits 0–83,  max 127 units/crop)
// Vaults:    4  vaults × 42 bits = 168 bits (bits 84–251)
//   Per vault: [18b amount][2b status][11b lockDay][11b cooldownEnd]

function packSlot4(
    inv: Record<string, number>,
    vaults: VaultState[],
): bigint {
    let slot4 = 0n;
    let bit = 0n;

    // Inventory (12 crops × 7 bits) — simple counts, no batches
    for (const cropKey of CROP_ORDER) {
        const amt = Math.min(127, Math.max(0, Math.round(inv[cropKey] ?? 0)));
        slot4 |= BigInt(amt) << bit;
        bit += 7n;
    }
    // bit = 84n

    // Vaults (4 × 42 bits)
    for (let i = 0; i < 4; i++) {
        const v = vaults[i] ?? { status: 'idle' as const, amount: 0, lockDay: 0, cooldownEnd: 0 };
        const amt = Math.min(262143, Math.max(0, v.amount));
        const statusIdx = VAULT_STATUS_ARRAY.indexOf(v.status);
        const lockDay = Math.min(2047, Math.max(0, v.lockDay));
        const cooldownEnd = Math.min(2047, Math.max(0, v.cooldownEnd));
        slot4 |= BigInt(amt) << bit;           bit += 18n;
        slot4 |= BigInt(statusIdx & 3) << bit; bit += 2n;
        slot4 |= BigInt(lockDay) << bit;       bit += 11n;
        slot4 |= BigInt(cooldownEnd) << bit;   bit += 11n;
    }
    // bit = 252n  (4 free bits)

    return slot4;
}

function unpackSlot4(slot4: bigint): { inv: Record<string, number>; vaults: VaultState[] } {
    let bit = 0n;
    const mask7 = 0x7fn;
    const mask2 = 3n;
    const mask11 = 0x7ffn;
    const mask18 = 0x3ffffn;

    const inv: Record<string, number> = {};
    for (const cropKey of CROP_ORDER) {
        const amt = Number((slot4 >> bit) & mask7);
        if (amt > 0) inv[cropKey] = amt;
        bit += 7n;
    }

    const vaults: VaultState[] = [];
    for (let i = 0; i < 4; i++) {
        const amt = Number((slot4 >> bit) & mask18); bit += 18n;
        const statusIdx = Number((slot4 >> bit) & mask2); bit += 2n;
        const lockDay = Number((slot4 >> bit) & mask11); bit += 11n;
        const cooldownEnd = Number((slot4 >> bit) & mask11); bit += 11n;
        vaults.push({
            status: VAULT_STATUS_ARRAY[statusIdx] ?? 'idle',
            amount: amt,
            lockDay,
            cooldownEnd,
        });
    }

    return { inv, vaults };
}

// ─── PACK / UNPACK ────────────────────────────────────────────────────────────
export function packState(s: ChainGameState): { slot1: bigint; slot2: bigint; slot3: bigint; slot4: bigint } {
    // ── Slot 1: core stats ──
    let slot1 = 0n;
    slot1 |= BigInt(s.day & 0xffffffff);
    slot1 |= BigInt(s.coins & 0xffffffffffffffff) << 32n;
    slot1 |= BigInt(s.earned & 0xffffffffffffffff) << 96n;
    slot1 |= BigInt(s.fLvl & 0xff) << 160n;
    slot1 |= (s.hasAW ? 1n : 0n) << 168n;
    slot1 |= BigInt(s.ahLv & 0x1f) << 169n;
    slot1 |= (s.hasAP ? 1n : 0n) << 174n;
    slot1 |= BigInt(s.skillPts & 0xff) << 175n;
    slot1 |= BigInt(s.skillPtsBought & 0xff) << 183n;
    slot1 |= BigInt(s.chosenTree === null ? 255 : s.chosenTree & 0xff) << 191n;
    const apIdx = s.apCrop ? CROP_ORDER.indexOf(s.apCrop as typeof CROP_ORDER[number]) : -1;
    slot1 |= BigInt(apIdx < 0 ? 15 : apIdx) << 199n;

    // ── Slot 2: gear + trees (bits 0–63) + plots 32–48 (bits 64–199) ──
    let slot2 = 0n;
    let bit = 0n;
    for (const slotId of GEAR_SLOT_ORDER) {
        const tier = s.gear[slotId] ?? null;
        const idx = GEAR_TIER_VALUES.indexOf(tier as typeof GEAR_TIER_VALUES[number]);
        slot2 |= BigInt(idx < 0 ? 0 : idx) << bit; bit += 2n;
    }
    for (const nodeId of TREE1_NODES) { slot2 |= BigInt((s.tree1[nodeId] ?? 0) & 3) << bit; bit += 2n; }
    for (const nodeId of TREE2_NODES) { slot2 |= BigInt((s.tree2[nodeId] ?? 0) & 3) << bit; bit += 2n; }
    for (const nodeId of TREE3_NODES) { slot2 |= BigInt((s.tree3[nodeId] ?? 0) & 3) << bit; bit += 2n; }
    // bit = 64n — plots 32–48 (17 × 8 bits)
    const plotsInSlot2 = Math.min(17, Math.max(0, s.plots.length - 32));
    for (let i = 0; i < plotsInSlot2; i++) {
        slot2 |= BigInt(encodePlot(s.plots[32 + i]) & 0xff) << bit; bit += 8n;
    }

    // ── Slot 3: plots 0–31 (32 × 8 bits) ──
    let slot3 = 0n;
    const plotsInSlot3 = Math.min(32, s.plots.length);
    for (let i = 0; i < plotsInSlot3; i++) {
        slot3 |= BigInt(encodePlot(s.plots[i]) & 0xff) << BigInt(i * 8);
    }

    // ── Slot 4: inventory (simple counts) + vaults ──
    const slot4 = packSlot4(s.inv, s.vaults);

    return { slot1, slot2, slot3, slot4 };
}

export function unpackState(
    slot1: bigint, slot2: bigint, slot3: bigint, slot4: bigint, slot5: bigint
): ChainGameState {
    const mask8 = 0xffn, mask32 = 0xffffffffn, mask64 = 0xffffffffffffffffn;
    const mask5 = 0x1fn, mask4 = 0xfn, mask2 = 3n;

    // Slot 1
    const day = Number(slot1 & mask32);
    const coins = Number((slot1 >> 32n) & mask64);
    const earned = Number((slot1 >> 96n) & mask64);
    const fLvl = Number((slot1 >> 160n) & mask8);
    const hasAW = Boolean((slot1 >> 168n) & 1n);
    const ahLv = Number((slot1 >> 169n) & mask5);
    const hasAP = Boolean((slot1 >> 174n) & 1n);
    const skillPts = Number((slot1 >> 175n) & mask8);
    const skillPtsBought = Number((slot1 >> 183n) & mask8);
    const chosenTreeRaw = Number((slot1 >> 191n) & mask8);
    const chosenTree = chosenTreeRaw === 255 ? null : chosenTreeRaw;
    const apCropIdx = Number((slot1 >> 199n) & mask4);
    const apCrop = apCropIdx === 15 ? null : (CROP_ORDER[apCropIdx] ?? null);

    // Slot 2
    let bit = 0n;
    const gear: GearRecord = {};
    for (const slotId of GEAR_SLOT_ORDER) {
        gear[slotId] = GEAR_TIER_VALUES[Number((slot2 >> bit) & mask2)] ?? null; bit += 2n;
    }
    const tree1: TreeRecord = {};
    for (const nodeId of TREE1_NODES) { tree1[nodeId] = Number((slot2 >> bit) & mask2); bit += 2n; }
    const tree2: TreeRecord = {};
    for (const nodeId of TREE2_NODES) { tree2[nodeId] = Number((slot2 >> bit) & mask2); bit += 2n; }
    const tree3: TreeRecord = {};
    for (const nodeId of TREE3_NODES) { tree3[nodeId] = Number((slot2 >> bit) & mask2); bit += 2n; }
    // bit = 64n

    // Slot 3: plots 0–31
    const plots: PlotState[] = [];
    for (let i = 0; i < 32; i++) {
        plots.push(decodePlot(Number((slot3 >> BigInt(i * 8)) & mask8)));
    }
    // Slot 2 bits 64+: plots 32–48
    for (let i = 0; i < 17; i++) {
        plots.push(decodePlot(Number((slot2 >> bit) & mask8))); bit += 8n;
    }

    // Apply slot5: watered, dead, dww per plot
    for (let i = 0; i < 49; i++) {
        if (i < plots.length) {
            plots[i].watered = Boolean((slot5 >> BigInt(i)) & 1n);
            plots[i].dead    = Boolean((slot5 >> BigInt(49 + i)) & 1n);
            const dwwLo = (slot5 >> BigInt(98 + i)) & 1n;
            const dwwHi = (slot5 >> BigInt(147 + i)) & 1n;
            plots[i].dww = Number(dwwLo | (dwwHi << 1n));
        }
    }

    // Slot 4: inventory (simple counts) + vaults
    const { inv, vaults } = unpackSlot4(slot4);

    return {
        day, coins, earned, fLvl, hasAW, ahLv, hasAP, apCrop,
        skillPts, skillPtsBought, chosenTree, gear, tree1, tree2, tree3,
        plots, inv, vaults,
    };
}

export function isEmptySave(state: ChainGameState): boolean {
    return state.day === 0;
}

// ─── TX RECEIPT POLLING ───────────────────────────────────────────────────────
/**
 * Poll until a transaction is included in a block.
 * Returns 'confirmed' (failed=false), 'reverted' (failed=true), or 'timeout'.
 */
async function waitForTxConfirm(
    txid: string,
    network: Network,
    timeoutMs = 1_800_000,
    pollMs = 15_000,
): Promise<'confirmed' | 'reverted' | 'timeout'> {
    const provider = getProvider(network);
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            const tx = await (provider as unknown as {
                getTransaction: (txid: string) => Promise<{ failed: boolean } | null | undefined>;
            }).getTransaction(txid);
            if (tx != null) {
                return tx.failed ? 'reverted' : 'confirmed';
            }
        } catch { /* tx not yet in a block, keep polling */ }
        await new Promise<void>((r) => setTimeout(r, pollMs));
    }
    return 'timeout';
}

// ─── BLOCK / DAY CONFIRMATION POLLING ────────────────────────────────────────
/**
 * Read only the day field from the contract (fast — just reads slot1).
 * Returns null on error.
 */
async function getChainDay(addressObj: Address, network: Network): Promise<number | null> {
    try {
        const provider = getProvider(network);
        const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network);
        const result = await (contract as unknown as {
            getState: (p: Address) => Promise<{ properties: { slot1: bigint } }>;
        }).getState(addressObj);
        return Number(result.properties.slot1 & 0xffffffffn);
    } catch {
        return null;
    }
}

/**
 * Poll the contract's stored day until it matches targetDay.
 * Returns true if confirmed, false if timed out.
 */
export async function waitForDayAdvance(
    targetDay: number,
    addressObj: Address,
    network: Network,
    timeoutMs = 900_000,
    pollMs = 15_000,
): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const day = await getChainDay(addressObj, network);
        if (day !== null && day >= targetDay) return true;
        await new Promise<void>((r) => setTimeout(r, pollMs));
    }
    return false;
}

/**
 * Wait for any OPNet TX to be included in a block.
 * Returns true if confirmed without revert, false on revert or timeout.
 */
export async function waitForTxConfirmed(
    txid: string,
    network: Network,
    timeoutMs = 1_800_000,
    pollMs = 15_000,
): Promise<boolean> {
    const result = await waitForTxConfirm(txid, network, timeoutMs, pollMs);
    return result === 'confirmed';
}

/**
 * Wait for a harvestAll TX to be included in a block.
 * Returns true if confirmed without revert, false otherwise.
 */
export async function waitForHarvestConfirm(
    txid: string,
    network: Network,
    timeoutMs = 1_800_000,
    pollMs = 15_000,
): Promise<boolean> {
    const result = await waitForTxConfirm(txid, network, timeoutMs, pollMs);
    return result === 'confirmed';
}

/**
 * Wait for a waterAll TX to be included in a block.
 * Returns true if confirmed without revert, false otherwise.
 */
export async function waitForWaterConfirm(
    txid: string,
    network: Network,
    timeoutMs = 1_800_000,
    pollMs = 15_000,
): Promise<boolean> {
    const result = await waitForTxConfirm(txid, network, timeoutMs, pollMs);
    return result === 'confirmed';
}

// ─── CONTRACT INTERACTION ──────────────────────────────────────────────────────
export interface SaveResult {
    success: boolean;
    txid?: string;
    error?: string;
}

type SimResult = {
    revert?: string;
    error?: string;
    sendTransaction: (p: object) => Promise<{ transactionId: string }>;
};

function friendlyError(e: unknown): string {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('Insufficient UTXOs') || msg.includes('Available: 0')) {
        return 'Insufficient UTXOs — your wallet needs more testnet BTC. Get some at https://signet.bc-2.jp/';
    }
    return msg.slice(0, 200);
}

function buildSendParams(walletAddress: string, network: Network, feeRate: number): object {
    return {
        signer: null,
        mldsaSigner: null,
        refundTo: walletAddress,
        maximumAllowedSatToSpend: 30_000n,
        feeRate,
        network,
    };
}

export async function saveGameState(
    state: ChainGameState,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const { slot1, slot2, slot3, slot4 } = packState(state);

    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const sim = await (contract as unknown as {
        saveState: (s1: bigint, s2: bigint, s3: bigint, s4: bigint) => Promise<SimResult>;
    }).saveState(slot1, slot2, slot3, slot4);

    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }

    return { success: true, txid: result.transactionId };
}

export async function waterAllCrops(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);

    // Verify crops exist on-chain before simulating.
    // If saveState (planting) and waterAll land in the same block with waterAll first,
    // the contract sees empty plots and sets no watered bits — a silent no-op.
    // Fail fast here so the player retries after their planting TX confirms.
    try {
        const check = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network);
        const stateResult = await (check as unknown as {
            getState: (p: Address) => Promise<{ properties: { slot3: bigint; slot2: bigint } }>;
        }).getState(addressObj);
        const { slot3, slot2 } = stateResult.properties;
        // plots 0-31 in slot3; plots 32-48 in slot2 bits 64-199
        const plotBitsInSlot2 = slot2 >> 64n;
        if (slot3 === 0n && plotBitsInSlot2 === 0n) {
            return { success: false, error: 'No crops found on-chain yet — wait a minute for your planting TX to confirm, then try again.' };
        }
    } catch { /* if check fails, proceed anyway */ }

    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const sim = await (contract as unknown as {
        waterAll: () => Promise<SimResult>;
    }).waterAll();

    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }

    return { success: true, txid: result.transactionId };
}

export async function harvestAllCrops(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const sim = await (contract as unknown as {
        harvestAll: () => Promise<SimResult>;
    }).harvestAll();

    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }

    return { success: true, txid: result.transactionId };
}

export async function sleepOnChain(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const sim = await (contract as unknown as {
        sleep: () => Promise<SimResult>;
    }).sleep();

    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }

    return { success: true, txid: result.transactionId };
}

export async function loadGameState(
    _playerAddress: string,
    addressObj: Address,
    network: Network,
): Promise<ChainGameState | null> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network);

    const result = await (contract as unknown as {
        getState: (p: Address) => Promise<{
            properties: { slot1: bigint; slot2: bigint; slot3: bigint; slot4: bigint; slot5: bigint };
        }>;
    }).getState(addressObj);

    const { slot1, slot2, slot3, slot4, slot5 } = result.properties;
    // True "never played" = all slots are zero. Any non-zero slot means the player has saved state.
    if (slot1 === 0n && slot2 === 0n && slot3 === 0n && slot4 === 0n) return null;

    return unpackState(slot1, slot2, slot3, slot4, slot5);
}

// ─── BOBGOLD CONTRACT INTERACTIONS ────────────────────────────────────────────

/**
 * Read the caller's BGOLD token balance.
 */
export async function getBobGoldBalance(
    addressObj: Address,
    network: Network,
): Promise<bigint> {
    const provider = getProvider(network);
    const contract = getContract(BOBGOLD_CONTRACT_ADDRESS, BOBGOLD_ABI, provider, network);
    const result = await (contract as unknown as {
        balanceOf: (a: Address) => Promise<{ properties: { balance: bigint } }>;
    }).balanceOf(addressObj);
    return result.properties.balance;
}

/**
 * Convert in-game gold coins to BGOLD tokens.
 */
export async function withdrawGold(
    amount: bigint,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const sim = await (contract as unknown as {
        withdrawGold: (amt: bigint) => Promise<SimResult>;
    }).withdrawGold(amount);

    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }

    return { success: true, txid: result.transactionId };
}

/**
 * Step 1 of deposit: approve CropBobGame to spend BGOLD via BobGold.increaseAllowance.
 */
export async function increaseAllowance(
    amount: bigint,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    // Address.fromString with a 32-byte hex takes the "length === 32 → store directly"
    // path in setMldsaKey — no ML-DSA validation. This is the contract's Blockchain.selfAddress
    // (= contractPubKey from signDeployment), so it matches what BobGold sees as tx.sender
    // when CropBobGame calls transferFrom.
    const spenderAddr = Address.fromString(CROP_BOB_CONTRACT_HEX);

    const bgContract = getContract(BOBGOLD_CONTRACT_ADDRESS, BOBGOLD_ABI, provider, network, addressObj);
    const sim = await (bgContract as unknown as {
        increaseAllowance: (spender: Address, amt: bigint) => Promise<SimResult>;
    }).increaseAllowance(spenderAddr, amount);

    if (sim.revert) return { success: false, error: `Approve reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Read the current BobGold allowance granted by owner to spender (CropBobGame).
 */
export async function getAllowance(
    ownerAddress: Address,
    network: Network,
): Promise<bigint> {
    try {
        const provider = getProvider(network);
        const spenderAddr = Address.fromString(CROP_BOB_CONTRACT_HEX);
        const contract = getContract(BOBGOLD_CONTRACT_ADDRESS, BOBGOLD_ABI, provider, network);
        const result = await (contract as unknown as {
            allowance: (owner: Address, spender: Address) => Promise<{ properties: { remaining: bigint } }>;
        }).allowance(ownerAddress, spenderAddr);
        return result.properties.remaining;
    } catch {
        return 0n;
    }
}

/**
 * Step 2 of deposit: call CropBobGame.depositGold(amount).
 */
export async function depositGold(
    amount: bigint,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const gameContract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (gameContract as unknown as {
        depositGold: (amt: bigint) => Promise<SimResult>;
    }).depositGold(amount);

    if (sim.revert) return { success: false, error: `Deposit reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };

    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

// ─── NEW ON-CHAIN GAME ACTIONS ─────────────────────────────────────────────────

/** Crop type index (1-12) matching contract CROP_ORDER */
export const CROP_TYPE_INDEX: Record<string, number> = {
    tomato: 1, orange: 2, strawberry: 3, grapes: 4, banana: 5, mango: 6,
    wheat: 7, carrot: 8, onion: 9, potato: 10, corn: 11, sweetpotato: 12,
};

/** Gear slot index (0-5) matching contract GEAR_SLOT_ORDER */
export const GEAR_SLOT_INDEX: Record<string, number> = {
    head: 0, chest: 1, waist: 2, wrist: 3, legs: 4, feet: 5,
};

/** Gear tier index (0-2) for buyGear */
export const GEAR_TIER_INDEX: Record<string, number> = {
    rare: 0, epic: 1, mythic: 2,
};

/**
 * Plant a seed on a specific plot.
 * Deducts seed cost from coins on-chain.
 */
export async function plantSeedOnChain(
    plotIndex: number,
    cropKey: string,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const cropType = CROP_TYPE_INDEX[cropKey];
    if (!cropType) return { success: false, error: `Unknown crop: ${cropKey}` };
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        plantSeed: (plotIndex: number, cropType: number) => Promise<SimResult>;
    }).plantSeed(plotIndex, cropType);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Plant multiple seeds in one transaction (up to 48 plots).
 * Packs each (plotIndex, cropType) pair into 16 bits:
 *   bits 0–7  = plotIndex, bits 8–15 = cropType
 * Three u256 params carry 16 pairs each.
 */
export async function plantSeedsOnChain(
    seeds: ReadonlyArray<{ plotIndex: number; cropKey: string }>,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    if (seeds.length === 0) return { success: false, error: 'No seeds to plant' };
    if (seeds.length > 48)  return { success: false, error: 'Too many seeds (max 48)' };

    const count = seeds.length;
    let s1 = 0n, s2 = 0n, s3 = 0n;

    for (let i = 0; i < count; i++) {
        const cropType = CROP_TYPE_INDEX[seeds[i].cropKey];
        if (!cropType) return { success: false, error: `Unknown crop: ${seeds[i].cropKey}` };
        const pair = BigInt(seeds[i].plotIndex & 0xff) | (BigInt(cropType & 0xff) << 8n);

        if (i < 16)       s1 |= pair << BigInt(i * 16);
        else if (i < 32)  s2 |= pair << BigInt((i - 16) * 16);
        else              s3 |= pair << BigInt((i - 32) * 16);
    }

    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        plantSeeds: (count: number, seeds1: bigint, seeds2: bigint, seeds3: bigint) => Promise<SimResult>;
    }).plantSeeds(count, s1, s2, s3);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Remove a dead crop from a plot.
 */
export async function removeDeadOnChain(
    plotIndex: number,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        removeDead: (plotIndex: number) => Promise<SimResult>;
    }).removeDead(plotIndex);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Sell all inventory of a crop type.
 * Adds base sell price × quantity to coins on-chain.
 */
export async function sellCropsOnChain(
    cropKey: string,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const cropType = CROP_TYPE_INDEX[cropKey];
    if (!cropType) return { success: false, error: `Unknown crop: ${cropKey}` };
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        sellCrops: (cropType: number) => Promise<SimResult>;
    }).sellCrops(cropType);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Upgrade farm to the next level (deducts discounted cost on-chain).
 */
export async function upgradeFarmOnChain(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        upgradeFarm: () => Promise<SimResult>;
    }).upgradeFarm();
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Purchase a skill point (one available every 15 days, max 7 total).
 */
export async function buySkillPointOnChain(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        buySkillPoint: () => Promise<SimResult>;
    }).buySkillPoint();
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Spend a skill point on a skill tree node.
 * @param treeIdx - 0=Smoothie Factory, 1=Veggie Master, 2=The Juice
 * @param nodeIdx - node index within the tree (0-based, matching TREE1/2/3_NODES order)
 */
export async function spendSkillPointOnChain(
    treeIdx: number,
    nodeIdx: number,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        spendSkillPoint: (treeIdx: number, nodeIdx: number) => Promise<SimResult>;
    }).spendSkillPoint(treeIdx, nodeIdx);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Purchase or upgrade gear for a slot (must go in order: rare→epic→mythic).
 * @param slotKey - 'head'|'chest'|'waist'|'wrist'|'legs'|'feet'
 * @param tierKey - 'rare'|'epic'|'mythic'
 */
export async function buyGearOnChain(
    slotKey: string,
    tierKey: string,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const slotIdx = GEAR_SLOT_INDEX[slotKey];
    const tierIdx = GEAR_TIER_INDEX[tierKey];
    if (slotIdx === undefined) return { success: false, error: `Unknown gear slot: ${slotKey}` };
    if (tierIdx === undefined) return { success: false, error: `Unknown gear tier: ${tierKey}` };
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        buyGear: (slotIdx: number, tierIdx: number) => Promise<SimResult>;
    }).buyGear(slotIdx, tierIdx);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Lock a vault — deposit coins and start earning interest.
 * @param vaultIdx - 0-3
 */
export async function lockVaultOnChain(
    vaultIdx: number,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        lockVault: (vaultIdx: number) => Promise<SimResult>;
    }).lockVault(vaultIdx);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Claim a matured vault — receive deposit + interest, enter cooldown.
 * @param vaultIdx - 0-3
 */
export async function claimVaultOnChain(
    vaultIdx: number,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        claimVault: (vaultIdx: number) => Promise<SimResult>;
    }).claimVault(vaultIdx);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Purchase the Auto-Water upgrade.
 */
export async function buyAutoWaterOnChain(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        buyAutoWater: () => Promise<SimResult>;
    }).buyAutoWater();
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Purchase or upgrade Yield Boost (up to level 5).
 * Each level adds +10% harvest yield (additive), max +50% at level 5.
 */
export async function buyYieldBoostOnChain(
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        buyYieldBoost: () => Promise<SimResult>;
    }).buyYieldBoost();
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Purchase Auto-Plant and set initial crop type.
 */
export async function buyAutoPlantOnChain(
    cropKey: string,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const cropType = CROP_TYPE_INDEX[cropKey];
    if (!cropType) return { success: false, error: `Unknown crop: ${cropKey}` };
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        buyAutoPlant: (cropType: number) => Promise<SimResult>;
    }).buyAutoPlant(cropType);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

/**
 * Change the Auto-Plant crop type (free, requires Auto-Plant purchased).
 */
export async function setAutoPlantCropOnChain(
    cropKey: string,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    const cropType = CROP_TYPE_INDEX[cropKey];
    if (!cropType) return { success: false, error: `Unknown crop: ${cropKey}` };
    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);
    const sim = await (contract as unknown as {
        setAutoPlantCrop: (cropType: number) => Promise<SimResult>;
    }).setAutoPlantCrop(cropType);
    if (sim.revert) return { success: false, error: `Simulation reverted: ${sim.revert}` };
    if (sim.error)  return { success: false, error: sim.error };
    let result: { transactionId: string };
    try {
        result = await sim.sendTransaction(buildSendParams(walletAddress, network, feeRate));
    } catch (e: unknown) {
        return { success: false, error: friendlyError(e) };
    }
    return { success: true, txid: result.transactionId };
}

// ─── LEGACY MIGRATION ──────────────────────────────────────────────────────────
/**
 * All historical BobGold contract addresses.
 * When we update CropBobGame going forward, BobGold is preserved and this list
 * should never need to grow. For existing users who lost BGOLD during early
 * development redeployments, we query these for unclaimed balances.
 */
export const LEGACY_BOBGOLD_ADDRESSES: string[] = [
    'opt1sqpax4v8malpvv4x8l3k9cpf9jaxauzkl0yhrk7e6',  // v1
    'opt1sqpkqaetr9ck436v4esdanz44z73au5v0cqz0sjwu',  // v2
    'opt1sqq90djuvduxhz5lh8nrh3adafn6d0kd2guhl6nt2',  // v3 broken ownerStore
    'opt1sqpm2yf5kw4rt52905shr89myhzvltulaeukd6vnc',  // v4
    'opt1sqqfeg4p54wlkum2yc4tca2ffkxvd5lxjzv7wy8dd',  // v5
];

const LEGACY_BALANCEOF_ABI: BitcoinInterfaceAbi = [
    {
        name: 'balanceOf',
        inputs:  [{ name: 'account', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'balance', type: ABIDataTypes.UINT256 }],
        type:    BitcoinAbiTypes.Function,
    },
];

/**
 * Query total unclaimed BGOLD across all legacy BobGold contracts.
 * Skips the current BOBGOLD_CONTRACT_ADDRESS.
 */
export async function queryLegacyBalance(
    addressObj: Address,
    network: Network,
): Promise<bigint> {
    const provider = getProvider(network);
    let total = 0n;
    for (const addr of LEGACY_BOBGOLD_ADDRESSES) {
        if (addr === BOBGOLD_CONTRACT_ADDRESS) continue;
        try {
            const contract = getContract(addr, LEGACY_BALANCEOF_ABI, provider, network);
            const result = await (contract as unknown as {
                balanceOf: (a: Address) => Promise<{ properties: { balance: bigint } }>;
            }).balanceOf(addressObj);
            total += result.properties.balance;
        } catch {
            // contract may not be readable; skip
        }
    }
    return total;
}

/**
 * Claim legacy BGOLD as in-game coins on the current CropBobGame contract.
 * Adds legacyAmount to the player's coin balance via saveState.
 * Player must sign the TX. After confirmation, they can call withdrawGold
 * to re-mint BGOLD on the current BobGold contract.
 */
export async function claimLegacyCoins(
    legacyAmount: bigint,
    walletAddress: string,
    addressObj: Address,
    network: Network,
    feeRate = 10,
): Promise<SaveResult> {
    if (legacyAmount <= 0n) return { success: false, error: 'No legacy balance to claim' };

    const provider = getProvider(network);
    const contract = getContract(CROP_BOB_CONTRACT_ADDRESS, CROP_BOB_ABI, provider, network, addressObj);

    const stateResult = await (contract as unknown as {
        getState: (p: Address) => Promise<{ properties: { slot1: bigint; slot2: bigint; slot3: bigint; slot4: bigint; slot5: bigint } }>;
    }).getState(addressObj);

    const { slot1, slot2, slot3, slot4, slot5 } = stateResult.properties;

    const emptyState: ChainGameState = {
        day: 0, coins: 0, earned: 0, fLvl: 0,
        hasAW: false, ahLv: 0, hasAP: false, apCrop: null,
        skillPts: 0, skillPtsBought: 0, chosenTree: null,
        gear: {}, tree1: {}, tree2: {}, tree3: {},
        plots: [], inv: {}, vaults: [],
    };
    const currentState = unpackState(slot1, slot2, slot3, slot4, slot5) ?? emptyState;

    const legacyCoins = Number(legacyAmount);
    const augmented: ChainGameState = { ...currentState, coins: currentState.coins + legacyCoins };

    return saveGameState(augmented, walletAddress, addressObj, network, feeRate);
}
