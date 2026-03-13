/**
 * Polls until BobGold + CropBobGame are confirmed on-chain,
 * then automatically runs set-minter.mjs.
 *
 * Usage: node wait-and-set-minter.mjs
 */
import { readFileSync }    from 'fs';
import { execFileSync }    from 'child_process';
import { JSONRpcProvider } from 'opnet';
import { networks }        from '@btc-vision/bitcoin';

const NETWORK  = networks.opnetTestnet;
const RPC_URL  = 'https://testnet.opnet.org';
const POLL_MS  = 30_000;

const { bobGoldHex, cropBobGameHex } = JSON.parse(
    readFileSync('./deployed-addresses.json', 'utf8'),
);

console.log('');
console.log('Waiting for contracts to confirm on OPNet testnet...');
console.log('  BobGold     :', bobGoldHex);
console.log('  CropBobGame :', cropBobGameHex);
console.log('');

const provider = new JSONRpcProvider({ url: RPC_URL, network: NETWORK });

let attempt = 0;
while (true) {
    attempt++;
    try {
        const [bg, cb] = await Promise.all([
            provider.getCode(bobGoldHex,     true).catch(() => null),
            provider.getCode(cropBobGameHex, true).catch(() => null),
        ]);
        const bgOk = bg  && bg.length  > 0;
        const cbOk = cb  && cb.length  > 0;

        const ts = new Date().toLocaleTimeString();
        console.log(
            `[${ts}] #${attempt}  BobGold: ${bgOk ? 'CONFIRMED ✓' : 'pending…'}` +
            `  CropBobGame: ${cbOk ? 'CONFIRMED ✓' : 'pending…'}`,
        );

        if (bgOk && cbOk) {
            console.log('');
            console.log('Both contracts live! Running set-minter.mjs...');
            console.log('');
            execFileSync('node', ['set-minter.mjs'], { stdio: 'inherit' });
            break;
        }
    } catch (err) {
        console.warn('  poll error:', err.message);
    }

    await new Promise(r => setTimeout(r, POLL_MS));
}
