#!/usr/bin/env node
/**
 * HLÍDAČ „TŘÍDY TÉHOŽ FONDU = STEJNÝ INDEX“ (2. 12. 2026; pravidlo č. 1, bod 4 – každá oprava má kontrolu).
 *
 * PROČ: zdroj dat uvádí u některých tříd fondu jiný název indexu než u ostatních tříd téhož fondu. Když je ten název
 * názvem JINÉHO skutečného indexu, web ukazuje špatný „Sledovaný index“ a v „Dalších fondech na index“ nabízí fondy na
 * jiný trh. 2. 12. 2026: iShares European Property Yield Acc (IPRE) vedený na index s Británií (fond je bez Británie),
 * iShares Global Corp Bond CHF Hedged (CORC) vedený na index i se státními dluhopisy. Oprava: src/lib/opravyIndexu.ts.
 *
 * CO HLÍDÁ:
 *  1. NOVÉ PŘÍPADY – skupina tříd téhož fondu, kde se názvy indexu po opravách liší a skupina není v ZNAME_SKUPINY
 *     (jen jiný zápis téhož indexu) → varování: ověřit u emitenta, pak buď oprava (OPRAVENE_INDEXY), nebo ZNAME_SKUPINY.
 *  2. NEPLATNÉ OPRAVY – zdroj už u fondu neuvádí chybnou hodnotu (`spatne`), oprava se neuplatňuje → smazat/upravit.
 *  3. WEB – detail opraveného fondu ukazuje opravený index, ne chybný (pevná malá sada stránek = počet oprav).
 *
 * Klíč „stejný fond, jiná třída“ je NEZÁVISLÝ na kódu webu (src/lib/tridyFondu.ts) – jinak by chybu sdílel.
 * SPUŠTĚNÍ:  node scripts/kontrola-index-trid.mjs [https://etfpruvodce.cz | http://localhost:3000]
 *            (čte databázi: SUPABASE_KEY, nebo .secrets/supabase.env). Volá ho denní kontrola, blok „kolo10 index trid“.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Opravy z src/lib/opravyIndexu.ts (jeden fond = jeden řádek): ISIN → { ticker, spatne, index }. */
export function nactiOpravy(koren = '.') {
  const t = readFileSync(`${koren}/src/lib/opravyIndexu.ts`, 'utf8');
  const ven = {};
  for (const m of t.matchAll(/^\s*'([A-Z]{2}[A-Z0-9]{10})': \{ ticker: '([^']*)', spatne: '([^']*)', index: '([^']*)'/gm)) ven[m[1]] = { ticker: m[2], spatne: m[3], index: m[4] };
  return ven;
}

const cisty = (s) => String(s ?? '').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();
/** index_name fondu po ověřené opravě (stejné pravidlo jako web: jen dokud zdroj uvádí právě chybnou hodnotu). */
export function poOprave(f, opravy) {
  const o = opravy[f.isin];
  return o && cisty(f.index_name) === o.spatne ? o.index : f.index_name;
}

/** Název indexu k porovnání: bez ®/™, bez metadat třídy za dvojitou mezerou, bez údaje o měnovém zajištění, malými. */
const kPorovnani = (s) => String(s ?? '').replace(/[®™]/g, '').split(/\s{2,}/)[0]
  .replace(/\s*\((?:[A-Z]{3}\s+)?hedg(?:ed)?\)?\s*$/i, '').replace(/\s*\([A-Z]{3}\s*$/i, '') // i useknuté „(USD Hedg“, „(EUR“
  .replace(/\s+/g, ' ').trim().toLowerCase();

const SLOVO_TRIDY = /^(?:acc|accumulating|accumulation|capitalisation|capitalization|dist|dis|distributing|distribution|inc|income|[0-9]?[a-z]|usd|eur|gbp|chf|jpy|sek|sgd|aud|cad|nok|dkk|hkd|pln|czk|mxn|cnh|dr|class|hedged|unhedged|hdg|pfhdg|h[a-z]{3}|eah|daily|monthly|to|ucits|etf)$/;
/** Nezávislý klíč „stejný fond, jiná třída“: emitent + název před ETF/ETC + zbytek bez slov třídy. null = nejde určit. */
export function klicFondu(f) {
  const n = String(f.name ?? '');
  const m = n.match(/^(.*?)\b(?:UCITS\s+)?(?:ETF|ETC|ETP|ETN)\b(.*)$/i);
  if (!m || !m[1].trim()) return null;
  const zbytek = m[2].replace(/\(.*?\)/g, ' ').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !SLOVO_TRIDY.test(w)).join(' ');
  return `${f.fund_provider ?? ''}|${m[1].toLowerCase().replace(/\s+/g, ' ').trim()}|${zbytek}`;
}

/**
 * ZNÁMÉ SKUPINY – třídy téhož fondu, kde zdroj zapisuje TENTÝŽ index různě (useknutý název, jiné pořadí slov, jiný
 * popis téže sazby) nebo kde třídy v různých měnách oprávněně sledují různé sazby. Klíč = všechny různé názvy skupiny
 * (kPorovnani) seřazené a spojené „ | “ – když zdroj kterýkoli z nich změní, skupina se hlásí znovu.
 * 2. 12. 2026 posouzeno PODLE NÁZVŮ (u emitenta ověřeny jen IPRE a CORC, ty jsou opravené v src/lib/opravyIndexu.ts).
 */
export const ZNAME_SKUPINY = {
  'jp morgan active global aggregate bond | jp morgan global aggregate bond active': 'aktivní fond JPMorgan – název strategie, jiné pořadí slov',
  'jp morgan green social sustainable bond | jp morgan green social sustainable bond active': 'aktivní fond JPMorgan – název strategie s „Active“ a bez',
  'bloomberg euro government bond 7-10 | bloomberg euro government select 7-10': 'Invesco Euro Government Bond 7-10 – „Bond“ / „Select“, tentýž rozsah splatností',
  'bloomberg msci global aggregate green bond esg sri | bloomberg msci global aggregate sustainable and green bond sri': 'iShares Global Aggregate Bond ESG SRI – starý a nový název indexu',
  'iboxx msci scored & screened tilted usd asia ex-japan high yield capped | iboxx msci scored & screened tilted usd asia ex-japan high yield capped tca': 'Janus Henderson Haitong Asia HY – přípona TCA (náklady transakcí) u zajištěných tříd',
  'msci acwi | msci all country world (acwi)': 'MSCI ACWI – plný název a zkratka (SPDR, UBS)',
  'solactive equileap global gender equality | solactive equileap global gender equality 100 | solactive equileap global gender equality 100 leaders': 'UBS Global Gender Equality – zdroj název různě useká („100 Leaders“)',
  'ubs bcom constant maturity | ubs bcom constant maturity commodity': 'UBS BBG Commodity CMCI – se slovem „Commodity“ a bez',
  'optimized roll commodity | wisdomtree enhanced commodity': 'WisdomTree Enhanced Commodity – název indexu a název strategie',
  'ice bofa emerging markets usd government bond 0-5 ex-144a | ice bofaml 0-5 em usd government bond': 'SPDR ICE BofA 0-5 Year EM USD Government – starý a nový zápis',
  'ubs cmci ex agriculture ex livestock capped | ubs cmci ex-agriculture ex-livestock capped': 'UBS CMCI ex-Agriculture – pomlčky',
  'ftse world government bond | ftse world government bond - developed markets': 'Xtrackers II Global Government Bond – u nové třídy 4D useknuto',
  'estr compounded | solactive saron daily total return | sonia compounded | tonar | united states sofr secured overnight financing rate compounded': 'Amundi Smart Overnight Return – každá měnová třída má oprávněně sazbu své měny',
  'jp morgan government bond | jp morgan government bond global': 'Amundi Core Global Government Bond – u nezajištěných tříd useknuto „Global“',
  'bloomberg us government inflation-linked bond | bloomberg us inflation linked bonds | bloomberg us inflation linked bonds tr': 'Amundi US TIPS – tři zápisy téhož indexu',
  'jp morgan usd emerging markets diversified 3% capped 1-5 | jp morgan usd emerging markets diversified 3% capped 1-5 year bond': 'UBS J.P. Morgan USD EM Diversified Bond 1-5 – useknuto „Year Bond“',
  'iboxx msci esg usd frn investment grade corporates | iboxx msci esg usd frn investment grade corporates tca': 'Amundi Floating Rate USD Corporate ESG – přípona TCA u zajištěné třídy',
  'solactive global multilateral development bank bond usd 25% issuer capped | solactive ubs global multilateral development bank bond usd 25% issuer capped': 'UBS Sustainable Development Bank Bonds – s „UBS“ v názvu a bez',
  'solactive €str daily | solactive €str overnight': 'BNP Paribas Easy EUR Overnight – „Daily“ / „Overnight“, tatáž sazba €STR',
};

/**
 * fondy: [{isin, name, fund_provider, index_name, primary_ticker, fund_size_numeric}] (čerstvé), opravy: nactiOpravy().
 * Vrací { nove: [popisy skupin], neplatne: [popisy oprav], podpisy: [klíče všech nalezených skupin] }.
 */
export function kontrolaIndexuTrid(fondy, opravy, zname = ZNAME_SKUPINY) {
  const skupiny = new Map();
  for (const f of fondy) {
    const k = klicFondu(f);
    if (!k || !f.index_name) continue;
    if (!skupiny.has(k)) skupiny.set(k, []);
    skupiny.get(k).push(f);
  }
  const nove = [], podpisy = [];
  for (const [, fs] of skupiny) {
    if (fs.length < 2) continue;
    const nazvy = [...new Set(fs.map((f) => kPorovnani(poOprave(f, opravy))))].sort();
    if (nazvy.length < 2) continue;
    const podpis = nazvy.join(' | ');
    podpisy.push(podpis);
    if (zname[podpis]) continue;
    nove.push(`${String(fs[0].name).slice(0, 46)}: ` + fs.map((f) => `${f.primary_ticker || f.isin} „${cisty(poOprave(f, opravy)).slice(0, 70)}“`).join(' × '));
  }
  const podleIsinu = new Map(fondy.map((f) => [f.isin, f]));
  const neplatne = [];
  for (const [isin, o] of Object.entries(opravy)) {
    const f = podleIsinu.get(isin);
    if (!f) neplatne.push(`${isin} ${o.ticker}: fond není mezi čerstvými fondy v databázi`);
    else if (cisty(f.index_name) !== o.spatne) neplatne.push(`${isin} ${o.ticker}: zdroj už uvádí „${cisty(f.index_name)}“ (oprava čekala „${o.spatne}“) – oprava se neuplatňuje`);
  }
  return { nove, neplatne, podpisy, skupin: [...skupiny.values()].filter((x) => x.length > 1).length };
}

/** Text stránky bez značek (HTML → prostý text s „|“ mezi prvky). */
const textStranky = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '|')
  .replace(/&amp;/g, '&').replace(/&nbsp;| /g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/(\|\s*)+/g, '| ').replace(/\s+/g, ' ');

/** Web: detail každého opraveného fondu ukazuje opravený index. `nacti(cesta)` vrací HTML (nebo ''). */
export async function kontrolaWebuOprav(opravy, nacti) {
  const spatne = [], nejde = [];
  for (const [isin, o] of Object.entries(opravy)) {
    const html = await nacti(`/etf/${isin}`);
    if (!html) { nejde.push(`${isin} ${o.ticker}: detail se nenačetl`); continue; }
    const t = textStranky(html);
    const bunka = t.match(/Sledovaný index\|\s*([^|]+)\|/)?.[1]?.trim();
    if (!bunka) { nejde.push(`${isin} ${o.ticker}: na detailu není řádek „Sledovaný index“`); continue; }
    // Jádro správného názvu bez údaje o zajištění (web ho píše česky: „zajištěno do CHF“).
    const jadro = kPorovnani(o.index);
    // Špatně = chybí jádro správného názvu, NEBO buňka je přesně chybný název (ten může správný obsahovat jako začátek).
    const chybny = kPorovnani(o.spatne);
    const jeSpatne = (s) => { const x = s.replace(/\s*\(zajištěno[^)]*\)\s*$/, '').trim().toLowerCase(); return !x.includes(jadro) || x === chybny; };
    if (jeSpatne(bunka)) spatne.push(`${isin} ${o.ticker}: detail ukazuje „${bunka}“, správně „${o.index}“`);
    const dalsi = t.match(/Další fondy na index ([^|]+)\|/)?.[1]?.trim();
    if (dalsi && jeSpatne(dalsi)) spatne.push(`${isin} ${o.ticker}: blok „Další fondy na index ${dalsi}“ – správně „${o.index}“`);
  }
  return { spatne, nejde };
}

export async function nactiFondyZDb(klic) {
  const fondy = [];
  for (let od = 0; ; od += 1000) {
    const r = await fetch(`https://nbhwnatadyubiuadfakx.supabase.co/rest/v1/etf_funds?select=isin,name,fund_provider,index_name,primary_ticker,fund_size_numeric&scraping_date=gte.${new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)}&order=isin`,
      { headers: { apikey: klic, Authorization: `Bearer ${klic}`, Range: `${od}-${od + 999}` } }).then((x) => x.json());
    if (!Array.isArray(r)) throw new Error('čtení fondů selhalo');
    fondy.push(...r);
    if (r.length < 1000) break;
  }
  return fondy;
}

// Samostatné spuštění.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let klic = process.env.SUPABASE_KEY;
  try { klic ??= readFileSync('.secrets/supabase.env', 'utf8').match(/^SUPABASE_KEY=(.+)$/m)?.[1]?.trim(); } catch { /* níže */ }
  if (!klic) { console.error('Chybí SUPABASE_KEY'); process.exit(2); }
  const opravy = nactiOpravy();
  const fondy = await nactiFondyZDb(klic);
  const v = kontrolaIndexuTrid(fondy, opravy);
  if (process.argv.includes('--vypis-znamych')) { for (const p of v.podpisy) console.log(`  '${p.replace(/'/g, "\\'")}': '',`); process.exit(0); }
  console.log(`TŘÍDY TÉHOŽ FONDU = STEJNÝ INDEX (${fondy.length} čerstvých fondů, ${v.skupin} skupin tříd, oprav ${Object.keys(opravy).length})`);
  console.log(`\nNové případy k ověření u emitenta: ${v.nove.length}`); for (const x of v.nove) console.log(`  - ${x}`);
  console.log(`\nOpravy, které už neplatí: ${v.neplatne.length}`); for (const x of v.neplatne) console.log(`  - ${x}`);
  const zbytecne = Object.keys(ZNAME_SKUPINY).filter((p) => !v.podpisy.includes(p));
  console.log(`\nZNAME_SKUPINY, které už v datech nejsou (smazat): ${zbytecne.length}`); for (const x of zbytecne) console.log(`  - ${x}`);
  const web = process.argv.slice(2).find((a) => /^https?:/.test(a));
  let chyb = v.neplatne.length;
  if (web) {
    const nacti = async (cesta) => { try { const r = await fetch(`${web.replace(/\/$/, '')}${cesta}`); return r.ok ? await r.text() : ''; } catch { return ''; } };
    const w = await kontrolaWebuOprav(opravy, nacti);
    console.log(`\nWeb ${web} – detail ukazuje špatný index: ${w.spatne.length}`); for (const x of [...w.spatne, ...w.nejde]) console.log(`  - ${x}`);
    chyb += w.spatne.length;
  }
  process.exit(chyb ? 1 : 0);
}
