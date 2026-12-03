#!/usr/bin/env node
/**
 * HLÍDAČ „CHYBĚJÍCÍ DIVIDENDA DISTRIBUČNÍ TŘÍDY“ (revize žebříčků 2. 12. 2026; pravidlo č. 1, bod 4).
 *
 * PROČ: výnosy webu jsou s reinvesticí dividend. Zdroj dat ale výplatu do řady distribuční třídy připisuje se zpožděním
 * (dny až týdny po ex-dni, někdy vůbec) – do té doby je výnos za VŠECHNA období nižší o celou výplatu.
 * 2. 12. 2026: iShares Core MSCI Europe Dist (IQQY, 10,8 mld. €) za rok +14,58 % EUR vedle akumulační třídy EUNK
 * +15,02 %; emitent +15,41 / +15,43 %; burza (Yahoo, s dividendami) IQQY.DE +14,91 %, EUNK.DE +14,99 %. Výplatu
 * s ex-dnem 19. 11. 2026 (0,1474 EUR = 0,37 %) burza má, zdroj ne. Ten samý den u desítek tříd iShares a Vanguard
 * (dluhopisové s pololetní výplatou −1,5 až −2,9 %). Scraper seznam výplat od zdroje stahuje (features=DIVIDENDS
 * v témže volání jako řadu), ale NEUKLÁDÁ – v databázi je jen součet za 12 měsíců a výnos (dividends_12m_numeric,
 * current_dividend_yield_numeric), ze kterých se čerstvě chybějící výplata poznat nedá.
 *
 * CO HLÍDÁ (tři na sobě nezávislé věci):
 *  1. DVOJČATA: distribuční × akumulační třída téhož fondu ke stejnému dni (returns_as_of). Zaostání distribuční třídy
 *     vzorem „jednorázový schod“ (od nejkratšího období se zaostáním ≥ 0,25 % zaostávají stejně všechna delší) = chybí
 *     výplata. Web takovou třídu sám skrývá („—“, src/lib/tridyFondu.ts `vynosTridNesedi`, průchod chybějící výplaty); tady je
 *     NEZÁVISLÁ implementace nad databází (vlastní klíč dvojčat – záměrně přísnější, vlastní výpočet schodu) a srovnání
 *     s tím, co ukazuje web. Rozdíl mezi třídami BEZ vzoru schodu (jiná chyba zdroje) se hlásí zvlášť k prověření.
 *  2. KALENDÁŘ: `dividendaPoTerminu` – ze seznamu výplat, který zdroj u fondu vede, plyne obvyklý rozestup; když od
 *     poslední výplaty uplynulo víc než rozestup + rezerva 7 dní, výplata u zdroje nejspíš chybí. Pro třídy BEZ akumulačního
 *     dvojčete (dividendové fondy – nejvyšší výplaty, nejvyšší chyba). Od 3. 12. 2026 ji denní kontrola pouští nad
 *     sloupcem etf_funds.dividend_history (blok „kolo10 dividendy“ část c) a hlásí třídy, kterým zdroj výplatu nejspíš
 *     nezapočítal; blok kolo7 C ji používá tam, kde burzu (Yahoo) nejde ověřit. WEB se podle kalendáře NEMĚNÍ
 *     (rozhodnutí majitele 3. 12. 2026) – pravidlo v src/lib/kalendarVyplat.ts je za vypnutým přepínačem; naměřená
 *     spolehlivost tamtéž a v ZAMERNA-ROZHODNUTI.md „Kalendář výplat“.
 *  3. Distribuční třídy bez dvojčete se sem vracejí jako seznam (`bezDvojcete`) – denní kontrola podle něj vybírá, které
 *     fondy ověřit burzou.
 *
 * Čistý modul (žádná síť) + samostatné spuštění:
 *   SUPABASE_KEY=… node scripts/kontrola-dividend.mjs            (výpis nad databází; klíč i z .secrets/supabase.env)
 * Test: scripts/dividendaTridy.test.mjs (npm test).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Práh zaostání v % poměru růstu (1+Dist)/(1+Acc) − 1. Stejná hodnota jako PRAH_DIVIDENDY webu – shodu hlídá test. */
export const PRAH = 0.25;
const OBDOBI = ['1m', '3m', '6m', '1y'];

const VYPLATA = /\b(acc|accu|accumulating|accumulation|capitalisation|capitalization|dist|dis|distributing|distribution|inc|income|ukdis|ukacc)\b/gi;
/** Klíč „stejný fond, liší se jen způsob výplaty“. Záměrně jinak (a přísněji) než klicTridy webu: z názvu se odebere
 *  jen označení výplaty a písmeno třídy Xtrackers/Amundi (1C/1D, C/D) – měna i zajištění v klíči ZŮSTÁVAJÍ, takže
 *  dvojice se liší opravdu jen výplatou. Méně dvojic než web = v pořádku (kontrola ověřuje, co umí rozpoznat sama). */
export function klicVyplaty(f) {
  const n = String(f.name ?? '');
  if (!/\b(ETF|ETC|ETP|ETN)\b/i.test(n) || f.is_leveraged) return null;
  const zaklad = n.replace(VYPLATA, ' ').replace(/\b(\d)[CD]\b/g, '$1').replace(/\b[CD]\b(?=\s*$|\s*\))/g, ' ')
    .replace(/[^A-Za-z0-9]+/g, ' ').trim().toLowerCase();
  return `${f.fund_provider ?? ''}|${zaklad}`;
}
const jeDist = (f) => /distrib/i.test(String(f.distribution_policy ?? ''));
const jeAcc = (f) => /accum/i.test(String(f.distribution_policy ?? ''));
const rust = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) <= -100 ? null : 1 + Number(v) / 100);

/** Zaostání distribuční třídy za akumulační v jednotlivých obdobích (v %, záporné = distribuční níž; null = chybí). */
export function zaostani(d, a) {
  return OBDOBI.map((o) => { const x = rust(d[`return_${o}`]), y = rust(a[`return_${o}`]); return x == null || y == null ? null : (x / y - 1) * 100; });
}

/** Vzor chybějící výplaty: existuje období, od kterého distribuční třída zaostává o ≥ PRAH a všechna DELŠÍ období
 *  (aspoň jedno) zaostávají o totéž ± max(0,2; 40 % zaostání). Vrací { od, rozdil } nebo null. */
export function schod(d, a) {
  const z = zaostani(d, a);
  for (let i = 0; i < z.length - 1; i++) {
    if (z[i] == null || z[i] > -PRAH) continue;
    const dal = z.slice(i + 1).filter((x) => x != null);
    if (!dal.length) continue;
    const mez = Math.max(0.2, 0.4 * -z[i]);
    if (dal.every((x) => Math.abs(x - z[i]) <= mez)) return { od: OBDOBI[i], rozdil: z[i] };
  }
  return null;
}

/**
 * fondy: řádky etf_funds (isin, name, fund_provider, primary_ticker, distribution_policy, is_leveraged, returns_as_of,
 * fund_size_numeric, return_1m, return_3m, return_6m, return_1y). Vrací:
 *   vzor        – distribuční třídy se vzorem chybějící výplaty [{ isin, ticker, nazev, velikost, od, rozdil, proti }]
 *   bezVzoru    – dvojice, které se v některém období liší o ≥ 2 × PRAH, ale vzor schodu nemají (k prověření)
 *   bezDvojcete – ISINy distribučních tříd, pro které akumulační dvojče ke stejnému dni není
 */
export function chybejiciDividendy(fondy) {
  const skupiny = new Map();
  for (const f of fondy) {
    const k = f.returns_as_of ? klicVyplaty(f) : null;
    if (!k) continue;
    const klic = `${k}|${String(f.returns_as_of).slice(0, 10)}`;
    if (!skupiny.has(klic)) skupiny.set(klic, []);
    skupiny.get(klic).push(f);
  }
  const vzor = [], bezVzoru = [], sDvojcetem = new Set();
  for (const g of skupiny.values()) {
    const acc = g.filter(jeAcc), dist = g.filter(jeDist);
    if (!acc.length || !dist.length) continue;
    for (const d of dist) {
      sDvojcetem.add(d.isin);
      const s = acc.map((a) => ({ a, s: schod(d, a) })).filter((x) => x.s);
      const popis = { isin: d.isin, ticker: d.primary_ticker ?? null, nazev: String(d.name ?? ''), velikost: d.fund_size_numeric == null ? null : Number(d.fund_size_numeric) };
      if (s.length && s.length * 2 >= acc.length) {
        const nej = s.sort((x, y) => y.s.rozdil - x.s.rozdil)[0];
        vzor.push({ ...popis, od: nej.s.od, rozdil: nej.s.rozdil, proti: s.map((x) => x.a.primary_ticker ?? x.a.isin) });
        continue;
      }
      // Bez vzoru: největší rozdíl (kterýmkoli směrem) proti první akumulační třídě.
      const z = zaostani(d, acc[0]).map((x, i) => [OBDOBI[i], x]).filter(([, x]) => x != null).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0];
      if (z && Math.abs(z[1]) >= 2 * PRAH) bezVzoru.push({ ...popis, obdobi: z[0], rozdil: z[1], proti: [acc[0].primary_ticker ?? acc[0].isin], rada: zaostani(d, acc[0]) });
    }
  }
  const bezDvojcete = new Set(fondy.filter((f) => jeDist(f) && !sDvojcetem.has(f.isin)).map((f) => f.isin));
  return { vzor, bezVzoru, bezDvojcete };
}

/* ── KALENDÁŘ VÝPLAT ────────────────────────────────────────────────────────────────────────────────────────────── */
const OBVYKLE_DNI = [[/month/i, 31], [/quarter/i, 92], [/semi|half/i, 183], [/annual|year/i, 365]];
const dnu = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 864e5);
const plus = (d, n) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);
/** Rezerva a strop kalendáře – stejné hodnoty jako web (src/lib/kalendarVyplat.ts REZERVA_DNI / STROP_DNI); shodu hlídá
 *  test. Měření 3. 12. 2026 (ZAMERNA-ROZHODNUTI.md „Kalendář výplat“): ex-den se proti kalendáři posouvá o 0 nebo 7 dní. */
export const REZERVA = 7;
export const STROP = 45;

/**
 * Má už fond podle svého kalendáře výplat mít další výplatu, kterou zdroj nevede?
 *   datumy    – dny výplat, které zdroj u fondu vede (YYYY-MM-DD, nebo položky { date } ze sloupce dividend_history;
 *               libovolné pořadí; stačí posledních ~14 měsíců)
 *   frekvence – distribution_frequency z DB („Monthly“, „Quarterly“, „Semi annually“, „Annually“)
 *   kDni      – den, ke kterému se ptáme (returns_as_of fondu)
 * NEZÁVISLÁ a záměrně PŘÍSNĚJŠÍ implementace než web (src/lib/kalendarVyplat.ts bere medián posledních 3 rozestupů a umí
 * fond po změně četnosti): tady rozestup = medián VŠECH rozestupů v seznamu a kalendář platí, jen když je seznam celý
 * pravidelný (každý rozestup do ± max(10 dní, 25 %) od mediánu) a odpovídá uváděné četnosti. Jeden nebo žádný rozestup =
 * obvyklý rozestup četnosti. Co tahle funkce hlásí, musí hlásit i web; opačně to platit nemusí.
 * Vrací { ocekavana, posledni, rozestup, poTerminu } – poTerminu = dní po rezervě – nebo null (seznam prázdný, kalendář
 * nejde sestavit, není po termínu, nebo je po termínu víc než STROP dní = fond výplatu nejspíš vynechal).
 * `{ poStropu: true }` vrací naopak JEN případy po stropu (web už neskrývá – denní kontrola je hlásí k ručnímu ověření).
 */
export function dividendaPoTerminu(datumy, frekvence, kDni, { poStropu = false } = {}) {
  const d = [...new Set((datumy ?? []).map((x) => String(x?.date ?? x).slice(0, 10)).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x <= kDni))].sort();
  if (!d.length) return null;
  const rozestupy = d.slice(1).map((x, i) => dnu(d[i], x));
  const obvykle = OBVYKLE_DNI.find(([re]) => re.test(String(frekvence ?? '')))?.[1] ?? null;
  let rozestup = obvykle;
  if (rozestupy.length >= 2) {
    const serazene = [...rozestupy].sort((a, b) => a - b);
    rozestup = serazene[serazene.length >> 1];
    if (rozestupy.some((r) => Math.abs(r - rozestup) > Math.max(10, 0.25 * rozestup))) return null; // nepravidelný seznam
  } else if (rozestupy.length === 1 && obvykle && (rozestupy[0] > obvykle * 1.6 || rozestupy[0] < obvykle * 0.6)) return null;
  if (!rozestup) return null;
  // Seznam, jehož rozestupy neodpovídají uváděné frekvenci (zdroj část výplat nemá vůbec), kalendář nedává.
  if (obvykle && (rozestup > obvykle * 1.6 || rozestup < obvykle * 0.6)) return null;
  const posledni = d.at(-1), ocekavana = plus(posledni, rozestup);
  const po = dnu(ocekavana, kDni);
  if (poStropu) return po > STROP ? { ocekavana, posledni, rozestup, poTerminu: po - REZERVA } : null;
  return po > REZERVA && po <= STROP ? { ocekavana, posledni, rozestup, poTerminu: po - REZERVA } : null;
}

// Samostatné spuštění: výpis nad databází.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let klic = process.env.SUPABASE_KEY;
  try { klic ??= readFileSync('.secrets/supabase.env', 'utf8').match(/^SUPABASE_KEY=(.+)$/m)?.[1]?.trim(); } catch { /* níže */ }
  if (!klic) { console.error('Chybí SUPABASE_KEY'); process.exit(2); }
  const fondy = [];
  for (let od = 0; ; od += 1000) {
    const r = await fetch(`https://nbhwnatadyubiuadfakx.supabase.co/rest/v1/etf_funds?select=isin,name,fund_provider,primary_ticker,distribution_policy,is_leveraged,returns_as_of,fund_size_numeric,return_1m,return_3m,return_6m,return_1y&scraping_date=gte.${new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)}&order=isin`,
      { headers: { apikey: klic, Authorization: `Bearer ${klic}`, Range: `${od}-${od + 999}` } }).then((x) => x.json());
    if (!Array.isArray(r)) { console.error('Čtení databáze selhalo'); process.exit(2); }
    fondy.push(...r);
    if (r.length < 1000) break;
  }
  const v = chybejiciDividendy(fondy);
  const cz = (x) => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(2).replace('.', ',')} %`;
  const podleVelikosti = (a, b) => (b.velikost ?? 0) - (a.velikost ?? 0);
  console.log(`CHYBĚJÍCÍ DIVIDENDA (${fondy.length} čerstvých fondů, ${fondy.filter(jeDist).length} distribučních, z toho ${v.bezDvojcete.size} bez akumulačního dvojčete)`);
  console.log(`\nVzor chybějící výplaty – web má skrývat (${v.vzor.length}):`);
  for (const x of v.vzor.sort(podleVelikosti)) console.log(`  ${x.isin} ${String(x.ticker ?? '').padEnd(6)} ${x.nazev.slice(0, 52).padEnd(52)} ${String(Math.round(x.velikost ?? 0)).padStart(6)} mil. €  od ${x.od.padEnd(2)} ${cz(x.rozdil)} proti ${x.proti.join(', ')}`);
  console.log(`\nRozdíl mezi třídami bez vzoru výplaty – prověřit (${v.bezVzoru.length}):`);
  for (const x of v.bezVzoru.sort(podleVelikosti)) console.log(`  ${x.isin} ${String(x.ticker ?? '').padEnd(6)} ${x.nazev.slice(0, 52).padEnd(52)} ${String(Math.round(x.velikost ?? 0)).padStart(6)} mil. €  ${x.rada.map((r, i) => `${OBDOBI[i]} ${r == null ? '—' : cz(r)}`).join(', ')} proti ${x.proti.join(', ')}`);
}
