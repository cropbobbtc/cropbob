/**
 * CropBob OPNet Deployment Script
 * Usage: node deploy.mjs
 *
 * First run  → generates wallet.key, prints the address to fund, then exits.
 * Second run → loads wallet.key, finds UTXOs, deploys the contract.
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { randomBytes }                              from 'crypto';
import { createNobleBackend, ECPairSigner }         from '@btc-vision/ecpair';
import { networks, payments }                       from '@btc-vision/bitcoin';
import { TransactionFactory }                       from '@btc-vision/transaction';
import { QuantumBIP32Factory, MLDSASecurityLevel }  from '@btc-vision/bip32';
import { JSONRpcProvider }                          from 'opnet';

const NETWORK  = networks.opnetTestnet;
const RPC_URL  = 'https://testnet.opnet.org';
const KEY_FILE   = './wallet.key';
const MLDSA_FILE = './mldsa.seed';

const backend = createNobleBackend();

// ── Wallet: generate once, reuse on subsequent runs ──────────────────────────
let wif;
if (existsSync(KEY_FILE)) {
    wif = readFileSync(KEY_FILE, 'utf8').trim();
    console.log('Loaded existing wallet from wallet.key');
} else {
    // Generate a fresh key pair
    const keyBytes = randomBytes(32);
    // ECPairSigner needs a WIF — derive one via fromPrivateKey
    const pair = ECPairSigner.fromPrivateKey(backend, keyBytes, NETWORK);
    wif = pair.toWIF();
    writeFileSync(KEY_FILE, wif);
    console.log('Generated new wallet. Key saved to wallet.key');
}

const signer   = ECPairSigner.fromWIF(backend, wif, NETWORK);
const xOnlyPub = signer.publicKey.slice(1, 33);
const p2tr     = payments.p2tr({ internalPubkey: xOnlyPub, network: NETWORK });
const address  = p2tr.address;

console.log('');
console.log('══════════════════════════════════════════════════════');
console.log('  Deployer address:', address);
console.log('══════════════════════════════════════════════════════');
console.log('');

// ── Provider & UTXOs ─────────────────────────────────────────────────────────
const provider = new JSONRpcProvider({ url: RPC_URL, network: NETWORK });

console.log('Fetching UTXOs...');
const allUtxos = await provider.utxoManager.getUTXOs({
    address,
    optimize: true,
    filterSpentUTXOs: true,
    mergePendingUTXOs: true,
});

if (!allUtxos || allUtxos.length === 0) {
    console.log('');
    console.log('⚠️  No UTXOs found at that address.');
    console.log('');
    console.log('  Please send some testnet BTC to:');
    console.log('  ', address);
    console.log('');
    console.log('  Get free testnet coins at: https://testnet-faucet.mempool.co');
    console.log('  or https://bitcoinfaucet.uo1.net/');
    console.log('');
    console.log('  Then run this script again: node deploy.mjs');
    process.exit(0);
}

const total = allUtxos.reduce((s, u) => s + BigInt(u.value), 0n);
console.log(`Found ${allUtxos.length} UTXO(s), total: ${total} sat`);

const utxos = [...allUtxos]
    .sort((a, b) => Number(BigInt(b.value) - BigInt(a.value)))
    .slice(0, 5);

// ── ML-DSA quantum signer (deterministic — saved to mldsa.seed) ───────────────
console.log('Loading/generating ML-DSA (quantum) signer...');
let mldsaSeed;
if (existsSync(MLDSA_FILE)) {
    mldsaSeed = Buffer.from(readFileSync(MLDSA_FILE, 'utf8').trim(), 'hex');
    console.log('Loaded existing MLDSA seed from mldsa.seed');
} else {
    mldsaSeed = randomBytes(64);
    writeFileSync(MLDSA_FILE, mldsaSeed.toString('hex'));
    console.log('Generated new MLDSA seed, saved to mldsa.seed');
}
const mldsaSigner = QuantumBIP32Factory.fromSeed(mldsaSeed, NETWORK, MLDSASecurityLevel.LEVEL2);
console.log(`MLDSA public key length: ${mldsaSigner.publicKey.length} bytes`);

// ── Challenge ────────────────────────────────────────────────────────────────
console.log('Fetching challenge from OPNet node...');
const challenge = await provider.getChallenge();

// ── WASM ─────────────────────────────────────────────────────────────────────
console.log('Loading WASM bytecode...');
const wasmBytes = new Uint8Array(readFileSync('./build/CropBobGame.wasm'));
console.log(`WASM: ${wasmBytes.length} bytes`);

// ── Deploy ───────────────────────────────────────────────────────────────────
console.log('\nBuilding deployment transactions (this takes ~30s)...');
const factory = new TransactionFactory();
const result  = await factory.signDeployment({
    signer,
    mldsaSigner,
    network:     NETWORK,
    bytecode:    wasmBytes,
    calldata:    new Uint8Array(0),
    utxos,
    from:        address,
    challenge,
    feeRate:     10,
    priorityFee: 1000n,
    gasSatFee:   10_000n,
    // Link the ML-DSA public key to this deployer address so OPNet can verify identity
    linkMLDSAPublicKeyToAddress: true,
    revealMLDSAPublicKey:        true,
});

const [fundingHex, deployHex] = result.transaction;
const contractAddress          = result.contractAddress;

console.log(`\nExpected contract address: ${contractAddress}`);

// ── Broadcast ────────────────────────────────────────────────────────────────
console.log('\nBroadcasting funding transaction...');
const fundResult = await provider.sendRawTransaction(fundingHex, false);
if (!fundResult.success) {
    console.error('Funding TX FAILED:', fundResult.error);
    process.exit(1);
}
console.log('Funding TX:', fundResult.result);

console.log('Waiting 5 seconds before deploy tx...');
await new Promise(r => setTimeout(r, 5000));

console.log('Broadcasting deploy transaction...');
const deployResult = await provider.sendRawTransaction(deployHex, false);
if (!deployResult.success) {
    console.error('Deploy TX FAILED:', deployResult.error);
    process.exit(1);
}

console.log('Deploy TX:', deployResult.result);

// ── Summary ───────────────────────────────────────────────────────────────────
console.log('\n══════════════════════════════════════════════════════');
console.log('  CONTRACT DEPLOYED SUCCESSFULLY');
console.log('══════════════════════════════════════════════════════');
console.log(`  Contract : ${contractAddress}`);
console.log(`  Fund TX  : ${fundResult.result}`);
console.log(`  Deploy TX: ${deployResult.result}`);
console.log('══════════════════════════════════════════════════════\n');

// ── Auto-update frontend ──────────────────────────────────────────────────────
const contractFile = '../frontend/src/cropBobContract.ts';
try {
    let src = readFileSync(contractFile, 'utf8');
    src = src.replace(
        /export const CROP_BOB_CONTRACT_ADDRESS =\s*\n?\s*'[^']*'/,
        `export const CROP_BOB_CONTRACT_ADDRESS =\n    '${contractAddress}'`
    );
    writeFileSync(contractFile, src);
    console.log('✓ cropBobContract.ts updated with the new contract address.');
} catch {
    console.log('⚠ Could not auto-update frontend. Manually set CROP_BOB_CONTRACT_ADDRESS to:');
    console.log(' ', contractAddress);
}
