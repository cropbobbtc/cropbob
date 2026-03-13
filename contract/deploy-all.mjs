/**
 * CropBob Full Deployment Script
 *
 * Usage:
 *   node deploy-all.mjs           # Deploy BobGold + CropBobGame (first time)
 *   node deploy-all.mjs --force   # Force redeploy BobGold even if one exists
 *
 * By default, if deployed-addresses.json already has a live BobGold contract,
 * this script REUSES it — only deploying a new CropBobGame.
 * This preserves all player BGOLD balances across game updates.
 *
 * After both blocks confirm: node set-minter.mjs
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { execSync }                                  from 'child_process';
import { createNobleBackend, ECPairSigner }          from '@btc-vision/ecpair';
import { networks, payments }                        from '@btc-vision/bitcoin';
import { Address, TransactionFactory }               from '@btc-vision/transaction';
import { QuantumBIP32Factory, MLDSASecurityLevel }   from '@btc-vision/bip32';
import { JSONRpcProvider }                           from 'opnet';
import { sha256 }                                    from '@noble/hashes/sha2.js';

const NETWORK  = networks.opnetTestnet;
const RPC_URL  = 'https://testnet.opnet.org';
const KEY_FILE   = './wallet.key';
const MLDSA_FILE = './mldsa.seed';
const FORCE_REDEPLOY_BOBGOLD = process.argv.includes('--force');

const backend = createNobleBackend();

// ── Wallet ────────────────────────────────────────────────────────────────
const wif      = readFileSync(KEY_FILE, 'utf8').trim();
const signer   = ECPairSigner.fromWIF(backend, wif, NETWORK);
const xOnlyPub = signer.publicKey.slice(1, 33);
const p2tr     = payments.p2tr({ internalPubkey: xOnlyPub, network: NETWORK });
const address  = p2tr.address;

console.log('');
console.log('══════════════════════════════════════════════════════');
console.log('  Deployer address:', address);
console.log('══════════════════════════════════════════════════════');
console.log('');

// ── ML-DSA ────────────────────────────────────────────────────────────────
const mldsaSeed   = Buffer.from(readFileSync(MLDSA_FILE, 'utf8').trim(), 'hex');
const mldsaSigner = QuantumBIP32Factory.fromSeed(mldsaSeed, NETWORK, MLDSASecurityLevel.LEVEL2);
console.log(`MLDSA key: ${mldsaSigner.publicKey.length} bytes`);

// ── Deployer OPNet identity (SHA256 of MLDSA key) ─────────────────────────
const deployerIdentity = sha256(new Uint8Array(mldsaSigner.publicKey));
console.log(`Deployer identity: ${Buffer.from(deployerIdentity).toString('hex')}`);

// ── Provider ──────────────────────────────────────────────────────────────
const provider = new JSONRpcProvider({ url: RPC_URL, network: NETWORK });

// ── Helper: fetch UTXOs (exits if none found) ─────────────────────────────
async function getUtxos(label) {
    console.log(`Fetching UTXOs for ${label}...`);
    const all = await provider.utxoManager.getUTXOs({
        address,
        optimize: true,
        filterSpentUTXOs: true,
        mergePendingUTXOs: true,
    });
    if (!all || all.length === 0) {
        console.log('');
        console.log('⚠️  No UTXOs found. Send testnet BTC to:', address);
        console.log('   Faucet: https://signet.bc-2.jp/');
        process.exit(0);
    }
    const total = all.reduce((s, u) => s + BigInt(u.value), 0n);
    console.log(`Found ${all.length} UTXO(s), total: ${total} sat`);
    return [...all].sort((a, b) => Number(BigInt(b.value) - BigInt(a.value))).slice(0, 5);
}

// ── Check if existing BobGold is live ─────────────────────────────────────
async function checkExistingBobGold() {
    if (FORCE_REDEPLOY_BOBGOLD) {
        console.log('--force flag: redeploying BobGold.');
        return null;
    }
    if (!existsSync('./deployed-addresses.json')) return null;
    const saved = JSON.parse(readFileSync('./deployed-addresses.json', 'utf8'));
    if (!saved.bobGold || !saved.bobGoldHex) return null;
    try {
        const code = await provider.getCode(saved.bobGold);
        if (code && code !== '0x' && code.length > 4) {
            console.log(`✓ Existing BobGold is live: ${saved.bobGold}`);
            console.log('  Reusing it — player BGOLD balances are preserved.');
            console.log('  (Run with --force to redeploy BobGold anyway)');
            return { address: saved.bobGold, hex: saved.bobGoldHex };
        }
    } catch { /* not live */ }
    return null;
}

const factory = new TransactionFactory();

// ═══════════════════════════════════════════════════════════════════════════
// Check for existing BobGold
// ═══════════════════════════════════════════════════════════════════════════
const existingBobGold = await checkExistingBobGold();

let bobGoldAddress, bobGoldHex;

if (existingBobGold) {
    // ── Reuse existing BobGold ─────────────────────────────────────────────
    bobGoldAddress = existingBobGold.address;
    bobGoldHex     = existingBobGold.hex;
    console.log('\n[1-5/8] Skipping BobGold deployment (reusing existing).\n');
} else {
    // ═════════════════════════════════════════════════════════════════════════
    // STEP 1 — Build BobGold WASM
    // ═════════════════════════════════════════════════════════════════════════
    console.log('\n[1/8] Building BobGold WASM...');
    execSync('npx asc --config asconfig-bobgold.json --target bob-gold', {
        stdio: 'inherit',
        cwd: process.cwd(),
    });
    const bobGoldWasm = new Uint8Array(readFileSync('./build/BobGold.wasm'));
    console.log(`BobGold WASM: ${bobGoldWasm.length} bytes`);

    // ═════════════════════════════════════════════════════════════════════════
    // STEP 2 — Pre-compute BobGold contract address
    // ═════════════════════════════════════════════════════════════════════════
    console.log('\n[2/8] Pre-computing BobGold contract address (~30s)...');
    const utxosBG    = await getUtxos('BobGold');
    const challenge1 = await provider.getChallenge();
    const bgResult   = await factory.signDeployment({
        signer,
        mldsaSigner,
        network:     NETWORK,
        bytecode:    bobGoldWasm,
        calldata:    deployerIdentity,
        utxos:       utxosBG,
        from:        address,
        challenge:   challenge1,
        feeRate:     30,
        priorityFee: 5000n,
        gasSatFee:   50_000n,
        linkMLDSAPublicKeyToAddress: true,
        revealMLDSAPublicKey:        true,
    });
    bobGoldAddress = bgResult.contractAddress;
    bobGoldHex     = bgResult.contractPubKey.startsWith('0x')
        ? bgResult.contractPubKey.slice(2)
        : bgResult.contractPubKey;
    console.log(`✓ BobGold address: ${bobGoldAddress}`);

    // ═════════════════════════════════════════════════════════════════════════
    // STEP 3 — Patch BOBGOLD_ADDRESS in CropBobGame.ts
    // ═════════════════════════════════════════════════════════════════════════
    console.log('\n[3/8] Patching BOBGOLD_ADDRESS in CropBobGame.ts...');
    const cgPath = './src/CropBobGame.ts';
    let   cgSrc  = readFileSync(cgPath, 'utf8');
    cgSrc = cgSrc.replace(
        /const BOBGOLD_ADDRESS: string = '[^']*'/,
        `const BOBGOLD_ADDRESS: string = '${bobGoldHex}'`,
    );
    writeFileSync(cgPath, cgSrc);
    console.log(`✓ BOBGOLD_ADDRESS (32-byte hex) = ${bobGoldHex}`);

    // ═════════════════════════════════════════════════════════════════════════
    // STEP 4 — Build CropBobGame WASM
    // ═════════════════════════════════════════════════════════════════════════
    console.log('\n[4/8] Building CropBobGame WASM...');
    execSync('npm run build', { stdio: 'inherit', cwd: process.cwd() });
    const cropBobWasm2 = readFileSync('./build/CropBobGame.wasm');
    console.log(`CropBobGame WASM: ${cropBobWasm2.length} bytes`);

    // ═════════════════════════════════════════════════════════════════════════
    // STEP 5 — Broadcast BobGold
    // ═════════════════════════════════════════════════════════════════════════
    console.log('\n[5/8] Broadcasting BobGold...');
    const [bgFundHex, bgDeployHex] = bgResult.transaction;

    const bgFundRes = await provider.sendRawTransaction(bgFundHex, false);
    if (!bgFundRes.success) { console.error('BobGold funding TX FAILED:', bgFundRes.error); process.exit(1); }
    console.log('✓ BobGold funding TX:', bgFundRes.result);

    console.log('Waiting 5s before deploy tx...');
    await new Promise(r => setTimeout(r, 5_000));

    const bgDeployRes = await provider.sendRawTransaction(bgDeployHex, false);
    if (!bgDeployRes.success) { console.error('BobGold deploy TX FAILED:', bgDeployRes.error); process.exit(1); }
    console.log('✓ BobGold deploy TX:', bgDeployRes.result);
}

// ═══════════════════════════════════════════════════════════════════════════
// STEP 6 — Patch BOBGOLD_ADDRESS in CropBobGame.ts (if reusing existing)
// ═══════════════════════════════════════════════════════════════════════════
if (existingBobGold) {
    console.log('[3/8] Patching BOBGOLD_ADDRESS in CropBobGame.ts (reuse)...');
    const cgPath = './src/CropBobGame.ts';
    let   cgSrc  = readFileSync(cgPath, 'utf8');
    cgSrc = cgSrc.replace(
        /const BOBGOLD_ADDRESS: string = '[^']*'/,
        `const BOBGOLD_ADDRESS: string = '${bobGoldHex}'`,
    );
    writeFileSync(cgPath, cgSrc);
    console.log(`✓ BOBGOLD_ADDRESS = ${bobGoldHex}`);

    console.log('[4/8] Building CropBobGame WASM...');
    execSync('npm run build', { stdio: 'inherit', cwd: process.cwd() });
    const w = readFileSync('./build/CropBobGame.wasm');
    console.log(`CropBobGame WASM: ${w.length} bytes`);
}

// ═══════════════════════════════════════════════════════════════════════════
// STEP 6 (or 6) — Wait for change UTXOs, sign + broadcast CropBobGame
// ═══════════════════════════════════════════════════════════════════════════
const cropBobWasm = new Uint8Array(readFileSync('./build/CropBobGame.wasm'));

if (!existingBobGold) {
    console.log('\n[6/8] Waiting 20s for change UTXOs to propagate...');
    await new Promise(r => setTimeout(r, 20_000));
}

const utxosCB    = await getUtxos('CropBobGame');
const challenge2 = await provider.getChallenge();
console.log('\nPre-computing CropBobGame contract address (~30s)...');
const cbResult   = await factory.signDeployment({
    signer,
    mldsaSigner,
    network:     NETWORK,
    bytecode:    cropBobWasm,
    calldata:    deployerIdentity,
    utxos:       utxosCB,
    from:        address,
    challenge:   challenge2,
    feeRate:     30,
    priorityFee: 5000n,
    gasSatFee:   50_000n,
    linkMLDSAPublicKeyToAddress: true,
    revealMLDSAPublicKey:        true,
});
const cropBobAddress = cbResult.contractAddress;
console.log(`✓ CropBobGame address: ${cropBobAddress}`);

// ═══════════════════════════════════════════════════════════════════════════
// STEP 7 — Broadcast CropBobGame
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n[7/8] Broadcasting CropBobGame...');
const [cbFundHex, cbDeployHex] = cbResult.transaction;

const cbFundRes = await provider.sendRawTransaction(cbFundHex, false);
if (!cbFundRes.success) { console.error('CropBobGame funding TX FAILED:', cbFundRes.error); process.exit(1); }
console.log('✓ CropBobGame funding TX:', cbFundRes.result);

console.log('Waiting 5s before deploy tx...');
await new Promise(r => setTimeout(r, 5_000));

const cbDeployRes = await provider.sendRawTransaction(cbDeployHex, false);
if (!cbDeployRes.success) { console.error('CropBobGame deploy TX FAILED:', cbDeployRes.error); process.exit(1); }
console.log('✓ CropBobGame deploy TX:', cbDeployRes.result);

// ═══════════════════════════════════════════════════════════════════════════
// STEP 8 — Patch frontend addresses
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n[8/8] Patching frontend cropBobContract.ts...');
const frontendPath = '../frontend/src/cropBobContract.ts';
try {
    let src = readFileSync(frontendPath, 'utf8');
    src = src.replace(
        /export const CROP_BOB_CONTRACT_ADDRESS =\s*\n?\s*'[^']*'/,
        `export const CROP_BOB_CONTRACT_ADDRESS =\n    '${cropBobAddress}'`,
    );
    src = src.replace(
        /export const BOBGOLD_CONTRACT_ADDRESS\s*=\s*'[^']*'/,
        `export const BOBGOLD_CONTRACT_ADDRESS = '${bobGoldAddress}'`,
    );
    writeFileSync(frontendPath, src);
    console.log('✓ cropBobContract.ts updated');
} catch (e) {
    console.warn('Could not auto-patch frontend:', e.message);
    console.log('Manually update cropBobContract.ts:');
    console.log('  CROP_BOB_CONTRACT_ADDRESS =', cropBobAddress);
    console.log('  BOBGOLD_CONTRACT_ADDRESS  =', bobGoldAddress);
}

// ── Save addresses for set-minter.mjs ────────────────────────────────────
const cropBobHex = cbResult.contractPubKey.startsWith('0x')
    ? cbResult.contractPubKey.slice(2)
    : cbResult.contractPubKey;

// Also patch CROP_BOB_CONTRACT_HEX (needed for increaseAllowance spender identity)
try {
    let src2 = readFileSync(frontendPath, 'utf8');
    src2 = src2.replace(
        /export const CROP_BOB_CONTRACT_HEX =\s*\n?\s*'[^']*'/,
        `export const CROP_BOB_CONTRACT_HEX =\n    '${cropBobHex}'`,
    );
    writeFileSync(frontendPath, src2);
    console.log('✓ CROP_BOB_CONTRACT_HEX updated to', cropBobHex);
} catch (e) {
    console.warn('Could not patch CROP_BOB_CONTRACT_HEX:', e.message);
    console.log('Manually set CROP_BOB_CONTRACT_HEX =', cropBobHex);
}

writeFileSync('./deployed-addresses.json', JSON.stringify({
    bobGold:        bobGoldAddress,
    bobGoldHex:     bobGoldHex,
    cropBobGame:    cropBobAddress,
    cropBobGameHex: cropBobHex,
}, null, 2));

// ── Summary ───────────────────────────────────────────────────────────────
const reused = existingBobGold ? ' (EXISTING — balances preserved!)' : ' (NEW)';
console.log('');
console.log('══════════════════════════════════════════════════════════════');
console.log('  ALL TRANSACTIONS BROADCAST SUCCESSFULLY');
console.log('══════════════════════════════════════════════════════════════');
console.log(`  BobGold      : ${bobGoldAddress}${reused}`);
console.log(`  CropBobGame  : ${cropBobAddress} (NEW)`);
console.log('');
console.log('  Funding TXs will confirm in the next Bitcoin block (~10 min).');
console.log('  Deploy TXs will confirm in the block after that.');
console.log('');
console.log('  NEXT STEP — after BOTH contracts are confirmed:');
console.log('  node set-minter.mjs');
console.log('══════════════════════════════════════════════════════════════');
