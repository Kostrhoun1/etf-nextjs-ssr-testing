/**
 * Backtest Engine
 *
 * Main engine that orchestrates portfolio simulation using index data.
 */

import { createClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase'
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/lib/supabase-config'
import type {
  BacktestInput,
  BacktestResult,
  BacktestInflation,
  PortfolioItem,
  TimeSeriesPoint,
  IndexData,
  IndexDataPoint,
  RebalancingStrategy,
} from './types'
import { inflationFactor } from './inflation'
import {
  calculateSummary,
  calculateReturnsAnalysis,
  calculateRiskAnalysis,
  calculateHorizonAnalysis,
  runMonteCarlo,
  mean,
  standardDeviation,
  yearsBetween,
} from './calculations'

// ============================================================
// ČTENÍ HISTORIE MIMO DATOVOU CACHE NEXTU
// ============================================================

/**
 * Historie indexů a kurzů se čte PŘÍMO z databáze, mimo datovou cache Nextu (fetch cache).
 *
 * PROČ (revize 19. 10. 2026, pravidlo č. 1): Next ukládal každý dotaz Supabase do své datové cache
 * s revalidate stránky (86 400 s) a na Vercelu ta cache přežívá i nové nasazení. Stránka modelového
 * portfolia/kvízu se pak při ISR přegenerování počítala z dat staženích v JINOU dobu: kurzy z cache
 * 18. 10. 13:56 UTC (ještě bez 14.–16. 10.), indexy novější → čísla 387 tis./7,7 % proti živému API
 * 385 tis./7,6 %. Dva nezávisle stárnoucí cache záznamy = nekonzistentní data.
 *
 * PROČ TAKHLE (a ne jinak):
 *  – `cache: 'no-store'` / `noStore()` by z ISR stránek udělaly dynamické (render při každém zobrazení,
 *    CPU a zápisy na free tieru Vercelu) – zakázáno.
 *  – kratší `revalidate` u fetch nebo `unstable_cache` s kratším revalidate zkrátí ISR interval CELÉ
 *    stránky (Next bere minimum) → víc ISR zápisů a stejně by data mohla být až 2× interval stará.
 *  – Původní (nezáplatovaný) fetch, který Next sám vystavuje jako `fetch._nextOriginalFetch`, Next
 *    nevidí: nic neukládá ani nepřepíná stránku na dynamickou. Stránka zůstává ISR (revalidate 1 den)
 *    a KAŽDÉ přegenerování spočítá čísla z aktuální databáze. Paměťová mezipaměť níže (6 h) zůstává.
 *  – Kdyby budoucí Next vlastnost neměl, spadne to zpět na běžný fetch (dnešní chování) a zastaralost
 *    chytí denní kontrola (check-fund-data.mjs, kolo5 A: konec předpočtu vs. data v DB).
 * Správnost navíc nezávisle hlídá limit stáří kurzu (MAX_STARI_KURZU_DNI) – i se starými daty by
 * stránka ukázala starší, ale správné číslo se správným datem.
 */
// Zjišťuje se až při volání: Next záplatuje globální fetch při startu renderu, ne nutně před načtením modulu.
const fetchMimoCache = (...a: Parameters<typeof fetch>): ReturnType<typeof fetch> => {
  const puvodni = (globalThis.fetch as unknown as { _nextOriginalFetch?: typeof fetch })._nextOriginalFetch
  return (puvodni ?? globalThis.fetch)(...a)
}
const dbHistorie = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  global: { fetch: (...a: Parameters<typeof fetch>) => fetchMimoCache(...a) },
  auth: { persistSession: false, autoRefreshToken: false },
})

// ============================================================
// EXCHANGE RATES
// ============================================================

export interface ExchangeRate {
  date: Date
  eurUsd: number
  eurCzk: number
  usdCzk: number
}

/**
 * Load historical exchange rates from Supabase.
 *
 * POZOR: stránkuje po 1000 řádcích stejně jako loadIndexData. Bez stránkování Supabase
 * vrátí jen prvních 1000 řádků (~4 roky denních kurzů) a všechna pozdější data se pak
 * tiše převáděla zastaralým kurzem – to byla příčina „start-závislého“ FX přepočtu.
 */
export async function loadExchangeRates(
  startDate?: Date,
  endDate?: Date
): Promise<ExchangeRate[]> {
  const vse = await zMezipameti('kurzy', nactiVsechnyKurzy)
  return vse.filter((r) => (!startDate || r.date >= denZacatek(startDate)) && (!endDate || r.date <= denKonec(endDate)))
}

async function nactiVsechnyKurzy(): Promise<ExchangeRate[]> {
  const rows = await nactiVseStrankovane<{ date: string; eur_usd: string; eur_czk: string; usd_czk: string }>(
    'kurzy',
    (from, to) => dbHistorie
      .from('exchange_rates_historical')
      .select('date, eur_usd, eur_czk, usd_czk')
      .order('date', { ascending: true })
      .range(from, to),
  )
  return rows.map((row) => ({
    date: new Date(row.date),
    eurUsd: parseFloat(row.eur_usd),
    eurCzk: parseFloat(row.eur_czk),
    usdCzk: parseFloat(row.usd_czk),
  }))
}

/**
 * Nejstarší kurz, který se smí použít pro daný den: kurz platný nejvýš 4 KALENDÁŘNÍ dny před dnem bodu.
 *
 * PROČ (revize 19. 10. 2026, pravidlo č. 1): forward-fill kurzu dřív neměl žádný limit. Předpočty stránek
 * se 18. 10. počítaly z dat, kde kurzy končily 9. 10. a indexy 16. 10. → poslední týden se přepočítal
 * týden starým kurzem a stránky ukazovaly jiná čísla než živé API (60/40 387 tis. × 385 tis.). Tichý fallback.
 * PROČ 4 DNY: ověřeno na celé historii kurzů od 30. 12. 1999 (6 858 dnů) proti všem indexům – nejdelší běžná
 * mezera mezi dnem indexu a posledním kurzem jsou přesně 4 dny (Velikonoční pondělí: kurz z čtvrtka;
 * 26. 12. po víkendu). Víkendy (2–3 dny) a svátky tedy projdou, týden starý kurz ne.
 * ZA POSLEDNÍM KURZEM V DATECH se nepřenáší vůbec (19. 10. 2026): v pondělí odpoledne byly indexy do pondělí,
 * kurzy jen do pátku (noční doplnění 17:00 UTC) – pondělí by se přepočítalo pátečním kurzem, ač pondělní kurz
 * existuje, jen ještě není načtený. Mezera uvnitř historie = svátek (kurz opravdu není), mezera na konci = zatím
 * nenačteno. Volající proto musí předat kurzy i za koncem období (runBacktest načítá +7 dní).
 */
export const MAX_STARI_KURZU_DNI = 4
const MAX_STARI_KURZU_MS = MAX_STARI_KURZU_DNI * 864e5

/**
 * Kurz pro daný den = POSLEDNÍ kurz s datem ≤ den, nejvýš MAX_STARI_KURZU_DNI starý.
 * Jinak null (volající bod vynechá – žádný starý ani „nejbližší budoucí“ kurz).
 * Dřív vracela „nejbližší“ kurz bez limitu stáří, klidně i z budoucnosti nebo měsíc starý.
 */
export function getExchangeRateForDate(
  rates: ExchangeRate[],
  targetDate: Date
): ExchangeRate | null {
  const t = targetDate.getTime()
  // rates jsou seřazené vzestupně → binární hledání posledního kurzu ≤ t
  let lo = 0, hi = rates.length - 1, idx = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rates[mid].date.getTime() <= t) { idx = mid; lo = mid + 1 } else hi = mid - 1
  }
  if (idx < 0) return null
  // Za posledním kurzem v datech žádný přenos (kurz k tomu dni jen ještě není načtený).
  if (idx === rates.length - 1 && t > rates[idx].date.getTime()) return null
  return t - rates[idx].date.getTime() <= MAX_STARI_KURZU_MS ? rates[idx] : null
}

/**
 * Zdrojová měna uložených dat každého indexu.
 *
 * !! NEEDITOVAT ZDE !! Jediná pravda je manifest `src/lib/backtest/indexes.ts`.
 * Dřív tady byla ručně udržovaná kopie, která se rozcházela s tickery ve scraperu (etf-astro)
 * a s AVAILABLE_INDEXES ve widgetu – tři pravdy na třech místech. Právě proto nikdo nevěděl,
 * odkud která řada pochází, a noční job směl 15.7.2026 smazat 419 řádků sp500.
 * Viz memory/incident-sp500-smazana-data a BACKTEST-DATA.md.
 *
 * Data v `index_historical_data` jsou adjusted-close listovaných ETF v NATIVNÍ měně listingu
 * (US ETF = USD, evropské UCITS dluhopisové fondy = EUR). Ověřeno empiricky (11.7. i 15.7.2026).
 */
import { INDEX_SOURCE_CURRENCY, INDEX_BY_CODE } from './indexes'
export { INDEX_SOURCE_CURRENCY }

/**
 * Převede cenovou řadu indexu z jeho zdrojové měny do cílové měny po jednotlivých dnech.
 *
 * Kurz se dosazuje forward-fillem (poslední známý kurz ≤ datum bodu) – kurzy jsou
 * ECB business-day, indexy US/EU obchodní dny, takže se kalendáře nekryjí 1:1.
 * Body PŘED prvním dostupným kurzem se ZAHAZUJÍ (kurzy začínají 30.12.1999 – vznik eura);
 * to je poctivá podlaha: bez kurzu nelze hodnotu v cílové měně tvrdit.
 * Body, ke kterým je poslední kurz starší než MAX_STARI_KURZU_DNI, se ZAHAZUJÍ taky (19. 10. 2026) –
 * typicky konec řady, když noční doplnění kurzů ještě neproběhlo. Simulace pak poctivě končí
 * posledním dnem s kurzem (stránky ukazují „Data k …“ z posledního bodu), místo aby poslední dny
 * přepočítala starým kurzem.
 * Obě řady jsou seřazené podle data → dvouukazatelový průchod O(n).
 */
export function convertIndexSeriesToCurrency(
  data: Array<{ date: Date; closePrice: number }>,
  sourceCurrency: 'USD' | 'EUR',
  targetCurrency: 'EUR' | 'CZK' | 'USD',
  rates: ExchangeRate[]
): Array<{ date: Date; closePrice: number }> {
  if (sourceCurrency === targetCurrency) return data
  if (rates.length === 0) return []

  const out: Array<{ date: Date; closePrice: number }> = []
  let ri = 0
  for (const point of data) {
    const t = point.date.getTime()
    while (ri + 1 < rates.length && rates[ri + 1].date.getTime() <= t) ri++
    if (rates[ri].date.getTime() > t) continue // před začátkem FX dat → bez kurzu, zahodit
    if (t - rates[ri].date.getTime() > MAX_STARI_KURZU_MS) continue // kurz chybí (starší než limit) → bez kurzu, zahodit
    if (ri === rates.length - 1 && t > rates[ri].date.getTime()) continue // za posledním kurzem v datech → zatím bez kurzu
    const r = rates[ri]
    const factor =
      sourceCurrency === 'USD'
        ? targetCurrency === 'CZK' ? r.usdCzk : 1 / r.eurUsd // USD→CZK | USD→EUR
        : targetCurrency === 'CZK' ? r.eurCzk : r.eurUsd     // EUR→CZK | EUR→USD
    out.push({ date: point.date, closePrice: point.closePrice * factor })
  }
  return out
}

/**
 * Convert time series from USD to target currency
 */
export function convertTimeSeriesToCurrency(
  series: Array<{ date: Date; value: number }>,
  rates: ExchangeRate[],
  targetCurrency: 'EUR' | 'CZK' | 'USD'
): Array<{ date: Date; value: number }> {
  if (targetCurrency === 'USD') {
    return series // No conversion needed
  }

  // Bez kurzu bod VYNECHAT – dřív se vrátil nepřevedený (USD hodnota vydávaná za Kč, pravidlo č. 1).
  return series.flatMap((point) => {
    const rate = getExchangeRateForDate(rates, point.date)
    if (!rate) return []

    let convertedValue: number
    if (targetCurrency === 'EUR') {
      // USD to EUR: divide by EUR/USD rate
      convertedValue = point.value / rate.eurUsd
    } else {
      // USD to CZK: multiply by USD/CZK rate
      convertedValue = point.value * rate.usdCzk
    }

    return {
      date: point.date,
      value: convertedValue,
    }
  })
}

/**
 * Convert time series from EUR to target currency
 */
export function convertTimeSeriesFromEur(
  series: Array<{ date: Date; value: number }>,
  rates: ExchangeRate[],
  targetCurrency: 'EUR' | 'CZK' | 'USD'
): Array<{ date: Date; value: number }> {
  if (targetCurrency === 'EUR') {
    return series // No conversion needed
  }

  // Bez kurzu bod VYNECHAT – dřív se vrátil nepřevedený (EUR hodnota vydávaná za Kč, pravidlo č. 1).
  return series.flatMap((point) => {
    const rate = getExchangeRateForDate(rates, point.date)
    if (!rate) return []

    let convertedValue: number
    if (targetCurrency === 'CZK') {
      // EUR to CZK: multiply by EUR/CZK rate
      convertedValue = point.value * rate.eurCzk
    } else {
      // EUR to USD: multiply by EUR/USD rate
      convertedValue = point.value * rate.eurUsd
    }

    return {
      date: point.date,
      value: convertedValue,
    }
  })
}

// ============================================================
// MEZIPAMĚŤ A STRÁNKOVÁNÍ DAT
// ============================================================

/**
 * Historie indexů a kurzů se mění jednou denně (noční job), ale každý výpočet backtestu je
 * dřív stahoval celé znovu – 2,8–4,8 s na výpočet (technický audit 17. 10. 2026). Teď se drží
 * v paměti instance 6 h (Vercel Fluid instance znovu používá) a filtrují se podle období.
 * Ukládá se jen KOMPLETNĚ načtená řada; při chybě se záznam zahodí.
 */
const MEZIPAMET_TTL_MS = 6 * 3600 * 1000
const mezipamet = new Map<string, { cas: number; data: Promise<unknown> }>()

function zMezipameti<T>(klic: string, nacti: () => Promise<T>): Promise<T> {
  const c = mezipamet.get(klic)
  if (c && Date.now() - c.cas < MEZIPAMET_TTL_MS) return c.data as Promise<T>
  const data = nacti().catch((e) => { mezipamet.delete(klic); throw e })
  mezipamet.set(klic, { cas: Date.now(), data })
  return data
}

/**
 * Načte všechny řádky po stránkách (Supabase vrací max. 1000 na dotaz).
 * PRAVIDLO Č. 1: při chybě HODÍ výjimku. Dřív chybu jen zalogoval a vrátil, co stihl – backtest
 * pak tiše počítal z useknuté řady (např. bez posledních let) a ukázal špatná čísla.
 */
async function nactiVseStrankovane<R>(
  popis: string,
  dotaz: (from: number, to: number) => PromiseLike<{ data: R[] | null; error: { message: string } | null }>,
): Promise<R[]> {
  const vse: R[] = []
  const STRANKA = 1000
  for (let od = 0; ; od += STRANKA) {
    // Přechodná chyba spojení (8. 11. 2026: build na Pro s víc souběžnými stránkami → „data se nenačetla“ a spadlé
    // nasazení) se zkusí znovu (1 s, 3 s). Až po 3. neúspěchu výjimka – nikdy tichá useknutá řada.
    let data: R[] | null = null
    for (let pokus = 0; ; pokus++) {
      let chyba: string | null
      try {
        const r = await dotaz(od, od + STRANKA - 1)
        data = r.data
        chyba = r.error ? r.error.message : r.data ? null : 'odpověď bez dat' // nikdy tichá useknutá řada
      } catch (e) {
        chyba = e instanceof Error ? e.message : String(e)
      }
      if (!chyba) break
      if (pokus >= 2) throw new Error(`Načtení dat (${popis}) selhalo: ${chyba}`)
      await new Promise((ok) => setTimeout(ok, pokus === 0 ? 1000 : 3000))
    }
    if (!data || data.length === 0) break
    vse.push(...data)
    if (data.length < STRANKA) break
  }
  return vse
}

/**
 * BODY V DNECH, KDY SE NEOBCHODUJE (audit 17. 10. 2026, upraveno auditem 22. 10. 2026 – S9).
 *
 * Do 18. 10. 2026 byly v index_historical_data body ze starého měsíčního zdroje s jinou úrovní ceny (jiné
 * očištění o dividendy) – o VÍKENDECH a 1. DNE V MĚSÍCI (např. S&P 500 1. 1. 2010: 79,95 mezi 83,17 a 84,58).
 * Engine proto 1. den v měsíci i víkendy v denních úsecích plošně vynechával.
 *
 * Úklid 18. 10. 2026 (sync-indexes `uklid=true`, 3 591 řádků) je z databáze odstranil: víkendové řádky 2 871 → 0
 * a všech ~2 900 zbylých bodů 1. dne v měsíci v 16 indexech backtestu sedí s Yahoo adj. close (ověřeno
 * 22. 10. 2026, odchylka < 0,3 %). Plošné vynechání 1. dne tak zahazovalo SKUTEČNÁ data: 60/40 mělo dno
 * 1. 3. 2023 a ukazovalo max. pokles −20,5 % místo −20,7 %; start 1. v měsíci se posouval o den.
 * Tvrzení „vynechání i správného bodu je neškodné“ neplatilo – mění propady i den startu.
 *
 * Teď se v denních úsecích vynechávají JEN body ve dnech, kdy žádná z burz zdrojových fondů (NYSE/Nasdaq,
 * Xetra, Euronext, LSE) neobchoduje: sobota, neděle, 1. ledna a 25. prosince. Takový bod nemůže být denní
 * závěr fondu. Velikostí výkyvu odlehlé body poznat NEJDE – skutečné dny 1. 4. 2020 (−4,4 % a +3,3 %) nebo
 * 13. 11. 2008 (EEM +13 % a −10 %) vypadají stejně jako vadné ticky. Čistotu dat proto hlídá denní kontrola
 * (check-fund-data.mjs, audit backtest: žádné body v nepracovní dny, 60/40 max. pokles proti nezávislé řadě).
 * Měsíční řady (`monthly` v manifestu) a měsíční úseky zůstávají celé (konce měsíců bývají o víkendu).
 */
function bezVadnychTicku(indexCode: string, body: Array<{ date: Date; closePrice: number }>) {
  if (INDEX_BY_CODE[indexCode]?.monthly) return body
  const DEN = 864e5
  return body.filter((b, i) => {
    const dow = b.date.getUTCDay()
    const m = b.date.getUTCMonth(), d = b.date.getUTCDate()
    const neobchodni = dow === 0 || dow === 6 || (m === 0 && d === 1) || (m === 11 && d === 25)
    if (!neobchodni) return true
    const pred = body[i - 1], po = body[i + 1]
    const denniUsek = pred && po && b.date.getTime() - pred.date.getTime() <= 5 * DEN && po.date.getTime() - b.date.getTime() <= 5 * DEN
    return !denniUsek
  })
}

/** Porovnání podle dne (data v DB jsou 'YYYY-MM-DD' bez času). */
const denZacatek = (d: Date) => new Date(d.toISOString().split('T')[0])
const denKonec = (d: Date) => new Date(d.toISOString().split('T')[0])

// ============================================================
// DATA LOADING
// ============================================================

/**
 * Load historical data for an index from Supabase
 */
export async function loadIndexData(
  indexCode: string,
  startDate?: Date,
  endDate?: Date
): Promise<IndexData> {
  const vse = await zMezipameti(`index:${indexCode}`, async () => {
    const rows = await nactiVseStrankovane<{ date: string; close_price: string }>(
      `index ${indexCode}`,
      (from, to) => dbHistorie
        .from('index_historical_data')
        .select('date, close_price')
        .eq('index_code', indexCode)
        .order('date', { ascending: true })
        .range(from, to),
    )
    return bezVadnychTicku(indexCode, rows.map((row) => ({ date: new Date(row.date), closePrice: parseFloat(row.close_price) })))
  })
  return {
    indexCode,
    data: vse.filter((r) => (!startDate || r.date >= denZacatek(startDate)) && (!endDate || r.date <= denKonec(endDate))),
  }
}

/**
 * Load index mapping from database
 */
export async function getIndexCodeForETF(indexName: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from('index_mapping')
    .select('index_code')
    .eq('index_name', indexName)
    .single()

  if (error || !data) {
    return null
  }

  return data.index_code
}

/**
 * Get all available indexes with their date ranges
 */
export async function getAvailableIndexes(): Promise<
  Array<{
    indexCode: string
    indexName: string
    startDate: string
    endDate: string
    dataPoints: number
  }>
> {
  const { data: mappings } = await supabaseAdmin
    .from('index_mapping')
    .select('index_code, index_name')

  if (!mappings) return []

  const results = []

  for (const mapping of mappings) {
    // Get first date
    const { data: firstData } = await supabaseAdmin
      .from('index_historical_data')
      .select('date')
      .eq('index_code', mapping.index_code)
      .order('date', { ascending: true })
      .limit(1)

    // Get last date
    const { data: lastData } = await supabaseAdmin
      .from('index_historical_data')
      .select('date')
      .eq('index_code', mapping.index_code)
      .order('date', { ascending: false })
      .limit(1)

    // Get count
    const { count } = await supabaseAdmin
      .from('index_historical_data')
      .select('*', { count: 'exact', head: true })
      .eq('index_code', mapping.index_code)

    if (firstData && firstData.length > 0 && lastData && lastData.length > 0) {
      results.push({
        indexCode: mapping.index_code,
        indexName: mapping.index_name,
        startDate: firstData[0].date,
        endDate: lastData[0].date,
        dataPoints: count || 0,
      })
    }
  }

  // Deduplicate by index_code
  const unique = new Map()
  for (const r of results) {
    if (!unique.has(r.indexCode)) {
      unique.set(r.indexCode, r)
    }
  }

  return Array.from(unique.values())
}

// ============================================================
// PORTFOLIO SIMULATION
// ============================================================

/**
 * Simulate a single ETF based on its underlying index.
 *
 * Data v `index_historical_data` jsou NAV reálného fondu, takže poplatek zdroje (`sourceTer`)
 * je UŽ V CENĚ. Dřív se navíc aplikoval TER proxy ETF → poplatek se počítal 2× (podceňovali jsme
 * o ~1,7 % za 24 let). Teď se přepočítává na POŽADOVANÝ poplatek:
 *
 *   hodnota = data × [(1 − desiredTer) / (1 − sourceTer)]^roky
 *
 *   • desiredTer = sourceTer (výchozí) → faktor 1 → data beze změny (poctivé, poplatek fondu v ceně)
 *   • desiredTer = 0                   → čistý index, co udělal trh (pokročilé „zrušit poplatek“)
 *   • desiredTer = 0,005               → modeluje dražší fond / poplatky brokera
 */
function simulateETFFromIndex(
  indexData: IndexDataPoint[],
  sourceTer: number,
  desiredTer: number,
  initialValue: number
): TimeSeriesPoint[] {
  if (indexData.length === 0) return []

  const startPrice = indexData[0].closePrice
  const result: TimeSeriesPoint[] = []

  for (const point of indexData) {
    // Calculate years from start
    const years = yearsBetween(indexData[0].date, point.date)

    // Index return
    const indexReturn = point.closePrice / startPrice

    // Přepočet poplatku: odečti zdrojový (už v ceně), přidej požadovaný. Default → faktor 1.
    const feeAdjust = Math.pow((1 - desiredTer) / (1 - sourceTer), years)

    // ETF value
    const value = initialValue * indexReturn * feeAdjust

    result.push({
      date: point.date,
      value,
    })
  }

  return result
}

/**
 * Check if we should make a contribution on this date
 */
function shouldContribute(
  date: Date,
  prevDate: Date,
  frequency: 'monthly' | 'quarterly' | 'yearly'
): boolean {
  const month = date.getMonth()
  const prevMonth = prevDate.getMonth()
  const year = date.getFullYear()
  const prevYear = prevDate.getFullYear()

  switch (frequency) {
    case 'monthly':
      // New month
      return month !== prevMonth || year !== prevYear
    case 'quarterly':
      // New quarter (Jan, Apr, Jul, Oct)
      const quarter = Math.floor(month / 3)
      const prevQuarter = Math.floor(prevMonth / 3)
      return quarter !== prevQuarter || year !== prevYear
    case 'yearly':
      // New year (January)
      return year !== prevYear
    default:
      return false
  }
}

/**
 * Combine multiple ETF time series into portfolio with optional recurring contributions
 *
 * Supports:
 * - Initial lump sum investment
 * - Recurring contributions (DCA - Dollar Cost Averaging)
 * - Various rebalancing strategies
 */
export function combinePortfolio(
  etfSeries: Array<{ weight: number; evolution: TimeSeriesPoint[] }>,
  initialAmount: number,
  rebalancing: RebalancingStrategy = 'yearly',
  contributions?: { amount: number; frequency: 'monthly' | 'quarterly' | 'yearly' },
  /** Poslední den osy (ms) = konec NEJKRATŠÍ denní řady. Forward-fill smí nést jen měsíční řady (záměr),
   *  ne useknutý konec denní řady (např. bez kurzu za poslední dny) – to by byla stará hodnota vydávaná za dnešní. */
  konecOsy?: number
): { evolution: TimeSeriesPoint[]; totalContributed: number; marketNav: TimeSeriesPoint[] } {
  if (etfSeries.length === 0) return { evolution: [], totalContributed: 0, marketNav: [] }

  // Find common date range
  const allDates = new Set<string>()
  for (const { evolution } of etfSeries) {
    for (const point of evolution) {
      if (konecOsy != null && point.date.getTime() > konecOsy) continue
      allDates.add(point.date.toISOString())
    }
  }

  const sortedDates = Array.from(allDates).sort()

  // Forward-fill lookup: pro každé datum sjednocené osy vrátí hodnotu řady k tomu datu, nebo POSLEDNÍ
  // známou předtím (null jen PŘED začátkem řady). Nutné pro míchání frekvencí – měsíční dluhopis se
  // pak nese přes denní akciové dny místo toho, aby smíšené portfolio zdecimoval na průnik dat
  // (jinak 60/40 akcie+dluhopis dávalo nesmysl). Pro čistě denní řady se chová stejně jako dřív.
  const lookups: Array<Map<string, number | null>> = etfSeries.map(({ evolution }) => {
    const points = [...evolution].sort((a, b) => a.date.getTime() - b.date.getTime())
    const filled = new Map<string, number | null>()
    let pi = 0
    let last: number | null = null
    for (const ds of sortedDates) {
      const t = new Date(ds).getTime()
      while (pi < points.length && points[pi].date.getTime() <= t) { last = points[pi].value; pi++ }
      filled.set(ds, last)
    }
    return filled
  })

  // Calculate portfolio value at each date
  const result: TimeSeriesPoint[] = []
  let portfolioValue = initialAmount
  let totalContributed = initialAmount

  // Track holdings
  let holdings = etfSeries.map(({ weight }) => weight * initialAmount)

  // Market-only NAV (bez vkladů) – time-weighted řada pro výnos a riziko (drawdown, vol, Sharpe…).
  // Vklady totiž maskují propady a zkreslují výnos; risk/return metriky musí být na této řadě.
  const marketNav: TimeSeriesPoint[] = []
  // Počáteční vklad smí být 0 (jen pravidelné vklady). marketNav je čistě poměrová řada → začíná na 1,
  // když počáteční částka chybí. Dřív API nulu tiše nahradilo 10 000 Kč (do „vloženo“ i do výsledku,
  // test s uživatelem 18. 10. 2026: 0 + 2 000 Kč měsíčně ukázalo „vloženo 532 000 Kč“).
  let marketNavValue = initialAmount > 0 ? initialAmount : 1
  let prevTotalValue = initialAmount

  let prevDate: Date | null = null

  for (let i = 0; i < sortedDates.length; i++) {
    const dateStr = sortedDates[i]
    const date = new Date(dateStr)

    // Get current ETF values (normalized to initial)
    const etfValues = lookups.map((lookup) => {
      const etfValue = lookup.get(dateStr)
      if (etfValue == null) return null

      // Get previous value for return calculation
      const prevDateStr = i > 0 ? sortedDates[i - 1] : dateStr
      const prevValue = lookup.get(prevDateStr) || etfValue

      return { current: etfValue, previous: prevValue }
    })

    // Skip if any ETF missing data
    if (etfValues.some((v) => v === null)) continue

    // Calculate new portfolio value based on holdings growth
    // PRVNÍ DEN PORTFOLIA (oprava 1. 1. 2027): osa začíná už prvním dnem nejstarší složky, portfolio ale až dnem, kdy mají
    // data všechny. Dřív se k tomuto dni připsal i růst starších složek za den PŘEDTÍM (`i > 0`), takže první bod nebyl
    // vklad a totéž 60/40 dalo jiný výsledek podle toho, jestli zadaný začátek ležel před začátkem dat (rozdíl 0,2 %).
    let vahovyRust = 1 // růst cílového složení – pro marketNav, dokud portfolio nemá žádné peníze
    if (prevDate) {
      let newValue = 0
      vahovyRust = 0
      for (let j = 0; j < holdings.length; j++) {
        const etf = etfValues[j]!
        const growth = etf.current / etf.previous
        holdings[j] = holdings[j] * growth
        newValue += holdings[j]
        vahovyRust += etfSeries[j].weight * growth
      }
      portfolioValue = newValue
    }

    // Market-only růst za tento krok (hodnota PŘED přičtením vkladu) = time-weighted výnos.
    if (prevDate) {
      marketNavValue = marketNavValue * (prevTotalValue > 0 ? portfolioValue / prevTotalValue : vahovyRust)
    }

    // Add recurring contribution if applicable.
    // PRVNÍ DEN (audit 22. 10. 2026, S8): bez počátečního vkladu se pravidelný vklad investuje hned první den
    // (0 + 5 000 Kč měsíčně od 1/2005 dávalo „vloženo 1 305 000“ místo 1 310 000 – první měsíc chyběl).
    // S počátečním vkladem první den ne: počáteční vklad JE investice prvního dne/měsíce (beze změny).
    if (contributions && contributions.amount > 0) {
      if (prevDate ? shouldContribute(date, prevDate, contributions.frequency) : !(initialAmount > 0)) {
        const contributionAmount = contributions.amount
        totalContributed += contributionAmount

        // Distribute contribution according to target weights
        for (let j = 0; j < holdings.length; j++) {
          holdings[j] += etfSeries[j].weight * contributionAmount
        }
        portfolioValue += contributionAmount
      }
    }

    result.push({ date, value: portfolioValue })
    marketNav.push({ date, value: marketNavValue })
    prevTotalValue = portfolioValue

    // Rebalance if needed (kalendářně jen poslední obchodní den období – proto potřebuje příští datum)
    const nextDate = i + 1 < sortedDates.length ? new Date(sortedDates[i + 1]) : null
    if (shouldRebalance(date, nextDate, i, rebalancing, holdings, etfSeries.map((e) => e.weight), portfolioValue)) {
      holdings = etfSeries.map(({ weight }) => weight * portfolioValue)
    }

    prevDate = date
  }

  return { evolution: result, totalContributed, marketNav }
}

/**
 * Rebalancovat v tento den?
 *
 * OPRAVENO 17. 10. 2026 (audit výpočtů, pravidlo č. 1):
 * - Data jsou DENNÍ a podmínka se dřív vyhodnocovala každý obchodní den: „měsíčně“ rebalancovalo
 *   DENNĚ, „ročně“ každý den v prosinci, „čtvrtletně“ každý den v březnu/červnu/září/prosinci.
 *   (60/40, 2005–2025: „měsíčně“ vycházelo 9,04 % p.a. místo správných 8,08 %.) Teď jen POSLEDNÍ
 *   obchodní den období = když příští datum patří do jiného období.
 * - Volby „při odchylce nad X %“ dřív nedělaly nic (default: false) = totéž co „vůbec“. Teď se
 *   rebalancuje, když se váha kterékoli složky odchýlí od cíle o víc než X procentních bodů.
 */
function shouldRebalance(
  date: Date,
  nextDate: Date | null,
  index: number,
  strategy: RebalancingStrategy,
  holdings: number[],
  targetWeights: number[],
  portfolioValue: number,
): boolean {
  if (strategy === 'none') return false
  if (index === 0) return false // Don't rebalance on first day

  if (strategy.startsWith('tolerance-')) {
    const pasmo = Number(strategy.slice('tolerance-'.length)) / 100
    if (!(pasmo > 0) || portfolioValue <= 0) return false
    return holdings.some((h, j) => Math.abs(h / portfolioValue - targetWeights[j]) > pasmo)
  }

  // Kalendářní strategie: konec období = příští obchodní den už je v jiném období.
  if (!nextDate) return false // poslední bod řady – rebalancování by už nic neovlivnilo
  const y = date.getFullYear(), m = date.getMonth()
  const ny = nextDate.getFullYear(), nm = nextDate.getMonth()
  const konecRoku = ny !== y
  switch (strategy) {
    case 'monthly':
      return ny !== y || nm !== m
    case 'quarterly':
      return konecRoku || Math.floor(nm / 3) !== Math.floor(m / 3)
    case 'half-yearly':
      return konecRoku || Math.floor(nm / 6) !== Math.floor(m / 6)
    case 'yearly':
      return konecRoku
    case 'every-2-years':
      return konecRoku && y % 2 === 0
    case 'every-3-years':
      return konecRoku && y % 3 === 0
    default:
      return false
  }
}

// ============================================================
// MAIN BACKTEST FUNCTION
// ============================================================

/**
 * Run a complete backtest for a portfolio
 */
export async function runBacktest(input: BacktestInput): Promise<BacktestResult> {
  const { startDate, endDate, initialAmount, rebalancingStrategy, contributions, currency } = input
  // Váhy musí dát 100 % (V9, audit 22. 10. 2026): jinak by combinePortfolio při každém vyvážení tiše „ztrácel“
  // chybějící část. Odchylka do 0,01 p. b. = zaokrouhlení → normalizace; větší = chyba volajícího (výjimka, „—“).
  const soucetVah = input.portfolio.reduce((a, p) => a + (p.weight > 0 ? p.weight : 0), 0)
  if (!(Math.abs(soucetVah - 1) <= 1e-4)) throw new Error(`Váhy složek dávají ${soucetVah}, ne 1`)
  const portfolio = input.portfolio.map((p) => ({ ...p, weight: p.weight > 0 ? p.weight / soucetVah : p.weight }))

  // FX kurzy pro per-index konverzi do cílové měny (načíst jen když je potřeba).
  // Týden navíc před startem kvůli forward-fillu prvního bodu (kurz z předchozího business dne).
  let rates: ExchangeRate[] = []
  if (currency && portfolio.some((item) => (INDEX_SOURCE_CURRENCY[item.indexCode] ?? 'USD') !== currency)) {
    const ratesFrom = new Date(startDate.getTime() - 7 * 24 * 60 * 60 * 1000)
    // +7 dní za koncem: aby šlo poznat, jestli za posledním dnem období kurz v datech JE (svátek uvnitř historie
    // → přenos povolen), nebo ještě není načtený (konec dat → bod se vynechá). Viz MAX_STARI_KURZU_DNI.
    rates = await loadExchangeRates(ratesFrom, new Date(endDate.getTime() + 7 * 24 * 60 * 60 * 1000))
  }

  // Load index data for each ETF
  const etfSeries: Array<{ weight: number; evolution: TimeSeriesPoint[] }> = []
  // Konec každé DENNÍ řady po převodu měny – osa portfolia nesmí běžet za nejkratší z nich (viz níže).
  const konceDennich: number[] = []

  // Složky s nulovou (nebo zápornou) vahou se vůbec nepočítají (revize 19. 10. 2026: složka s 0 % dřív
  // shodila výsledek na null a UI ukázalo „0 Kč, ztráta −100 %“). Výsledek = portfolio bez nich.
  for (const item of portfolio.filter((p) => p.weight > 0)) {
    const indexData = await loadIndexData(item.indexCode, startDate, endDate)

    // Převod do cílové měny PŘED složením portfolia – od tohoto bodu je celá simulace
    // (výnosy, vklady, rebalance i všechny metriky) konzistentně v input.currency.
    const priceSeries = currency
      ? convertIndexSeriesToCurrency(
          indexData.data,
          INDEX_SOURCE_CURRENCY[item.indexCode] ?? 'USD',
          currency,
          rates
        )
      : indexData.data
    if (priceSeries.length > 0 && !INDEX_BY_CODE[item.indexCode]?.monthly) konceDennich.push(priceSeries[priceSeries.length - 1].date.getTime())

    if (priceSeries.length === 0) {
      console.warn(`No data for index ${item.indexCode}`)
      continue
    }

    // Poplatek řídí manifest (jediná pravda), ne item.ter z widgetu. sourceTer = poplatek fondu,
    // jehož NAV jsou data (už v ceně). feeOverride = pokročilé nastavení; bez něj data beze změny.
    const sourceTer = INDEX_BY_CODE[item.indexCode]?.sourceTer ?? 0
    const desiredTer = item.feeOverride ?? sourceTer

    const evolution = simulateETFFromIndex(
      priceSeries,
      sourceTer,
      desiredTer,
      // Řada fondu slouží jen jako poměry růstu (combinePortfolio drží vlastní holdings) → měřítko 1,
      // když počáteční vklad je 0 (jinak 0/0 = NaN).
      item.weight * (initialAmount > 0 ? initialAmount : 1)
    )

    etfSeries.push({
      weight: item.weight,
      evolution,
    })
  }

  if (etfSeries.length === 0) {
    throw new Error('No valid ETF data found for portfolio')
  }

  // Combine into portfolio with optional recurring contributions
  const { evolution, totalContributed, marketNav } = combinePortfolio(
    etfSeries,
    initialAmount,
    rebalancingStrategy || 'yearly',
    contributions,
    konceDennich.length ? Math.min(...konceDennich) : undefined
  )

  if (evolution.length === 0) {
    throw new Error('No overlapping data for portfolio ETFs')
  }

  // Kurz, kterým se přepočetl POSLEDNÍ bod simulace (pro kontrolu „poslední kurz = datum dat“).
  const kurzPoslednihoBodu = rates.length ? getExchangeRateForDate(rates, evolution[evolution.length - 1].date) : null

  // Výnos a riziko počítáme z market-only NAV (bez vkladů) – time-weighted, jako PortfolioVisualizer.
  // Reálná hodnota s vklady zůstává v `evolution` (graf) + v netAssetValue/amountInvested.
  const realFinalValue = evolution[evolution.length - 1].value
  const summary = calculateSummary(marketNav, realFinalValue, totalContributed, currency)
  const returns = calculateReturnsAnalysis(marketNav)
  const risk = calculateRiskAnalysis(marketNav)
  const horizons = calculateHorizonAnalysis(marketNav)
  // Deflujeme ČESKÝM CPI → dává smysl jedině u korunového výnosu. Deflovat USD/EUR českou
  // inflací by míchalo jablka s hruškami, tak to u jiných měn vůbec nepočítáme.
  const inflation =
    input.currency === 'CZK' ? calculateInflationImpact(marketNav, summary.cagr) : undefined

  return {
    input,
    evolution,
    marketNav,
    summary,
    returns,
    risk,
    horizons,
    ...(inflation ? { inflation } : {}),
    ...(kurzPoslednihoBodu ? { kurzyDo: kurzPoslednihoBodu.date.toISOString().slice(0, 10) } : {}),
  }
}

/**
 * Reálné (inflačně očištěné) zhodnocení – jádro USP „kolik reálně vyděláš v korunách“.
 *
 * Deflujeme českým CPI (viz `inflation.ts`), proto to dává smysl jen u výnosů v Kč –
 * a ty v Kč jsou (FX vrstva převádí každý index zvlášť). Vrací null, když datum leží
 * mimo pokrytí CPI řady; volající pak reálná čísla prostě neukáže (radši nic než odhad).
 */
function calculateInflationImpact(
  marketNav: TimeSeriesPoint[],
  nominalCAGR: number
): BacktestInflation | undefined {
  if (marketNav.length < 2) return undefined
  const startDate = marketNav[0].date
  const endDate = marketNav[marketNav.length - 1].date
  const factor = inflationFactor(startDate, endDate)
  const years = yearsBetween(startDate, endDate)
  // Pod rok se reálný výnos neanualizuje (V8) – UI ho pak neukáže.
  if (factor == null || factor <= 0 || years < 1) return undefined

  const startNav = marketNav[0].value
  const endNav = marketNav[marketNav.length - 1].value
  if (startNav <= 0 || endNav <= 0) return undefined

  // Reálný CAGR z deflovaného NAV (ne Fisher aproximace) – konečnou hodnotu
  // přepočteme na kupní sílu k datu startu a z ní vezmeme tempo růstu.
  const realCAGR = Math.pow(endNav / factor / startNav, 1 / years) - 1
  const inflationRate = Math.pow(factor, 1 / years) - 1

  return { nominalCAGR, realCAGR, inflationRate }
}

/**
 * Run backtest with Monte Carlo forecasts
 */
export async function runBacktestWithForecasts(
  input: BacktestInput,
  forecastYears: number = 10
): Promise<BacktestResult> {
  const result = await runBacktest(input)

  // Monte Carlo z MĚSÍČNÍCH výnosů (S11: returns.monthlyReturns jsou od 22. 10. 2026 opravdu měsíční,
  // dřív denní → prognóza „po měsících“ běžela s denním průměrem a odchylkou).
  const monthlyReturns = result.returns.monthlyReturns.map((r) => r.return)
  const monthlyMean = mean(monthlyReturns)
  const monthlyStdDev = standardDeviation(monthlyReturns)

  const monteCarlo = runMonteCarlo(
    result.summary.netAssetValue,
    monthlyMean,
    monthlyStdDev,
    forecastYears * 12,
    600
  )

  return {
    ...result,
    monteCarlo,
  }
}

/**
 * Compare different rebalancing strategies
 */
export async function compareRebalancingStrategies(
  baseInput: BacktestInput
): Promise<BacktestResult['rebalancingComparison']> {
  const strategies: RebalancingStrategy[] = [
    'none',
    'monthly',
    'quarterly',
    'half-yearly',
    'yearly',
    'every-2-years',
    'every-3-years',
  ]

  const results: Array<{ strategy: RebalancingStrategy; cagr: number }> = []

  for (const strategy of strategies) {
    const result = await runBacktest({
      ...baseInput,
      rebalancingStrategy: strategy,
    })
    results.push({
      strategy,
      cagr: result.summary.cagr,
    })
  }

  // Find max CAGR
  const maxCagr = Math.max(...results.map((r) => r.cagr))

  return results.map((r) => ({
    strategy: r.strategy,
    cagr: r.cagr,
    differenceFromMax: r.cagr - maxCagr,
  }))
}
