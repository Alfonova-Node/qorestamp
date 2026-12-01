import { mnemonicToAccount } from 'viem/accounts';
import { readFileSync } from 'fs';

const seed = readFileSync('/root/.secrets/qorex_seed.txt', 'utf8').trim();
const words = seed.split(/\s+/);
console.log('words:', words.length);

const paths = [
  "m/44'/60'/0'/0/0",
  "m/44'/60'/0'/0/1",
  "m/44'/60'/0/0/0",
  "m/44'/118'/0'/0/0",
  "m/44'/118'/0'/0/1",
];
for (const p of paths) {
  try {
    const acct = mnemonicToAccount(words.join(' '), { path: p });
    const pk = acct.getHdKey().privateKey;
    const hex = '0x' + Buffer.from(pk).toString('hex');
    const addr = acct.address;
    console.log(p, '|', addr, '|', hex);
  } catch (e) {
    console.log(p, 'ERR', e.message.slice(0, 80));
  }
}
console.log('target Account1 EVM twin: 0xfdb5170783a2b4cfd87e2b35b8ce9a44db43bf82');
