// Ověření: pravidlo webu (TS) nad skutečným snímkem DB 2. 12. 2026 + seznamy výplat zdroje proti pravdě z burzy.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const W = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const require = createRequire(W + '/scripts/x.mjs');
const jiti = require('jiti')(W + '/scripts/x.mjs', { alias: { '@': W + '/src' }, interopDefault: true });
const { vynosTridNesedi } = jiti(W + '/src/lib/tridyFondu.ts');
const { dividendaPoTerminu, chybejiciDividendy } = await import(W + '/scripts/kontrola-dividend.mjs');
const D = new URL('./data/', import.meta.url).pathname;
const fondy = JSON.parse(readFileSync(D + 'fondy.json'));
const vyber = new Map(JSON.parse(readFileSync(D + 'vyber.json')).map((f) => [f.isin, f]));
const chybi = new Map(JSON.parse(readFileSync(D + 'chybi_ted.json')).filter((x) => x[0] > 3).map((x) => [x[1], x]));
const hist = new Map([...vyber.keys()].map((i) => [i, JSON.parse(readFileSync(`${D}zdroj/${i}.json`)).dividendy.map(([date, amount]) => ({ date, amount }))]));
const radky = fondy.map((f) => (hist.has(f.isin) ? { ...f, dividend_history: hist.get(f.isin) } : f));
const bez = vynosTridNesedi(fondy), s = vynosTridNesedi(radky);
console.log('bez seznamů: skryto', bez.size, '| se seznamy 272 tříd: skryto', s.size, '| kalendářem', [...s.values()].filter((z) => z.kalendar).length, '| dividenda(schod)', [...s.values()].filter((z) => z.dividenda).length);
for (const [i, z] of bez) if (!s.has(i)) console.log('  ZMIZEL ze skrytých:', i);
const kal = [...s].filter(([, z]) => z.kalendar).map(([i]) => i);
const bezDv = chybejiciDividendy(fondy).bezDvojcete;
let tp = 0, fp = [], fn = [];
for (const i of kal) (chybi.has(i) && chybi.get(i)[5] <= String(vyber.get(i).returns_as_of).slice(0, 10) ? tp++ : fp.push(i));
for (const [i, x] of chybi) if (vyber.get(i)?.returns_as_of && x[5] <= String(vyber.get(i).returns_as_of).slice(0, 10) && !s.has(i)) fn.push(i);
console.log('kalendář webu: správně', tp, '| bez potvrzení burzou', fp.map((i) => `${i} ${vyber.get(i).primary_ticker}`), '| burza chybí a web NEskrývá', fn.map((i) => `${i} ${vyber.get(i).primary_ticker} ${bezDv.has(i) ? 'bez dvojčete' : 's dvojčetem'}`));
// nezávislá kontrola nad týmiž daty
const kontrola = [...vyber.values()].filter((f) => f.returns_as_of && dividendaPoTerminu(hist.get(f.isin), f.distribution_frequency, String(f.returns_as_of).slice(0, 10)));
console.log('kontrola hlásí', kontrola.length, '| z toho web neskrývá:', kontrola.filter((f) => !s.has(f.isin)).map((f) => `${f.isin} ${f.primary_ticker} ${f.bezDvojcete ? 'bez' : 's dvojčetem'}`));
const ius = fondy.find((f) => f.isin === 'IE00B1FZS798'); console.log('IUSM DB:', ius.return_1m, ius.return_3m, ius.return_6m, ius.return_1y, ius.name);
