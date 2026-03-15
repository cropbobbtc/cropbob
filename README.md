# Crop Bob — Bitcoin Farming Game on OPNet

A fully on-chain farming RPG running on **Bitcoin Layer 1** via [OPNet](https://opnet.org). Plant crops, manage your farm, specialize through skill trees, stake gold in vaults, and gamble at the Degen House — all secured by Bitcoin proof-of-work.

**Play now:** [https://cropbob.io](https://cropbob.io)

---

## How It Works

Every action in Crop Bob is a Bitcoin transaction. Your farm, inventory, coins, skills, and gear are stored directly on-chain in five packed `u256` storage slots per player. There is no backend server — the React frontend talks directly to OPNet smart contracts via WalletConnect + OP_WALLET.

---

## Game Mechanics

### The Day Cycle

Crop Bob runs on a **day-based turn system**:

1. **Plant** seeds on empty plots
2. **Water** your crops (one TX waters all plots)
3. **Sleep** to advance to the next day — crops grow overnight
4. **Harvest** when crops are fully grown
5. **Sell** harvested crops for gold coins

Each "day" is an on-chain transaction. Sleeping processes growth for all plots: watered crops advance one growth step, unwatered crops accumulate drought days. After **2 days without water**, a crop dies (or **4 days** with Drought Resistance).

### Crops

There are **12 crops** split into two categories:

#### Fruits

| Crop | Growth Days | Yield | Seed Cost | Sell Price |
|------|:-----------:|:-----:|:---------:|:----------:|
| Tomato | 4 | 2 | 5g | 12g |
| Orange | 5 | 3 | 6g | 14g |
| Strawberry | 5 | 3 | 8g | 18g |
| Grapes | 6 | 4 | 9g | 20g |
| Banana | 7 | 3 | 10g | 22g |
| Mango | 8 | 2 | 12g | 28g |

#### Vegetables

| Crop | Growth Days | Yield | Seed Cost | Sell Price |
|------|:-----------:|:-----:|:---------:|:----------:|
| Wheat | 2 | 4 | 2g | 5g |
| Carrot | 3 | 4 | 2g | 6g |
| Onion | 3 | 3 | 3g | 7g |
| Potato | 3 | 3 | 3g | 8g |
| Corn | 6 | 5 | 4g | 10g |
| Sweet Potato | 5 | 3 | 6g | 15g |

**Strategy:** Vegetables grow fast and are great for early income. Fruits take longer but sell for much more — especially with skill tree bonuses.

### Farm Upgrades

Your farm starts with **9 plots** and can be expanded up to **48 plots** across 5 levels:

| Level | Name | Plots | Cost |
|:-----:|------|:-----:|:----:|
| 1 | Starter Farm | 9 | Free |
| 2 | Small Farm | 16 | 400g |
| 3 | Medium Farm | 25 | 800g |
| 4 | Large Farm | 36 | 1,600g |
| 5 | Grand Farm | 48 | 3,200g |

### Plant All

Select a seed in the Shop, then hit **Plant All** on the Farm screen to fill every empty plot in a single transaction.

### Watering & Drought

- **Water All** sends one TX that waters every growing crop
- Crops that go **2 days without water** die and must be removed (4 days with Drought Resistance)
- Dead crops occupy the plot until you clear them
- With **Compost Bin**, clearing dead crops fertilizes the plot for a +25% yield bonus on the next harvest

---

## Upgrades

### Drought Resistance (1,000g)
Crops survive **4 days** without water instead of the normal 2. Protects against forgotten watering and bad luck streaks.

### Compost Bin (1,500g)
Dead crops fertilize their plot when removed. The next crop harvested from a fertilized plot gets a **+25% yield bonus**. The fertilized state persists through planting and only clears after harvest.

### Yield Boost (5 levels)
Each level adds **+10% harvest yield** (up to +50% at max). Costs escalate: 500g / 1,000g / 2,000g / 4,000g / 8,000g.

---

## Skill Trees

Earn **skill points** every 15 days (up to 7 total). Each point can be spent in one of three specialization trees. **You must commit to a single tree** — choose wisely.

### Smoothie Factory (Fruits)
Boost fruit prices and growth speed. Branch into **Berry** (Strawberry/Grapes/Banana) or **Tropical** (Tomato/Orange/Mango) specialization.

```
              Market Mastery (+10% all fruit price)
                    /                \
        Berry Broker              Tropical Trader
        (+10% berry)              (+10% tropical)
              |                         |
        Berry Expert              Tropical Expert
        (+20% berry)              (+20% tropical)
           /    \                    /       \
   Strawberry   Vine & Palm   Citrus      Mango
    Kingpin      Baron         Mogul      Tycoon
   (+20%/rank)  (+20%/rank)  (+20%/rank)  (+20%/rank)
              \    |          |    /
            Smoothie Surge (+30% growth ALL fruits)
```

### Veggie Master (Vegetables)
Boost vegetable growth speed. Branch into **Root** (Onion/Potato/Corn) or **Grain** (Wheat/Carrot/Sweet Potato).

```
              Green Thumb (+10% all veggie growth)
                    /                \
        Root Whisperer            Grain Guardian
        (+10% root)               (+10% grain)
              |                         |
        Root Expert               Grain Expert
        (+20% root)               (+20% grain)
           /    \                    /       \
     Onion     Tuber &        Harvest     Sweet Potato
    Overlord   Stalk King     Herald       Sultan
   (+20%/rank) (+20%/rank)  (+20%/rank)   (+20%/rank)
              \    |          |    /
            Veggie Fortune (+40% price ALL veggies)
```

### The Juice (Economy)
Reduce upgrade costs, boost vault interest, and unlock universal bonuses.

```
        Bargain Hunter (+10% discount)
                  |
        Smart Investor (+10% discount, +10% bank interest)
                  |
        Financial Guru (+10% discount, +20% bank interest)
                /              \
        Vault Lord          Jack of All Trades
        (+bank interest)    (+interest, +discount, +charisma)
                \              /
          The Juice (+30% price & +30% growth ALL crops)
```

Tier 4 nodes have **3 ranks** each with escalating bonuses. Tier 4 branches within the same group are **mutually exclusive** — you pick one path.

---

## Gear System

Equip gear across 6 slots (Head, Chest, Waist, Wrist, Legs, Feet) with three tiers:

| Tier | Cost | Growth Speed Bonus | Charisma Bonus |
|------|:----:|:-----------------:|:--------------:|
| Rare | 3,000g | +5% | — |
| Epic | 9,000g | +15% | — |
| Mythic | 18,000g | +30% | +30% |

Full Mythic gear gives **+180% growth speed** and **+180% charisma** across all 6 slots.

---

## Vault System (Bank)

Lock gold in time-locked vaults to earn interest:

| Vault | Deposit | Lock Period | Interest |
|-------|:-------:|:-----------:|:--------:|
| Starter | 1,000g | 10 days | 5% |
| Bronze | 10,000g | 30 days | 10% |
| Silver | 25,000g | 50 days | 30% |
| Gold | 65,000g | 100 days | 80% |

- Interest is boosted by **The Juice** skill tree nodes
- After claiming, there's a **7-day cooldown** before you can lock again
- Vaults automatically become claimable when the lock period ends

---

## Degen House

A **Hi-Lo card game** for risk-takers:

1. Place a bet in gold
2. A card is revealed (Ace through King)
3. Guess if the next card will be **higher** or **lower**
4. Payouts scale with probability — guessing "higher" on a King pays nothing, but "higher" on an Ace pays big

The house edge is ~12%. Pure on-chain RNG. Gamble responsibly.

---

## BobGold (BGOLD) Token

CropBob uses an **OP-20 token** called BobGold as its in-game currency layer:

- **Withdraw** gold coins from your game balance into BGOLD tokens
- **Deposit** BGOLD tokens back into your game as gold coins
- The game contract has minting rights to mint BGOLD when you withdraw

---

## Weather System

Each day has randomized weather that affects gameplay:

| Weather | Effect |
|---------|--------|
| Sunny | Normal conditions |
| Rainy | +30% growth, auto-waters all crops |
| Cloudy | -10% growth |
| Warm | +15% growth |
| Cold Snap | -30% growth |

---

## Smart Contracts

Both contracts are deployed on **OPNet Testnet**:

| Contract | Address |
|----------|---------|
| CropBobGame | `opt1sqq5lftknnegtmau4g6wqrdyhelnuyj3s8gd3tcxr` |
| BobGold (OP-20) | `opt1sqzz93s466grl0vmlcy2gz6rn3jc6nll8dqy3c0yn` |

### On-Chain Storage Layout

All player state is packed into **5 u256 slots** for gas efficiency:

- **Slot 1** — Day counter, coin balance, earned total, farm level, upgrade flags (Drought Resistance, Compost Bin), yield boost, skill points
- **Slot 2** — Gear tiers (6 slots), skill tree ranks (3 trees), plots 32-47
- **Slot 3** — Plots 0-31 (8 bits per plot: crop type + growth step)
- **Slot 4** — Inventory (12 crops x 7 bits) + vault state (4 vaults x 42 bits)
- **Slot 5** — Per-plot watered/dead/drought/fertilized flags

### Contract Methods

| Method | Description |
|--------|-------------|
| `sleep()` | Advance day, process growth/drought |
| `waterAll()` | Water all eligible crops |
| `harvestAll()` | Harvest all ready crops into inventory |
| `plantSeed(plot, crop)` | Plant a single seed |
| `plantSeeds(bitmap, crop)` | Plant seeds on multiple plots (Plant All) |
| `sellCrops(crop)` | Sell all harvested crops of a type for gold |
| `removeDead(plot)` | Clear a dead crop from a plot |
| `upgradeFarm()` | Upgrade to the next farm level |
| `buySkillPoint()` | Purchase a skill point |
| `spendSkillPoint(tree, node)` | Allocate a skill point |
| `buyGear(slot, tier)` | Purchase gear for a slot |
| `lockVault(index)` | Lock gold in a vault |
| `claimVault(index)` | Claim vault + interest |
| `buyDroughtResist()` | Purchase Drought Resistance |
| `buyCompostBin()` | Purchase Compost Bin |
| `buyYieldBoost()` | Purchase next Yield Boost level |
| `withdrawGold(amount)` | Convert coins to BGOLD tokens |
| `depositGold(amount)` | Convert BGOLD tokens to coins |
| `transferMinting(newGame)` | Transfer BobGold minting rights to a new contract (deployer only) |

---

## Tech Stack

- **Contracts:** AssemblyScript (btc-runtime) compiled to WASM
- **Frontend:** React + TypeScript + Vite
- **Wallet:** OP_WALLET via WalletConnect v2
- **Chain:** OPNet — Bitcoin L1 smart contracts via Tapscript-encoded calldata
- **Token Standard:** OP-20 (BobGold)

---

## Project Structure

```
crop-bob-opnet/
├── contract/
│   ├── src/
│   │   ├── CropBobGame.ts    # Main game contract (all game logic)
│   │   └── BobGold.ts        # OP-20 token contract
│   ├── abis/                  # Generated ABIs
│   ├── deployed-addresses.json
│   ├── deploy-all.mjs         # Full deployment (BobGold + CropBobGame)
│   ├── deploy-cropbob-only.mjs # Deploy CropBobGame only (reuses BobGold)
│   ├── deploy-bobgold-only.mjs # Deploy BobGold only
│   ├── set-minter.mjs         # Set BobGold minter to CropBobGame
│   ├── transfer-minting.mjs   # Transfer minting between CropBobGame versions
│   └── mint-bgold.mjs         # Admin mint BobGold to an address
├── frontend/
│   ├── src/
│   │   ├── CropBob.tsx        # Game UI (React component)
│   │   ├── cropBobContract.ts # Contract interaction layer
│   │   ├── Deploy.tsx         # Contract deployment UI
│   │   └── main.tsx           # Entry point
│   └── vite.config.ts
└── package.json
```

---

## Getting Started

### Prerequisites
- [OP_WALLET](https://opnet.org) browser extension
- OPNet testnet BTC (for transaction fees)

### Run Locally

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), connect your OP_WALLET, and start farming.

---

## License

MIT
