/**
 * OPRAVENÝ NÁZEV INDEXU (2. 12. 2026; pravidlo č. 1 – raději správně než podle zdroje).
 *
 * Zdroj dat uvádí u některých TŘÍD fondu jiný název indexu než u ostatních tříd téhož fondu – a ten zkrácený nebo
 * zaměněný název je název JINÉHO skutečného indexu. Web pak u fondu ukazoval špatný „Sledovaný index“ a v bloku „Další
 * fondy na index“ nabízel fondy na jiný trh:
 *   - iShares European Property Yield EUR (Acc), IPRE: „FTSE EPRA/NAREIT Developed Europe“ (s Británií; za rok kolem
 *     0 %), fond přitom sleduje index BEZ Británie s dividendovým kritériem (za rok −5,4 %);
 *   - iShares Global Corp Bond CHF Hedged (Acc), CORC: „Bloomberg Global Aggregate Bond“ (i státní dluhopisy), fond
 *     sleduje jen firemní dluhopisy;
 *   - Amundi Prime Global Government Bond GBP Hedged, PRHG: k názvu přilepený kus cizího indexu („USD 25% Issuer
 *     Capped 1-5“); KraneShares California Carbon, KCCA: index celosvětových povolenek místo kalifornských.
 * Našel to hlídač „stejný index = stejný výnos“ (scripts/kontrola-cisty-index.mjs): IPRE vyšel o 5 p. b. vedle fondů,
 * se kterými ho špatný název spojil.
 *
 * Seznam je RUČNÍ a ověřený u emitenta (factsheet). Oprava se uplatní JEN, dokud zdroj uvádí právě tu chybnou hodnotu
 * (`spatne`) – když ji zdroj opraví nebo změní, web bere hodnotu zdroje a denní kontrola položku nahlásí ke smazání.
 * `index` se píše stejně, jak zdroj zapisuje ostatní třídy téhož fondu (ať se třídy potkají v „Dalších fondech na index“).
 *
 * POUŽITÍ: každé čtení tabulky etf_funds, které bere `index_name`, pošle řádky přes `opravIndexy` (pole) nebo
 * `opravIndex` (jeden řádek) – detail fondu, podobné fondy, žebříčky, srovnávač, porovnání, hledání, předgenerování.
 * Dotazy, které index filtrují už v databázi (`.ilike('index_name', …)`), vidí dál hodnotu zdroje – u obou fondů to
 * nevadí: dotaz na podobné fondy se ptá už opraveným názvem a kandidáty opraví po načtení. U nové položky to ověřit.
 * FORMÁT: jeden fond = jeden řádek (čte ho i scripts/kontrola-index-trid.mjs). Hlídá denní kontrola, blok „kolo10“.
 */
import { skryjTer } from '@/lib/terNeovereny';

export interface OpravaIndexu {
  /** Ticker jen pro čtení seznamu (zdroj pravdy je ISIN). */
  ticker: string;
  /** Chybná hodnota index_name u zdroje (po odstranění ®/™ a sjednocení mezer). Jinou hodnotu oprava nepřepisuje. */
  spatne: string;
  /** Správný název – zapsaný stejně jako u ostatních tříd téhož fondu u zdroje. */
  index: string;
  /** Kdy jsme ověřili u emitenta (YYYY-MM-DD). */
  overeno: string;
  /** Důkaz se zdrojem. */
  dukaz: string;
}

export const OPRAVENE_INDEXY: Readonly<Record<string, OpravaIndexu>> = {
  'IE00BGDQ0L74': { ticker: 'IPRE', spatne: 'FTSE EPRA/NAREIT Developed Europe', index: 'FTSE EPRA/NAREIT Developed Europe ex UK Dividend+', overeno: '2026-12-02', dukaz: 'iShares factsheet k 31. 10. 2026: Benchmark „FTSE EPRA Nareit Developed Europe ex UK Dividend Net Index in EUR“; distribuční třída IQQP (IE00B0M63284) má u zdroje „… ex UK Dividend+“; výnos 1R −5,40 % = IQQP −5,28 %, fondy s Británií kolem 0 %' },
  'IE00BK0TB144': { ticker: 'CORC', spatne: 'Bloomberg Global Aggregate Bond (CHF Hedged)', index: 'Bloomberg Global Aggregate Corporate (CHF Hedged)', overeno: '2026-12-02', dukaz: 'iShares factsheet k 31. 10. 2026 (Hedged Swiss Franc Acc): Benchmark „BBG Global Aggregate Corporate“; třídy CEMD, 36B7 a CRHG téhož fondu mají u zdroje „Bloomberg Global Aggregate Corporate (… Hedged)“' },
  'LU2977996904': { ticker: 'PRHG', spatne: 'Solactive Global Developed Government Bond USD 25% Issuer Capped 1-5 (GBP Hedged)', index: 'Solactive Global Developed Government Bond (GBP Hedged)', overeno: '2026-12-02', dukaz: 'Amundi (amundietf.co.uk, data k 24. 11. 2026): index „Solactive Global Developed Government Bond TR EUR Index“ (SOLGDGA, 1 101 titulů) – bez „1-5“ a bez „25% Issuer Capped“; třídy PR1G a PRAG mají u zdroje „Solactive Global Developed Government Bond“' },
  'XS3145731611': { ticker: 'KCCA', spatne: 'S&P Global Carbon Credit', index: 'S&P Carbon Credit CCA', overeno: '2026-12-02', dukaz: 'KraneShares (kraneshares.eu/kcca, data k 1. 12. 2026): „reference index, the S&P Carbon Credit CCA Index“ (kalifornské povolenky); „S&P Global Carbon Credit“ je index jiného produktu (KRBN); třída KCCP má u zdroje „S&P Carbon Credit CCA (GBP Hedged)“' },
};

const cisty = (s: string | null | undefined) => String(s ?? '').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();

/** Název indexu fondu po ověřené opravě; bez opravy (nebo když zdroj už uvádí něco jiného) hodnota zdroje beze změny. */
export function opravenyIndexName(isin: string | null | undefined, indexName: string | null | undefined): string | null | undefined {
  const o = isin ? OPRAVENE_INDEXY[isin] : undefined;
  return o && cisty(indexName) === o.spatne ? o.index : indexName;
}

/** Jeden řádek fondu: kopie s opraveným `index_name` a bez neověřeného TER (jen když se mění), jinak tentýž objekt.
 *  Bezpečné volat opakovaně. */
export function opravIndex<T>(puvodni: T): T {
  const radek = skryjTer(puvodni); // neověřený poplatek → null (src/lib/terNeovereny.ts)
  if (!radek || typeof radek !== 'object') return radek;
  const r = radek as { isin?: unknown; index_name?: unknown };
  if (typeof r.isin !== 'string' || typeof r.index_name !== 'string') return radek;
  const novy = opravenyIndexName(r.isin, r.index_name);
  return novy === r.index_name ? radek : ({ ...radek, index_name: novy } as T);
}

/** Řádky fondů (stejné pořadí). */
export function opravIndexy<T>(radky: T[]): T[] {
  return radky.map(opravIndex);
}
