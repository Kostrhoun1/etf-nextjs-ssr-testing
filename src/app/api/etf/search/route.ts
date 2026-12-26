import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { categoryConfigs } from '@/lib/etf-data';
import { anglickeTermy, navrhniKategorie, skoreHledani } from '@/lib/hledaniCz';
import { indexFonduLabel } from '@/utils/indexNormalization';
import { detectHedging } from '@/utils/hedgingDetection';
import { tridaFondu, kratkyNazevFondu } from '@/lib/nazevFondu';
import { zobrazovanyTicker, SLOUPCE_TICKERU } from '@/lib/ticker';
import { unstable_cache } from 'next/cache';
import { odlehleIsiny } from '@/lib/trhy';
import { NEOVERENE_ISINY } from '@/lib/vynosNeovereny';
import { opravIndexy } from '@/lib/opravyIndexu';
import { AMERICKE_FONDY, americkyTicker, opravDotaz, prohozeneTickery, type NavrhUs } from '@/lib/hledaniNavrh';

/* Výnos mimo svůj trh (src/lib/vynosNeovereny.ts) – v našeptávači taky bez čísla (kolo 6b), sdílený přes datovou cache
   (1 h) – ne dotaz na každé hledání. */
const odlehleCache = unstable_cache(async () => [...(await odlehleIsiny())], ['odlehle-isiny'], { revalidate: 3600 });

// slug → titulek žebříčku (pro české hledání: „zlato“ → žebříček Nejlepší ETF na zlato).
const KATEGORIE: Record<string, string> = Object.fromEntries(Object.entries(categoryConfigs).map(([slug, c]) => [slug, c.title]));

const TICKER_FIELDS = [
  'primary_ticker',
  'exchange_1_ticker', 'exchange_2_ticker', 'exchange_3_ticker', 'exchange_4_ticker', 'exchange_5_ticker',
  'exchange_6_ticker', 'exchange_7_ticker', 'exchange_8_ticker', 'exchange_9_ticker', 'exchange_10_ticker',
];

/** Fondy k dotazu, seřazené podle relevance (nejvýš 8). */
async function hledej(q: string) {
  // Znaky, které by rozbily PostgREST filtr (or=…), z dotazu pryč.
  const bezpecne = q.replace(/[%,()*"\\]/g, ' ').trim();
  const like = `%${bezpecne}%`;
  // České výrazy → anglické části názvů fondů („zlato“ → Gold, „svět“ → All-World/MSCI World/ACWI).
  const termy = anglickeTermy(q);

  // Hledá v ISIN, názvu, poskytovateli, indexu a VŠECH tickerech (primární + 10 burz).
  const orFilter = [
    `isin.ilike.${like}`,
    `name.ilike.${like}`,
    `fund_provider.ilike.${like}`,
    ...TICKER_FIELDS.map((f) => `${f}.ilike.${like}`),
    ...termy.map((t) => `name.ilike.%${t.replace(/[%,()*"\\]/g, ' ')}%`),
    // Index fondu (kolo 5): „ACWI“ → MSCI All Country World i u fondů, které zkratku v názvu nemají.
    `index_name.ilike.${like}`,
    ...termy.map((t) => `index_name.ilike.%${t.replace(/[%,()*"\\]/g, ' ')}%`),
  ].join(',');

  const { data, error } = await supabaseAdmin
    .from('etf_funds')
    .select(`isin, name, fund_provider, fund_size_numeric, rating, ter_numeric, return_1y_czk, category, index_name, investment_focus, distribution_policy, distribution_frequency, ${SLOUPCE_TICKERU.join(", ")}`)
    .or(orFilter)
    .order('fund_size_numeric', { ascending: false, nullsFirst: false })
    // Kandidáti podle velikosti, pořadí pak dělá relevance. Širší vzorek (dřív 30/60): u „gold“ se jinak do
    // výběru vešly fondy Goldman Sachs (shoda poskytovatele) místo zlatých ETC.
    .limit(termy.length ? 150 : 100);

  if (error) {
    console.error('Search error:', error);
    throw new Error(error.message);
  }

  const term = q.toLowerCase();
  // Relevance: sdílená se srovnávačem (src/lib/hledaniCz.ts → skoreHledani).
  const score = (row: Record<string, unknown>): number => skoreHledani(term, termy, {
    isin: String(row.isin),
    name: String(row.name),
    tickers: TICKER_FIELDS.map((f) => (row[f] as string | null)?.trim().toLowerCase()).filter((t): t is string => !!t && t !== '-'),
    index: indexFonduLabel({ index_name: row.index_name as string | null, name: String(row.name), investment_focus: row.investment_focus as string | null }),
    zajisteno: detectHedging(String(row.name)).isHedged,
  });

  const rows = opravIndexy((data ?? []) as unknown as Record<string, unknown>[]);
  const skore = rows.map((row) => ({ row, s: score(row) }));
  // Přesná shoda tickeru („CSPX“) → bez fondů, které ticker jen začínají stejně (šum).
  const presna = skore.some((x) => x.s === 4) && /^[a-z0-9]{2,8}$/i.test(q);
  const vybrane = skore
    .filter((x) => !presna || x.s !== 3)
    .sort((a, b) => b.s - a.s || (Number(b.row.fund_size_numeric) || 0) - (Number(a.row.fund_size_numeric) || 0))
    .slice(0, 8);
  // Kolo 8: seznam zahrnuje i třídy, jejichž výnos nesedí s jinou třídou téhož fondu (kdekoli v nabídce) – načte se
  // vždy, ale z datové cache (1 h), takže dotaz do DB je nejvýš jednou za hodinu, ne na každé hledání.
  const odlehle = vybrane.length ? new Set(await odlehleCache().catch(() => [] as string[])) : new Set<string>();
  const ranked = vybrane
    .map(({ row }) => ({
      isin: row.isin,
      name: row.name,
      // Kolo 5: krátký název + třída zvlášť (oříznutý dlouhý název schoval Acc/Dist – 8 stejných řádků).
      nazev: kratkyNazevFondu(String(row.name)),
      trida: tridaFondu(String(row.name), row.distribution_policy as string | null, row.distribution_frequency as string | null),
      // Ticker: hlavní, jinak z první burzy, kde je (988 fondů nemá hlavní ticker) – nikdy kus ISINu.
      // Hledaný ticker z jiné burzy („CSPX“) ukázat tak, jak ho uživatel zná; jinak hlavní/první dostupný.
      primary_ticker: TICKER_FIELDS.map((f) => (row[f] as string | null)?.trim()).find((t) => t && t.toLowerCase() === term)
        ?? zobrazovanyTicker(row), // jinak jeden ticker webu (src/lib/ticker.ts) – stejný jako detail a srovnávač
      fund_provider: row.fund_provider,
      fund_size_numeric: row.fund_size_numeric,
      // TER 0 u akcií/dluhopisů je chyba zdroje → null (stejně jako srovnávač).
      ter: row.ter_numeric == null || (Number(row.ter_numeric) === 0 && ['Akcie', 'Dluhopisy'].includes(String(row.category))) ? null : Number(row.ter_numeric),
      // Ověřené chyby zdroje (NEOVERENE_VYNOSY, kolo 8) bez čísla i mimo ruční seznamy trhů (HASH −97 %).
      r1_czk: row.return_1y_czk == null || odlehle.has(String(row.isin)) || NEOVERENE_ISINY.has(String(row.isin)) ? null : Number(row.return_1y_czk),
      rating: row.rating,
    }));

  return { ranked, presna: skore.some((x) => x.s === 4) };
}

/** Které z tickerů skutečně existují (hlavní nebo na první burze); největší fond napřed. */
async function existujiciTickery(tickery: string[]): Promise<string[]> {
  if (!tickery.length) return [];
  const seznam = `(${tickery.join(',')})`;
  const { data } = await supabaseAdmin
    .from('etf_funds')
    .select(TICKER_FIELDS.join(', '))
    .or(TICKER_FIELDS.map((f) => `${f}.in.${seznam}`).join(','))
    .order('fund_size_numeric', { ascending: false, nullsFirst: false })
    .limit(3);
  const radky = (data ?? []) as unknown as Record<string, string | null>[];
  return [...new Set(radky.map((r) => tickery.find((t) => TICKER_FIELDS.some((f) => r[f]?.trim().toUpperCase() === t))).filter((t): t is string => !!t))];
}

/** Evropský fond k americkému tickeru – jen když jeho index v databázi pořád sedí. */
async function evropskaObdoba(ticker: string): Promise<NavrhUs | null> {
  const a = AMERICKE_FONDY[ticker];
  const { data } = await supabaseAdmin.from('etf_funds').select(`isin, name, index_name, ${SLOUPCE_TICKERU.join(', ')}`).eq('isin', a.isin).maybeSingle();
  const r = data as unknown as Record<string, unknown> | null;
  if (!r || !a.index.test(String(r.index_name ?? '').trim())) return null;
  return { ticker, shoda: a.shoda, isin: a.isin, nazev: kratkyNazevFondu(String(r.name)), etfTicker: zobrazovanyTicker(r) ?? null };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ results: [], message: 'Query must be at least 2 characters long' });
    }
    const q = query.trim().slice(0, 60);
    const kategorie = navrhniKategorie(q, KATEGORIE);
    let { ranked, presna } = await hledej(q);

    // Nic nenalezeno → zkusit opravu překlepu (jen tehdy; návštěvník ji ve výsledcích vidí).
    let oprava: string | null = null;
    const usTicker = americkyTicker(q);
    if (ranked.length === 0 && !usTicker) {
      const kandidati = [opravDotaz(q), ...(await existujiciTickery(prohozeneTickery(q)))].filter((x): x is string => !!x).slice(0, 2);
      for (const k of kandidati) {
        const druhy = await hledej(k);
        if (druhy.ranked.length) { ranked = druhy.ranked; oprava = k; break; }
      }
    }
    // Americký fond (VOO, SCHD…): evropská obdoba. Ne když tentýž ticker v nabídce opravdu máme.
    const us = usTicker && !presna ? await evropskaObdoba(usTicker) : null;

    return NextResponse.json({ results: ranked, kategorie, oprava, us, query: q, count: ranked.length });
  } catch (error) {
    console.error('ETF search error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
