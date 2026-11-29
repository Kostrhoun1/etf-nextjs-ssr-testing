#!/usr/bin/env node
/**
 * DENNÍ HLÁŠENÍ „NÁBĚH V GOOGLU“ (28. 11. 2026, majitel: „sleduj to denně a posílej mi hlášení“).
 *
 * Proč: do 24. 11. 2026 ukazoval Google ve vyhledávání jen hlavní stránku (1–3 adresy, 10–60 zobrazení a 0–2 kliknutí
 * denně). 25. 11. znovu prošel dávku stránek a zaindexoval je: 49 → 75 → 85 adres se zobrazením, ~1 000 zobrazení
 * a 27–35 kliknutí denně. Příčina neznámá, trvalost neověřená → sledovat denně.
 *
 * Co skript dělá (jen ČTE, nic nemění):
 *  1. Search Console po dnech: adresy se zobrazením, zobrazení, kliknutí, průměrná pozice, rozpad podle typu stránky.
 *  2. Google Analytics: návštěvy z vyhledávání Google z Česka po dnech (nezávislé potvrzení, že jde o lidi).
 *  3. Dotaz na stav indexace pevné sady adres (URL Inspection API) + co se od minulého běhu změnilo.
 *  4. Nejčastější dotazy a stránky za poslední 3 dny.
 * Snímek stavu indexace se ukládá do .secrets/google-nabeh-history.json (mimo git) kvůli porovnání s minulým během.
 *
 * Čísla za dnešek a včerejšek Search Console ještě doplňuje (označeno „neúplné“).
 * SPUŠTĚNÍ: node scripts/google-nabeh.mjs      (klíč .secrets/gsc-service-account.json, jako ceo-analytics.mjs)
 *           node scripts/google-nabeh.mjs --mapa   TÝDENNÍ: zeptá se Googlu na KAŽDOU adresu z mapy webu (461 adres,
 *           ~10 min, 4 dotazy souběžně; denní limit API je 2 000) a vypíše, kolik jich má v indexu podle typu stránky.
 *           První měření 29. 11. 2026: 165 z 461 (žebříčky 44/48, články a nástroje 31/46, detaily fondů 69/339).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createSign } from 'node:crypto';

const KEY = '.secrets/gsc-service-account.json';
const HIST = '.secrets/google-nabeh-history.json';
const SITE = 'sc-domain:etfpruvodce.cz';
const WEB = 'https://etfpruvodce.cz';
const GA4 = '493400123';
// Pevná sada pro dotaz na indexaci: hlavní typy stránek. První měření 28. 11. 2026: 11 indexováno, 4 neindexováno, 1 neznámá.
const ADRESY = [
  '/', '/nejlepsi-etf/nejlepsi-zlato-etf', '/nejlepsi-etf/nejlepsi-dividendove-etf', '/nejlepsi-etf/nejlepsi-akciove-etf',
  '/jaky-sp500-etf', '/pruvodce', '/dane-z-etf', '/recenze/fio', '/srovnani', '/backtest', '/kde-koupit',
  '/etf/IE000VAHT5T0', '/etf/IE00B5BMR087', '/srovnani/vwce-vs-cspx', '/fire-kalkulacka', '/zebricky',
];

if (!existsSync(KEY)) { console.error(`Chybí klíč ${KEY}`); process.exit(1); }
const key = JSON.parse(readFileSync(KEY, 'utf8'));
const b64 = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function token(scope) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const c = b64(JSON.stringify({ iss: key.client_email, scope, aud: 'https://oauth2.googleapis.com/token', exp: now + 3600, iat: now }));
  const s = createSign('RSA-SHA256'); s.update(`${h}.${c}`);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${h}.${c}.${b64(s.sign(key.private_key))}` });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token (${scope}): ${JSON.stringify(j).slice(0, 200)}`);
  return j.access_token;
}
const post = async (url, tok, body) => (await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const den = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const cz = (iso) => `${Number(iso.slice(8, 10))}. ${Number(iso.slice(5, 7))}.`;
const typ = (url) => {
  if (url.startsWith('http://www.')) return 'stará adresa http://www';
  const u = url.replace(WEB, '') || '/';
  if (u === '/') return 'hlavní stránka';
  if (u.startsWith('/etf/')) return 'detail fondu';
  if (u.startsWith('/nejlepsi-etf')) return 'žebříček';
  if (/^\/srovnani\/.+-vs-/.test(u)) return 'srovnání dvojice';
  if (u.startsWith('/recenze')) return 'recenze brokera';
  return 'článek / nástroj';
};

const chyby = [];
const dnes = den(0);

// ── TÝDENNÍ REŽIM --mapa: stav indexace všech adres z mapy webu ──
if (process.argv.includes('--mapa')) {
  const tok = await token('https://www.googleapis.com/auth/webmasters.readonly');
  const xml = await (await fetch(`${WEB}/sitemap.xml`)).text();
  // MAPA_LIMIT=N jen pro rychlou zkoušku skriptu (prvních N adres); výsledek se pak do historie NEukládá.
  const limit = Number(process.env.MAPA_LIMIT) || 0;
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, limit || undefined);
  const vysl = {}; let i = 0;
  const pracuj = async () => {
    while (i < urls.length) {
      const u = urls[i++];
      for (let pokus = 0; pokus < 3; pokus++) {
        try {
          const r = await post('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', tok, { inspectionUrl: u, siteUrl: SITE, languageCode: 'cs' });
          const x = r.inspectionResult?.indexStatusResult;
          if (x) { vysl[u] = { ok: x.verdict === 'PASS', text: x.coverageState, prosel: String(x.lastCrawlTime || '').slice(0, 10) }; break; }
          if (r.error?.code === 429) { await new Promise((z) => setTimeout(z, 5000)); continue; }
          vysl[u] = { ok: false, text: 'nezjištěno', prosel: '' }; break;
        } catch { if (pokus === 2) vysl[u] = { ok: false, text: 'nezjištěno', prosel: '' }; }
      }
    }
  };
  await Promise.all([pracuj(), pracuj(), pracuj(), pracuj()]);
  const T = {};
  for (const [u, x] of Object.entries(vysl)) { const t = (T[typ(u)] ??= { celkem: 0, ok: 0, stavy: {} }); t.celkem++; if (x.ok) t.ok++; else t.stavy[x.text] = (t.stavy[x.text] || 0) + 1; }
  const ok = Object.values(vysl).filter((x) => x.ok).length;
  let hist = []; try { if (existsSync(HIST)) hist = JSON.parse(readFileSync(HIST, 'utf8')); } catch { hist = []; }
  const minulaMapa = [...hist].reverse().find((h) => h.mapa && h.den !== dnes)?.mapa;
  const z = hist.find((h) => h.den === dnes) ?? { den: dnes };
  z.mapa = { ok, celkem: urls.length, typy: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, [v.ok, v.celkem]])) };
  if (!limit) { try { writeFileSync(HIST, JSON.stringify([...hist.filter((h) => h.den !== dnes), z].slice(-120))); } catch { /* jen výpis */ } }
  console.log(`STAV INDEXACE CELÉ MAPY WEBU – ${cz(dnes)} ${dnes.slice(0, 4)}: Google má v indexu ${ok} z ${urls.length} adres` + (minulaMapa ? ` (minule ${minulaMapa.ok} z ${minulaMapa.celkem})` : ' (první měření 29. 11. 2026: 165 z 461)') + '.');
  for (const [t, v] of Object.entries(T).sort((a, b) => b[1].celkem - a[1].celkem)) console.log(`  ${t.padEnd(26)} ${String(v.ok).padStart(3)} z ${String(v.celkem).padStart(3)}` + (minulaMapa?.typy?.[t] ? ` (minule ${minulaMapa.typy[t][0]})` : '') + `   ${Object.entries(v.stavy).map(([k, n]) => `${k}: ${n}`).join(' · ')}`);
  const dnyP = {}; for (const x of Object.values(vysl)) if (x.prosel) dnyP[x.prosel] = (dnyP[x.prosel] || 0) + 1;
  console.log('  Kdy Google adresy naposledy prošel: ' + Object.entries(dnyP).sort().slice(-10).map(([d, n]) => `${cz(d)} ${n}`).join(' · '));
  console.log('  Důležité stránky mimo index: ' + (Object.entries(vysl).filter(([u, x]) => !x.ok && !/detail|dvojice/.test(typ(u))).map(([u]) => u.replace(WEB, '') || '/').join(', ') || 'žádné'));
  process.exit(0);
}

// ── 1) Search Console po dnech ──
const gsc = await token('https://www.googleapis.com/auth/webmasters.readonly');
const sa = (body) => post(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, gsc, { dataState: 'all', ...body });
const poDnech = await sa({ startDate: den(15), endDate: dnes, dimensions: ['date'], rowLimit: 40 });
const poStrankach = await sa({ startDate: den(15), endDate: dnes, dimensions: ['date', 'page'], rowLimit: 25000 });
if (poDnech.error) chyby.push(`Search Console: ${poDnech.error.message}`);
const D = {};
for (const r of poDnech.rows || []) D[r.keys[0]] = { klik: r.clicks, impr: r.impressions, poz: r.position, adres: 0, typy: {} };
for (const r of poStrankach.rows || []) {
  const x = (D[r.keys[0]] ??= { klik: 0, impr: 0, poz: 0, adres: 0, typy: {} });
  x.adres++;
  const t = typ(r.keys[1]);
  x.typy[t] = (x.typy[t] || 0) + r.impressions;
}

// ── 2) Google Analytics: návštěvy z vyhledávání Google, Česko ──
const G = {};
try {
  const ga = await token('https://www.googleapis.com/auth/analytics.readonly');
  const r = await post(`https://analyticsdata.googleapis.com/v1beta/properties/${GA4}:runReport`, ga, {
    dateRanges: [{ startDate: '15daysAgo', endDate: 'today' }],
    dimensions: [{ name: 'date' }, { name: 'sessionSource' }, { name: 'sessionMedium' }],
    metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'userEngagementDuration' }],
    dimensionFilter: { filter: { fieldName: 'country', stringFilter: { value: 'Czechia' } } }, limit: 5000,
  });
  if (r.error) chyby.push(`Analytics: ${r.error.message}`);
  for (const row of r.rows || []) {
    const [d, src, med] = row.dimensionValues.map((x) => x.value);
    const iso = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const x = (G[iso] ??= { google: 0, zapoj: 0, cas: 0, ostatni: 0 });
    if (/google/i.test(src) && med === 'organic') { x.google += +row.metricValues[0].value; x.zapoj += +row.metricValues[1].value; x.cas += +row.metricValues[2].value; }
    else x.ostatni += +row.metricValues[0].value;
  }
} catch (e) { chyby.push(`Analytics: ${e.message}`); }

// ── 3) Stav indexace pevné sady adres ──
const stav = {};
for (const a of ADRESY) {
  try {
    const r = await post('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', gsc, { inspectionUrl: WEB + a, siteUrl: SITE, languageCode: 'cs' });
    const i = r.inspectionResult?.indexStatusResult;
    stav[a] = i ? { ok: i.verdict === 'PASS', text: i.coverageState, prosel: String(i.lastCrawlTime || '').slice(0, 10) || null } : { ok: false, text: `nezjištěno (${r.error?.message?.slice(0, 80) ?? 'bez odpovědi'})`, prosel: null, chyba: true };
  } catch (e) { stav[a] = { ok: false, text: `nezjištěno (${e.message.slice(0, 80)})`, prosel: null, chyba: true }; }
}
let historie = [];
try { if (existsSync(HIST)) historie = JSON.parse(readFileSync(HIST, 'utf8')); } catch { historie = []; }
const minule = [...historie].reverse().find((h) => h.den !== dnes);
const snimek = { den: dnes, stav, dny: Object.fromEntries(Object.entries(D).map(([k, v]) => [k, { klik: v.klik, impr: v.impr, adres: v.adres }])) };
historie = [...historie.filter((h) => h.den !== dnes), snimek].slice(-120);
try { writeFileSync(HIST, JSON.stringify(historie)); } catch (e) { chyby.push(`historie se neuložila: ${e.message}`); }

// ── 4) Dotazy a stránky za poslední 3 dny ──
const dotazy = await sa({ startDate: den(3), endDate: dnes, dimensions: ['query'], rowLimit: 1000 });
const stranky = await sa({ startDate: den(3), endDate: dnes, dimensions: ['page'], rowLimit: 1000 });

// ── VÝPIS ──
const dny = Object.keys(D).sort();
const uplne = dny.filter((d) => d < den(1)); // dnešek a včerejšek Search Console ještě doplňuje
const posledni = uplne.at(-1);
const vrchol = uplne.reduce((m, d) => (D[d].klik > (D[m]?.klik ?? -1) ? d : m), uplne[0]);
const prumer = (arr, f) => (arr.length ? arr.reduce((a, d) => a + f(D[d]), 0) / arr.length : 0);
const po = uplne.filter((d) => d >= '2026-11-26');
const pred = dny.filter((d) => d < '2026-11-25');

console.log(`HLÁŠENÍ: NÁBĚH V GOOGLU – ${cz(dnes)} ${dnes.slice(0, 4)}`);
console.log(`Výchozí stav (do 24. 11.): 1–3 adresy se zobrazením, 10–60 zobrazení a 0–2 kliknutí denně. Zlom 25. 11. 2026.`);
if (posledni) {
  const p = D[posledni];
  console.log(`\nPOSLEDNÍ ÚPLNÝ DEN ${cz(posledni)}: ${p.klik} kliknutí, ${p.impr} zobrazení, ${p.adres} adres, průměrná pozice ${p.poz.toFixed(1)}.`);
  console.log(`Průměr dní od 26. 11. (${po.length} úplných dní): ${prumer(po, (x) => x.klik).toFixed(1)} kliknutí, ${Math.round(prumer(po, (x) => x.impr))} zobrazení, ${Math.round(prumer(po, (x) => x.adres))} adres.` + (pred.length ? ` Před zlomem (v okně ${pred.length} dní): ${prumer(pred, (x) => x.klik).toFixed(1)} kliknutí, ${Math.round(prumer(pred, (x) => x.impr))} zobrazení.` : ''));
  console.log(`Nejlepší den: ${cz(vrchol)} (${D[vrchol].klik} kliknutí, ${D[vrchol].impr} zobrazení).`);
}

console.log('\nPO DNECH (Search Console · Analytics)');
console.log('den     | adres | zobrazení | kliknutí | pozice | návštěvy z Googlu (zapojených, prům. čas) | zobrazení podle typu');
for (const d of dny) {
  const x = D[d]; const g = G[d] || { google: 0, zapoj: 0, cas: 0 };
  const typy = Object.entries(x.typy).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => `${t} ${n}`).join(', ');
  console.log(`${cz(d).padEnd(7)} | ${String(x.adres).padStart(5)} | ${String(x.impr).padStart(9)} | ${String(x.klik).padStart(8)} | ${x.poz.toFixed(1).padStart(6)} | ${String(g.google).padStart(3)} (${g.zapoj} zapoj., ${g.google ? Math.round(g.cas / g.google) : 0} s) | ${typy}${d >= den(1) ? '  ← neúplné' : ''}`);
}

const idx = Object.entries(stav);
const ok = idx.filter(([, s]) => s.ok).length;
console.log(`\nSTAV INDEXACE (${idx.length} sledovaných adres): ${ok} indexováno, ${idx.filter(([, s]) => !s.ok && !s.chyba).length} neindexováno, ${idx.filter(([, s]) => s.chyba).length} nezjištěno.`);
for (const [a, s] of idx) {
  const m = minule?.stav?.[a];
  const zmena = !m ? '' : m.ok !== s.ok ? (s.ok ? '  ← NOVĚ INDEXOVÁNO' : '  ← VYPADLO Z INDEXU') : m.prosel !== s.prosel && s.prosel ? '  ← Google znovu prošel' : '';
  console.log(`  ${s.ok ? 'ANO' : 'ne '} ${a.padEnd(42)} ${s.text}${s.prosel ? `, prošel ${cz(s.prosel)}` : ''}${zmena}`);
}
if (minule) console.log(`  (porovnáno s během ${cz(minule.den)})`); else console.log('  (první běh – není s čím porovnat)');

console.log('\nNEJČASTĚJŠÍ DOTAZY za 3 dny (podle zobrazení)');
for (const r of [...(dotazy.rows || [])].sort((a, b) => b.impressions - a.impressions).slice(0, 12)) console.log(`  ${r.keys[0].slice(0, 44).padEnd(46)} ${String(r.clicks).padStart(3)} klik. ${String(r.impressions).padStart(4)} zobr. pozice ${r.position.toFixed(1)}`);
console.log('\nSTRÁNKY S KLIKNUTÍM za 3 dny');
for (const r of [...(stranky.rows || [])].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 12)) console.log(`  ${(r.keys[0].replace(WEB, '') || '/').slice(0, 52).padEnd(54)} ${String(r.clicks).padStart(3)} klik. ${String(r.impressions).padStart(4)} zobr. pozice ${r.position.toFixed(1)}`);

if (chyby.length) { console.log('\nCHYBY MĚŘENÍ:'); for (const c of chyby) console.log(`  - ${c}`); }
