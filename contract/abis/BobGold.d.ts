import { Address, AddressMap, ExtendedAddressMap, SchnorrSignature } from '@btc-vision/transaction';
import { CallResult, OPNetEvent, IOP_NETContract } from 'opnet';

// ------------------------------------------------------------------
// Event Definitions
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Call Results
// ------------------------------------------------------------------

/**
 * @description Represents the result of the setMinter function call.
 */
export type SetMinter = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the mintByGame function call.
 */
export type MintByGame = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

// ------------------------------------------------------------------
// IBobGold
// ------------------------------------------------------------------
export interface IBobGold extends IOP_NETContract {
    setMinter(newMinter: Address): Promise<SetMinter>;
    mintByGame(to: Address, amount: bigint): Promise<MintByGame>;
}
