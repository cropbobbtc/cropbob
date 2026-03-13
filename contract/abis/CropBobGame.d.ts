import { Address, AddressMap, ExtendedAddressMap, SchnorrSignature } from '@btc-vision/transaction';
import { CallResult, OPNetEvent, IOP_NETContract } from 'opnet';

// ------------------------------------------------------------------
// Event Definitions
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Call Results
// ------------------------------------------------------------------

/**
 * @description Represents the result of the transferMinting function call.
 */
export type TransferMinting = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the saveState function call.
 */
export type SaveState = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the getState function call.
 */
export type GetState = CallResult<
    {
        slot1: bigint;
        slot2: bigint;
        slot3: bigint;
        slot4: bigint;
        slot5: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the waterAll function call.
 */
export type WaterAll = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the harvestAll function call.
 */
export type HarvestAll = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the sleep function call.
 */
export type Sleep = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the plantSeed function call.
 */
export type PlantSeed = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the plantSeeds function call.
 */
export type PlantSeeds = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the removeDead function call.
 */
export type RemoveDead = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the sellCrops function call.
 */
export type SellCrops = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the upgradeFarm function call.
 */
export type UpgradeFarm = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the buySkillPoint function call.
 */
export type BuySkillPoint = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the spendSkillPoint function call.
 */
export type SpendSkillPoint = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the buyGear function call.
 */
export type BuyGear = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the lockVault function call.
 */
export type LockVault = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the claimVault function call.
 */
export type ClaimVault = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the buyAutoWater function call.
 */
export type BuyAutoWater = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the buyYieldBoost function call.
 */
export type BuyYieldBoost = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the buyAutoPlant function call.
 */
export type BuyAutoPlant = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the setAutoPlantCrop function call.
 */
export type SetAutoPlantCrop = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the withdrawGold function call.
 */
export type WithdrawGold = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the depositGold function call.
 */
export type DepositGold = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

// ------------------------------------------------------------------
// ICropBobGame
// ------------------------------------------------------------------
export interface ICropBobGame extends IOP_NETContract {
    transferMinting(newGame: Address): Promise<TransferMinting>;
    saveState(slot1: bigint, slot2: bigint, slot3: bigint, slot4: bigint): Promise<SaveState>;
    getState(player: Address): Promise<GetState>;
    waterAll(): Promise<WaterAll>;
    harvestAll(): Promise<HarvestAll>;
    sleep(): Promise<Sleep>;
    plantSeed(plotIndex: number, cropType: number): Promise<PlantSeed>;
    plantSeeds(count: number, seeds1: bigint, seeds2: bigint, seeds3: bigint): Promise<PlantSeeds>;
    removeDead(plotIndex: number): Promise<RemoveDead>;
    sellCrops(cropType: number): Promise<SellCrops>;
    upgradeFarm(): Promise<UpgradeFarm>;
    buySkillPoint(): Promise<BuySkillPoint>;
    spendSkillPoint(treeIdx: number, nodeIdx: number): Promise<SpendSkillPoint>;
    buyGear(slotIdx: number, tierIdx: number): Promise<BuyGear>;
    lockVault(vaultIdx: number): Promise<LockVault>;
    claimVault(vaultIdx: number): Promise<ClaimVault>;
    buyAutoWater(): Promise<BuyAutoWater>;
    buyYieldBoost(): Promise<BuyYieldBoost>;
    buyAutoPlant(cropType: number): Promise<BuyAutoPlant>;
    setAutoPlantCrop(cropType: number): Promise<SetAutoPlantCrop>;
    withdrawGold(amount: bigint): Promise<WithdrawGold>;
    depositGold(amount: bigint): Promise<DepositGold>;
}
