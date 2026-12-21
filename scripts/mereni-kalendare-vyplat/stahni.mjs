// Měření spolehlivosti kalendáře výplat: stáhne holá data (DB, seznam výplat zdroje, burza Yahoo) do ./data.
// Jednorázové; vše se ukládá na disk, opakované spuštění nic nestahuje znovu.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { chybejiciDividendy } from '../kontrola-dividend.mjs';

const DIR = new URL('./data/', import.meta.url).pathname;
mkdirSync(DIR + 'zdroj', { recursive: true }); mkdirSync(DIR + 'yahoo', { recursive: true });
const KEY = readFileSync(new URL('../../src/lib/supabase-config.ts', import.meta.url), 'utf8').match(/SUPABASE_PUBLISHABLE_KEY = '([^']+)'/)[1];
const UA = { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; etfpruvodce.cz kontrola dat)', Accept: 'application/json' } };
const spi = (ms) => new Promise((r) => setTimeout(r, ms));
const BURZY = Array.from({ length: 10 }, (_, i) => [`exchange_${i + 1}_name`, `exchange_${i + 1}_ticker`, `exchange_${i + 1}_currency`]).flat();

let fondy;
if (existsSync(DIR + 'fondy.json')) fondy = JSON.parse(readFileSync(DIR + 'fondy.json', 'utf8'));
else {
  fondy = [];
  for (let od = 0; ; od += 1000) {
    const r = await fetch(`https://nbhwnatadyubiuadfakx.supabase.co/rest/v1/etf_funds?select=isin,name,fund_provider,primary_ticker,distribution_policy,distribution_frequency,is_leveraged,returns_as_of,scraping_date,fund_size_numeric,fund_currency,category,investment_focus,index_name,return_1m,return_3m,return_6m,return_1y,dividends_12m_numeric,current_dividend_yield_numeric,${BURZY.join(',')}&scraping_date=gte.${new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)}&order=isin`,
      { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${od}-${od + 999}` } }).then((x) => x.json());
    if (!Array.isArray(r)) throw new Error('DB: ' + JSON.stringify(r).slice(0, 200));
    fondy.push(...r);
    if (r.length < 1000) break;
  }
  writeFileSync(DIR + 'fondy.json', JSON.stringify(fondy));
}
const v = chybejiciDividendy(fondy);
const dist = fondy.filter((f) => /distrib/i.test(f.distribution_policy ?? '')).sort((a, b) => (b.fund_size_numeric ?? 0) - (a.fund_size_numeric ?? 0));
console.log(`fondů ${fondy.length}, distribučních ${dist.length}, bez dvojčete ${v.bezDvojcete.size}`);
const vyber = new Map();
for (const f of dist.slice(0, 150)) vyber.set(f.isin, f);
for (const f of dist.filter((x) => v.bezDvojcete.has(x.isin)).slice(0, 200)) vyber.set(f.isin, f);
console.log(`výběr ${vyber.size} (z toho bez dvojčete ${[...vyber.keys()].filter((i) => v.bezDvojcete.has(i)).length})`);
writeFileSync(DIR + 'vyber.json', JSON.stringify([...vyber.values()].map((f) => ({ ...f, bezDvojcete: v.bezDvojcete.has(f.isin) }))));

const SUF = { XETRA: '.DE', 'Borsa Italiana': '.MI', 'Euronext Paris': '.PA', 'Euronext Amsterdam': '.AS', 'SIX Swiss Exchange': '.SW', 'London Stock Exchange': '.L', 'Stuttgart Stock Exchange': '.SG' };
const burzyFondu = (f) => { const out = []; for (let i = 1; i <= 10; i++) { const n = f[`exchange_${i}_name`], t = f[`exchange_${i}_ticker`]; if (SUF[n] && t && t !== '-') out.push(t + SUF[n]); } return [...new Set(out)]; };

let n = 0;
for (const f of vyber.values()) {
  n++;
  const cz = `${DIR}zdroj/${f.isin}.json`;
  if (!existsSync(cz)) {
    try {
      const j = await fetch(`https://www.justetf.com/api/etfs/${f.isin}/performance-chart?locale=en&currency=EUR&valuesType=MARKET_VALUE&reduceData=false&includeDividends=false&features=DIVIDENDS&dateFrom=2023-06-01&dateTo=2026-12-03`, UA).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
      writeFileSync(cz, JSON.stringify({ dividendy: (j.features?.DIVIDENDS ?? []).map((d) => [d.date, d.value?.raw]), rada: (j.series ?? []).map((p) => [p.date, p.value?.raw]) }));
    } catch (e) { console.log(`zdroj ${f.isin}: ${e.message}`); }
    await spi(900 + Math.random() * 600);
  }
  const cy = `${DIR}yahoo/${f.isin}.json`;
  if (!existsSync(cy)) {
    let ok = null;
    for (const s of burzyFondu(f)) {
      const j = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=5y&interval=1d&events=div`, UA).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const res = j?.chart?.result?.[0];
      await spi(250);
      if (!res?.timestamp || res.timestamp.length < 200) continue;
      const off = res.meta.gmtoffset ?? 0, q = res.indicators.quote[0];
      const rada = res.timestamp.map((t, i) => [new Date((t + off) * 1000).toISOString().slice(0, 10), q.close[i], q.volume?.[i]]).filter((p) => p[1] > 0);
      const dividendy = Object.values(res.events?.dividends ?? {}).map((d) => [new Date((d.date + off) * 1000).toISOString().slice(0, 10), d.amount]).sort();
      // První listing s událostmi výplat; listing bez nich si jen zapamatuj (Yahoo u části burz výplaty nevede).
      if (dividendy.length) { ok = { sym: s, mena: res.meta.currency, rada, dividendy }; break; }
      ok ??= { sym: s, mena: res.meta.currency, rada, dividendy };
    }
    writeFileSync(cy, JSON.stringify(ok));
  }
  if (n % 25 === 0) console.log(`${n}/${vyber.size}`);
}
console.log('hotovo');
