import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase';
import { zobrazovanyTicker, platnyTicker, SLOUPCE_TICKERU } from '@/lib/ticker';
import { CERSTVOST_DNI, nabidkaOd } from '@/lib/etf-data';
import { nejcastejsiDatumVynosu, datumVynosuIso } from '@/lib/datumVynosu';
import { TRHY, ODLEHLA_PB, ODLEHLA_PB_JINY_INDEX, JINY_INDEX, MIN_VELIKOST_VITEZE, MIN_FONDU, type Trh } from '@/data/trhyDvojcata';
import { RIZIKO_POLE, klicTridy, vynosTridNesedi, KALENDAR_VYPLAT_SKRYVA, type RizikoPole, type VynosTridNesedi } from '@/lib/tridyFondu';
import { sNeoverenymi } from '@/lib/vynosNeovereny';
import { jednouZaBuild, vPametiNaCas } from '@/lib/buildMemo';
import { opravIndexy } from '@/lib/opravyIndexu';

/* Výpočet pro homepage sekci „Nejlevnější, největší a nejvýkonnější ETF podle trhu“.
   Jeden dotaz (~130 fondů) při ISR renderu, nic na návštěvníka. Pravidlo č. 1:
   - jen čerstvá data (scraping_date ≤ CERSTVOST_DNI), null hodnoty se vynechají,
   - odlehlá hodnota (> ODLEHLA_PB od mediánu trhu) nevyhraje a nepočítá se do rozpětí,
   - méně než MIN_FONDU platných fondů → řádek bez čísla („—“). */

export interface FondTrhu {
  isin: string;
  nazev: string;
  ticker: string | null;
  /** Emitent (fund_provider) – zobrazí se místo tickeru, když fond ticker nemá. */
  emitent: string | null;
  ter: number | null;
  velikost: number | null;
  r1: number | null;
  scrapingDate: string | null;
  /** Den, ke kterému platí výnosy fondu (returns_as_of, src/lib/datumVynosu.ts). */
  returnsAsOf?: string | null;
  /** Akumulační třída – při shodě TER má přednost (začátečníkům radíme akumulační). */
  acc: boolean;
}

export interface RadekTrhu {
  trh: Pick<Trh, 'id' | 'label' | 'index' | 'href'>;
  pocet: number;
  nejlevnejsi: FondTrhu | null;
  stejnyTer: number; // kolik dalších fondů má stejné TER jako vítěz
  nejvetsi: FondTrhu | null;
  /** Medián výnosu 12 měs. v Kč přes platné fondy trhu (bez odlehlých). */
  median: number | null;
  min: number | null;
  max: number | null;
  nejvykonnejsi: FondTrhu | null;
  odlehle: FondTrhu[];
  /** Fondy s výnosem k JINÉMU dni než většina trhu (zpožděná řada u zdroje, i jen o 1 den – 31. 10. 2026) – mimo
   *  medián, test odlehlé hodnoty a „nejvýkonnější“ (srovnávala by se různá období); výnos platí k jejich vlastnímu dni. */
  pozadu: FondTrhu[];
  nejstarsi: string | null;
}

/**
 * PRAVIDLO „NEJLEVNĚJŠÍ FOND“ – jedno pro homepage i žebříčky (revize kola 4, 18. 10. 2026).
 * Dřív homepage u S&P 500 ukazovala SPYL (Acc) a žebříček SPY5 (Dist) – oba TER 0,03 %.
 *   1. kandidáti: čerstvá data (scraping_date ≤ CERSTVOST_DNI), TER > 0 (TER 0 = chyba zdroje),
 *      velikost ≥ MIN_VELIKOST_VITEZE (100 mil. €),
 *   2. nejnižší TER,
 *   3. při shodě TER fond s výnosem za 12 měsíců před fondem bez roční historie (majitel 5. 12. 2026: homepage
 *      ukazovala u „Celý svět“ nový fond VALL s „—“ ve sloupci výnosu, přestože 4 další fondy mají stejné TER),
 *   4. při shodě akumulační třída (distribution_policy obsahuje „accum“) před distribuční,
 *   5. při shodě i v tom větší fond (fund_size_numeric).
 * Žebříčky mají převzít `porovnejNejlevnejsi` + `jeAkumulacni` (stejné pořadí kritérií).
 */
export const jeAkumulacni = (distributionPolicy: unknown) => /accum/i.test(String(distributionPolicy ?? ''));
export function porovnejNejlevnejsi(
  a: { ter: number | null; acc: boolean; velikost: number | null; r1?: number | null },
  b: { ter: number | null; acc: boolean; velikost: number | null; r1?: number | null },
) {
  return (a.ter ?? Infinity) - (b.ter ?? Infinity)
    || Number(b.r1 != null) - Number(a.r1 != null)
    || Number(b.acc) - Number(a.acc)
    || (b.velikost ?? 0) - (a.velikost ?? 0);
}

const kratky = (n: string) => n.replace(/\s+UCITS\b.*$/i, '').replace(/\s+\(.*?\)\s*$/, '').trim();
export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Čistý výpočet nad načtenými fondy (exportovaný kvůli testu odlehlé hodnoty). */
export function spocitejTrh(trh: Trh, fondy: FondTrhu[], ted = Date.now()): RadekTrhu {
  const cerstve = fondy.filter((f) => f.scrapingDate && ted - new Date(f.scrapingDate).getTime() < CERSTVOST_DNI * 864e5);
  // Medián, test odlehlé hodnoty i vítěz jen z fondů se STEJNÝM dnem výnosů jako většina (31. 10. 2026). Dřív se
  // vyřazovaly jen fondy > MAX_ZPOZDENI_PRAC_DNI pozadu; tři třídy UBS MSCI EM s řadou zdroje o 1–2 dny pozadu
  // (returns_as_of 26./27. 10. vs. většina 28. 10., EM mezitím +2,6 %) pak měly legitimně o ~2,5 p. b. nižší výnos
  // 12 m a skončily jako „odlehlé“ (= neověřený výnos skrytý na celém webu), i když jsou ke svému dni správně.
  // Fond s jiným dnem jde do `pozadu`: ukáže se s vlastním datem, nevyhrává a není „neověřený“ (ZAMERNA-ROZHODNUTI.md).
  const sR1 = cerstve.filter((f) => f.r1 != null);
  const den = (f: FondTrhu) => datumVynosuIso({ returns_as_of: f.returnsAsOf, scraping_date: f.scrapingDate });
  const vetsina = nejcastejsiDatumVynosu(sR1.map((f) => ({ returns_as_of: f.returnsAsOf, scraping_date: f.scrapingDate })))
    ?.toISOString().slice(0, 10) ?? null;
  const pozadu = vetsina == null ? [] : sR1.filter((f) => den(f) !== vetsina);
  const sVynosem = sR1.filter((f) => !pozadu.includes(f));
  // Medián jen z fondů na HLAVNÍ index trhu (2. 12. 2026): fond na příbuzný index s malými firmami (JINY_INDEX –
  // MSCI EM IMI, ACWI IMI, FTSE Global All Cap) se od něj liší skutečně, ne chybou dat (IS3N −1,7 p. b. = emitent i burza).
  // Do mediánu se nepočítá a odlehlý je až od ODLEHLA_PB_JINY_INDEX. Kdyby hlavních fondů bylo málo, medián ze všech.
  const hlavni = sVynosem.filter((f) => !JINY_INDEX[f.isin]);
  const med0 = median((hlavni.length >= MIN_FONDU ? hlavni : sVynosem).map((f) => f.r1!));
  const odlehle = med0 == null ? [] : sVynosem.filter((f) => Math.abs(f.r1! - med0) > (JINY_INDEX[f.isin] ? ODLEHLA_PB_JINY_INDEX : ODLEHLA_PB));
  const platneVynosy = sVynosem.filter((f) => !odlehle.includes(f));
  const velke = (xs: FondTrhu[]) => xs.filter((f) => (f.velikost ?? 0) >= MIN_VELIKOST_VITEZE);

  const sTer = velke(cerstve.filter((f) => f.ter != null && f.ter > 0))
    .sort(porovnejNejlevnejsi);
  const nejlevnejsi = sTer[0] ?? null;
  const stejnyTer = nejlevnejsi ? sTer.filter((f) => f !== nejlevnejsi && f.ter === nejlevnejsi.ter).length : 0;
  const nejvetsi = [...cerstve].filter((f) => f.velikost != null).sort((a, b) => b.velikost! - a.velikost!)[0] ?? null;
  const dost = platneVynosy.length >= MIN_FONDU;
  const vyn = platneVynosy.map((f) => f.r1!);
  const nejvykonnejsi = dost ? velke(platneVynosy).sort((a, b) => b.r1! - a.r1!)[0] ?? null : null;
  const nejstarsi = cerstve.map((f) => f.scrapingDate!).sort()[0] ?? null;

  return {
    trh: { id: trh.id, label: trh.label, index: trh.index, href: trh.href },
    pocet: cerstve.length,
    nejlevnejsi: cerstve.length >= MIN_FONDU ? nejlevnejsi : null,
    stejnyTer,
    nejvetsi: cerstve.length >= MIN_FONDU ? nejvetsi : null,
    median: dost ? median(vyn) : null,
    min: dost ? Math.min(...vyn) : null,
    max: dost ? Math.max(...vyn) : null,
    nejvykonnejsi,
    odlehle,
    pozadu,
    nejstarsi,
  };
}

/** Jeden dotaz na fondy všech trhů (React cache) – z něj nactiTrhy, odlehleIsiny i kotvyRizika (žádný dotaz navíc). */
async function dotazFondyTrhu(): Promise<Record<string, unknown>[]> {
  const isiny = TRHY.flatMap((t) => t.isins);
  const { data, error } = await supabaseAdmin
    .from('etf_funds')
    .select(`isin, name, fund_provider, ter_numeric, fund_size_numeric, return_1y_czk, scraping_date, returns_as_of, distribution_policy, ${RIZIKO_POLE.join(', ')}, ${SLOUPCE_TICKERU.join(', ')}`)
    .in('isin', isiny);
  if (error || !data) throw new Error(`fondy trhů: ${error?.message ?? 'bez dat'}`);
  return data as unknown as Record<string, unknown>[];
}
// Při buildu jednou za proces a chyba = spadlý build (src/lib/buildMemo.ts, 31. 10. 2026); jinak jako dřív:
// chyba = null (raději sekci neukázat než ukázat nesmysl).
const nactiFondyTrhu = cache(async (): Promise<Record<string, unknown>[] | null> =>
  jednouZaBuild('fondyTrhu', dotazFondyTrhu) ?? vPametiNaCas('fondyTrhu', TRIDY_TTL_MS, dotazFondyTrhu).catch(() => null));

/** Výpočet trhů z načtených řádků (sdílí ho nactiTrhy a getScreenerRows – API route nemá React cache). */
export function trhyZRadku(data: Record<string, unknown>[] | null): RadekTrhu[] | null {
  if (!data) return null;
  const podleIsin = new Map<string, FondTrhu>(
    data.map((r) => [String(r.isin), {
      isin: String(r.isin),
      nazev: kratky(String(r.name ?? r.isin)),
      ticker: zobrazovanyTicker(r), // jeden ticker webu (src/lib/ticker.ts)
      emitent: r.fund_provider == null ? null : String(r.fund_provider),
      ter: r.ter_numeric == null ? null : Number(r.ter_numeric),
      velikost: r.fund_size_numeric == null ? null : Number(r.fund_size_numeric),
      r1: r.return_1y_czk == null ? null : Number(r.return_1y_czk),
      scrapingDate: r.scraping_date == null ? null : String(r.scraping_date),
      returnsAsOf: r.returns_as_of == null ? null : String(r.returns_as_of),
      acc: jeAkumulacni(r.distribution_policy),
    }]),
  );
  return TRHY.map((t) => spocitejTrh(t, t.isins.map((i) => podleIsin.get(i)).filter((f): f is FondTrhu => Boolean(f))));
}

export const nactiTrhy = cache(async (): Promise<RadekTrhu[] | null> => trhyZRadku(await nactiFondyTrhu()));

/** Odlehlé ISINy z vypočtených trhů ∪ ověřené chyby zdroje (NEOVERENE_VYNOSY, src/lib/vynosNeovereny.ts – kolo 8:
 *  jeden seznam pro detail, srovnávač `_vynX`, žebříčky, porovnání i hledání). */
export const odlehleZTrhu = (trhy: RadekTrhu[] | null) => sNeoverenymi((trhy ?? []).flatMap((t) => t.odlehle.map((f) => f.isin)));

/** ISINy fondů s výnosem mimo svůj trh (> ODLEHLA_PB od mediánu) – JEDEN seznam pro detail, žebříčky, srovnávač
 *  i porovnání (src/lib/vynosNeovereny.ts). Stojí na `nactiTrhy` (React cache) → na stránce, která trhy už načítá,
 *  žádný dotaz navíc. Chyba dotazu = prázdná množina (stejně jako dřív detail). */
export const odlehleIsiny = cache(async (): Promise<Set<string>> => {
  const [trhy, tridy] = await Promise.all([nactiTrhy(), tridyVynosNesedi()]);
  return new Set([...odlehleZTrhu(trhy), ...tridy.keys()]);
});

/**
 * VÝNOS TŘÍDY NESEDÍ S JINOU TŘÍDOU TÉHOŽ FONDU (kolo 8, src/lib/tridyFondu.ts `vynosTridNesedi`). Potřebuje celou
 * nabídku (sourozenci + kotva indexu) → jeden lehký dotaz (14 sloupců, ~5 200 řádků po 1 000) na render, React cache.
 * Od 2. 12. 2026 i výplata a výnosy za 1/3/6 měsíců – jemné pravidlo chybějící dividendy distribuční třídy.
 * NE unstable_cache: kratší revalidate by zkrátil ISR interval stránek (detail 30 dní) – viz src/lib/backtest/engine.ts.
 * Srovnávač (getScreenerRows) počítá totéž ze svých řádků bez dotazu navíc. Chyba dotazu = prázdná mapa (jako dřív).
 */
export type TridaVynosNesedi = VynosTridNesedi & { tickery: string[] };

/**
 * SEZNAMY VÝPLAT distribučních tříd (etf_funds.dividend_history + četnost) pro kalendář výplat (src/lib/kalendarVyplat.ts,
 * 3. 12. 2026). ZVLÁŠTNÍ dotaz, který SMÍ selhat: sloupec přidává ruční migrace (etf-astro
 * scraper/migrace/2026-12-02_dividend_history.sql) a explicitní select sloupce, který v tabulce není, vrací chybu – kdyby
 * byl ve společném dotazu tříd, shodil by všechna pravidla tříd (za běhu) nebo celý build. Chyba / chybějící sloupec =
 * prázdná mapa → kalendář nic neskrývá (seznam neznámý) a ostatní pravidla běží dál; že sloupec chybí nebo se neplní,
 * hlásí denní kontrola (scripts/check-fund-data.mjs, blok „kolo10 dividendy“). ~1 700 řádků, jen distribuční třídy.
 */
export type HistorieVyplat = Map<string, { distribution_frequency: string | null; dividend_history: unknown }>;
async function dotazHistorieVyplat(): Promise<HistorieVyplat> {
  const m: HistorieVyplat = new Map();
  try {
    for (let od = 0; od < 20000; od += 1000) {
      const { data, error } = await supabaseAdmin.from('etf_funds')
        .select('isin, distribution_frequency, dividend_history')
        .eq('distribution_policy', 'Distributing').not('dividend_history', 'is', null)
        .gte('scraping_date', nabidkaOd()).order('isin').range(od, od + 999);
      if (error || !data) throw new Error(error?.message ?? 'bez dat');
      for (const r of data as unknown as { isin: string; distribution_frequency: string | null; dividend_history: unknown }[])
        m.set(r.isin, { distribution_frequency: r.distribution_frequency ?? null, dividend_history: r.dividend_history });
      if (data.length < 1000) break;
    }
  } catch (e) {
    const zprava = e instanceof Error ? e.message : String(e);
    // Jen CHYBĚJÍCÍ SLOUPEC (migrace ještě neproběhla; Postgres 42703 „column … does not exist“) se bere jako „seznamy
    // nejsou“. Jiná chyba (síť, výpadek DB) se nespolkne: při buildu po 3 pokusech build spadne (raději nenasadit než
    // upéct 30denní stránky bez kontroly – src/lib/buildMemo.ts), za běhu ji zachytí volající (prázdná mapa na 1 pokus).
    if (!/42703|does not exist|dividend_history/i.test(zprava)) throw e;
    console.warn(`[kalendář výplat] sloupec dividend_history v etf_funds není (${zprava}) – kalendář výplat se nepoužije`);
    return new Map();
  }
  return m;
}
/** Při buildu jednou za proces, za běhu nejvýš TRIDY_TTL_MS v paměti instance (stejně jako třídy fondů).
 *  Dokud web podle kalendáře neskrývá (KALENDAR_VYPLAT_SKRYVA = false, rozhodnutí majitele 3. 12. 2026), NENAČÍTÁ SE NIC –
 *  žádný dotaz ani přenos dat navíc. */
export const historieVyplat = cache(async (): Promise<HistorieVyplat> =>
  !KALENDAR_VYPLAT_SKRYVA ? new Map() : jednouZaBuild('historieVyplat', dotazHistorieVyplat) ?? vPametiNaCas('historieVyplat', TRIDY_TTL_MS, dotazHistorieVyplat).catch(() => new Map()));
/** Řádky fondů doplněné o seznam výplat a četnost (jen distribuční třídy se seznamem). */
export function sHistoriiVyplat<T extends Record<string, unknown>>(radky: T[], historie: HistorieVyplat): T[] {
  if (!historie.size) return radky;
  return radky.map((r) => { const h = historie.get(String(r.isin)); return h ? { ...r, ...h } : r; });
}

async function dotazTridy(): Promise<Map<string, TridaVynosNesedi>> {
  const radky: Record<string, unknown>[] = [];
  for (let od = 0; od < 20000; od += 1000) {
    const { data, error } = await supabaseAdmin.from('etf_funds')
      .select('isin, name, fund_provider, primary_ticker, returns_as_of, index_name, is_leveraged, distribution_policy, return_1m, return_3m, return_6m, return_1y, return_3y, return_5y')
      .gte('scraping_date', nabidkaOd()).not('name', 'is', null).order('isin').range(od, od + 999);
    if (error || !data) throw new Error(`třídy fondů: ${error?.message ?? 'bez dat'}`);
    radky.push(...opravIndexy(data as Record<string, unknown>[]));
    if (data.length < 1000) break;
  }
  return tridyZRadku(sHistoriiVyplat(radky, await historieVyplat()));
}
// Při buildu jednou za proces (~1,5 MB; bez toho 1,5 MB na KAŽDÝ předgenerovaný detail a dvojici) a chyba = spadlý build
// (src/lib/buildMemo.ts, 31. 10. 2026). Mimo build jako dřív: React cache, chyba = prázdná mapa.
// Za běhu nejvýš 1 h stará kopie v paměti instance (19. 11. 2026: překročený egress Supabase – dřív dotaz při každém
// přegenerování stránky, src/lib/buildMemo.ts `vPametiNaCas`).
export const TRIDY_TTL_MS = 60 * 60 * 1000;
export const tridyVynosNesedi = cache(async (): Promise<Map<string, TridaVynosNesedi>> =>
  jednouZaBuild('tridyVynosNesedi', dotazTridy) ?? vPametiNaCas('tridyVynosNesedi', TRIDY_TTL_MS, dotazTridy).catch(() => new Map()));
/** Čistý výpočet (sdílí getScreenerRows): ISIN → období, třídy a jejich tickery. */
export function tridyZRadku(radky: Record<string, unknown>[]): Map<string, TridaVynosNesedi> {
  const m = vynosTridNesedi(radky as unknown as Parameters<typeof vynosTridNesedi>[0]);
  const ticker = new Map(radky.map((r) => [String(r.isin), platnyTicker(r.primary_ticker as string | null) ?? String(r.isin)]));
  return new Map([...m].map(([i, z]) => [i, { ...z, tickery: z.proti.map((p) => ticker.get(p) ?? p) }]));
}

/**
 * KOTVA RIZIKA (kolo 6b, 21. 10. 2026): medián kolísavosti/poklesu ostatních fondů na STEJNÝ trh (ruční seznamy
 * src/data/trhyDvojcata.ts – jen nezajištěné třídy širokého indexu), bez tříd téhož fondu (klicTridy). Slouží
 * pravidlu tříd (src/lib/tridyFondu.ts): když se dvě třídy téhož fondu rozcházejí, ta, která sedí s kotvou, se
 * NEskrývá (P500 max. pokles 3 roky −22,61 % ověřen nezávisle; D500 −31,41 % je chyba zdroje).
 * Kotva jen z čerstvých dat a z aspoň MIN_KOTVA fondů; jinak žádná (= původní pravidlo, obě třídy „—“).
 */
const MIN_KOTVA = 5;
export function kotvyZRadku(data: Record<string, unknown>[] | null, ted = Date.now()): Map<string, Partial<Record<RizikoPole, number>>> {
  const out = new Map<string, Partial<Record<RizikoPole, number>>>();
  if (!data) return out;
  const podleIsin = new Map(data.map((r) => [String(r.isin), r]));
  for (const t of TRHY) {
    const fondy = t.isins.map((i) => podleIsin.get(i)).filter((r): r is Record<string, unknown> => !!r)
      .filter((r) => r.scraping_date && ted - new Date(String(r.scraping_date)).getTime() < CERSTVOST_DNI * 864e5);
    for (const f of fondy) {
      const klic = klicTridy(f.name as string | null, f.fund_provider as string | null);
      const ostatni = fondy.filter((x) => x !== f && (klic == null || klicTridy(x.name as string | null, x.fund_provider as string | null) !== klic));
      const kotva: Partial<Record<RizikoPole, number>> = {};
      for (const o of RIZIKO_POLE) {
        const xs = ostatni.map((x) => (x[o] == null ? null : Math.abs(Number(x[o])))).filter((v): v is number => v != null && Number.isFinite(v) && v > 0);
        if (xs.length >= MIN_KOTVA) kotva[o] = median(xs)!;
      }
      if (Object.keys(kotva).length) out.set(String(f.isin), kotva);
    }
  }
  return out;
}
export const kotvyRizika = cache(async () => kotvyZRadku(await nactiFondyTrhu()));
/** Pro getScreenerRows: řádky trhů jedním dotazem (API route nemá React cache – nevolat nactiTrhy a kotvy zvlášť). */
export const radkyTrhu = nactiFondyTrhu;
