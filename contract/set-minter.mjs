/**
 * Set BobGold minter to the CropBobGame contract address.
 *
 * Usage:
 *   node set-minter.mjs <cropBobGameAddress>
 *   -- or, if deployed-addresses.json exists --
 *   node set-minter.mjs
 *
 * Run this AFTER both BobGold and CropBobGame blocks have confirmed.
 * The deployer wallet (wallet.key / mldsa.seed) must be the current minter.
 */

import { readFileSync, existsSync }               from 'fs';
import { createNobleBackend, ECPairSigner }        from '@btc-vision/ecpair';
import { networks, payments }                      from '@btc-vision/bitcoin';
import { QuantumBIP32Factory, MLDSASecurityLevel } from '@btc-vision/bip32';
import { Address }                                 from '@btc-vision/transaction';
import { JSONRpcProvider, getContract, BitcoinAbiTypes, ABIDataTypes } from 'opnet';
import { sha256 }                                  from '@noble/hashes/sha2.js';

const NETWORK  = networks.opnetTestnet;
const RPC_URL  = 'https://testnet.opnet.org';
const KEY_FILE   = './wallet.key';
const MLDSA_FILE = './mldsa.seed';

// ── Resolve addresses ─────────────────────────────────────────────────────
let bobGoldAddress;
let cropBobAddress;

const argAddress = process.argv[2];
if (argAddress) {
    cropBobAddress = argAddress;
    // Try to read bobGold from file
    if (existsSync('./deployed-addresses.json')) {
        const saved = JSON.parse(readFileSync('./deployed-addresses.json', 'utf8'));
        bobGoldAddress = saved.bobGold;
        if (!cropBobAddress) cropBobAddress = saved.cropBobGame;
    }
    if (!bobGoldAddress) {
        console.error('Cannot determine BobGold address. Pass it as second arg or ensure deployed-addresses.json exists.');
        process.exit(1);
    }
} else if (existsSync('./deployed-addresses.json')) {
    const saved = JSON.parse(readFileSync('./deployed-addresses.json', 'utf8'));
    bobGoldAddress  = saved.bobGold;
    cropBobAddress  = saved.cropBobGame;
} else {
    console.error('Usage: node set-minter.mjs <cropBobGameAddress>');
    console.error('Or run deploy-all.mjs first (creates deployed-addresses.json).');
    process.exit(1);
}

console.log('');
console.log('BobGold    :', bobGoldAddress);
console.log('CropBobGame:', cropBobAddress);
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

// Compute deployer OPNet identity exactly as deploy-all.mjs does:
//   SHA256(full MLDSA public key) → 32-byte hash stored as minterStore.value at deployment.
// Passing the pre-hashed bytes as arg1 to Address ensures the simulation sees the
// correct Blockchain.tx.sender identity (not the raw 1312-byte key).
const deployerIdentity = sha256(new Uint8Array(mldsaSigner.publicKey));
console.log(`Deployer identity: ${Buffer.from(deployerIdentity).toString('hex')}`);
const deployerAddress = new Address(deployerIdentity, signer.publicKey);

console.log('Deployer wallet:', walletAddr);

// ── Provider ──────────────────────────────────────────────────────────────
const provider = new JSONRpcProvider({ url: RPC_URL, network: NETWORK });

// ── Fetch UTXOs ───────────────────────────────────────────────────────────
console.log('Fetching UTXOs...');
const allUtxos = await provider.utxoManager.getUTXOs({
    address: walletAddr,
    optimize: true,
    filterSpentUTXOs: true,
    mergePendingUTXOs: true,
});
if (!allUtxos || allUtxos.length === 0) {
    console.error('No UTXOs available. Fund the wallet first.');
    process.exit(1);
}
const total = allUtxos.reduce((s, u) => s + BigInt(u.value), 0n);
console.log(`Found ${allUtxos.length} UTXO(s), total: ${total} sat`);

// ── BobGold ABI (setMinter only) ──────────────────────────────────────────
const BOBGOLD_SETMINTER_ABI = [
    {
        name:    'setMinter',
        inputs:  [{ name: 'newMinter', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'success',   type: ABIDataTypes.BOOL }],
        type:    BitcoinAbiTypes.Function,
    },
];

// ── Get contract instance ─────────────────────────────────────────────────
// Use deployerAddress (SHA256 of MLDSA key) as the sender so simulation uses
// the correct OPNet identity — matching minterStore.value set at deployment time.
const bobGold = getContract(
    bobGoldAddress,
    BOBGOLD_SETMINTER_ABI,
    provider,
    NETWORK,
    deployerAddress,
);

// ── Simulate setMinter ────────────────────────────────────────────────────
console.log(`\nSimulating setMinter(${cropBobAddress})...`);

// Resolve CropBobGame as an Address object
const cropBobInfo = await provider.getPublicKeyInfo(cropBobAddress, true);

const sim = await bobGold.setMinter(cropBobInfo);
if ('error' in sim) {
    console.error('Simulation failed:', sim.error);
    process.exit(1);
}
console.log('Simulation successful.');

// ── Fetch challenge ────────────────────────────────────────────────────────
const challenge = await provider.getChallenge();

// ── Send transaction ──────────────────────────────────────────────────────
// `from` = Address built from full MLDSA key → p2wda() works + correct OPNet sender identity.
// `refundTo` = P2TR string address for change output.
console.log('Sending setMinter transaction...');
const txResult = await sim.sendTransaction({
    signer,
    mldsaSigner,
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
    console.error('setMinter TX FAILED — no transactionId returned');
    process.exit(1);
}

console.log('');
console.log('══════════════════════════════════════════════════════════════');
console.log('  setMinter TX broadcast!');
console.log(`  TX: ${txResult.transactionId}`);
console.log('');
console.log('  Once confirmed, CropBobGame is authorised to mint BGOLD.');
console.log('══════════════════════════════════════════════════════════════');
