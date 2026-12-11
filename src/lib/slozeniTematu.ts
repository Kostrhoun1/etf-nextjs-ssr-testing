/**
 * „Co v AI ETF doopravdy je“ (11. 12. 2026): srovnání složení největších fondů tematického žebříčku.
 *
 * PROČ: fondy se stejným štítkem „AI“ drží úplně jiné firmy – největší XAIX má 8 z 10 největších pozic stejných
 * jako Nasdaq-100 (Microsoft, Apple, Meta, Nvidia…), L&G a WisdomTree rozkládají peníze rovnoměrně mezi menší firmy.
 * Návštěvník z Googlu („ai etf“, „etf na umělou inteligenci“) to z tabulky poplatků nevyčte.
 *
 * Pravidlo č. 1: jen čísla z dat emitenta (top 10 pozic v etf_funds), vždy s dnem složení. Podíl 10 největších pozic
 * a shoda s Nasdaq-100 se počítají jen z úplných deseti pozic; shoda jen když jsou obě složení z dnů nejvýš 14 dní
 * od sebe. Jinak „—“ (raději žádné číslo než špatné). Ověřeno proti justETF 11. 12. 2026 (všech 5 fondů + Nasdaq-100).
 * Hlídá scripts/check-fund-data.mjs, blok „slozeni ai“.
 */

export interface PoziceSlozeni { name: string; weight: number }

export interface SlozeniFondu {
  isin: string;
  ticker: string | null;
  nazev: string;
  pocetPozic: number | null;
  holdings: PoziceSlozeni[];
  /** YYYY-MM-DD, den složení podle emitenta. */
  slozeniK: string | null;
}

export interface RadekSlozeniTematu {
  isin: string;
  ticker: string | null;
  nazev: string;
  pocetPozic: number | null;
  /** Podíl 10 největších pozic na fondu v % (null = emitent neuvádí všech 10). */
  top10: number | null;
  /** Tři největší pozice (název + váha). */
  top3: PoziceSlozeni[];
  /** Kolik z 10 největších pozic je i mezi 10 největšími pozicemi srovnávacího fondu (null = nelze ověřit). */
  shoda: number | null;
  /** Názvy společných pozic (pořadí podle váhy ve fondu). */
  spolecne: string[];
  slozeniK: string | null;
}

/** Tematické žebříčky se srovnáním složení: srovnávací fond = široký index, se kterým se téma překrývá. */
export const SLOZENI_TEMATU: Record<string, { nadpis: string; srovnani: { isin: string; popis: string }; pocet: number }> = {
  'nejlepsi-ai-etf': { nadpis: 'Co v AI ETF doopravdy je', srovnani: { isin: 'IE00B53SZB19', popis: 'Nasdaq-100' }, pocet: 5 },
};

const MAX_ROZDIL_DNU = 14;
const dny = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
const uplnych10 = (h: PoziceSlozeni[]) => h.length >= 10 && h.slice(0, 10).every((p) => p.name.trim() && p.weight > 0);

export function radekSlozeni(f: SlozeniFondu, srovnani: SlozeniFondu | null): RadekSlozeniTematu {
  const plne = uplnych10(f.holdings);
  const top10 = plne ? Math.round(f.holdings.slice(0, 10).reduce((s, p) => s + p.weight, 0) * 100) / 100 : null;
  let shoda: number | null = null;
  let spolecne: string[] = [];
  if (plne && srovnani && uplnych10(srovnani.holdings) && f.slozeniK && srovnani.slozeniK && dny(f.slozeniK, srovnani.slozeniK) <= MAX_ROZDIL_DNU) {
    const jmena = new Set(srovnani.holdings.slice(0, 10).map((p) => p.name.trim().toLowerCase()));
    spolecne = f.holdings.slice(0, 10).filter((p) => jmena.has(p.name.trim().toLowerCase())).map((p) => p.name);
    shoda = spolecne.length;
  }
  return {
    isin: f.isin, ticker: f.ticker, nazev: f.nazev, pocetPozic: f.pocetPozic,
    top10, top3: f.holdings.slice(0, 3).filter((p) => p.name.trim() && p.weight > 0), shoda, spolecne, slozeniK: f.slozeniK,
  };
}

/** Úvodní věty bloku – jen z čísel tabulky; chybějící číslo = věta vypadne. */
export function vetySlozeni(radky: RadekSlozeniTematu[], popisSrovnani: string): string[] {
  const vety: string[] = [];
  const prvni = radky[0];
  const oznac = (r: RadekSlozeniTematu) => r.ticker ?? r.nazev;
  if (prvni?.shoda != null && prvni.shoda >= 5) {
    vety.push(`U největšího ${oznac(prvni)} je ${prvni.shoda} z 10 největších pozic zároveň mezi 10 největšími pozicemi indexu ${popisSrovnani}${prvni.spolecne.length ? ` (${prvni.spolecne.slice(0, 4).join(', ').replace(/\.$/, '')}${prvni.spolecne.length > 4 ? '…' : ''})` : ''}. Kdo už má fond na ${popisSrovnani}, tyto firmy drží.`);
  }
  const rozlozene = radky.filter((r) => r.top10 != null && r.top10 < 30).sort((a, b) => a.top10! - b.top10!);
  if (rozlozene.length && prvni?.top10 != null && prvni.top10 >= 35) {
    const r = rozlozene[0];
    vety.push(`${oznac(r)} naopak rozkládá peníze rovnoměrněji mezi menší firmy: 10 největších pozic tvoří jen ${r.top10!.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} % fondu (u ${oznac(prvni)} ${prvni.top10.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %).`);
  }
  return vety;
}
