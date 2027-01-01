/**
 * Server-side data fetching functions for ETF pages
 * These functions are used for SSG/ISR to pre-render pages with data
 */
import { ROK_TEXTU } from '@/lib/rokDat';
import { jeSvycarskyFond } from '@/lib/nazevFondu';
import { cache as reactCache } from 'react';
import { datumCen } from '@/lib/datumCen';
import { nejcastejsiDatumVynosu, jineDatumVynosu, vynosyPozadu } from '@/lib/datumVynosu';
import { platnyTicker, zobrazovanyTicker, SLOUPCE_TICKERU } from '@/lib/ticker';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/lib/supabase-config';
import { fetchProSupabase, jednouZaBuild, vPametiNaCas, JE_BUILD } from '@/lib/buildMemo';
import { COMPARISON_TICKER_FIELDS, jeIsinSymbol, vyberFondProSymbol } from '@/lib/odkazyDvojic';
import { classifyRegion, buildRegionOptions } from '@/utils/regionClassification';
import { sestavIndexy, type IndexOptionGroup } from '@/utils/indexNormalization';
import { distKind, type DistKind } from '@/utils/distribution';
import { detectHedging } from '@/utils/hedgingDetection';
import { TRHY_SROVNAVACE, INDEXY_TRHU } from '@/lib/screenerTrhy';
import { rizikoNesedi, type RizikoPole } from '@/lib/tridyFondu';
import { indexDetailu, klicPodobnych, prefixIndexu, zajisteniFondu, type FondDetailu } from '@/lib/detailFondu';
import { odlehleIsiny, kotvyRizika, radkyTrhu, trhyZRadku, odlehleZTrhu, kotvyZRadku, tridyZRadku, historieVyplat, sHistoriiVyplat } from '@/lib/trhy';
import { bezVynosuObdobi, bezOdlehlychVynosu, bezOdlehlehoVynosu } from '@/lib/vynosNeovereny';
import { opravIndex, opravIndexy } from '@/lib/opravyIndexu';

// Direct Supabase client for build-time data fetching (SSG/ISR).
// Jen veřejný klíč – proč, viz src/lib/supabase-config.ts.
// fetchProSupabase: při buildu mimo datovou cache Nextu, jinak beze změny (src/lib/buildMemo.ts, 31. 10. 2026).
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { global: { fetch: fetchProSupabase } });

// Types
export interface ETFBasicInfo {
  isin: string;
  name: string;
  fund_provider: string;
  primary_ticker: string | null;
  ter_numeric: number | null;
  fund_size_numeric: number | null;
  rating: number | null;
  return_ytd: number | null;
  return_ytd_czk: number | null;
  return_ytd_usd: number | null;
  return_1y: number | null;
  return_1y_czk: number | null;
  scraping_date?: string | null;
  /** Den, ke kterému platí výnosy za období (src/lib/datumVynosu.ts); null u dat před 21. 10. 2026. */
  returns_as_of?: string | null;
  return_1y_usd: number | null;
  return_3y: number | null;
  return_3y_czk: number | null;
  return_3y_usd: number | null;
  return_5y: number | null;
  return_5y_czk: number | null;
  return_5y_usd: number | null;
  category: string | null;
  distribution_policy: string | null;
  replication: string | null;
  fund_domicile: string | null;
  fund_currency: string | null;
  index_name: string | null;
  /** Datum vzniku jako anglický text („8 April 2011“) – rok přes inceptionYear(). */
  inception_date?: string | null;
  /** Dividendový výnos za posledních 12 měsíců v % (součet výplat ÷ cena, od zdroje k scraping_date). Revize 3. 12. 2026:
   *  nezávisle ověřeno proti výplatám na burze (Yahoo) u 12 ze 14 fondů dividendového žebříčku – shoda do 0,05 p. b. */
  current_dividend_yield_numeric?: number | null;
}

export interface CategoryConfig {
  slug: string;
  title: string;
  description: string;
  metaDescription: string;
  filters: {
    category?: string;
    categories?: string[];
    nameContains?: string[];
    /** Názvy, které se z výsledku VYŘADÍ (AND, case-insensitive).
     *  Bez toho spadne „MSCI World Semiconductors“ do kategorie „Celý svět“ jen proto,
     *  že má v názvu „World“ – `nameContains` je totiž prostá shoda podřetězce. */
    nameExcludes?: string[];
    /** Regulární výrazy názvu (Postgres `~*`, OR spolu s nameContains) – pro celé slovo: `\\mUS\\M` (kolo 8: „US “ jako
     *  podřetězec chytal „PLUS “, „Focus “). Bez čárek a bez uvozovek (syntaxe PostgREST `or`). */
    nameMatches?: string[];
    /** Regulární výrazy názvu, které fond z výsledku VYŘADÍ (AND, `!~*`) – celá slova („Latin“ jako podřetězec je
     *  i v „Accumu-lating“). */
    nameExcludeMatches?: string[];
    /** Sektor/zaměření podle zdroje (`investment_focus`, OR) – fond musí mít aspoň jedno. Název nestačí:
     *  „UmweltBank“ obsahuje „Bank“, „Clean Energy“ obsahuje „Energy“ (kolo 6, 20. 10. 2026). */
    focusContains?: string[];
    /** Zaměření, které se z výsledku vyřadí (AND, case-insensitive) – covered call / put write strategie apod. */
    focusExcludes?: string[];
    indexContains?: string[];
    minFundSize?: number;
    distribution_policy?: string;
    regions?: string[];
    minTer?: number;
    /** ČISTÝ INDEX (revize žebříčků 2. 12. 2026): žebříček fondů na JEDEN index (S&P 500, MSCI World, Nasdaq-100, DAX,
     *  STOXX 600, FTSE 100, celý svět). `filtrKategorie` pak sám vyřadí všechno, co čistý index nesleduje – sektory a
     *  faktory (BROAD_MARKET_EXCLUDES), varianty s jinou metodikou (INDEX_VARIANTY) a opční/pákové strategie
     *  (JINA_STRATEGIE). Dřív si každý žebříček vedl vlastní seznam a tři na něj zapomněly: ve STOXX 600 bylo 8 ze 17
     *  fondů cizích (Energy +39,7 % za rok vedle +15,8 %), v DAX tři ESG varianty, v Nasdaq-100 fond s opční strategií.
     *  Hlídá scripts/kontrola-cisty-index.mjs (jména i výnosy – stejný podklad musí mít stejný výnos). */
    cistyIndex?: boolean;
  };
  sortBy?: keyof ETFBasicInfo;
  sortOrder?: 'asc' | 'desc';
  limit?: number;
}

// Common select fields for ETF queries
const ETF_SELECT_FIELDS = `
  isin,
  name,
  fund_provider,
  primary_ticker,
  exchange_1_ticker, exchange_2_ticker, exchange_3_ticker, exchange_4_ticker, exchange_5_ticker,
  exchange_6_ticker, exchange_7_ticker, exchange_8_ticker, exchange_9_ticker, exchange_10_ticker,
  exchange_1_name, exchange_2_name, exchange_3_name, exchange_4_name, exchange_5_name,
  exchange_6_name, exchange_7_name, exchange_8_name, exchange_9_name, exchange_10_name,
  ter_numeric,
  fund_size_numeric,
  rating,
  return_ytd,
  return_ytd_czk,
  return_ytd_usd,
  return_1y,
  return_1y_czk,
  return_1y_usd,
  return_3y,
  return_3y_czk,
  return_3y_usd,
  return_5y,
  return_5y_czk,
  return_5y_usd,
  category,
  distribution_policy,
  replication,
  fund_domicile,
  fund_currency,
  index_name,
  inception_date,
  scraping_date,
  returns_as_of,
  current_dividend_yield_numeric
`;

/* eslint-disable @typescript-eslint/no-explicit-any -- builder Supabase dotazu má generický typ podle selectu */
/** JEDINÁ definice „fond patří do žebříčku“ = filtr kategorie + společné pojistky (revize 18. 10. 2026).
 *  Používá ho výpis žebříčku (getTopETFsForCategory), počet fondů (getCategoryCount), souhrn na rozcestníku
 *  /zebricky (getCategorySouhrn) i srovnávač. Žádné JS zrcadlo – dřív rozcestník počítal vlastním filtrem
 *  a sliboval jiný počet fondů, než ukázal žebříček. */
export function filtrKategorie(q: any, config: CategoryConfig): any {
    let query = q;

    // Apply category filter (simple eq - works well alone)
    if (config.filters.category) {
      query = query.eq('category', config.filters.category);
    }

    if (config.filters.categories && config.filters.categories.length > 0) {
      query = query.in('category', config.filters.categories);
    }

    // Apply name contains filter (OR logic between terms)
    // This uses ilike for case-insensitive matching
    const nameOr = [
      ...(config.filters.nameContains ?? []).map((term) => `name.ilike.%${term}%`),
      ...(config.filters.nameMatches ?? []).map((re) => `name.imatch.${re}`),
    ];
    if (nameOr.length > 0) query = query.or(nameOr.join(','));

    // Vyřazení sektorových/faktorových fondů ze širokých kategorií (AND přes všechny termy).
    if (config.filters.nameExcludes && config.filters.nameExcludes.length > 0) {
      for (const term of config.filters.nameExcludes) {
        query = query.not('name', 'ilike', `%${term}%`);
      }
    }
    for (const re of config.filters.nameExcludeMatches ?? []) query = query.not('name', 'imatch', re);
    // Čistý index: společné pojistky pro všechny žebříčky na jeden index (viz CategoryConfig.filters.cistyIndex).
    if (config.filters.cistyIndex) {
      const uz = new Set((config.filters.nameExcludes ?? []).map((t) => t.toLowerCase()));
      for (const term of MIMO_CISTY_INDEX) if (!uz.has(term.toLowerCase())) query = query.not('name', 'ilike', `%${term}%`);
    }

    // Zaměření podle zdroje (investment_focus). NULL u akcií/komodit není, ale „not ilike“ by NULL tiše vyřadil –
    // proto u vyřazení výslovně „je NULL, nebo neodpovídá“.
    if (config.filters.focusContains && config.filters.focusContains.length > 0) {
      query = query.or(config.filters.focusContains.map((t) => `investment_focus.ilike.%${t}%`).join(','));
    }
    if (config.filters.focusExcludes && config.filters.focusExcludes.length > 0) {
      for (const t of config.filters.focusExcludes) {
        query = query.or(`investment_focus.is.null,investment_focus.not.ilike.%${t}%`);
      }
    }
    // Fondy peněžního trhu (overnight/€STR) vede zdroj někdy pod „Akcie“/„Dluhopisy“ – do akciových ani
    // dluhopisových žebříčků nepatří (kolo 6: XEON a 4 další v „akciových“). Stejné pravidlo jako srovnávač
    // (kategorieSrovnavace), aby počet žebříčku seděl s odkazem do srovnávače.
    const tridy = [config.filters.category, ...(config.filters.categories ?? [])];
    if (tridy.some((t) => t === 'Akcie' || t === 'Dluhopisy')) {
      query = query.or('investment_focus.is.null,investment_focus.not.ilike.Money Market%');
    }

    // Apply index contains filter
    if (config.filters.indexContains && config.filters.indexContains.length > 0) {
      const indexFilters = config.filters.indexContains.map(term => `index_tracked.ilike.%${term}%`).join(',');
      query = query.or(indexFilters);
    }

    // Apply minimum fund size filter
    if (config.filters.minFundSize) {
      query = query.gte('fund_size_numeric', config.filters.minFundSize);
    }

    // Apply distribution policy filter
    if (config.filters.distribution_policy) {
      query = query.eq('distribution_policy', config.filters.distribution_policy);
    }

    // Apply minimum TER filter (např. žebříček nejlevnějších vyloučí 0% zlaté
    // ETC a crypto staking ETP, které sice mají TER 0, ale nejsou klasické ETF)
    if (config.filters.minTer !== undefined) {
      query = query.gt('ter_numeric', config.filters.minTer);
    }

    // Default: filter out very small funds
    query = query.not('fund_size_numeric', 'is', null);
    query = query.gte('fund_size_numeric', 10);

    // Pojistky správnosti (audit dat 17. 10. 2026):
    // - pákové a inverzní produkty do žebříčků nepatří (vyhrávaly „Nejvyšší výnos“: WTI 2x +272 %);
    // - fond bez názvu je rozbitý řádek ze scraperu;
    // - fond se zamrzlými daty (scraper ho 14+ dní neaktualizoval) by ukazoval staré výnosy
    //   jako dnešní (VUAA: YTD +5 % místo +18,5 %). Měří se scraping_date, NE updated_at –
    //   ten přepisoval i upsert starých dat.
    query = query.not('is_leveraged', 'is', true);
    // Zdroj nemá jako pákový 2× LevDAX (LU0411075376, kolo 5) – pojistka podle názvu, oprava příznaku patří do scraperu.
    query = query.not('name', 'ilike', '%LevDAX%');
    query = query.not('name', 'is', null);
    query = query.gte('scraping_date', cerstveOd());
    // Žebříček řazený podle hodnocení vynechává fondy bez hodnocení (dřív jen ve výpisu – počet pak nesouhlasil).
    if (config.sortBy === 'rating') query = query.not('rating', 'is', null);
    return query;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Kolik fondů do žebříčku celkem patří (bez ohledu na limit výpisu). null = chyba dotazu. */
export async function getCategoryCount(config: CategoryConfig): Promise<number | null> {
  try {
    const { count, error } = await filtrKategorie(
      supabaseAdmin.from('etf_funds').select('isin', { count: 'exact', head: true }), config);
    if (error) { console.error(`Error counting ETFs for ${config.slug}:`, error); return null; }
    return count ?? null;
  } catch (error) {
    console.error(`Error in getCategoryCount for ${config.slug}:`, error);
    return null;
  }
}

export interface SouhrnKategorie {
  slug: string;
  /** Kolik fondů do žebříčku patří (stejný filtr jako žebříček). */
  pocet: number;
  /** Nejnižší TER > 0 (TER 0 % u akcií/dluhopisů je chyba zdroje; stejně jako „Nejnižší poplatek“ na žebříčku). */
  nejlevnejsi: { isin: string; ticker: string | null; ter: number } | null;
  nejvetsi: { isin: string; ticker: string | null; nazev: string; velikost: number; r1: number | null } | null;
}

/** Souhrn žebříčku pro rozcestník /zebricky: počet + největší fond (jeden dotaz) a nejlevnější fond (druhý).
 *  Oba dotazy jdou přes filtrKategorie → rozcestník a žebříček nemůžou ukázat jiný počet. null = chyba DB. */
export async function getCategorySouhrn(config: CategoryConfig): Promise<SouhrnKategorie | null> {
  try {
    const sloupce = 'isin,name,primary_ticker,fund_size_numeric,ter_numeric,return_1y_czk';
    const [vel, lev] = await Promise.all([
      filtrKategorie(supabaseAdmin.from('etf_funds').select(sloupce, { count: 'exact' }), config)
        .order('fund_size_numeric', { ascending: false }).limit(1),
      filtrKategorie(supabaseAdmin.from('etf_funds').select(sloupce), config)
        .gt('ter_numeric', 0).order('ter_numeric', { ascending: true }).order('fund_size_numeric', { ascending: false }).limit(1),
    ]);
    if (vel.error || lev.error) { console.error(`getCategorySouhrn ${config.slug}:`, vel.error ?? lev.error); return null; }
    const n = vel.data?.[0];
    const t = lev.data?.[0];
    return {
      slug: config.slug,
      pocet: vel.count ?? 0,
      nejlevnejsi: t ? { isin: t.isin, ticker: platnyTicker(t.primary_ticker), ter: Number(t.ter_numeric) } : null,
      nejvetsi: n ? {
        isin: n.isin, ticker: platnyTicker(n.primary_ticker), nazev: n.name, velikost: Number(n.fund_size_numeric),
        r1: n.return_1y_czk == null ? null : Number(n.return_1y_czk),
      } : null,
    };
  } catch (error) {
    console.error(`getCategorySouhrn ${config.slug}:`, error);
    return null;
  }
}

/**
 * Get top ETFs for a specific category page
 * Used by /nejlepsi-etf/* pages
 */
export async function getTopETFsForCategory(config: CategoryConfig): Promise<ETFBasicInfo[]> {
  try {
    let query = filtrKategorie(supabaseAdmin.from('etf_funds').select(ETF_SELECT_FIELDS), config);

    // Apply sorting
    const sortBy = config.sortBy || 'fund_size_numeric';
    const sortOrder = config.sortOrder || 'desc';
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // Secondary sort by fund size when sorting by rating (to prefer larger funds at same rating)
    // (fondy bez hodnocení vyřadí už filtrKategorie)
    if (sortBy === 'rating') {
      query = query.order('fund_size_numeric', { ascending: false });
    }

    // Apply limit
    const limit = config.limit || 50;
    query = query.limit(limit);

    const { data, error } = await query;

    if (error) {
      console.error(`Error fetching ETFs for ${config.slug}:`, error);
      return [];
    }

    return opravIndexy((data || []) as ETFBasicInfo[]);
  } catch (error) {
    console.error(`Error in getTopETFsForCategory for ${config.slug}:`, error);
    return [];
  }
}

/** Kandidáti na karty „Vybrané podle dat“ z CELÉ kategorie (kolo 6, 20. 10. 2026). Tabulka žebříčku nese jen
 *  300 největších fondů; karty se dřív počítaly z nich a práh se zvedal na velikost nejmenšího načteného
 *  („mezi fondy nad 2 289 mil. €“). Tady lehké dotazy přes stejný filtrKategorie, jen fondy ≥ `prah` mil. €:
 *  - `levne`: 300 nejlevnějších (TER > 0) – výběr podle porovnejNejlevnejsi dělá stránka (zajištění, Acc, velikost);
 *  - `nejvetsi`: největší fond kategorie (u žebříčku řazeného podle TER není v tabulce nahoře);
 *  - `vsechny`: všechny fondy nad prahem (jen když stránka ukazuje „Nejvýkonnější“ – medián z celé kategorie).
 *  Volá se jen u žebříčků, kde tabulka nenese celou kategorii; běží v ISR (revalidate), ne při každé návštěvě.
 *  null = chyba dotazu → stránka karty raději vynechá, než by je spočítala z části dat. */
export async function getVyberKarty(config: CategoryConfig, prah: number, sVykonem: boolean): Promise<{
  levne: ETFBasicInfo[]; nejvetsi: ETFBasicInfo | null; nejvetsiJeCH: boolean; vsechny: ETFBasicInfo[] | null;
  /** 300 nejlevnějších vč. švýcarských – jen pro počet fondů se stejným TER (kolo 7 mobilní revize, 3. 12. 2026). */
  levneVse: ETFBasicInfo[];
  /** 10 největších mimo švýcarské (kolo 7: karta „Největší“ přeskakuje i varianty „ex-…“ – EM ex-China). */
  velke: ETFBasicInfo[];
} | null> {
  const sloupce = ['isin', 'name', 'fund_provider', 'ter_numeric', 'fund_size_numeric', 'distribution_policy',
    'return_1y_czk', 'return_3y_czk', 'inception_date', 'scraping_date', 'returns_as_of', ...SLOUPCE_TICKERU].join(',');
  const zaklad = () => filtrKategorie(supabaseAdmin.from('etf_funds').select(sloupce), config).gte('fund_size_numeric', prah);
  try {
    const [lev, vel] = await Promise.all([
      zaklad().gt('ter_numeric', 0).order('ter_numeric', { ascending: true }).order('fund_size_numeric', { ascending: false }).limit(300),
      // 10 největších: karta „Největší fond“ přeskakuje švýcarské fondy (sídlo CH, jeSvycarskyFond) – SEO audit 6b.
      zaklad().order('fund_size_numeric', { ascending: false }).limit(10),
    ]);
    if (lev.error || vel.error) { console.error(`getVyberKarty ${config.slug}:`, lev.error ?? vel.error); return null; }
    let vsechny: ETFBasicInfo[] | null = null;
    if (sVykonem) {
      vsechny = [];
      for (let od = 0; od < 5000; od += 1000) {
        const { data, error } = await zaklad().order('fund_size_numeric', { ascending: false }).order('isin').range(od, od + 999);
        if (error) { console.error(`getVyberKarty ${config.slug} (výkon):`, error); return null; }
        vsechny.push(...((data ?? []) as ETFBasicInfo[]));
        if ((data ?? []).length < 1000) break;
      }
    }
    const mimoCH = (xs: ETFBasicInfo[]) => xs.filter((e) => !jeSvycarskyFond(e.isin, e.name));
    const velke = (vel.data ?? []) as ETFBasicInfo[];
    return {
      levne: mimoCH((lev.data ?? []) as ETFBasicInfo[]),
      levneVse: (lev.data ?? []) as ETFBasicInfo[],
      nejvetsi: mimoCH(velke)[0] ?? null,
      velke: mimoCH(velke),
      nejvetsiJeCH: !!velke[0] && jeSvycarskyFond(velke[0].isin, velke[0].name),
      vsechny: vsechny ? mimoCH(vsechny) : null,
    };
  } catch (error) {
    console.error(`getVyberKarty ${config.slug}:`, error);
    return null;
  }
}

/** Sektorové/faktorové/pákové fondy – podle názvu. Mají v DB občas chybně index „S&P 500“ /
 *  „MSCI World“ (audit 17. 10. 2026), takže je nesmíme brát jako „stejný index“. */
export const SPECIFICKY_FOND = /\b(sector|energy|financials?|information technology|technology|health ?care|utilities|industrials?|materials|consumer|communication|real estate|equal weight|value|growth|momentum|quality|min(imum)? vol|dividend|esg|sri|paris|climate|ex[- ]|small ?cap|mid ?cap|leveraged|short|inverse|\dx)\b/i;

export interface PodobnyFond {
  isin: string; name: string; primary_ticker: string | null; ter_numeric: number | null; fund_size_numeric: number | null; return_1y_czk: number | null; fund_provider: string | null;
  /** Den výnosů fondu (src/lib/datumVynosu.ts) – box „Další fondy na index“ u jiného dne ukazuje „k 19. 10.“ (kolo 7). */
  returns_as_of: string | null; scraping_date: string | null;
}

/**
 * Podobné fondy pro „Další fondy na index X“ na detailu (kolo 6, 20. 10. 2026): STEJNÝ index jako nadpis
 * (klíč z indexDetailu – src/lib/detailFondu.ts) a STEJNÉ měnové zajištění (zajištěná třída jen se zajištěnými
 * do stejné měny, nezajištěná jen s nezajištěnými). Dřív holé `.eq('index_name')`: nadpis a seznam stály na
 * jiném klíči, EMIM (IMI) by ukázal fondy na MSCI EM standard a VHYL nenašel akumulační VGWE (SPECIFICKY_FOND
 * vracel prázdno). Jeden dotaz jako dřív (kandidáti podle začátku index_name), filtr v JS. Bez pákových, bez
 * fondů se zamrzlými daty, seřazené podle velikosti. Specifické fondy (sektor, ESG…) se ke „obyčejnému“ indexu
 * nepřidávají ani při shodném index_name (chybná data zdroje, audit 17. 10. 2026).
 * Kontrola: scripts/check-fund-data.mjs (blok kolo6 detail).
 */
const PODOBNE_SLOUPCE = 'isin, name, primary_ticker, fund_provider, ter_numeric, fund_size_numeric, return_1y_czk, returns_as_of, scraping_date, index_name, investment_focus, category';
type KandidatPodobnych = PodobnyFond & FondDetailu;
const PODOBNE_LIMIT = 120;

/** ILIKE vzor z prefixIndexu (jen doslovné znaky a „%“) → regulární výraz se stejným významem (bez ohledu na velikost
 *  písmen, „%“ = cokoli). Pro build, kde se kandidáti vybírají z jedné načtené sady místo dotazu na každý fond. */
export function ilikeRegex(vzor: string): RegExp {
  return new RegExp(`^${vzor.split('%').map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'is');
}

/** Výběr z kandidátů (seřazených jako dotaz: velikost ↓, ISIN ↑): stejný klíč indexu, stejné zajištění, bez specifických. */
function vyberPodobne(fond: FondDetailu & { isin: string }, kandidati: KandidatPodobnych[]): PodobnyFond[] {
  const klic = klicPodobnych(indexDetailu(fond));
  const zaj = zajisteniFondu(fond);
  const specificky = SPECIFICKY_FOND.test(fond.name ?? '');
  return kandidati
    .filter((f) => klicPodobnych(indexDetailu(f)) === klic)
    .filter((f) => { const h = zajisteniFondu(f); return h.isHedged === zaj.isHedged && h.hedgedCurrency === zaj.hedgedCurrency; })
    .filter((f) => specificky || !SPECIFICKY_FOND.test(f.name))
    .slice(0, 4)
    .map(({ isin, name, primary_ticker, ter_numeric, fund_size_numeric, return_1y_czk, fund_provider, returns_as_of, scraping_date }) => ({ isin, name, primary_ticker, ter_numeric, fund_size_numeric, return_1y_czk, fund_provider: fund_provider ?? null, returns_as_of: returns_as_of ?? null, scraping_date: scraping_date ?? null }));
}

/** BUILD: všichni kandidáti podobných fondů jedním stránkovaným dotazem se STEJNÝMI filtry a řazením jako dotaz
 *  v getPodobneFondy (bez filtru indexu) – jednou za proces (src/lib/buildMemo.ts). Dřív dotaz na každý detail. */
async function vsichniKandidatiPodobnych(): Promise<KandidatPodobnych[]> {
  const out: KandidatPodobnych[] = [];
  for (let od = 0; od < 20000; od += 1000) {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select(PODOBNE_SLOUPCE)
      .not('index_name', 'is', null)
      .not('is_leveraged', 'is', true)
      .not('name', 'is', null)
      .gte('scraping_date', cerstveOd())
      .not('fund_size_numeric', 'is', null)
      .order('fund_size_numeric', { ascending: false })
      .order('isin')
      .range(od, od + 999);
    if (error || !data) throw new Error(`kandidáti podobných fondů: ${error?.message ?? 'bez dat'}`);
    out.push(...opravIndexy(data as unknown as KandidatPodobnych[]));
    if (data.length < 1000) return out;
  }
  return out;
}

/**
 * Podobné fondy pro detail. Při BUILDU z jedné sady načtené jednou za proces (vsichniKandidatiPodobnych) – a z TÉŽE
 * funkce počítá seznam předgenerovaných dvojic (src/lib/prerender.ts), takže odkaz „srovnat s …“ na detailu a
 * předgenerovaná dvojice se nemůžou rozejít (31. 10. 2026). Mimo build jeden dotaz na fond jako dřív. Řazení
 * velikost ↓ a při shodě ISIN ↑ (dřív při shodné velikosti náhodné pořadí z DB) – obě cesty dávají totéž.
 */
export async function getPodobneFondy(vstup: FondDetailu & { isin: string }): Promise<PodobnyFond[]> {
  // Ověřená oprava názvu indexu (src/lib/opravyIndexu.ts) u fondu i u kandidátů – jinak by IPRE (index bez Británie)
  // stál mezi „dalšími fondy“ na index s Británií a naopak.
  const fond = opravIndex(vstup);
  const klic = klicPodobnych(indexDetailu(fond));
  const prefix = prefixIndexu(fond.index_name);
  if (!klic || !prefix) return [];
  const vse = jednouZaBuild('kandidatiPodobnych', vsichniKandidatiPodobnych);
  if (vse) {
    const re = ilikeRegex(prefix);
    const kandidati: KandidatPodobnych[] = [];
    for (const f of await vse) {
      if (f.isin !== fond.isin && re.test(f.index_name ?? '')) kandidati.push(f);
      if (kandidati.length >= PODOBNE_LIMIT) break;
    }
    return vyberPodobne(fond, kandidati);
  }
  try {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select(PODOBNE_SLOUPCE)
      .ilike('index_name', prefix)
      .neq('isin', fond.isin)
      .not('is_leveraged', 'is', true)
      .not('name', 'is', null)
      .gte('scraping_date', cerstveOd())
      .not('fund_size_numeric', 'is', null)
      .order('fund_size_numeric', { ascending: false })
      .order('isin')
      .limit(PODOBNE_LIMIT);
    if (error || !data) return [];
    return vyberPodobne(fond, opravIndexy(data as unknown as KandidatPodobnych[]));
  } catch {
    return [];
  }
}

/* ---------- Složení vlajkového fondu (pro infografiku kategorie) ---------- */

export interface CompositionSlice {
  name: string;
  weight: number;
}

export interface FlagshipComposition {
  isin: string;
  name: string;
  totalHoldings: number | null;
  countries: CompositionSlice[];
  sectors: CompositionSlice[];
  holdings: CompositionSlice[];
  /** Den, ke kterému emitent složení zveřejnil (holdings_as_of, YYYY-MM-DD); null = neznáme (kolo 7). */
  slozeniK: string | null;
}

const COMPOSITION_FIELDS = `
  isin, name, total_holdings, holdings_as_of,
  country_1_name, country_1_weight, country_2_name, country_2_weight,
  country_3_name, country_3_weight, country_4_name, country_4_weight, country_5_name, country_5_weight,
  sector_1_name, sector_1_weight, sector_2_name, sector_2_weight,
  sector_3_name, sector_3_weight, sector_4_name, sector_4_weight, sector_5_name, sector_5_weight,
  holding_1_name, holding_1_weight, holding_2_name, holding_2_weight, holding_3_name, holding_3_weight,
  holding_4_name, holding_4_weight, holding_5_name, holding_5_weight, holding_6_name, holding_6_weight,
  holding_7_name, holding_7_weight, holding_8_name, holding_8_weight, holding_9_name, holding_9_weight,
  holding_10_name, holding_10_weight
`;

/**
 * Vytáhne z řady polí name/weight (číslované 1..n) čisté segmenty:
 * vynechá prázdné názvy a nulové/neplatné váhy. Data v etf_funds jsou
 * „špinavá“ – komoditní/zlaté ETC mají prázdné řetězce a váhu „0“.
 */
function extractSlices(
  row: Record<string, unknown>,
  prefix: string,
  count: number,
): CompositionSlice[] {
  const out: CompositionSlice[] = [];
  for (let i = 1; i <= count; i++) {
    const rawName = row[`${prefix}_${i}_name`];
    const rawWeight = row[`${prefix}_${i}_weight`];
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const weight = rawWeight != null ? Number(rawWeight) : NaN;
    if (!name || !Number.isFinite(weight) || weight <= 0) continue;
    out.push({ name, weight });
  }
  return out;
}

/**
 * Načte složení jednoho (vlajkového) fondu pro infografiku kategorie.
 * Vrací země, sektory a top pozice; každou dimenzi zvlášť, ať si šablona
 * vybere tu nejvýstižnější podle typu kategorie a dostupnosti dat.
 */
export async function getFlagshipComposition(isin: string): Promise<FlagshipComposition | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select(COMPOSITION_FIELDS)
      .eq('isin', isin)
      .limit(1)
      .single();
    if (error || !data) return null;
    const row = data as Record<string, unknown>;
    return {
      isin,
      name: (row.name as string) ?? '',
      totalHoldings: row.total_holdings != null ? Number(row.total_holdings) : null,
      countries: extractSlices(row, 'country', 5),
      sectors: extractSlices(row, 'sector', 5),
      holdings: extractSlices(row, 'holding', 10),
      slozeniK: /^\d{4}-\d{2}-\d{2}/.test(String(row.holdings_as_of ?? '')) ? String(row.holdings_as_of).slice(0, 10) : null,
    };
  } catch (e) {
    console.error('Error in getFlagshipComposition:', e);
    return null;
  }
}

/**
 * Jeden fond na téma: „nejvýkonnější“ jinak ovládne pět fondů na stejný index (18. 10. 2026:
 * 5× MSCI Korea od různých emitentů) – pro srovnávač to je šum, ne informace. Téma = poslední
 * významné slovo názvu před „UCITS“ (Korea, Taiwan, Semiconductor, Energy…); index_name je
 * v datech nespolehlivý. Pořadí zůstává, bere se první (nejvýkonnější) fond tématu.
 */
const BEZ_VYZNAMU = new Set(['sector', 'sect', 'select', 'capped', 'index', 'etf', 'screened', 'swap', 'singlclass',
  '1c', '1d', 'acc', 'dist', 'usd', 'eur', 'c', 'd', 'ii', 'shares']);
export function temaFondu(name: string | null | undefined): string {
  const pred = (name ?? '').split(/\bUCITS\b/i)[0].replace(/\(.*?\)/g, ' ').toLowerCase();
  const slova = pred.split(/[^a-z0-9&-]+/).filter((w) => w && !BEZ_VYZNAMU.has(w));
  return (slova[slova.length - 1] ?? pred).replace(/s$/, '');
}
export function jedenNaTema<T extends { name?: string | null }>(fondy: T[]): T[] {
  const videno = new Set<string>();
  return fondy.filter((f) => {
    const t = temaFondu(f.name);
    if (videno.has(t)) return false;
    videno.add(t);
    return true;
  });
}

/**
 * Get featured ETFs for srovnani-etf page
 * Returns top ETFs by different criteria for initial render
 */
export async function getFeaturedETFs(): Promise<{
  bySize: ETFBasicInfo[];
  byPerformance: ETFBasicInfo[];
  byRating: ETFBasicInfo[];
  lowCost: ETFBasicInfo[];
}> {
  try {
    // Fetch top by fund size
    const bySizePromise = supabaseAdmin
      .from('etf_funds')
      .select(ETF_SELECT_FIELDS)
      .not('fund_size_numeric', 'is', null)
      .gte('fund_size_numeric', 100)
      .gte('scraping_date', cerstveOd())
      .order('fund_size_numeric', { ascending: false })
      .limit(20);

    // Fetch top by 1Y performance – V KORUNÁCH a jen AKCIOVÉ fondy (audit 17. 10. 2026: panel
    // ukazoval výnos v měně fondu a vedly ho komoditní ETC – zemní plyn +194 %, stříbro –
    // hned nad blokem „Kterým ETF začít“; navíc fondy se zamrzlými daty z dubna).
    const byPerformancePromise = supabaseAdmin
      .from('etf_funds')
      .select(ETF_SELECT_FIELDS)
      .eq('category', 'Akcie')
      .not('name', 'is', null)
      .gte('scraping_date', cerstveOd())
      .not('return_1y_czk', 'is', null)
      .not('fund_size_numeric', 'is', null)
      .gte('fund_size_numeric', 50)
      // Vyloučit páková ETP – jinak žebříček "nejvýkonnější" ovládnou produkty
      // s +200 % (násobná expozice), což pro běžného investora není relevantní.
      // Pozn.: vysoké 1Y výnosy nepákových fondů (např. MSCI Korea ~+210 %) jsou
      // REÁLNÉ (korejský chip-supercyklus 2025–2026, ověřeno proti justETF) – NEfiltrovat.
      .not('is_leveraged', 'is', true)
      .order('return_1y_czk', { ascending: false })
      .limit(120); // víc kandidátů → po sloučení podle tématu (jedenNaTema) zbyde dost různých

    // Fetch top rated
    const byRatingPromise = supabaseAdmin
      .from('etf_funds')
      .select(ETF_SELECT_FIELDS)
      .not('rating', 'is', null)
      .gte('rating', 4)
      .not('fund_size_numeric', 'is', null)
      .order('rating', { ascending: false })
      .order('fund_size_numeric', { ascending: false })
      .limit(20);

    // Fetch lowest cost
    const lowCostPromise = supabaseAdmin
      .from('etf_funds')
      .select(ETF_SELECT_FIELDS)
      .not('ter_numeric', 'is', null)
      .not('fund_size_numeric', 'is', null)
      .gte('fund_size_numeric', 100)
      // TER musí být > 0: hodnota 0 mají jen zlaté ETC (Xetra-Gold) a crypto
      // staking ETP (CoinShares) – legitimně 0 %, ale do žebříčku "nejlevnější
      // ETF" nepatří (nejsou to klasické ETF a mají jiné náklady – spread/storage).
      .gt('ter_numeric', 0)
      .lte('ter_numeric', 0.15)
      .gte('scraping_date', cerstveOd())
      .order('ter_numeric', { ascending: true })
      // Při shodě TER větší fond (pravidlo porovnejNejlevnejsi) – jinak limit useknul velké fondy se stejným TER.
      .order('fund_size_numeric', { ascending: false })
      .limit(40);

    const [bySizeResult, byPerformanceResult, byRatingResult, lowCostResult] = await Promise.all([
      bySizePromise,
      byPerformancePromise,
      byRatingPromise,
      lowCostPromise,
    ]);

    return {
      bySize: opravIndexy((bySizeResult.data || []) as ETFBasicInfo[]),
      byPerformance: opravIndexy(jedenNaTema((byPerformanceResult.data || []) as ETFBasicInfo[]).slice(0, 20)),
      byRating: opravIndexy((byRatingResult.data || []) as ETFBasicInfo[]),
      lowCost: opravIndexy((lowCostResult.data || []) as ETFBasicInfo[]),
    };
  } catch (error) {
    console.error('Error in getFeaturedETFs:', error);
    return {
      bySize: [],
      byPerformance: [],
      byRating: [],
      lowCost: [],
    };
  }
}

/* „Data k …“ celého webu = NEJČASTĚJŠÍ den výnosů (returns_as_of) u naposledy stažených fondů (21. 10. 2026).
   Výnosy platí k poslednímu jistě konečnému dni zdroje (src/lib/datumVynosu.ts) – ne ke dni stažení a ne
   k předběžnému dni. JEDEN dotaz jako dřív (jen víc řádků: 1 000 naposledy stažených fondů, ~1 sloupec).
   Dokud scraper returns_as_of neplní (data před 21. 10. 2026), platí dosavadní datum cen z MAX scraping_date.
   Cacheováno pro celý render (dedup napříč generateMetadata + komponentou). */
const _dataDate = reactCache(async (): Promise<Date | null> => {
  try {
    const dotaz = () => supabaseAdmin
      .from('etf_funds')
      .select('scraping_date, returns_as_of')
      .not('scraping_date', 'is', null)
      .order('scraping_date', { ascending: false })
      .limit(1000);
    let { data, error } = await dotaz();
    // Opakované pokusy: přechodná chyba dotazu jinak nechala stránku den bez data (11. 11. 2026) nebo shodila build
    // (16. 12. 2026: databáze po stažení dat chvíli vracela 500).
    for (let pokus = 1; (error || !data?.length) && pokus < 5; pokus++) {
      await new Promise((r) => setTimeout(r, 1500 * pokus));
      ({ data, error } = await dotaz());
    }
    if (error || !data?.length) return null;
    const radky = data as { scraping_date: string | null; returns_as_of: string | null }[];
    const sVynosy = radky.filter((r) => r.returns_as_of);
    if (sVynosy.length) return nejcastejsiDatumVynosu(sVynosy);
    const d = new Date(String(radky[0].scraping_date));
    // Datum CEN (předchozí obchodní den před stažením), ne den stažení – viz src/lib/datumCen.ts.
    return Number.isNaN(d.getTime()) ? null : datumCen(d);
  } catch (error) {
    console.error('Error in _dataDate:', error);
    return null;
  }
});

/** Vrátí datum posledních dat; když se nepodaří načíst, použije `fallback` (zpravidla dnešek). */
export async function getDataDate(fallback: Date): Promise<Date> {
  return (await _dataDate()) ?? fallback;
}

/** Datum posledních dat BEZ fallbacku (null = nepodařilo se načíst) – pro titulky a popisky, kde by
 *  dnešní datum místo skutečného bylo tichým fallbackem (pravidlo č. 1). Sdílí cache s getDataDate. */
export async function getDataDatum(): Promise<Date | null> {
  return _dataDate();
}

/**
 * Get last modified date from database
 */
export async function getLastModifiedDate(): Promise<string | null> {
  try {
    // scraping_date = kdy scraper data fondu opravdu stáhl. updated_at to NEní: do 17. 10. 2026
    // ho přepisoval i upsert starých dat z checkpointů (dubnová data hlásila „dnes“).
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select('scraping_date')
      .not('scraping_date', 'is', null)
      .order('scraping_date', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) {
      return null;
    }

    return data.scraping_date;
  } catch (error) {
    console.error('Error in getLastModifiedDate:', error);
    return null;
  }
}

/* ─────────────────────────────────────────────────────────────────────────
   POČET FONDŮ „V NABÍDCE“ – JEDNA definice pro celý web (revize 18. 10. 2026: na jedné obrazovce
   „4 974 fondů“ vs. záložka „Vše 4 981“, homepage a brokeři „5 124“ = tři různé počty).
   = přesně výchozí výsledek srovnávače: fond s názvem, data stažená za posledních 30 dní
   (starší = typicky už není v nabídce), bez pákových a inverzních produktů (ve srovnávači
   ve výchozím stavu skryté). Hranice 30 dní se počítá od začátku dne (UTC), aby stránky
   vyrenderované týž den dávaly totéž číslo. Používá: srovnávač (getScreenerRows), homepage,
   srovnání brokerů a všechny texty „N fondů“ (getTotalETFCount / getETFCountLabel).
   ───────────────────────────────────────────────────────────────────────── */
export const NABIDKA_DNI = 30;
export function nabidkaOd(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - NABIDKA_DNI * 864e5).toISOString();
}
/** Fond je v nabídce srovnávače (bez ohledu na páku – tu řeší filtr). JS zrcadlo dotazu v getTotalETFCount. */
export function jeVNabidce(e: { name: string | null; scraping_date: string | null }): boolean {
  return !!e.name && e.name.trim() !== '' && !!e.scraping_date
    && new Date(e.scraping_date).getTime() >= new Date(nabidkaOd()).getTime();
}

/** Počet fondů v nabídce = výchozí výsledek srovnávače (viz výše). 0 = chyba dotazu. */
async function dotazPocetFondu(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from('etf_funds')
    .select('isin', { count: 'exact', head: true })
    .not('name', 'is', null)
    .neq('name', '')
    .not('is_leveraged', 'is', true)
    .gte('scraping_date', nabidkaOd());
  if (error) throw new Error(`počet fondů se nenačetl – ${error.message}`);
  // Při buildu se číslo zapeče do tisíců stránek: nula nebo pár fondů je výpadek dat, ne skutečnost → výjimka (build spadne).
  if (JE_BUILD && (count ?? 0) < 1000) throw new Error(`počet fondů v nabídce je ${count ?? 0} (< 1 000) – výpadek dat?`);
  return count || 0;
}

/** Jak dlouho smí běžící instance držet počet fondů v paměti (mění se nejvýš jednou denně po scraperu). */
const POCET_TTL_MS = 60 * 60 * 1000;

export async function getTotalETFCount(): Promise<number> {
  // 21. 11. 2026: počet volá kořenový layout → dřív dotaz (HEAD count) 2× na KAŽDOU stránku, při buildu ~10 200 dotazů
  // z ~29 000 (logy Supabase 19. 11.). Teď jednou za build (na worker) a za běhu nejvýš 1× za hodinu na instanci.
  // Chyba při buildu = výjimka (jako ostatní jednouZaBuild); za běhu jako dřív 0 → volající mají vlastní text bez čísla.
  try {
    return await (jednouZaBuild('pocetFondu', dotazPocetFondu) ?? vPametiNaCas('pocetFondu', POCET_TTL_MS, dotazPocetFondu));
  } catch (error) {
    if (JE_BUILD) throw error;
    console.error('Error in getTotalETFCount:', error);
    return 0;
  }
}

/**
 * Počet fondů do textu a titulků (z getTotalETFCount – stejné číslo jako srovnávač): zaokrouhleno DOLŮ na stovky („4 900+“), aby text zůstal
 * pravdivý a titulek se neměnil každý den. Dřív bylo „4 800+“ a „4 300+“ napevno v kódu.
 */
export async function getETFCountLabel(): Promise<string> {
  const n = await getTotalETFCount();
  const zaokrouhleno = n > 0 ? Math.floor(n / 100) * 100 : 4800;
  return `${zaokrouhleno.toLocaleString('cs-CZ')}+`;
}

/**
 * Korunové výnosy (1R/3R) pro sadu ISINů – pro výpočet výnosu modelových portfolií
 * (vážený průměr výnosů složek). Vrací mapu isin → { return_1y_czk, return_3y_czk }.
 */
export async function getReturnsByIsins(
  isins: string[],
): Promise<Record<string, { return_1y_czk: number | null; return_3y_czk: number | null }>> {
  try {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select('isin, return_1y_czk, return_3y_czk, returns_as_of, scraping_date')
      .in('isin', isins);
    if (error || !data) return {};
    type Radek = { isin: string; return_1y_czk: number | null; return_3y_czk: number | null; returns_as_of: string | null; scraping_date: string | null };
    const radky = data as Radek[];
    // Výnosy se tu SČÍTAJÍ do portfolií → všechny složky musí platit ke stejnému období. Složka s výnosy o víc než
    // 3 pracovní dny staršími než většina (zpožděná řada u zdroje) → null, portfolio pak „—“ (src/lib/datumVynosu.ts).
    const vetsina = nejcastejsiDatumVynosu(radky);
    const map: Record<string, { return_1y_czk: number | null; return_3y_czk: number | null }> = {};
    for (const row of radky) {
      const pozadu = vynosyPozadu(row, vetsina);
      map[row.isin] = {
        return_1y_czk: row.return_1y_czk != null && !pozadu ? Number(row.return_1y_czk) : null,
        return_3y_czk: row.return_3y_czk != null && !pozadu ? Number(row.return_3y_czk) : null,
      };
    }
    return map;
  } catch (e) {
    console.error('Error in getReturnsByIsins:', e);
    return {};
  }
}

/**
 * Metriky pro sadu ISINů – výnos (1R/3R v Kč), kolísavost (1R) a max. pokles (1R).
 * Pro srovnání modelových portfolií se 100% akciovým benchmarkem (S&P 500).
 */
export type IsinMetrics = {
  /** Roční poplatek fondu. Bez něj nešlo u modelových portfolií spočítat, kolik
   *  strategie ročně stojí – přitom je to první otázka, kterou si čtenář položí. */
  ter_numeric: number | null;
  name: string | null;
  return_1y_czk: number | null;
  return_3y_czk: number | null;
  volatility_1y: number | null;
  max_drawdown_1y: number | null;
  max_drawdown_all: number | null;
};
export async function getMetricsByIsins(
  isins: string[],
): Promise<Record<string, IsinMetrics>> {
  try {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select('isin, ter_numeric, name, return_1y_czk, return_3y_czk, volatility_1y, max_drawdown_1y, max_drawdown_inception')
      .in('isin', isins);
    if (error || !data) return {};
    const num = (v: unknown) => (v != null ? Number(v) : null);
    const map: Record<string, IsinMetrics> = {};
    for (const row of data as Array<Record<string, unknown>>) {
      map[row.isin as string] = {
        ter_numeric: num(row.ter_numeric),
        name: (row.name as string) ?? null,
        return_1y_czk: num(row.return_1y_czk),
        return_3y_czk: num(row.return_3y_czk),
        volatility_1y: num(row.volatility_1y),
        max_drawdown_1y: num(row.max_drawdown_1y),
        max_drawdown_all: num(row.max_drawdown_inception),
      };
    }
    return map;
  } catch (e) {
    console.error('Error in getMetricsByIsins:', e);
    return {};
  }
}

/**
 * Načte vybrané ETF podle ISINů (zachová pořadí vstupu) – pro kurátorské sekce
 * jako „kterým ETF začít“.
 */
export async function getETFsByIsins(isins: string[]): Promise<ETFBasicInfo[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('etf_funds')
      .select(ETF_SELECT_FIELDS)
      .in('isin', isins);
    if (error || !data) return [];
    const byIsin = new Map(opravIndexy(data as ETFBasicInfo[]).map((e) => [e.isin, e]));
    return isins.map((i) => byIsin.get(i)).filter((e): e is ETFBasicInfo => Boolean(e));
  } catch (e) {
    console.error('Error in getETFsByIsins:', e);
    return [];
  }
}

export interface MarketSnapshotItem {
  label: string;
  slug: string;
  return_1y_czk: number | null;
}

/**
 * Přehled „jak si vedou trhy“ – pro klíčové trhy vrací korunový roční výnos
 * největšího fondu v dané kategorii (reálná data, žádné hardcoded číslo).
 */
export async function getMarketSnapshot(): Promise<MarketSnapshotItem[]> {
  const MARKETS: { slug: string; label: string }[] = [
    { slug: 'nejlepsi-celosvetove-etf', label: 'Celý svět' },
    { slug: 'nejlepsi-sp500-etf', label: 'USA (S&P 500)' },
    { slug: 'nejlepsi-evropske-etf', label: 'Evropa' },
    { slug: 'nejlepsi-emerging-markets-etf', label: 'Rozvíjející se' },
    { slug: 'nejlepsi-technologicke-etf', label: 'Technologie' },
    { slug: 'nejlepsi-zlato-etf', label: 'Zlato' },
    { slug: 'nejlepsi-dluhopisove-etf', label: 'Dluhopisy' },
  ];
  const results = await Promise.all(
    MARKETS.map(async (m) => {
      const cfg = categoryConfigs[m.slug];
      if (!cfg) return null;
      try {
        const etfs = await getTopETFsForCategory({ ...cfg, limit: 1 });
        const top = etfs[0];
        const v = top?.return_1y_czk ?? null; // nikdy EUR místo Kč
        return { label: m.label, slug: m.slug, return_1y_czk: v != null ? Number(v) : null };
      } catch {
        return null;
      }
    }),
  );
  return results.filter((x): x is MarketSnapshotItem => x != null);
}

/**
 * Plné metriky ETF pro detailní srovnávací stránky /srovnani-etf/[x-vs-y].
 */
export interface ComparisonETF {
  isin: string;
  name: string;
  fund_provider: string | null;
  primary_ticker: string | null;
  ter_numeric: number | null;
  fund_size_numeric: number | null;
  return_1y: number | null;
  return_3y: number | null;
  return_5y: number | null;
  return_ytd: number | null;
  return_1y_czk: number | null;
  return_3y_czk: number | null;
  return_5y_czk: number | null;
  return_ytd_czk: number | null;
  return_1y_usd: number | null;
  return_3y_usd: number | null;
  return_5y_usd: number | null;
  return_ytd_usd: number | null;
  volatility_1y: number | null;
  max_drawdown_1y: number | null;
  current_dividend_yield_numeric: number | null;
  distribution_policy: string | null;
  distribution_frequency?: string | null;
  replication: string | null;
  index_name: string | null;
  /** Zaměření fondu – pro indexFonduLabel (americké indexy jen u fondů na USA). */
  investment_focus?: string | null;
  region: string | null;
  fund_currency: string | null;
  fund_domicile: string | null;
  total_holdings: number | null;
  inception_date: string | null;
  is_leveraged: boolean | null;
  category: string | null;
  /** Rizikové ukazatele, které nesedí s jinou třídou téhož fondu → web ukazuje „—“ (src/lib/tridyFondu.ts). */
  _rizikoNesedi?: RizikoPole[];
  /** Výnos fondu mimo svůj trh → výnosy za období jsou null a web ukazuje „—“ s vysvětlivkou (src/lib/vynosNeovereny.ts). */
  _vynosNeovereny?: boolean;
}

/** Burzy fondu (pro odpověď „stejný fond, jiný ticker“ – kde a v jaké měně se obchoduje). */
const COMPARISON_LISTING_FIELDS = Array.from({ length: 10 }, (_, i) => [`exchange_${i + 1}_name`, `exchange_${i + 1}_currency`]).flat();

// COMPARISON_TICKER_FIELDS + výběr fondu podle tickeru: src/lib/odkazyDvojic.ts (sdílí ho seznam předgenerovaných dvojic).

/**
 * Načte plné metriky pro dvojici ETF podle tickerů (pro obohacený SSR obsah
 * srovnávacích stránek). Vrací etf1/etf2 namapované přesně na zadané tickery.
 */
export async function getComparisonETFData(
  ticker1: string,
  ticker2: string
): Promise<{ etf1: ComparisonETF; etf2: ComparisonETF } | null> {
  try {
    // Symbol = ticker NEBO ISIN (lidé hledají i „ie00b5bmr087 vs ie00bfmxxd54“ – našeptávač
    // Googlu 17. 10. 2026). Hodnoty jsou už ověřené ([a-z0-9]{1,12}) v middleware i parsePair.
    const orConditions = [ticker1, ticker2]
      .map(symbol => jeIsinSymbol(symbol)
        ? `isin.eq.${symbol.toUpperCase()}`
        : COMPARISON_TICKER_FIELDS.map(field => `${field}.eq.${symbol}`).join(','))
      .join(',');

    const odlehleP = odlehleIsiny().catch(() => new Set<string>());
    const dotaz = () => supabaseAdmin
      .from('etf_funds')
      .select(`
        isin, name, fund_provider, primary_ticker,
        ter_numeric, fund_size_numeric,
        return_1y, return_3y, return_5y, return_ytd,
        return_1y_czk, return_3y_czk, return_5y_czk, return_ytd_czk,
        return_1y_usd, return_3y_usd, return_5y_usd, return_ytd_usd,
        volatility_1y, max_drawdown_1y,
        current_dividend_yield_numeric,
        distribution_policy, distribution_frequency, replication, index_name, investment_focus, region,
        fund_currency, fund_domicile, total_holdings, inception_date,
        is_leveraged, category,
        ${COMPARISON_TICKER_FIELDS.join(', ')},
        ${COMPARISON_LISTING_FIELDS.join(', ')}
      `)
      .or(orConditions);
    // Přechodná chyba dotazu (16. 12. 2026: lokální build) by jinak uložila populární dvojici jako 404 na týden.
    let odpoved = await dotaz();
    for (let pokus = 1; odpoved.error && pokus < 4; pokus++) {
      await new Promise((ok) => setTimeout(ok, 1000 * pokus));
      odpoved = await dotaz();
    }
    const { data, error } = odpoved;

    if (error || !data || data.length < 1) {
      return null;
    }

    // Výběr fondu pro ticker (hlavní ticker > XETRA > ostatní, při shodě větší fond): src/lib/odkazyDvojic.ts.
    const radky = opravIndexy(data as unknown as Record<string, unknown>[]);
    const nejlepsi = (ticker: string) => vyberFondProSymbol(radky, ticker);
    // Odlehlý výnos (src/lib/vynosNeovereny.ts): výnosy za období null – stejně jako detail fondu.
    const odlehle = await odlehleP;
    const etf1 = bezOdlehlehoVynosu(nejlepsi(ticker1) as unknown as ComparisonETF | undefined, odlehle) ?? undefined;
    const etf2 = bezOdlehlehoVynosu(nejlepsi(ticker2) as unknown as ComparisonETF | undefined, odlehle) ?? undefined;

    // Stejný ISIN (CSPX vs SXR8) se NEodmítá: je to častý dotaz „je to stejný fond?“ a stránka
    // na něj odpoví (dřív 404).
    if (!etf1 || !etf2) {
      return null;
    }

    return { etf1, etf2 };
  } catch (error) {
    console.error('Error in getComparisonETFData:', error);
    return null;
  }
}

type TridaRiziko = { isin: string; name: string | null; fund_provider: string | null } & Partial<Record<RizikoPole, number | null>>;

const SLOUPCE_TRID_RIZIKA = 'isin, name, fund_provider, volatility_1y, volatility_3y, volatility_5y, max_drawdown_1y, max_drawdown_3y, max_drawdown_5y';

/** Všechny fondy v nabídce se sloupci rizika – pro build (jeden dotaz po 1 000 místo dotazu na každý detail). */
async function dotazVsechnyTridyRizika(): Promise<TridaRiziko[]> {
  const out: TridaRiziko[] = [];
  const od = nabidkaOd();
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabaseAdmin.from('etf_funds').select(SLOUPCE_TRID_RIZIKA)
      .gte('scraping_date', od).order('isin').range(from, from + 999);
    if (error || !data) throw new Error(`třídy fondů (riziko) se nenačetly – ${error?.message ?? 'bez dat'}`);
    out.push(...(data as unknown as TridaRiziko[]));
    if (data.length < 1000) return out;
  }
  throw new Error('třídy fondů (riziko): přes 50 000 řádků – nečekané');
}

/** Ostatní třídy téhož fondu (stejný poskytovatel a název před „UCITS ETF“) s rizikovými ukazateli.
 *  Je to jen výběr KANDIDÁTŮ – skutečné třídy seskupí rizikoNesedi (klicTridy); kandidát navíc neškodí, chybějící ano.
 *  21. 11. 2026: při buildu z jednoho hromadného dotazu na worker (dřív dotaz na každý detail = ~5 100 z ~29 000 dotazů
 *  buildu). Stejné podmínky jako dotaz níže: stejný poskytovatel, název začíná základem (bez ohledu na velikost písmen),
 *  fond v nabídce. Shoda ověřena otiskem proti SQL nad celou DB (5 080 fondů, 21. 11. 2026).
 *  Limit zvednut z 60 na 1 000: 20 fondů „UBS ETF (CH) …“ má základ jen „UBS“ → 435 kandidátů a limit 60 bez řazení
 *  z nich vybíral náhodných 60 (skutečná třída mohla vypadnout). Hromadná cesta limit nemá. */
export async function tridyTehozFondu(e: { name?: string | null; fund_provider?: string | null }): Promise<TridaRiziko[]> {
  const zaklad = String(e.name ?? '').match(/^(.*)\b(?:UCITS\s+)?(?:ETF|ETC|ETP|ETN)\b/i)?.[1]?.trim();
  if (!zaklad || !e.fund_provider) return [];
  const vzor = zaklad.replace(/[%_]/g, '');
  const hromadne = jednouZaBuild('tridyRizika', dotazVsechnyTridyRizika);
  if (hromadne) {
    const zacatek = vzor.toLowerCase();
    return (await hromadne).filter((f) => f.fund_provider === e.fund_provider && String(f.name ?? '').toLowerCase().startsWith(zacatek));
  }
  const { data: d } = await supabaseAdmin.from('etf_funds')
    .select(SLOUPCE_TRID_RIZIKA)
    .eq('fund_provider', e.fund_provider).ilike('name', `${vzor}%`)
    .gte('scraping_date', nabidkaOd()).limit(1000);
  return (d ?? []) as TridaRiziko[];
}

/** Rizikové ukazatele fondu, které nesedí s jinou třídou téhož fondu (detail fondu → „—“, pravidlo č. 1). */
export async function rizikoNesediFondu(e: TridaRiziko): Promise<RizikoPole[]> {
  try {
    // Kotva trhu (kolo 6b) ze stejné React cache jako nactiTrhy – na detailu žádný dotaz navíc.
    const [sourozenci, kotvy] = await Promise.all([tridyTehozFondu(e), kotvyRizika()]);
    const tridy = new Map(sourozenci.map((f) => [f.isin, f]));
    tridy.set(e.isin, e);
    return rizikoNesedi([...tridy.values()], undefined, kotvy).get(e.isin) ?? [];
  } catch (chyba) {
    // Při buildu chybu nespolknout: stránky by se na 30 dní upekly bez kontroly rizika (pravidlo č. 1) → build spadne.
    if (JE_BUILD) throw chyba;
    return [];
  }
}

/**
 * Načte ETF pro detailní porovnání dle ISINů (nový design – stránka „porovnání“).
 * Zachovává pořadí vstupu.
 */
export async function getComparisonETFsByIsins(isins: string[]): Promise<ComparisonETF[]> {
  if (!isins.length) return [];
  try {
    // Načteme VŠECHNA pole (jen ≤4 řádky) – porovnání má ukázat maximum toho,
    // co o fondech víme: top pozice, sektory, země, riziko, všechna období.
    const [{ data, error }, odlehle, kotvy] = await Promise.all([
      supabaseAdmin.from('etf_funds').select('*').in('isin', isins.slice(0, 4)),
      odlehleIsiny(),
      kotvyRizika(),
    ]);
    if (error || !data) return [];
    // Odlehlý výnos (src/lib/vynosNeovereny.ts): výnosy za období null – stejně jako detail fondu a srovnávač.
    const byIsin = new Map(bezOdlehlychVynosu(opravIndexy(data as ComparisonETF[]), odlehle).map((e) => [e.isin, e]));
    const vysledek = isins.map((i) => byIsin.get(i)).filter((e): e is ComparisonETF => !!e);
    // Ostatní třídy téhož fondu (stejný poskytovatel a název před „UCITS ETF“) – kontrola volatility.
    const sourozenci = await Promise.all(vysledek.map((e) => tridyTehozFondu(e)));
    const tridy = new Map(sourozenci.flat().map((f) => [f.isin, f]));
    for (const e of vysledek) if (!tridy.has(e.isin)) tridy.set(e.isin, e as never);
    const nesedi = rizikoNesedi([...tridy.values()], undefined, kotvy);
    return vysledek.map((e) => (nesedi.has(e.isin) ? { ...e, _rizikoNesedi: nesedi.get(e.isin) } : e));
  } catch (error) {
    console.error('Error in getComparisonETFsByIsins:', error);
    return [];
  }
}

/** Řádek pro screener (nový design) – pole potřebná pro plné filtrování/řazení/hledání. */
export interface ScreenerETF {
  isin: string;
  name: string;
  fund_provider: string | null;
  primary_ticker: string | null;
  exchange_1_ticker: string | null;
  exchange_2_ticker: string | null;
  exchange_3_ticker: string | null;
  exchange_4_ticker: string | null;
  exchange_5_ticker: string | null;
  exchange_6_ticker: string | null;
  exchange_7_ticker: string | null;
  exchange_8_ticker: string | null;
  exchange_9_ticker: string | null;
  exchange_10_ticker: string | null;
  ter_numeric: number | null;
  fund_size_numeric: number | null;
  /** Výnosy za 1/3/6 měsíců (EUR) – jen pro pravidlo chybějící dividendy distribuční třídy (src/lib/tridyFondu.ts); do řádků srovnávače nejdou. */
  return_1m?: number | null;
  return_3m?: number | null;
  return_6m?: number | null;
  return_ytd: number | null;
  return_1y: number | null;
  return_3y: number | null;
  return_5y: number | null;
  return_1y_czk: number | null;
  return_3y_czk: number | null;
  return_5y_czk: number | null;
  return_ytd_czk: number | null;
  return_1y_usd: number | null;
  return_3y_usd: number | null;
  return_5y_usd: number | null;
  return_ytd_usd: number | null;
  volatility_1y: number | null;
  current_dividend_yield_numeric: number | null;
  distribution_policy: string | null;
  distribution_frequency: string | null;
  scraping_date: string | null;
  returns_as_of?: string | null;
  replication: string | null;
  index_name: string | null;
  region: string | null;
  investment_focus: string | null;
  fund_currency: string | null;
  currency_risk: string | null;
  category: string | null;
  is_leveraged: boolean | null;
  rating: number | null;
  inception_date: string | null;
  fund_domicile: string | null;
}

const SCREENER_COLUMNS = `
  isin, name, fund_provider, primary_ticker,
  exchange_1_ticker, exchange_2_ticker, exchange_3_ticker, exchange_4_ticker, exchange_5_ticker,
  exchange_6_ticker, exchange_7_ticker, exchange_8_ticker, exchange_9_ticker, exchange_10_ticker,
  exchange_1_name, exchange_2_name, exchange_3_name, exchange_4_name, exchange_5_name,
  exchange_6_name, exchange_7_name, exchange_8_name, exchange_9_name, exchange_10_name,
  ter_numeric, fund_size_numeric,
  return_1m, return_3m, return_6m,
  return_ytd, return_1y, return_3y, return_5y,
  return_1y_czk, return_3y_czk, return_5y_czk, return_ytd_czk,
  return_1y_usd, return_3y_usd, return_5y_usd, return_ytd_usd,
  volatility_1y, current_dividend_yield_numeric,
  distribution_policy, distribution_frequency, replication, index_name, region, investment_focus,
  fund_currency, currency_risk, category, is_leveraged, rating, inception_date, fund_domicile, scraping_date, returns_as_of
`;

/**
 * Seznam ETF pro screener (nový design) – VŠECHNY fondy (dávkově, Supabase vrací
 * max 1000/dotaz) s poli pro plné pokročilé filtrování jako na původním webu:
 * index, region, měna, měnové zajištění, páková, rating, velikost, dividendy…
 */
export async function getScreenerETFData(): Promise<ScreenerETF[]> {
  try {
    // Načítáme ÚPLNĚ VŠECHNY ETF (i fondy bez uvedené velikosti), aby filtry
    // pracovaly nad celou databází. Řadíme podle velikosti sestupně, fondy bez
    // velikosti (NULL) až na konec (nullsFirst: false).
    const PAGE = 1000;
    const all: ScreenerETF[] = [];
    for (let from = 0; from < 20000; from += PAGE) {
      const { data, error } = await supabaseAdmin
        .from('etf_funds')
        .select(SCREENER_COLUMNS)
        .order('fund_size_numeric', { ascending: false, nullsFirst: false })
        .order('isin', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error || !data || data.length === 0) break;
      all.push(...opravIndexy(data as unknown as ScreenerETF[]));
      if (data.length < PAGE) break;
    }
    return all;
  } catch (error) {
    console.error('Error in getScreenerETFData:', error);
    return [];
  }
}

/* ------------------------------------------------------------------------- *
 * Screener v2 – KOMPAKTNÍ + PŘEDPOČÍTANÝ řádek pro rychlé načtení srovnávače.
 *
 * Původně stránka /srovnani vkládala do HTML všech ~4900 fondů se 40 sloupci
 * (6 MB HTML → FCP 4,5 s na mobilu) a klient pak přes všech 4900 řádků pouštěl
 * regexy (region/zajištění/index/rating/fulltext) → TBT 730 ms.
 *
 * Řešení: odvozená pole počítáme JEDNOU na serveru (níže), payload zeštíhlíme
 * (bez 10 duplicitních tickerů a nepoužitých polí) a stránka vloží jen prvních
 * ~50 řádků; zbytek databáze si klient dotáhne z /api/etf/screener (cachované).
 * Filtrování tak zůstává nad CELOU databází, jen se zpřístupní ~1 s po vykreslení.
 * ------------------------------------------------------------------------- */
export interface ScreenerRow {
  isin: string;
  name: string;
  primary_ticker: string | null;
  ter_numeric: number | null;
  fund_size_numeric: number | null;
  fund_currency: string | null;
  is_leveraged: boolean | null;
  category: string | null;
  current_dividend_yield_numeric: number | null;
  // Výnosy: EUR (báze, bez přípony) + CZK + USD, období ytd/1r/3r (5r se v UI nepoužívá).
  return_ytd: number | null; return_ytd_czk: number | null; return_ytd_usd: number | null;
  return_1y: number | null; return_1y_czk: number | null; return_1y_usd: number | null;
  return_3y: number | null; return_3y_czk: number | null; return_3y_usd: number | null;
  return_5y: number | null; return_5y_czk: number | null; return_5y_usd: number | null; // jen pro export CSV
  volatility_1y: number | null;
  /** 1 = volatilitu zdroje neukazujeme: nesedí s jinou třídou téhož fondu (src/lib/tridyFondu.ts). Jinak chybí. */
  _volX?: 1;
  /** Výnos fondu mimo svůj trh (src/lib/vynosNeovereny.ts) → výnosy za období „—“ s vysvětlivkou. */
  _vynX?: 1;
  /** Den výnosů fondu („16. 10. 2026“) – JEN když se liší od dne většiny fondů ve srovnávači (src/lib/datumVynosu.ts).
   *  Zpožděná řada u zdroje (ESEA, PSP5…): výnosy platí k jinému dni než „Data k …“ stránky. Jinak chybí. */
  _dv?: string;
  /** 1 = výnosy fondu jsou o víc než 3 pracovní dny starší než u většiny (vynosyPozadu) → jantarový štítek;
   *  o 1–3 dny jinak = jen neutrální šedé „k 16. 10.“ (kolo 7, 22. 10. 2026). Jinak chybí. */
  _dvP?: 1;
  fund_provider: string | null;
  // Předpočítaná odvozená pole (dřív se počítala na klientu přes všech ~4900 fondů).
  _region: string | null;
  _hedge: string;   // hedgingType
  _index: string;   // label sledovaného indexu ('' = nevíme – viz sestavIndexy)
  /** Celý trh („Celý svět“, „S&P 500“…) = fond je v žebříčku daného trhu (TRHY_SROVNAVACE), jinak null. */
  _trh: string | null;
  _repl: string;    // 'Fyzická' | 'Syntetická' | '—'
  _dist: DistKind;  // typ výplaty – stejná logika jako detail fondu (src/utils/distribution.ts)
  _tickers: string[]; // všechny tickery lowercase (pro relevanci hledání)
  _dom: string | null;   // domicil už počeštěný (je zároveň hodnotou filtru)
  /** Rok vzniku fondu. `inception_date` je v DB anglický TEXT („8 April 2011“), takže
   *  se podle něj nedalo řadit. Parsujeme jednou na serveru a posíláme číslo. */
  _year: number | null;
}

/** Zaokrouhlení pro payload srovnávače (null zůstává null). */
const r1 = (v: number | null | undefined) => (v == null ? null : Math.round(Number(v) * 10) / 10);
const r2 = (v: number | null | undefined) => (v == null ? null : Math.round(Number(v) * 100) / 100);

export interface ScreenerOptions {
  domiciles: string[];
  providers: string[];
  regions: string[];
  /** Počet fondů (bez pákových) v regionu – stejné pořadí jako `regions`. */
  regionCounts: number[];
  indexGroups: IndexOptionGroup[];
  /** Celé trhy = PŘESNĚ výběr žebříčku (filtrKategorie). count = vč. zajištěných tříd, countNezaj = bez nich. */
  trhy: { id: string; label: string; popis: string; slug: string; count: number; countNezaj: number }[];
  currencies: string[];
  replications: string[];
  categories: string[];
  catCounts: [string, number][]; // serializovatelná náhrada Map (jen informativní – záložky počítá klient)
}

/** Popisek replikace – shodně s klientem (ScreenerUI). */
function replLabelSrv(r: string | null): string {
  const s = (r || '').toLowerCase();
  if (s.includes('synth') || s.includes('swap')) return 'Syntetická';
  if (s.includes('physical') || s.includes('full') || s.includes('sampl') || s.includes('optim')) return 'Fyzická';
  return r || '—';
}

/** Počeštěný domicil. Hodnota slouží zároveň jako hodnota filtru, ať se nemusí
 *  překládat na dvou místech. */
const DOM_CS: Record<string, string> = {
  Ireland: 'Irsko', Luxembourg: 'Lucembursko', Germany: 'Německo', France: 'Francie',
  Jersey: 'Jersey', Netherlands: 'Nizozemsko', Switzerland: 'Švýcarsko',
  'United Kingdom': 'Spojené království', Liechtenstein: 'Lichtenštejnsko',
  Bulgaria: 'Bulharsko', Austria: 'Rakousko', Sweden: 'Švédsko', Italy: 'Itálie', Spain: 'Španělsko',
};
function domLabelSrv(d: string | null): string | null {
  if (!d) return null;
  return DOM_CS[d] ?? d;
}

/** Rok vzniku z textového `inception_date` („8 April 2011“). Vrací null, když se
 *  datum nepodaří přečíst – radši prázdno než smyšlený rok. */
export function inceptionYear(v: string | null | undefined): number | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  return y >= 1970 && y <= new Date().getFullYear() + 1 ? y : null;
}

/* ─────────────────────────────────────────────────────────────────────────
   CELÉ TRHY VE SROVNÁVAČI (revize 18. 10. 2026: „S&P 500“ byl v nabídce 2× s jiným počtem – 33 v „Celých
   trzích“, 73 v indexech – a žebříček měl 58). Teď JEDNA položka na trh a její obsah je PŘESNĚ výběr
   žebříčku: stejný SQL filtr (filtrKategorie – názvy, vyřazené varianty ESG/Equal Weight…, velikost
   ≥ 100 mil. €, čerstvá data, bez páky). Počet ve srovnávači = počet na žebříčku. Měnově zajištěné třídy
   žebříček obsahuje; srovnávač je umí přepínačem skrýt.
   ───────────────────────────────────────────────────────────────────────── */
/** ISINy fondů každého trhu = výběr žebříčku (filtrKategorie). Při chybě dotazu trh prázdný (nabídka ho skryje). */
async function nactiTrhySrovnavace(): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  await Promise.all(TRHY_SROVNAVACE.map(async (t) => {
    const cfg = categoryConfigs[t.slug];
    if (!cfg) return;
    try {
      const { data, error } = await filtrKategorie(supabaseAdmin.from('etf_funds').select('isin'), cfg).limit(1000);
      if (error) { console.error(`Trh srovnávače ${t.id}:`, error); return; }
      out.set(t.id, ((data ?? []) as { isin: string }[]).map((r) => r.isin));
    } catch (e) {
      console.error(`Trh srovnávače ${t.id}:`, e);
    }
  }));
  return out;
}

const CATEGORY_ORDER = ['Akcie', 'Dluhopisy', 'Nemovitosti', 'Komodity', 'Krypto', 'Peněžní trh'];

/** Kategorie pro srovnávač. Fondy peněžního trhu (overnight/€STR, investment_focus „Money Market“)
 *  má zdroj pod „Akcie“ (45) a „Dluhopisy“ (9) – v záložce Akcie nemají co dělat (18. 10. 2026).
 *  Kontrola: scripts/check-fund-data.mjs (VAROVÁNÍ „peněžní trh v akciích“). */
function kategorieSrovnavace(e: { category: string | null; investment_focus: string | null }): string | null {
  return /^money market\b/i.test(e.investment_focus ?? '') ? 'Peněžní trh' : e.category;
}

/**
 * Načte celý screener JAKO kompaktní předpočítané řádky + volby filtrů + počet.
 * React-cache: v rámci jednoho requestu se Supabase nedotazuje dvakrát
 * (stránka i případný interní odkaz sdílí výsledek). Napříč requesty drží ISR.
 */
export const getScreenerRows = reactCache(async (): Promise<{
  rows: ScreenerRow[];
  options: ScreenerOptions;
  total: number;
}> => {
  // Fondy bez názvu jsou rozbité řádky ze scraperu (12 k 17. 10. 2026) – do srovnávače nepatří.
  // Fondy se zamrzlými daty (scraper je 30+ dní neaktualizoval – typicky už nejsou v nabídce)
  // by ukazovaly staré výnosy jako dnešní; detail fondu zůstává dostupný s varováním.
  // Stejná definice „v nabídce“ jako getTotalETFCount (homepage, brokeři) – viz jeVNabidce.
  // Odlehlé výnosy (src/lib/vynosNeovereny.ts) – stejné pravidlo jako detail fondu: výnosy za období „—“.
  // Řádky trhů JEDNÍM dotazem (API route nemá React cache): z nich odlehlé ISINy i kotva rizika tříd (kolo 6b).
  const [vse, trhIsiny, radkyT, vyplaty] = await Promise.all([getScreenerETFData(), nactiTrhySrovnavace(), radkyTrhu(), historieVyplat()]);
  const kotvy = kotvyZRadku(radkyT);
  const raw = vse.filter(jeVNabidce);
  // Kolo 8: výnos třídy, který nesedí s jinou třídou téhož fondu (src/lib/tridyFondu.ts) – ze stejných řádků, bez dotazu navíc.
  // Seznamy výplat (kalendář výplat tříd bez dvojčete, src/lib/kalendarVyplat.ts) jsou zvláštní dotaz – sloupec ve
  // SCREENER_COLUMNS není (dotaz by spadl, dokud ho migrace nepřidá; do řádků srovnávače se neposílá).
  const odlehle = new Set([...odlehleZTrhu(trhyZRadku(radkyT)), ...tridyZRadku(sHistoriiVyplat(raw as unknown as Record<string, unknown>[], vyplaty)).keys()]);

  // Index každého fondu (čištění nabídky + odvození z názvu, viz src/utils/indexNormalization.ts).
  const { indexy, skupiny: vsechnySkupiny } = sestavIndexy(raw);
  // S&P 500, MSCI World a Nasdaq 100 jsou v nabídce jako celý trh (= žebříček) – podruhé jako index ne.
  const indexGroups = vsechnySkupiny
    .map((g) => {
      const keep = g.options.map((o, i) => i).filter((i) => !(g.options[i] in INDEXY_TRHU));
      return { ...g, options: keep.map((i) => g.options[i]), counts: g.counts ? keep.map((i) => g.counts![i]) : undefined };
    })
    .filter((g) => g.options.length > 0);
  // Volatilita, která nesedí s jinou třídou téhož fondu → „—“ (pravidlo č. 1, src/lib/tridyFondu.ts).
  const volNesedi = rizikoNesedi(raw, ['volatility_1y'], kotvy);
  const trhPodleIsin = new Map<string, string>();
  for (const t of TRHY_SROVNAVACE) for (const i of trhIsiny.get(t.id) ?? []) if (!trhPodleIsin.has(i)) trhPodleIsin.set(i, t.id);
  // Den výnosů většiny fondů (bez dotazu navíc) – fond s jiným dnem dostane u výnosů vlastní datum (_dv).
  const vetsinaVynosu = nejcastejsiDatumVynosu(raw);

  const rows: ScreenerRow[] = raw.map((e0, idx) => {
    // Fond s výnosem mimo svůj trh: výnosy za období null (řazení podle výnosu ho nevytáhne nahoru) + značka _vynX.
    const vynX = odlehle.has(e0.isin);
    const e = vynX ? bezVynosuObdobi(e0) : e0;
    const tickers = [
      e.primary_ticker,
      e.exchange_1_ticker, e.exchange_2_ticker, e.exchange_3_ticker, e.exchange_4_ticker, e.exchange_5_ticker,
      e.exchange_6_ticker, e.exchange_7_ticker, e.exchange_8_ticker, e.exchange_9_ticker, e.exchange_10_ticker,
    ]
      .map((t) => (t ?? '').trim().toLowerCase())
      .filter((t) => t && t !== '-');
    const uniqTickers = [...new Set(tickers)];
    return {
      isin: e.isin,
      name: e.name,
      // Zobrazovaný ticker – jeden pro celý web (src/lib/ticker.ts): hlavní, jinak XETRA, jinak první burza.
      primary_ticker: zobrazovanyTicker(e as unknown as Record<string, unknown>),
      // TER 0 % je skutečnost jen u zlatých ETC a krypto ETP (poplatek je v ceně/stakingu). U akcií
      // a dluhopisů je to chyba v datech (18. 10. 2026: T. Rowe Price 0,00 % → nahoře řazení podle TER).
      ter_numeric: Number(e.ter_numeric) === 0 && (e.category === 'Akcie' || e.category === 'Dluhopisy') ? null : e.ter_numeric,
      fund_size_numeric: r1(e.fund_size_numeric),
      fund_currency: e.fund_currency,
      is_leveraged: e.is_leveraged || /\bLevDAX\b/i.test(e.name ?? ''), // LevDAX zdroj jako pákový nevede (kolo 5)
      category: kategorieSrovnavace(e),
      // Zaokrouhleno na přesnost, jakou srovnávač zobrazuje (dřív 4 desetinná místa → 4,3 MB
      // nezkomprimovaného JSONu, LCP /srovnani na mobilu 6,8 s; audit 17. 10. 2026).
      current_dividend_yield_numeric: r2(e.current_dividend_yield_numeric),
      return_ytd: r1(e.return_ytd), return_ytd_czk: r1(e.return_ytd_czk), return_ytd_usd: r1(e.return_ytd_usd),
      return_1y: r1(e.return_1y), return_1y_czk: r1(e.return_1y_czk), return_1y_usd: r1(e.return_1y_usd),
      return_3y: r1(e.return_3y), return_3y_czk: r1(e.return_3y_czk), return_3y_usd: r1(e.return_3y_usd),
      return_5y: r1(e.return_5y), return_5y_czk: r1(e.return_5y_czk), return_5y_usd: r1(e.return_5y_usd),
      volatility_1y: volNesedi.has(e.isin) ? null : r1(e.volatility_1y),
      ...(volNesedi.has(e.isin) ? { _volX: 1 as const } : {}),
      ...(vynX ? { _vynX: 1 as const } : {}),
      ...((dv) => (dv ? { _dv: dv } : {}))(jineDatumVynosu(e, vetsinaVynosu)),
      ...(vynosyPozadu(e, vetsinaVynosu) ? { _dvP: 1 as const } : {}),
      fund_provider: e.fund_provider,
      _dom: domLabelSrv(e.fund_domicile),
      _year: inceptionYear(e.inception_date),
      _region: classifyRegion(e),
      _hedge: detectHedging(e.name, e.currency_risk ?? undefined).hedgingType,
      _index: indexy[idx],
      _trh: trhPodleIsin.get(e.isin) ?? null,
      _repl: replLabelSrv(e.replication),
      _dist: distKind(e.distribution_policy, e.distribution_frequency),
      _tickers: uniqTickers,
    };
  });

  // Počty v nabídkách = fondy bez pákových (ty jsou ve výchozím stavu skryté) – ať číslo u volby
  // sedí s tím, co uživatel po kliknutí uvidí (revize 18. 10. 2026: „Akcie 3 060“ → po kliku 2 953).
  const bezPaky = rows.filter((r) => !r.is_leveraged);

  // Volby filtrů.
  const present = [...new Set(rows.map((e) => e.category).filter((c): c is string => !!c && c !== 'Ostatní'))];
  const ordered = CATEGORY_ORDER.filter((c) => present.includes(c));
  const extra = present.filter((c) => !CATEGORY_ORDER.includes(c)).sort((a, b) => a.localeCompare(b));
  const categories = [...ordered, ...extra];

  const catCountsMap = new Map<string, number>();
  for (const e of bezPaky) if (e.category) catCountsMap.set(e.category, (catCountsMap.get(e.category) ?? 0) + 1);

  const replSet = new Set<string>();
  for (const e of raw) { const l = replLabelSrv(e.replication); if (l !== '—') replSet.add(l); }

  const domSet = new Set<string>();
  for (const e of raw) { const l = domLabelSrv(e.fund_domicile); if (l) domSet.add(l); }
  const provSet = new Set<string>();
  for (const e of raw) { const v = (e.fund_provider ?? '').trim(); if (v) provSet.add(v); }

  const regions = buildRegionOptions(raw.filter((e) => !e.is_leveraged));
  const regionPocty = new Map<string, number>();
  for (const r of bezPaky) if (r._region) regionPocty.set(r._region, (regionPocty.get(r._region) ?? 0) + 1);

  const options: ScreenerOptions = {
    // Irsko a Lucembursko drží drtivou většinu fondů → nahoru, zbytek abecedně.
    domiciles: [...domSet].sort((a, b) => {
      const rank = (x: string) => (x === 'Irsko' ? 0 : x === 'Lucembursko' ? 1 : 2);
      return rank(a) - rank(b) || a.localeCompare(b, 'cs');
    }),
    providers: [...provSet].sort((a, b) => a.localeCompare(b, 'cs')),
    regions,
    regionCounts: regions.map((r) => regionPocty.get(r) ?? 0),
    indexGroups,
    trhy: TRHY_SROVNAVACE.map((t) => {
      const v = bezPaky.filter((r) => r._trh === t.id);
      return { id: t.id, label: t.label, popis: t.popis, slug: t.slug, count: v.length, countNezaj: v.filter((r) => r._hedge === 'unhedged').length };
    }).filter((t) => t.count > 0),
    currencies: [...new Set(raw.map((e) => e.fund_currency).filter(Boolean))].sort() as string[],
    replications: [...replSet].sort(),
    categories,
    catCounts: [...catCountsMap.entries()],
  };

  return { rows, options, total: rows.length };
});

/**
 * Prvních `n` řádků pro server-render (rychlý FCP + SEO). Předfiltruje podle
 * `index` (kanonický label sledovaného indexu, přijde z ?index= – proklik ze
 * srovnání indexů) i `q` (hledání z hlavičky). Bez obojího vrátí top podle
 * velikosti. Plné filtrování dělá klient nad celou sadou.
 */
export function buildInitialScreenerRows(rows: ScreenerRow[], q: string, n = 50, index?: string): ScreenerRow[] {
  const base = index ? rows.filter((r) => r._index === index) : rows;
  const term = q.trim().toLowerCase();
  if (!term) return base.slice(0, n);
  const relevance = (r: ScreenerRow): number => {
    if (r.isin.toLowerCase() === term || r._tickers.includes(term)) return 4;
    if (r._tickers.some((t) => t.startsWith(term))) return 3;
    const name = r.name.toLowerCase();
    if (name.startsWith(term)) return 2;
    if (name.includes(term)) return 1;
    return 0;
  };
  return base
    .filter((r) => `${r.name} ${r.isin} ${r.fund_provider ?? ''} ${r._tickers.join(' ')}`.toLowerCase().includes(term))
    .sort((a, b) => relevance(b) - relevance(a))
    .slice(0, n);
}

/**
 * Category configurations for all /nejlepsi-etf/* pages
 * This maps each page slug to its filter configuration
 */
/** Sektorové, faktorové a tematické názvy, které NEPATŘÍ do širokých tržních/regionálních
 *  žebříčků („Celý svět“, „USA“, „Evropa“…). Důvod: `nameContains` je jen shoda podřetězce,
 *  takže bez tohohle se mezi „nejlepší celosvětové ETF“ dostaly velké sektorové fondy
 *  (MSCI World Semiconductors, World Health Care) i faktorové (World Value/Momentum/Small Cap).
 *  Změřeno 2026-08: 95 z 346 fondů se slovem „World“ bylo tohoto typu.
 *  POZOR: nepoužívat u sektorových kategorií – tam ty fondy naopak patří. */
/** Fond, který scraper neaktualizoval déle, se v žebříčcích neukazuje (viz getTopETFsForCategory). */
export const CERSTVOST_DNI = 14;
export const cerstveOd = () => new Date(Date.now() - CERSTVOST_DNI * 864e5).toISOString();

const BROAD_MARKET_EXCLUDES = [
  'Semiconductor', 'Information Technology', 'Technology', 'Health Care', 'Healthcare',
  'Energy', 'Financial', 'Bank', 'Insurance', 'Industrial', 'Materials', 'Utilities',
  'Consumer', 'Real Estate', 'Communication', 'Biotech', 'Defence', 'Defense',
  'Aerospace', 'Robotics', 'Infrastructure',
  'Momentum', 'Value', 'Quality', 'Growth', 'Minimum Volatility', 'Min Vol',
  'Small Cap', 'SmallCap', 'Mid Cap', 'Dividend', 'Buyback', 'Leveraged',
];

/** Varianty indexu s jinou metodikou (ESG/vylučovací, „Leaders“, stejné váhy, aktivní „Enhanced“ fondy).
 *  Sledují JINÝ index než čistý S&P 500 / MSCI World / Nasdaq-100 / celý svět – v indexových žebříčcích
 *  by se tvářily jako „levnější/výkonnější S&P 500“ (revize 18. 10. 2026: v S&P 500 vyhrával „S&P 500
 *  Leaders“, v celosvětových byl nahoře aktivní ESG fond). Mají vlastní žebříček nejlepsi-esg-etf.
 *  Mezery u krátkých zkratek záměrně (ilike je podřetězec: „PAB“ ⊂ „capable“). */
const INDEX_VARIANTY = [
  'Equal Weight', 'ESG', ' SRI', 'Screened', 'Scored', 'Leaders', 'Paris', 'Climate', ' PAB', ' CTB',
  'Socially', 'Sustainable', 'Enhanced', ' Active', 'Universal', 'Islamic', 'Shariah', 'Selection', 'Catholic',
  // Revize 2. 12. 2026 (ověření u emitenta): BNP Paribas Easy „MSCI World Min TE“ sleduje MSCI World Select Filtered
  // Min TE (index s vyřazenými firmami), ne MSCI World – v názvu fondu to prozradí jen „Min TE“.
  'Min TE',
];

/** Strategie, které index jen používají jako podklad a NEKOPÍRUJÍ ho: opce (Buffer, Covered Call…), výběr části indexu
 *  (Top 20, Capped), páka a short. Revize 2. 12. 2026: „First Trust Vest Nasdaq-100 Moderate Buffer“ v žebříčku
 *  Nasdaq-100 (+7,9 % za rok vedle +14,4 %), „STOXX Europe 600 Top 20“ ve STOXX 600. */
const JINA_STRATEGIE = [
  'Buffer', 'Tail Hedge', '+ Yield', 'Covered Call', 'Put Write', 'Overwrite', 'Collar', 'Top 10', 'Top 20', 'Top 50', 'Capped', 'Low Vol',
  'Leverage', 'LevDAX', 'Short', 'Inverse', ' 2x', ' 3x', ' x2', ' x3', 'VIX',
];
/** Všechno, co do žebříčku na jeden index nepatří (filters.cistyIndex). STOXX supersektory („Oil & Gas“, „Basic
 *  Resources“…) má navíc žebříček STOXX 600 ve vlastním nameExcludes. */
export const MIMO_CISTY_INDEX = [...BROAD_MARKET_EXCLUDES, ...INDEX_VARIANTY, ...JINA_STRATEGIE];

export const categoryConfigs: Record<string, CategoryConfig> = {
  'nejlepsi-etf-2026': {
    slug: 'nejlepsi-etf-2026',
    title: `Nejlepší ETF ${ROK_TEXTU}`,
    // Řazeno podle velikosti, ne podle vlastního „hodnocení“ (revize 18. 10. 2026: jsme srovnávač, ne poradce –
    // „podle našeho hodnocení“ šlo proti „nedáváme doporučení“).
    description: 'Největší ETF fondy napříč všemi třídami aktiv – poplatky, velikost a výnosy v Kč',
    metaDescription: `Největší ETF fondy roku ${ROK_TEXTU} napříč akciemi, dluhopisy i komoditami – srovnání poplatků, velikosti a výnosů v korunách.`,
    filters: {
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 200,
  },
  'nejlepsi-akciove-etf': {
    slug: 'nejlepsi-akciove-etf',
    title: 'Nejlepší akciové ETF',
    // Řadí se podle velikosti, ne výkonnosti (kolo 5: úvod sliboval „podle výkonnosti“).
    description: 'Akciové ETF fondy z celého světa – velikost, poplatky a výnosy v korunách',
    metaDescription: 'Nejlepší akciové ETF fondy - srovnání nejvýkonnějších akciových ETF s nízkými poplatky.',
    filters: {
      category: 'Akcie',
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-dividendove-etf': {
    slug: 'nejlepsi-dividendove-etf',
    title: 'Nejlepší dividendové ETF',
    description: 'Distribuční akciové ETF, které vybírají firmy s vyšší dividendou',
    metaDescription: 'Nejlepší dividendové ETF fondy - přehled akciových ETF zaměřených na firmy s vyšší dividendou, poplatky a výnosy v Kč.',
    filters: {
      category: 'Akcie',
      distribution_policy: 'Distributing',
      nameContains: ['Dividend', 'Income', 'High Yield'],
      // Kolo 6 (20. 10. 2026): „Income“ v názvu nemusí znamenat dividendovou strategii. Pryč: opční strategie
      // (covered call / put write – „Premium Income“, „High Income“, „Option Income“…), multi-asset portfolia a
      // obyčejný FTSE 100, kde je „Income“ jen název třídy (XUKX). Hlídá check-fund-data.mjs (kolo6 zebricky).
      nameExcludes: ['Premium Income', 'High Income', 'Option Income', 'Options', 'Covered Call', 'Put Write', 'Target Income',
        'Enhanced Income', 'Enhanced Yield', 'Income Plus', 'Income Advantage', 'Income & Growth', 'Autocallable',
        'Portfolio Income', 'Balanced Income', 'Preferred Income', 'Weekly', 'FTSE 100 UCITS ETF Income'],
      focusExcludes: ['Covered Call', 'Put Write'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-dluhopisove-etf': {
    slug: 'nejlepsi-dluhopisove-etf',
    title: 'Nejlepší dluhopisové ETF',
    description: 'Top dluhopisové ETF fondy pro stabilní výnosy',
    metaDescription: 'Nejlepší dluhopisové ETF fondy - srovnání bondových ETF pro konzervativní investory.',
    filters: {
      category: 'Dluhopisy',
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-komoditni-etf': {
    slug: 'nejlepsi-komoditni-etf',
    title: 'Nejlepší komoditní ETF',
    description: 'Top komoditní ETF fondy (zlato, stříbro, ropa)',
    metaDescription: 'Nejlepší komoditní ETF fondy - přehled ETF na zlato, stříbro, ropu a další komodity.',
    filters: {
      category: 'Komodity',
      // Kolo 8: krypto ETC vede zdroj u části produktů jako „Komodity“ (Invesco Physical Bitcoin, Xtrackers Galaxy Bitcoin/
      // Ethereum, 21shares Bitcoin Gold) – vyhrávaly kartu „Nejvýkonnější“ i medián. Krypto má vlastní žebříček.
      focusExcludes: ['Cryptocurrenc'],
      nameExcludeMatches: ['\\m(Bitcoin|Ethereum|Solana|Crypto|XRP|Cardano|Polkadot|Litecoin|Avalanche|Chainlink)'],
      minFundSize: 10,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-sp500-etf': {
    slug: 'nejlepsi-sp500-etf',
    title: 'Nejlepší S&P 500 ETF',
    description: 'Top ETF fondy sledující index S&P 500',
    metaDescription: 'Nejlepší S&P 500 ETF fondy - srovnání ETF sledujících americký akciový index S&P 500.',
    filters: {
      category: 'Akcie',
      nameContains: ['S&P 500', 'S&P500', 'SP500'],
      // Jiné indexy postavené na S&P 500 (Top 20, 3% Capped, nízká volatilita) a opční strategie nejsou „S&P 500 ETF“.
      cistyIndex: true,
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-msci-world-etf': {
    slug: 'nejlepsi-msci-world-etf',
    title: 'Nejlepší MSCI World ETF',
    description: 'Top ETF fondy sledující index MSCI World',
    metaDescription: 'Nejlepší MSCI World ETF fondy - globální diverzifikované ETF pro dlouhodobé investování.',
    filters: {
      category: 'Akcie',
      nameContains: ['MSCI World'],
      cistyIndex: true,
      nameExcludes: ['ex USA', 'ex-USA', 'ex EMU', 'ex Europe', 'ACWI', 'All-World', 'All World'],
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-technologicke-etf': {
    slug: 'nejlepsi-technologicke-etf',
    title: 'Nejlepší technologické ETF',
    description: 'Top technologické ETF fondy (IT, Nasdaq)',
    metaDescription: 'Nejlepší technologické ETF fondy - přehled ETF na IT sektor, Nasdaq a tech společnosti.',
    filters: {
      category: 'Akcie',
      nameContains: ['Technology', 'Tech', 'Nasdaq', 'Information', 'Digital', ' AI ', 'Cloud', 'Semiconductor'],
      // Kolo 8: „AI Enhanced/Optimized“ = kvantové fondy na celý trh (Pictet PQWD…), ne technologie.
      nameExcludes: ['Biotech', 'Fintech', 'Medtech', 'Healthtech', 'AI Enhanced', 'AI Optimized'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-healthcare-etf': {
    slug: 'nejlepsi-healthcare-etf',
    title: 'Nejlepší healthcare ETF',
    description: 'Top zdravotnické ETF fondy',
    metaDescription: 'Nejlepší healthcare ETF fondy - přehled ETF na zdravotnictví a farmaceutický sektor.',
    filters: {
      category: 'Akcie',
      nameContains: ['Health', 'Healthcare', 'Medical', 'Pharma', 'Biotech'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-realitni-etf': {
    slug: 'nejlepsi-realitni-etf',
    title: 'Nejlepší realitní ETF',
    description: 'Top realitní ETF fondy (REITs)',
    metaDescription: 'Nejlepší realitní ETF fondy - přehled REITs ETF pro investice do nemovitostí.',
    filters: {
      category: 'Nemovitosti',
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-emerging-markets-etf': {
    slug: 'nejlepsi-emerging-markets-etf',
    title: 'Nejlepší Emerging Markets ETF',
    description: 'Top ETF fondy na rozvíjející se trhy',
    metaDescription: 'Nejlepší Emerging Markets ETF fondy - přehled ETF na rozvíjející se trhy a ekonomiky.',
    filters: {
      category: 'Akcie',
      nameContains: ['Emerging', 'EM ', 'MSCI EM'],
      nameExcludes: [...BROAD_MARKET_EXCLUDES, 'EMU'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-evropske-etf': {
    slug: 'nejlepsi-evropske-etf',
    title: 'Nejlepší evropské ETF',
    description: 'Top ETF fondy na evropské akcie',
    metaDescription: 'Nejlepší evropské ETF fondy - přehled ETF na evropské akciové trhy.',
    filters: {
      category: 'Akcie',
      nameContains: ['Europe', 'Euro', 'STOXX', 'DAX', 'CAC', 'European'],
      // Kolo 5 (19. 10. 2026): kontrola homepage × žebříček našla v „evropských“ i MSCI World ex Europe, STOXX World,
      // peněžní trh (Euro Cash 3 Months, PEA Euro Court Terme), 2× pákový LevDAX (zdroj ho nemá jako pákový),
      // sektorové STOXX 600 (Oil & Gas, Basic Resources, Food…) a opční strategie. Hlídá check-fund-data.mjs (kolo5 B).
      nameExcludes: [...BROAD_MARKET_EXCLUDES, 'ex Europe', 'World', 'Cash', 'Court Terme', 'Overnight', 'Money Market',
        'LevDAX', 'Oil & Gas', 'Basic Resources', 'Food', 'Automobiles', 'Chemicals', 'Travel', 'Personal & Household',
        'Covered Call', 'Put Write', 'Premium Income', 'Sector'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-bitcoin-etf': {
    slug: 'nejlepsi-bitcoin-etf',
    title: 'Nejlepší Bitcoin ETF',
    description: 'Top Bitcoin a krypto ETF fondy',
    metaDescription: 'Nejlepší Bitcoin ETF fondy - přehled ETF a ETP na Bitcoin a kryptoměny.',
    filters: {
      categories: ['Krypto', 'Komodity'],
      nameContains: ['Bitcoin', 'BTC'],
      // Koše (bitcoin + zlato, bitcoin + ether) nejsou produkty na bitcoin (kolo 6, 20. 10. 2026).
      nameExcludes: ['Gold', 'Ethereum', 'Basket'],
      minFundSize: 10,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-zlato-etf': {
    slug: 'nejlepsi-zlato-etf',
    title: 'Nejlepší ETF na zlato', // SEO audit kola 7: „zlato ETF“ není česky (slug zůstává)
    description: 'Top ETF fondy na zlato',
    metaDescription: 'Nejlepší ETF na zlato – přehled ETF a ETC na fyzické zlato.',
    filters: {
      category: 'Komodity',
      nameContains: ['Gold', 'Zlato'],
      // 21shares Bitcoin Gold = koš bitcoinu a zlata (vedl řazení za 3 roky); Gold+ Yield = zlato + opční strategie.
      // Zlatý žebříček je indexový (stejný podklad) – oboje sem nepatří (kolo 6, 20. 10. 2026).
      nameExcludes: ['Bitcoin', 'Yield'],
      focusContains: ['Precious Metals'],
      minFundSize: 10,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-esg-etf': {
    slug: 'nejlepsi-esg-etf',
    title: 'Nejlepší ESG ETF',
    description: 'Top udržitelné a ESG ETF fondy',
    metaDescription: 'Nejlepší ESG ETF fondy - přehled udržitelných ETF s ESG kritérii.',
    filters: {
      nameContains: ['ESG', 'SRI', 'Sustainable', 'Green', 'Clean', 'Climate'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-akumulacni-etf': {
    slug: 'nejlepsi-akumulacni-etf',
    title: 'Nejlepší akumulační ETF',
    description: 'Top akumulační ETF fondy (ACC)',
    metaDescription: 'Nejlepší akumulační ETF fondy - přehled ETF s automatickým reinvestováním dividend.',
    filters: {
      distribution_policy: 'Accumulating',
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-distribucni-etf': {
    slug: 'nejlepsi-distribucni-etf',
    title: 'Nejlepší distribuční ETF',
    description: 'Top distribuční ETF fondy s výplatou dividend',
    metaDescription: 'Nejlepší distribuční ETF fondy - přehled ETF s pravidelnou výplatou dividend.',
    filters: {
      distribution_policy: 'Distributing',
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-americke-etf': {
    slug: 'nejlepsi-americke-etf',
    title: 'Nejlepší americké ETF',
    description: 'Top ETF fondy na americké akcie',
    metaDescription: 'Nejlepší americké ETF fondy - přehled ETF na US akciový trh.',
    filters: {
      category: 'Akcie',
      // Kolo 8 (22. 10. 2026): „US “ a „America“ jako podřetězce chytaly ~25 neamerických fondů z 275 („HSBC PLUS World“,
      // „ESG Focus“, Latin America IUSC 2 mld. €, S&P Eurozone Climate, S&P Europe ex UK, S&P Select Frontier, S&P Global
      // Mining WMIN na kartě „Nejvýkonnější“, Dow Jones Global Titans 50…). Teď „US“ jen jako celé slovo, vyřazení
      // podle celých slov (Global – kromě emitenta „Global X“, World, Europe, Latin, Emerging, EM, Asia…) a podle
      // zaměření ze zdroje (investment_focus „World“, „Europe“, „Emerging“…). VIX futures, zdravotnické přístroje
      // a kyberbezpečnost (globální sektor) do „amerických akcií“ nepatří. Seznam změn: ZAMERNA-ROZHODNUTI.md (kolo 8).
      nameContains: ['USA', 'United States', 'U.S.', 'America', 'S&P', 'Nasdaq', 'Dow Jones'],
      nameMatches: ['\\mUS\\M'],
      // „Industrial“ jen jako sektor („Industrials“) – Dow Jones Industrial Average (SXRU, 1,7 mld. €) je americký index 30 firem.
      nameExcludes: [...BROAD_MARKET_EXCLUDES.filter((t) => t !== 'Industrial'), 'Industrials', 'Industrial Renaissance', 'ex USA', 'ex-USA', 'ex US', 'ex-US', 'VIX', 'Medical', 'Cybersecurity'],
      nameExcludeMatches: ['\\m(Global(?! X\\M)|World|Europe|European|Eurozone|EURO STOXX|Latin|Frontier|Emerging|EM|Titans|Asia|Asian|International|ACWI|All Country|Japan|China|Pacific|UK|Miners|Mining)\\M'],
      focusExcludes: ['World', 'Europe', 'Emerging', 'Latin America', 'Asia', 'Pacific'],
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-japonske-etf': {
    slug: 'nejlepsi-japonske-etf',
    title: 'Nejlepší japonské ETF',
    description: 'Top ETF fondy na japonské akcie',
    metaDescription: 'Nejlepší japonské ETF fondy - přehled ETF na japonský akciový trh.',
    filters: {
      category: 'Akcie',
      nameContains: ['Japan', 'Nikkei', 'TOPIX'],
      nameExcludes: [...BROAD_MARKET_EXCLUDES, 'ex Japan', 'ex-Japan'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-cinske-etf': {
    slug: 'nejlepsi-cinske-etf',
    title: 'Nejlepší čínské ETF',
    description: 'Top ETF fondy na čínské akcie',
    metaDescription: 'Nejlepší čínské ETF fondy - přehled ETF na čínský akciový trh.',
    filters: {
      category: 'Akcie',
      nameContains: ['China', 'Chinese', 'CSI', 'Hong Kong', 'Hang Seng'],
      nameExcludes: [...BROAD_MARKET_EXCLUDES, 'ex China', 'ex-China', 'ex. China'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-indicke-etf': {
    slug: 'nejlepsi-indicke-etf',
    title: 'Nejlepší indické ETF',
    description: 'Top ETF fondy na indické akcie',
    metaDescription: 'Nejlepší indické ETF fondy - přehled ETF na indický akciový trh.',
    filters: {
      category: 'Akcie',
      nameContains: ['India', 'Indian', 'Nifty', 'Sensex'],
      nameExcludes: BROAD_MARKET_EXCLUDES,
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-small-cap-etf': {
    slug: 'nejlepsi-small-cap-etf',
    title: 'Nejlepší Small Cap ETF',
    description: 'Top ETF fondy na malé společnosti',
    metaDescription: 'Nejlepší Small Cap ETF fondy - přehled ETF na malé a střední společnosti.',
    filters: {
      category: 'Akcie',
      nameContains: ['Small', 'Small Cap', 'SmallCap', 'Russell 2000'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-value-etf': {
    slug: 'nejlepsi-value-etf',
    title: 'Nejlepší Value ETF',
    description: 'Top hodnotové ETF fondy',
    metaDescription: 'Nejlepší Value ETF fondy - přehled hodnotových ETF pro value investory.',
    filters: {
      category: 'Akcie',
      nameContains: ['Value'],
      nameExcludes: ['Value-Chain', 'Value Chain'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-growth-etf': {
    slug: 'nejlepsi-growth-etf',
    title: 'Nejlepší Growth ETF',
    description: 'Top růstové ETF fondy',
    metaDescription: 'Nejlepší Growth ETF fondy - přehled růstových ETF pro growth investory.',
    filters: {
      category: 'Akcie',
      nameContains: ['Growth'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-financni-etf': {
    slug: 'nejlepsi-financni-etf',
    title: 'Nejlepší finanční ETF',
    description: 'Top ETF fondy na finanční sektor',
    metaDescription: 'Nejlepší finanční ETF fondy - přehled ETF na banky a finanční služby.',
    filters: {
      category: 'Akcie',
      nameContains: ['Financial', 'Finance', 'Bank', 'Insurance'],
      // Sektor podle zdroje: „UmweltBank Global SDG Focus“ má „Bank“ jen ve jménu správce (kolo 6, 20. 10. 2026).
      focusContains: ['Financials', 'Insurance'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-energeticke-etf': {
    slug: 'nejlepsi-energeticke-etf',
    title: 'Nejlepší energetické ETF',
    description: 'Top ETF fondy na energetický sektor',
    metaDescription: 'Nejlepší energetické ETF fondy - přehled ETF na ropu, plyn a energie.',
    filters: {
      category: 'Akcie',
      nameContains: ['Energy', 'Oil', 'Gas', 'Energie'],
      // Tradiční energetický sektor (ropa, plyn, energetické firmy). Čistá/obnovitelná energie má vlastní žebříček
      // nejlepsi-obnovitelne-zdroje-etf (ZAMERNA-ROZHODNUTI.md, kolo 6). Sektor Energy podle zdroje + pojistka názvem.
      nameExcludes: ['Clean Energy', 'New Energy', 'Renewable', 'Solar', 'Wind', 'Bioenergy', 'Energy Storage', 'Hydrogen', 'Energy Transition', 'Green'],
      focusContains: ['Energy'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-prumyslove-etf': {
    slug: 'nejlepsi-prumyslove-etf',
    title: 'Nejlepší průmyslové ETF',
    description: 'Top ETF fondy na průmyslový sektor',
    metaDescription: 'Nejlepší průmyslové ETF fondy - přehled ETF na průmyslové společnosti.',
    filters: {
      category: 'Akcie',
      nameContains: ['Industrial', 'Industry', 'Manufacturing'],
      // Kolo 8: Dow Jones Industrial Average (SXRU – karta „Největší“) je široký americký index, ne průmyslový sektor.
      nameExcludes: ['Industrial Average'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-spotrebitelske-etf': {
    slug: 'nejlepsi-spotrebitelske-etf',
    title: 'Nejlepší spotřebitelské ETF',
    description: 'Top ETF fondy na spotřebitelský sektor',
    metaDescription: 'Nejlepší spotřebitelské ETF fondy - přehled ETF na spotřebitelské zboží.',
    filters: {
      category: 'Akcie',
      nameContains: ['Consumer', 'Retail', 'Discretionary', 'Staples'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-infrastrukturni-etf': {
    slug: 'nejlepsi-infrastrukturni-etf',
    title: 'Nejlepší infrastrukturní ETF',
    description: 'Top ETF fondy na infrastrukturu',
    metaDescription: 'Nejlepší infrastrukturní ETF fondy - přehled ETF na infrastrukturní projekty.',
    filters: {
      category: 'Akcie',
      nameContains: ['Infrastructure', 'Utilities'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-obnovitelne-zdroje-etf': {
    slug: 'nejlepsi-obnovitelne-zdroje-etf',
    title: 'Nejlepší ETF na obnovitelné zdroje',
    description: 'Top ETF fondy na obnovitelné zdroje energie',
    metaDescription: 'Nejlepší ETF na obnovitelné zdroje - přehled ETF na solární, větrnou a čistou energii.',
    filters: {
      category: 'Akcie',
      // Kolo 6: i „New Energy“ (LYM9, NRJC), bioenergie (WDNR) a ukládání energie/vodík (STOR) – z energetického
      // žebříčku jsou vyřazené, tady mají být.
      nameContains: ['Clean Energy', 'Solar', 'Wind', 'Renewable', 'Green Energy', 'New Energy', 'Bioenergy', 'Energy Storage', 'Hydrogen', 'Energy Transition'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-korporatni-dluhopisy-etf': {
    slug: 'nejlepsi-korporatni-dluhopisy-etf',
    title: 'Nejlepší ETF na korporátní dluhopisy',
    description: 'Top ETF fondy na firemní dluhopisy',
    metaDescription: 'Nejlepší ETF na korporátní dluhopisy - přehled ETF na firemní bondy.',
    filters: {
      category: 'Dluhopisy',
      nameContains: ['Corporate', 'Corp'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-vladni-dluhopisy-etf': {
    slug: 'nejlepsi-vladni-dluhopisy-etf',
    title: 'Nejlepší ETF na vládní dluhopisy',
    description: 'Top ETF fondy na státní dluhopisy',
    metaDescription: 'Nejlepší ETF na vládní dluhopisy - přehled ETF na státní bondy.',
    filters: {
      category: 'Dluhopisy',
      nameContains: ['Government', 'Treasury', 'Sovereign', 'Govt'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-high-yield-etf': {
    slug: 'nejlepsi-high-yield-etf',
    title: 'Nejlepší High Yield ETF',
    description: 'Top vysoce výnosové ETF fondy',
    metaDescription: 'Nejlepší High Yield ETF fondy - přehled ETF s vysokým výnosem.',
    filters: {
      nameContains: ['High Yield', 'HY ', 'Junk'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-stribro-etf': {
    slug: 'nejlepsi-stribro-etf',
    title: 'Nejlepší stříbro ETF',
    description: 'Top ETF fondy na stříbro',
    metaDescription: 'Nejlepší stříbro ETF fondy - přehled ETF a ETC na fyzické stříbro.',
    filters: {
      category: 'Komodity',
      nameContains: ['Silver', 'Stříbro'],
      // 16. 12. 2026: opční „Silver+ Yield“ není stříbro (−22 % vedle −27 % u fyzického) – stejně jako u zlata.
      nameExcludes: ['Yield'],
      minFundSize: 10,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-ropa-etf': {
    slug: 'nejlepsi-ropa-etf',
    title: 'Nejlepší ropa ETF',
    description: 'Top ETF fondy na ropu',
    metaDescription: 'Nejlepší ropa ETF fondy - přehled ETF a ETC na ropu a ropné produkty.',
    filters: {
      category: 'Komodity',
      nameContains: ['Oil', 'Crude', 'Petroleum', 'WTI', 'Brent'],
      minFundSize: 10,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-ai-etf': {
    slug: 'nejlepsi-ai-etf',
    title: 'Nejlepší AI ETF',
    description: 'Top ETF fondy na umělou inteligenci a big data',
    metaDescription: 'Nejlepší AI ETF fondy - přehled ETF na umělou inteligenci, machine learning a big data.',
    filters: {
      category: 'Akcie',
      nameContains: ['Artificial Intelligence', ' AI ', 'Machine Learning', 'Big Data'],
      // Kolo 8: „AI Enhanced“ / „AI Optimized“ = kvantové fondy na celý trh, které AI jen používají k výběru akcií
      // (Pictet PQWD/PQEU/PQWX, LAIQON) – vyhrávaly kartu „Nejnižší poplatek“.
      // Revize 2. 12. 2026: stejný případ je Ossiam „Europe ESG Machine Learning“ (strojové učení jen POUŽÍVÁ k výběru
      // evropských akcií, do AI firem neinvestuje).
      nameExcludes: ['AI Enhanced', 'AI Optimized', 'ESG Machine Learning'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-asijsko-pacificke-etf': {
    slug: 'nejlepsi-asijsko-pacificke-etf',
    title: 'Nejlepší asijsko-pacifické ETF',
    description: 'Top ETF fondy na asijský a pacifický region',
    metaDescription: 'Nejlepší asijsko-pacifické ETF fondy - přehled ETF na asijské a pacifické trhy.',
    filters: {
      category: 'Akcie',
      nameContains: ['Asia Pacific', 'Asia-Pacific', 'APAC', 'Pacific'],
      nameExcludes: BROAD_MARKET_EXCLUDES,
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-biotechnologie-etf': {
    slug: 'nejlepsi-biotechnologie-etf',
    title: 'Nejlepší biotechnologie ETF',
    description: 'Top ETF fondy na biotechnologie a genomiku',
    metaDescription: 'Nejlepší biotechnologie ETF fondy - přehled ETF na biotech sektor a genomiku.',
    filters: {
      category: 'Akcie',
      nameContains: ['Biotech', 'Biotechnology', 'Genomics', 'Life Sciences'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-celosvetove-etf': {
    slug: 'nejlepsi-celosvetove-etf',
    title: 'Nejlepší celosvětové ETF',
    description: 'Fondy na akcie celého světa – vyspělé i rozvíjející se trhy',
    metaDescription: 'Nejlepší celosvětové ETF fondy - FTSE All-World, MSCI ACWI a další indexy celého světa včetně rozvíjejících se trhů. Poplatky, velikost a výnosy v Kč.',
    // Celý svět = vyspělé I rozvíjející se trhy (revize 18. 10. 2026: dřív sem padalo vše se slovem
    // „World“/„Global“ a největším fondem vycházel EUNL – MSCI World je jen vyspělý svět a má vlastní
    // žebříček nejlepsi-msci-world-etf). Indexy: FTSE All-World, MSCI ACWI (i IMI), FTSE Global All Cap,
    // Solactive GBS Global Markets (Amundi Prime All Country World). Bez ESG/aktivních variant.
    filters: {
      category: 'Akcie',
      nameContains: ['All-World', 'All World', 'ACWI', 'All Country', 'AC World', 'Global All-Cap', 'Global All Cap'],
      cistyIndex: true,
      nameExcludes: ['Developed', 'ex USA', 'ex-USA', 'ex-U.S', 'ex U.S', 'Fundamental'],
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 50,
  },
  'nejlepsi-cloud-etf': {
    slug: 'nejlepsi-cloud-etf',
    title: 'Nejlepší cloud ETF',
    description: 'Top ETF fondy na cloud computing',
    metaDescription: 'Nejlepší cloud ETF fondy - přehled ETF na cloud computing a SaaS společnosti.',
    filters: {
      category: 'Akcie',
      nameContains: ['Cloud', 'Computing', 'SaaS', 'Software'],
      nameExcludes: ['Quantum'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-dax-etf': {
    slug: 'nejlepsi-dax-etf',
    title: 'Nejlepší DAX ETF',
    description: 'Top ETF fondy sledující německý index DAX',
    metaDescription: 'Nejlepší DAX ETF fondy - přehled ETF sledujících německý akciový index DAX.',
    filters: {
      category: 'Akcie',
      nameContains: ['DAX'],
      cistyIndex: true, // revize 2. 12. 2026: tři „DAX ESG“ (+12,3 až +12,9 % za rok vedle +7,0 %)
      nameExcludes: ['MDAX', 'TecDAX', 'SDAX', 'DivDAX', 'DAXplus'],
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-defense-etf': {
    slug: 'nejlepsi-defense-etf',
    title: 'Nejlepší obranné ETF',
    description: 'Top ETF fondy na obranný průmysl',
    metaDescription: 'Nejlepší obranné ETF fondy - přehled ETF na zbrojní a obranný průmysl.',
    filters: {
      category: 'Akcie',
      nameContains: ['Defense', 'Defence', 'Aerospace', 'Military'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-ftse100-etf': {
    slug: 'nejlepsi-ftse100-etf',
    title: 'Nejlepší FTSE 100 ETF',
    description: 'Top ETF fondy sledující britský index FTSE 100',
    metaDescription: 'Nejlepší FTSE 100 ETF fondy - přehled ETF sledujících britský akciový index.',
    filters: {
      category: 'Akcie',
      nameContains: ['FTSE 100', 'FTSE100', 'FTSE-100'],
      cistyIndex: true,
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-kyberbezpecnost-etf': {
    slug: 'nejlepsi-kyberbezpecnost-etf',
    title: 'Nejlepší kyberbezpečnost ETF',
    description: 'Top ETF fondy na kybernetickou bezpečnost',
    metaDescription: 'Nejlepší kyberbezpečnost ETF fondy - přehled ETF na cybersecurity sektor.',
    filters: {
      category: 'Akcie',
      nameContains: ['Cyber', 'Cybersecurity', 'Security', 'Cyber Security'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-nasdaq-etf': {
    slug: 'nejlepsi-nasdaq-etf',
    title: 'Nejlepší NASDAQ ETF',
    description: 'Top ETF fondy sledující index NASDAQ',
    metaDescription: 'Nejlepší NASDAQ ETF fondy - přehled ETF sledujících americký technologický index NASDAQ.',
    filters: {
      category: 'Akcie',
      // Jen Nasdaq-100 (dřív „Nasdaq“ i „NDX“ – chytalo Nasdaq Cybersecurity, Smart Grid, Semiconductor
      // a „Indxx“ Aerospace; revize 18. 10. 2026). Covered Call = opční strategie, ne index.
      nameContains: ['Nasdaq-100', 'Nasdaq 100', 'Nasdaq100'],
      cistyIndex: true, // revize 2. 12. 2026: i sektory a opční strategie („Moderate Buffer“ +7,9 % vedle +14,4 %)
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-robotika-etf': {
    slug: 'nejlepsi-robotika-etf',
    title: 'Nejlepší robotika ETF',
    description: 'Top ETF fondy na robotiku a automatizaci',
    metaDescription: 'Nejlepší robotika ETF fondy - přehled ETF na robotiku, automatizaci a průmysl 4.0.',
    filters: {
      category: 'Akcie',
      nameContains: ['Robotics', 'Robot', 'Automation'],
      minFundSize: 50,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlepsi-stoxx600-etf': {
    slug: 'nejlepsi-stoxx600-etf',
    title: 'Nejlepší STOXX 600 ETF',
    description: 'Top ETF fondy sledující evropský index STOXX 600',
    metaDescription: 'Nejlepší STOXX 600 ETF fondy - přehled ETF sledujících evropský akciový index.',
    filters: {
      category: 'Akcie',
      nameContains: ['STOXX 600', 'STOXX600', 'Europe 600'],
      // Revize 2. 12. 2026: vlastní seznam sektorů níž psal „Health Care“, „Industrial Goods“, „Oil & Gas“ – Amundi je
      // jmenuje „Healthcare“, „Industrials“, „Energy“ a proklouzly, stejně jako ESG, SRI, Equal Weight a Top 20.
      cistyIndex: true,
      nameExcludes: ['Banks', 'Basic Resources', 'Utilities', 'Insurance', 'Health Care', 'Technology', 'Oil & Gas', 'Telecommunications', 'Automobiles', 'Chemicals', 'Construction', 'Financial Services', 'Food & Beverage', 'Industrial Goods', 'Media', 'Personal & Household', 'Real Estate', 'Retail', 'Travel & Leisure', 'Optimised'],
      minFundSize: 100,
    },
    sortBy: 'fund_size_numeric',
    sortOrder: 'desc',
    limit: 30,
  },
  'nejlevnejsi-etf': {
    slug: 'nejlevnejsi-etf',
    title: 'Nejlevnější ETF',
    description: 'ETF fondy s nejnižším TER',
    metaDescription: 'Nejlevnější ETF fondy - přehled ETF s nejnižšími náklady a poplatky (TER).',
    filters: {
      minFundSize: 100,
      minTer: 0,
    },
    sortBy: 'ter_numeric',
    sortOrder: 'asc',
    limit: 50,
  },
};

/**
 * Get all category slugs for generateStaticParams
 */
export function getAllCategorySlugs(): string[] {
  return Object.keys(categoryConfigs);
}
