#!/usr/bin/env node
/**
 * HLÍDAČ „ČISTÝ INDEX“ – žebříčky fondů na jeden podklad (revize žebříčků 2. 12. 2026; pravidlo č. 1, bod 4).
 *
 * PROČ: žebříčky S&P 500, MSCI World, Nasdaq-100, DAX, STOXX 600, FTSE 100, celý svět, zlato, stříbro a bitcoin slibují
 * fondy na STEJNÝ podklad („liší se hlavně poplatkem“). Revize 2. 12. 2026 našla ve STOXX 600 osm cizích fondů ze 17
 * (sektory Energy +39,7 % za rok, Healthcare, Industrials; ESG, SRI, Equal Weight, Top 20), v DAX tři ESG varianty
 * (+12,3 až +12,9 % vedle +7,0 %), v Nasdaq-100 fond s opční strategií (+7,9 % vedle +14,4 %). Dosavadní kontroly byly
 * seznamy konkrétních slov psané po konkrétním nálezu – novou chybu nevidí, dokud ji někdo nenajde ručně.
 *
 * JAK (tři na sobě nezávislé vrstvy – každá chytá jinou třídu chyb):
 *  1. VÝNOSY: stejný podklad = stejný výnos. Pro každý žebříček medián výnosu za 1 rok a 3 roky (nezajištěné třídy,
 *     výnosy ke stejnému dni), odchylka fondu po odečtení rozdílu poplatku (TER × roky). Velká odchylka = fond sleduje
 *     něco jiného, nebo má špatná data – obojí je chyba na webu. NEPOTŘEBUJE znát žádné slovo z názvu.
 *  2. JMÉNA: v akciových indexových žebříčcích nesmí být sektor, faktor, varianta metodiky ani opční/páková strategie.
 *     Vlastní výraz, nezávislý na seznamech v src/lib/etf-data.ts (smazání slova ze seznamu se tak pozná).
 *  3. KÓD: každý akciový indexový žebříček (INDEXOVE v page.tsx) má v etf-data.ts `cistyIndex: true` a naopak;
 *     strukturovaná data (ItemList) začínají stejným fondem jako tabulka; poznámka pod tabulkou nemá datum natvrdo.
 *
 * Čte jen HTML žebříčků (data tabulky jsou v něm) – žádný klíč k databázi. 11 stránek, na produkci z cache CDN.
 * SPUŠTĚNÍ:  node scripts/kontrola-cisty-index.mjs [https://etfpruvodce.cz | http://localhost:3000]
 * Volá ho i denní kontrola scripts/check-fund-data.mjs (blok „kolo9 cisty index“).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Žebříčky, kde mají všechny fondy stejný podklad. 'akcie' = navíc kontrola jmen a `cistyIndex` v kódu. */
export const STEJNY_PODKLAD = {
  'nejlepsi-sp500-etf': 'akcie', 'nejlepsi-msci-world-etf': 'akcie', 'nejlepsi-nasdaq-etf': 'akcie',
  'nejlepsi-dax-etf': 'akcie', 'nejlepsi-stoxx600-etf': 'akcie', 'nejlepsi-ftse100-etf': 'akcie',
  'nejlepsi-celosvetove-etf': 'akcie',
  'nejlepsi-zlato-etf': 'komodita', 'nejlepsi-stribro-etf': 'komodita', 'nejlepsi-bitcoin-etf': 'krypto',
};
/** INDEXOVE v page.tsx, které čistý index NEJSOU (jen nemají kartu „Nejvýkonnější“): Emerging markets je region –
 *  v tabulce záměrně zůstávají ex-China, ESG i aktivní fondy (ZAMERNA-ROZHODNUTI.md, kolo 7). */
const INDEXOVE_BEZ_CISTEHO = new Set(['nejlepsi-emerging-markets-etf']);

/** Odchylka výnosu od mediánu žebříčku po odečtení rozdílu poplatku, v procentních bodech.
 *  Poplach = skoro jistě jiný podklad (2. 12. 2026: nejmenší z nalezených cizích fondů +5,3 p. b. za rok, sektory
 *  7–24 p. b.); varování = prověřit (pozdní cena u zdroje, chybějící dividenda, jiná konstrukce produktu). */
const PRAH = { poplach: { r1: 4, r3: 8 }, varovani: { r1: 2, r3: 4.5 } };
/** Celý svět = tři příbuzné indexy (FTSE All-World, MSCI ACWI, ACWI IMI, Solactive GBS) – rozdíl do ~1 p. b. ročně
 *  je skutečnost, ne chyba → varování až od vyššího prahu. */
const PRAH_VAROVANI_VOLNEJSI = { 'nejlepsi-celosvetove-etf': { r1: 3, r3: 6 } };
/** Méně srovnatelných fondů = medián nic neříká. */
const MIN_FONDU = 4;

/** OVĚŘENÉ ROZDÍLY (pravidlo č. 1, bod 5: extrém je chyba, nebo ověřená skutečnost – ta se zapíše sem a do
 *  ZAMERNA-ROZHODNUTI.md). ISIN → důvod. Položku, která už rozdíl nevykazuje, kontrola hlásí k odstranění. */
export const OVERENY_ROZDIL = {
  GB00B15KXX56: 'WisdomTree Gold (BULL): sleduje futures na zlato (index „Gold Future“ u zdroje), ne fyzické zlato – náklady rolování; 2. 12. 2026 za 3 roky +69,7 % vs. medián +79,4 %',
  GB00B15KY328: 'WisdomTree Silver (SLVR): sleduje futures na stříbro (index „Silver Future“ u zdroje), ne fyzické stříbro – náklady rolování; 2. 12. 2026 za 3 roky +61,0 % vs. fyzické +73 až +75 %',
};

const SEKTOR = /\b(Industrials?|Energy|Health ?care|Financials?|Banks?|Technology|Utilities|Consumer|Materials|Telecom\w*|Insurance|Real Estate|Automobiles?|Chemicals|Media|Retail|Food|Basic Resources|Construction|Travel|Oil|Semiconductors?|Biotech\w*|Defen[cs]e|Aerospace|Infrastructure|Pharma\w*)\b/i;
const VARIANTA = /\b(ESG|SRI|Screened|Scored|Leaders|Paris|Climate|PAB|CTB|Equal Weight|Islamic|Shariah|Enhanced|Active|Buffer|Covered Call|Put ?Write|Overwrite|Collar|Momentum|Quality|Value|Growth|Min(?:imum)? Vol\w*|Low Vol\w*|Dividend|Top \d+|Small ?Cap|Mid ?Cap|Catholic|Sustainab\w*|Socially|Universal|Selection|Capped|Leverag\w*|LevDAX|Short\w*|Inverse|[23]x|x[23]|VIX)\b/i;

/** Řádky tabulky žebříčku z dat stránky (RSC payload, vlastnost „radky“ komponenty TabulkaFondu). */
export function radkyZPayloadu(html) {
  const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return ''; } }).join('');
  // „radky“ má na stránce víc komponent (klíčová čísla) – tabulku fondů poznáme podle prvního pole „isin“.
  const k = data.indexOf('"radky":[{"isin"');
  if (k < 0) return [];
  const od = k + '"radky":'.length;
  let hloubka = 0, vRetezci = false, unik = false, konec = -1;
  for (let j = od; j < data.length; j++) {
    const c = data[j];
    if (vRetezci) { if (unik) unik = false; else if (c === '\\') unik = true; else if (c === '"') vRetezci = false; continue; }
    if (c === '"') vRetezci = true;
    else if (c === '[' || c === '{') hloubka++;
    else if (c === ']' || c === '}') { hloubka--; if (hloubka === 0) { konec = j; break; } }
  }
  if (konec < 0) return [];
  // React posílá zápornou nulu jako „$-0“ (výnos −0,04 % zaokrouhlený na desetiny).
  const cislo = (v) => (v === '$-0' ? 0 : typeof v === 'number' ? v : null);
  try {
    return JSON.parse(data.slice(od, konec + 1)).map((r) => ({
      isin: r.isin, nazev: String(r.nazev ?? '').replace(/ /g, ' '), ticker: r.ticker ?? null,
      ter: cislo(r.ter), velikost: cislo(r.velikost), r1: cislo(r.r1?.CZK), r3: cislo(r.r3?.CZK),
      zajisteni: r.zajisteni ?? null, vynosyK: r.vynosyK ?? null,
    }));
  } catch { return []; }
}

const median = (xs) => { const a = [...xs].sort((x, y) => x - y); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const cz = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')}`;
const kdo = (r) => `${r.ticker ?? r.isin} ${r.nazev.slice(0, 44)}`;

/** Vrstva 1: výnosy. Vrací { poplach: [], varovani: [], zbytecne: [] } pro jeden žebříček. */
export function odchylkyVynosu(slug, radky) {
  const ven = { poplach: [], varovani: [], zbytecne: [], srovnatelnych: 0 };
  // Srovnatelné: nezajištěná třída, výnos ke stejnému dni jako žebříček (vynosyK = jiný den), výnos vůbec je.
  const sr = radky.filter((r) => !r.zajisteni && !r.vynosyK && r.r1 != null);
  ven.srovnatelnych = sr.length;
  if (sr.length < MIN_FONDU) return ven;
  const m1 = median(sr.map((r) => r.r1));
  const s3 = sr.filter((r) => r.r3 != null);
  const m3 = s3.length >= MIN_FONDU ? median(s3.map((r) => r.r3)) : null;
  const tery = sr.filter((r) => r.ter != null && r.ter > 0).map((r) => r.ter);
  const mTer = tery.length ? median(tery) : 0;
  const volnejsi = PRAH_VAROVANI_VOLNEJSI[slug] ?? PRAH.varovani;
  for (const r of sr) {
    const dTer = r.ter != null && r.ter > 0 ? r.ter - mTer : 0; // dražší fond má zaostávat o rozdíl poplatku × roky
    const d1 = r.r1 - m1 + dTer;
    const d3 = m3 != null && r.r3 != null ? r.r3 - m3 + dTer * 3 : null;
    const mimo = (p) => Math.abs(d1) >= p.r1 || (d3 != null && Math.abs(d3) >= p.r3);
    const popis = `${slug.replace(/^nejlepsi-|-etf$/g, '')}: ${kdo(r)} – 1 rok ${cz(r.r1)} % (medián ${cz(m1)} %, odchylka ${cz(d1)} p. b.)`
      + (d3 != null ? `, 3 roky ${cz(r.r3)} % (medián ${cz(m3)} %, odchylka ${cz(d3)} p. b.)` : '');
    if (OVERENY_ROZDIL[r.isin]) { if (!mimo(volnejsi)) ven.zbytecne.push(`${r.isin} ${kdo(r)}`); continue; }
    if (mimo(PRAH.poplach)) ven.poplach.push(popis);
    else if (mimo(volnejsi)) ven.varovani.push(popis);
  }
  return ven;
}

/** Vrstva 2: jména (jen akciové indexové žebříčky). */
export function ciziPodleJmena(radky) {
  return radky.filter((r) => SEKTOR.test(r.nazev) || VARIANTA.test(r.nazev))
    .map((r) => `${kdo(r)} („${(r.nazev.match(SEKTOR) ?? r.nazev.match(VARIANTA))[0]}“)`);
}

/** Vrstva 3a: kód – INDEXOVE (page.tsx) × cistyIndex (etf-data.ts) × STEJNY_PODKLAD (tady). */
export function kontrolaKodu(koren = '.') {
  const chyby = [];
  const cti = (p) => readFileSync(`${koren}/${p}`, 'utf8');
  const stranka = cti('src/app/nejlepsi-etf/[slug]/page.tsx');
  const blokIdx = stranka.match(/const INDEXOVE: Record<[^>]+> = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const indexoveAkcie = [...blokIdx.matchAll(/'(nej[a-z0-9-]+)': 'akcie'/g)].map((m) => m[1]);
  const indexoveOstatni = [...blokIdx.matchAll(/'(nej[a-z0-9-]+)': '(?:komodita|krypto)'/g)].map((m) => m[1]);
  if (!indexoveAkcie.length) return ['INDEXOVE v page.tsx se nepodařilo přečíst – kontrola kódu neproběhla'];
  const data = cti('src/lib/etf-data.ts');
  const konfig = data.slice(data.indexOf('export const categoryConfigs'));
  const bloky = new Map([...konfig.matchAll(/^  '(nej[a-z0-9-]+)': \{\n([\s\S]*?)\n  \},/gm)].map((m) => [m[1], m[2]]));
  const sCistym = [...bloky].filter(([, b]) => /^\s*cistyIndex: true/m.test(b)).map(([s]) => s);
  for (const s of indexoveAkcie) {
    if (INDEXOVE_BEZ_CISTEHO.has(s)) continue;
    if (!sCistym.includes(s)) chyby.push(`${s}: je v INDEXOVE (page.tsx) jako žebříček na jeden index, ale v etf-data.ts nemá cistyIndex: true`);
    if (STEJNY_PODKLAD[s] !== 'akcie') chyby.push(`${s}: je v INDEXOVE (page.tsx), ale chybí v STEJNY_PODKLAD (scripts/kontrola-cisty-index.mjs)`);
  }
  for (const s of sCistym) if (!indexoveAkcie.includes(s)) chyby.push(`${s}: má cistyIndex: true, ale není v INDEXOVE (page.tsx) – karta „Nejvýkonnější“ by tu ukazovala šum`);
  for (const s of indexoveOstatni) if (!STEJNY_PODKLAD[s]) chyby.push(`${s}: je v INDEXOVE (page.tsx), ale chybí v STEJNY_PODKLAD (scripts/kontrola-cisty-index.mjs)`);
  for (const s of Object.keys(STEJNY_PODKLAD)) if (!bloky.has(s)) chyby.push(`${s}: žebříček v etf-data.ts neexistuje`);
  if (/>\s*„k \d{1,2}\. \d{1,2}\.“ u fondu/.test(cti('src/components/zebricky/TabulkaFondu.tsx'))) chyby.push('TabulkaFondu.tsx: poznámka pod tabulkou má datum natvrdo („k 16. 10.“) – musí se brát z řádků');
  return chyby;
}

/** První fond ve strukturovaných datech (ItemList) a první fond zobrazené tabulky. */
function prvniFondy(html) {
  let ld = null;
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(m[1]); if (j['@type'] === 'ItemList') ld = j.itemListElement?.[0]?.item?.identifier ?? null; } catch { /* jiný blok */ }
  }
  const i = html.indexOf('id="tabulka-h"');
  const tabulka = i < 0 ? null : html.slice(i).match(/href="\/etf\/([A-Z0-9]{12})"/)?.[1] ?? null;
  return { ld, tabulka };
}

/**
 * Celá kontrola. `nacti(cesta)` vrací HTML stránky (nebo ''), `koren` = kořen repa pro kontrolu kódu (null = přeskočit).
 * Vrací { poplach: [{co, ukazka}], varovani: [{co, ukazka}] } – stejný tvar jako scripts/check-fund-data.mjs.
 */
export async function kontrolaCistyIndex({ nacti, koren = '.' }) {
  const poplach = [], varovani = [];
  const vynosyP = [], vynosyV = [], jmena = [], nejde = [], zbytecne = [], ld = [];
  for (const [slug, druh] of Object.entries(STEJNY_PODKLAD)) {
    const html = await nacti(`/nejlepsi-etf/${slug}`);
    const radky = html ? radkyZPayloadu(html) : [];
    if (!radky.length) { nejde.push(`${slug}: stránka se nenačetla nebo nemá data tabulky`); continue; }
    const o = odchylkyVynosu(slug, radky);
    vynosyP.push(...o.poplach); vynosyV.push(...o.varovani); zbytecne.push(...o.zbytecne);
    if (druh === 'akcie') jmena.push(...ciziPodleJmena(radky).map((x) => `${slug.replace(/^nejlepsi-|-etf$/g, '')}: ${x}`));
    const p = prvniFondy(html);
    if (p.ld && p.tabulka && p.ld !== p.tabulka) ld.push(`${slug}: strukturovaná data začínají ${p.ld}, tabulka ${p.tabulka}`);
  }
  const levne = await nacti('/nejlepsi-etf/nejlevnejsi-etf');
  if (levne) { const p = prvniFondy(levne); if (p.ld && p.tabulka && p.ld !== p.tabulka) ld.push(`nejlevnejsi-etf: strukturovaná data začínají ${p.ld}, tabulka ${p.tabulka}`); }

  if (jmena.length) poplach.push({ co: `Žebříček na jeden index obsahuje fond, který čistý index nesleduje – sektor, varianta nebo strategie (${jmena.length}); src/lib/etf-data.ts (cistyIndex, MIMO_CISTY_INDEX)`, ukazka: jmena.slice(0, 12) });
  if (vynosyP.length) poplach.push({ co: `Žebříček na jeden podklad: výnos fondu se výrazně liší od ostatních – jiný podklad, nebo chybná data (${vynosyP.length}); vyřadit filtrem, skrýt výnos (src/lib/vynosNeovereny.ts), nebo ověřit a zapsat do OVERENY_ROZDIL`, ukazka: vynosyP.slice(0, 12) });
  if (vynosyV.length) varovani.push({ co: `Žebříček na jeden podklad: výnos fondu se liší od ostatních víc než o poplatek – prověřit (${vynosyV.length})`, ukazka: vynosyV.slice(0, 12) });
  if (ld.length) poplach.push({ co: `Strukturovaná data žebříčku (ItemList) začínají jiným fondem než tabulka (${ld.length})`, ukazka: ld });
  if (zbytecne.length) varovani.push({ co: `OVERENY_ROZDIL (scripts/kontrola-cisty-index.mjs): fond už rozdíl nevykazuje – položku smazat (${zbytecne.length})`, ukazka: zbytecne });
  if (nejde.length) varovani.push({ co: `Kontrolu čistého indexu nešlo u části žebříčků provést (${nejde.length})`, ukazka: nejde });
  if (koren != null) {
    try { const k = kontrolaKodu(koren); if (k.length) poplach.push({ co: `Žebříčky na jeden index: definice v kódu si neodpovídají (${k.length})`, ukazka: k }); }
    catch (e) { varovani.push({ co: `Kontrolu kódu čistého indexu se nepodařilo provést: ${e.message}`, ukazka: [] }); }
  }
  return { poplach, varovani };
}

// Samostatné spuštění.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const web = (process.argv[2] || 'https://etfpruvodce.cz').replace(/\/$/, '');
  const nacti = async (cesta) => { try { const r = await fetch(`${web}${cesta}`); return r.ok ? await r.text() : ''; } catch { return ''; } };
  const v = await kontrolaCistyIndex({ nacti });
  console.log(`KONTROLA ČISTÉHO INDEXU – ${web}`);
  for (const [nadpis, polozky] of [['POPLACH', v.poplach], ['VAROVÁNÍ', v.varovani]]) {
    for (const p of polozky) { console.log(`\n${nadpis}: ${p.co}`); for (const u of p.ukazka) console.log(`  - ${u}`); }
  }
  if (!v.poplach.length && !v.varovani.length) console.log('\n✅ Bez nálezu.');
  process.exit(v.poplach.length ? 1 : 0);
}
