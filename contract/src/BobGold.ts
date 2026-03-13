import {
    OP20,
    OP20InitParameters,
    Blockchain,
    Calldata,
    BytesWriter,
    Address,
    Revert,
    StoredAddress,
} from '@btc-vision/btc-runtime/runtime';
import { u256 } from '@btc-vision/as-bignum/assembly';

/**
 * BobGold — OP20 token for the Crop Bob ecosystem.
 *
 * Symbol: BGOLD | Decimals: 0 | Max supply: 1,000,000,000,000
 *
 * Only the registered minter (CropBobGame contract) may call mintByGame.
 * The initial minter is the deployer; call setMinter() after deploying CropBobGame.
 *
 * To update CropBobGame: call CropBobGame.transferMinting(newCropBobGame),
 * which calls setMinter here. BobGold then never needs redeploying.
 */
@final
export class BobGold extends OP20 {
    /** Persisted minter address — only this address may call mintByGame. */
    private readonly minterStore: StoredAddress;

    public constructor() {
        super();
        this.minterStore = new StoredAddress(Blockchain.nextPointer);
    }

    /**
     * Called once at deployment.
     * Reads the initial minter address from deployment calldata (32 bytes).
     * skipDeployerVerification=true because the OPNet node sends zero addresses in
     * the deployment environment, so contractDeployer and tx.sender are both 0x000...
     *
     * @param calldata - first 32 bytes = initial minter address (deployer's MLDSA key hash)
     */
    public override onDeployment(calldata: Calldata): void {
        const params = new OP20InitParameters(
            u256.fromU64(1_000_000_000_000),
            0,
            'BobGold',
            'BGOLD',
        );
        this.instantiate(params, true);
        const minter: Address = calldata.readAddress();
        this.minterStore.value = minter;
    }

    /**
     * Transfer minting rights to a new address.
     * Only the current minter may call this.
     * Called by CropBobGame.transferMinting() when upgrading the game contract.
     *
     * @param calldata - newMinter (Address)
     * @returns success (bool)
     */
    @method({ name: 'newMinter', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public setMinter(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(this.minterStore.value)) {
            throw new Revert('Not authorised: caller is not the current minter');
        }
        const newMinter: Address = calldata.readAddress();
        this.minterStore.value = newMinter;

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    /**
     * Mint BGOLD tokens to a player address.
     * Only callable by the registered minter (CropBobGame contract).
     *
     * @param calldata - to (Address), amount (u256)
     * @returns success (bool)
     */
    @method(
        { name: 'to',     type: ABIDataTypes.ADDRESS },
        { name: 'amount', type: ABIDataTypes.UINT256 },
    )
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public mintByGame(calldata: Calldata): BytesWriter {
        if (!Blockchain.tx.sender.equals(this.minterStore.value)) {
            throw new Revert('Not authorised: caller is not the minter');
        }
        const to: Address = calldata.readAddress();
        const amount: u256 = calldata.readU256();

        this._mint(to, amount);

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }
}
