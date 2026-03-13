/**
 * Transfer BobGold minting rights from the current CropBobGame to a new one.
 *
 * Usage:
 *   node transfer-minting.mjs <oldCropBobGame> <newCropBobGame>
 *
 * <oldCropBobGame> must be the contract that currently holds BobGold minting rights
 * and must have been deployed with the deployer identity as calldata (deployerStore).
 * The deployer wallet (wallet.key / mldsa.seed) must be the caller.
 *
 * Run AFTER both new contracts are confirmed.
 */

import { readFileSync }                              from 'fs';
import { createNobleBackend, ECPairSigner }          from '@btc-vision/ecpair';
import { networks, payments }                        from '@btc-vision/bitcoin';
import { QuantumBIP32Factory, MLDSASecurityLevel }   from '@btc-vision/bip32';
import { Address }                                   from '@btc-vision/transaction';
import { JSONRpcProvider, getContract, BitcoinAbiTypes, ABIDataTypes } from 'opnet';
import { sha256 }                                    from '@noble/hashes/sha2.js';

const NETWORK    = networks.opnetTestnet;
const RPC_URL    = 'https://testnet.opnet.org';
const KEY_FILE   = './wallet.key';
const MLDSA_FILE = './mldsa.seed';

const [,, oldGame, newGame] = process.argv;
if (!oldGame || !newGame) {
    console.error('Usage: node transfer-minting.mjs <oldCropBobGame> <newCropBobGame>');
    process.exit(1);
}

console.log('');
console.log('Old CropBobGame (current minter):', oldGame);
console.log('New CropBobGame (will receive minting rights):', newGame);
console.log('');

// ── Wallet ────────────────────────────────────────────────────────────────
const backend     = createNobleBackend();
const wif         = readFileSync(KEY_FILE, 'utf8').trim();
const signer      = ECPairSigner.fromWIF(backend, wif, NETWORK);
const xOnlyPub    = signer.publicKey.slice(1, 33);
const p2tr        = payments.p2tr({ internalPubkey: xOnlyPub, network: NETWORK });
const walletAddr  = p2tr.address;

const mldsaSeed   = Buffer.from(readFileSync(MLDSA_FILE, 'utf8').trim(), 'hex');
const mldsaSigner = QuantumBIP32Factory.fromSeed(mldsaSeed, NETWORK, MLDSASecurityLevel.LEVEL2);

const deployerIdentity = sha256(new Uint8Array(mldsaSigner.publicKey));
const deployerAddress  = new Address(deployerIdentity, signer.publicKey);

console.log('Deployer identity:', Buffer.from(deployerIdentity).toString('hex'));
console.log('Deployer wallet  :', walletAddr);

// ── Provider ──────────────────────────────────────────────────────────────
const provider = new JSONRpcProvider({ url: RPC_URL, network: NETWORK });

// ── UTXOs ─────────────────────────────────────────────────────────────────
console.log('\nFetching UTXOs...');
const allUtxos = await provider.utxoManager.getUTXOs({
    address: walletAddr, optimize: true, filterSpentUTXOs: true, mergePendingUTXOs: true,
});
if (!allUtxos || allUtxos.length === 0) {
    console.error('No UTXOs. Fund the wallet first.');
    process.exit(1);
}
const total = allUtxos.reduce((s, u) => s + BigInt(u.value), 0n);
console.log(`Found ${allUtxos.length} UTXO(s), total: ${total} sat`);

// ── CropBobGame ABI (transferMinting only) ────────────────────────────────
const TRANSFER_MINTING_ABI = [
    {
        name:    'transferMinting',
        inputs:  [{ name: 'newGame', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type:    BitcoinAbiTypes.Function,
    },
];

const cropBobContract = getContract(
    oldGame,
    TRANSFER_MINTING_ABI,
    provider,
    NETWORK,
    deployerAddress,
);

// ── Resolve new CropBobGame as Address ────────────────────────────────────
console.log('\nResolving new CropBobGame address...');
const newGameInfo = await provider.getPublicKeyInfo(newGame, true);

// ── Simulate transferMinting ──────────────────────────────────────────────
console.log(`\nSimulating transferMinting(${newGame})...`);
const sim = await cropBobContract.transferMinting(newGameInfo);
if ('error' in sim) {
    console.error('Simulation failed:', sim.error);
    console.error('');
    console.error('If the old CropBobGame was deployed without deployerStore support,');
    console.error('run: node set-minter.mjs   (if deployer is still the BobGold minter)');
    process.exit(1);
}
console.log('Simulation successful.');

// ── Challenge + send ──────────────────────────────────────────────────────
const challenge = await provider.getChallenge();
console.log('Sending transferMinting transaction...');
const txResult = await sim.sendTransaction({
    signer, mldsaSigner,
    from:        deployerAddress,
    refundTo:    walletAddr,
    utxos:       allUtxos.slice(0, 3),
    challenge,
    feeRate:     10,
    priorityFee: 1000n,
    maximumAllowedSatToSpend: 200_000n,
    network:     NETWORK,
});

if (!txResult?.transactionId) {
    console.error('transferMinting TX FAILED — no transactionId');
    process.exit(1);
}

console.log('');
console.log('══════════════════════════════════════════════════════════════');
console.log('  transferMinting TX broadcast!');
console.log(`  TX: ${txResult.transactionId}`);
console.log('');
console.log(`  BobGold minter → ${newGame}`);
console.log('  Once confirmed, new CropBobGame is authorised to mint BGOLD.');
console.log('══════════════════════════════════════════════════════════════');
