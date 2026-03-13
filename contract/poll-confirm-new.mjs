import { JSONRpcProvider } from 'opnet';
import { networks } from '@btc-vision/bitcoin';

const provider = new JSONRpcProvider({ url: 'https://testnet.opnet.org', network: networks.opnetTestnet });
const BOBGOLD = 'opt1sqzspygfpza5rx8h8xnc40t58eq8y52eqz58lxp62';
const CROPBOB = 'opt1sqzuxr6ujsunj0myjajcw8yjqsaxdj4zwugm6gvum';

async function poll() {
  const [bg, cb] = await Promise.all([
    provider.getCode(BOBGOLD).catch(() => null),
    provider.getCode(CROPBOB).catch(() => null),
  ]);
  const bgOk = bg && bg !== '0x';
  const cbOk = cb && cb !== '0x';
  console.log(new Date().toISOString(), '| BobGold:', bgOk ? 'CONFIRMED' : 'pending', '| CropBobGame:', cbOk ? 'CONFIRMED' : 'pending');
  if (bgOk && cbOk) { console.log('Both confirmed! Run: node set-minter.mjs'); process.exit(0); }
  else setTimeout(poll, 30000);
}
poll();
