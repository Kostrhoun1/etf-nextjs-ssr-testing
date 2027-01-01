/**
 * Hledání nesmí končit slepě (26. 12. 2026). Měření za 11–12/2026: asi čtvrtina návštěv s hledáním nevybrala nic –
 * nejčastěji překlep („rusell 2000“, „vyhl“) nebo americký fond („schd“), který v evropské nabídce není.
 *  1) opravDotaz – oprava překlepu, použije se JEN když původní dotaz nenajde žádný fond, a návštěvník to vidí,
 *  2) AMERICKE_FONDY – známé americké tickery a evropský fond na stejný / podobný index.
 * Testy: scripts/hledaniNavrh.test.mjs, proti databázi: scripts/kontrola-americke-fondy.mjs.
 */

const bezDia = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/* Slova z názvů fondů a indexů, u kterých má oprava smysl. Kratší než 5 písmen ne – tam je překlep k nerozeznání od tickeru. */
const SLOVNIK = [
  'russell', 'stoxx', 'nasdaq', 'vanguard', 'ishares', 'amundi', 'xtrackers', 'invesco', 'wisdomtree', 'vaneck', 'spdr', 'franklin',
  'fidelity', 'jpmorgan', 'hsbc', 'emerging', 'markets', 'world', 'global', 'europe', 'dividend', 'aristocrats', 'treasury', 'government',
  'corporate', 'aggregate', 'semiconductor', 'technology', 'healthcare', 'momentum', 'quality', 'value', 'growth', 'small', 'equity',
  'ucits', 'accumulating', 'distributing', 'bitcoin', 'ethereum', 'physical', 'silver', 'miners', 'energy', 'uranium', 'defence', 'robotics',
];

/** Vzdálenost dvou slov: vložení, vynechání, záměna a prohození sousedních písmen = 1. */
export function vzdalenost(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Opravený dotaz, nebo null, když není co opravit. */
export function opravDotaz(dotaz: string): string | null {
  const q = bezDia(dotaz);
  const slova = q
    .replace(/[.,;:!?]+(?=\s|$)/g, '')
    .replace(/\b([a-z]{4,})(\d{2,})\b/g, '$1 $2') // „stoxx50“ → „stoxx 50“
    .split(/\s+/).filter(Boolean);
  const opravena = slova.map((s) => {
    if (s.length < 5 || !/^[a-z]+$/.test(s) || SLOVNIK.includes(s)) return s;
    const max = s.length >= 8 ? 2 : 1;
    const [nej, druhy] = SLOVNIK.map((v) => ({ v, d: vzdalenost(s, v) })).sort((a, b) => a.d - b.d);
    // Dvě stejně blízká slova = nevíme, neopravovat.
    return nej.d <= max && nej.d < druhy.d ? nej.v : s;
  }).join(' ');
  return opravena && opravena !== q ? opravena : null;
}

/** Tickery s prohozenými sousedními písmeny („VYHL“ → „VHYL“). Jen pro samotný ticker 4–5 písmen. */
export function prohozeneTickery(dotaz: string): string[] {
  const t = dotaz.trim().toUpperCase();
  if (!/^[A-Z]{4,5}$/.test(t)) return [];
  const ven = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) ven.add(t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2));
  ven.delete(t);
  return [...ven];
}

export interface AmerickyFond {
  /** Evropský fond, který nabídneme. */
  isin: string;
  /** stejny = sleduje tentýž index, podobny = podobné zaměření, ale jiný index nebo aktivní správa. */
  shoda: 'stejny' | 'podobny';
  /** Index evropského fondu v databázi musí odpovídat; jinak se nenabídne (fond mohl index změnit). */
  index: RegExp;
}
const f = (isin: string, shoda: AmerickyFond['shoda'], index: RegExp): AmerickyFond => ({ isin, shoda, index });
const SP500 = /^S&P 500\W*$/i;
const US_DIVIDENDY = /^S&P High Yield Dividend Aristocrats/i;
const US_RUST_DIVIDEND = /^WisdomTree US Quality Dividend Growth/i;

/* Indexy amerických fondů ověřené u emitentů a v podáních SEC 26. 12. 2026. GDX sleduje MarketVector Global Gold Miners od 9/2025.
   DGRW: evropskou třídu se nepodařilo potvrdit na tentýž index (pravidla se v 12/2025 měnila) → opatrně „podobny“. */
export const AMERICKE_FONDY: Record<string, AmerickyFond> = {
  VOO: f('IE00B5BMR087', 'stejny', SP500),
  SPY: f('IE00B5BMR087', 'stejny', SP500),
  IVV: f('IE00B5BMR087', 'stejny', SP500),
  VTI: f('IE00B5BMR087', 'podobny', SP500),
  VT: f('IE00BK5BQT80', 'podobny', /^FTSE All-World$/i),
  URTH: f('IE00B4L5Y983', 'stejny', /^MSCI World$/i),
  QQQ: f('IE00B53SZB19', 'stejny', /^Nasdaq.?100\W*$/i),
  QQQM: f('IE00B53SZB19', 'stejny', /^Nasdaq.?100\W*$/i),
  IWM: f('IE00BJ38QD84', 'stejny', /^Russell 2000\W*$/i),
  DIA: f('IE00B53L4350', 'stejny', /^Dow Jones Industrial Average$/i),
  RSP: f('IE00BLNMYC90', 'stejny', /^S&P 500\W* Equal Weight$/i),
  EEM: f('IE00B4L5YC18', 'stejny', /^MSCI Emerging Markets$/i),
  IEMG: f('IE00BKM4GZ66', 'stejny', /^MSCI Emerging Markets Investable Market/i),
  TLT: f('IE00BFM6TC58', 'stejny', /^ICE US Treasury 20\+ Year$/i),
  AGG: f('IE00BYXYYM63', 'stejny', /^Bloomberg US Aggregate Bond$/i),
  BND: f('IE00BYXYYM63', 'podobny', /^Bloomberg US Aggregate Bond$/i),
  SDY: f('IE00B6YX5D40', 'stejny', US_DIVIDENDY),
  SCHD: f('IE00B6YX5D40', 'podobny', US_DIVIDENDY),
  VYM: f('IE00B6YX5D40', 'podobny', US_DIVIDENDY),
  HDV: f('IE00B6YX5D40', 'podobny', US_DIVIDENDY),
  NOBL: f('IE00B6YX5D40', 'podobny', US_DIVIDENDY),
  DGRW: f('IE00BZ56RG20', 'podobny', US_RUST_DIVIDEND),
  DGRO: f('IE00BZ56RG20', 'podobny', US_RUST_DIVIDEND),
  VIG: f('IE00BZ56RG20', 'podobny', US_RUST_DIVIDEND),
  JEPI: f('IE000U5MJOZ6', 'podobny', /US Equity Premium Income/i),
  JEPQ: f('IE000U9J8HX9', 'podobny', /Nasdaq Equity Premium Income/i),
  SMH: f('IE00BMC38736', 'podobny', /Semiconductor/i),
  SOXX: f('IE00BMC38736', 'podobny', /Semiconductor/i),
  GDX: f('IE00BQQP9F84', 'stejny', /Gold Miners/i),
  XLK: f('IE00B3WJKG14', 'podobny', /S&P 500.*Information Technology/i),
  VGT: f('IE00B3WJKG14', 'podobny', /S&P 500.*Information Technology/i),
};

/** Celý dotaz (nebo první slovo výčtu „hdv dgrw“) je americký ticker? */
export function americkyTicker(dotaz: string): string | null {
  const slova = dotaz.trim().toUpperCase().split(/[\s,]+/);
  return slova.every((s) => s in AMERICKE_FONDY) ? slova[0] : null;
}

export interface NavrhUs { ticker: string; shoda: AmerickyFond['shoda']; isin: string; nazev: string; etfTicker: string | null }
