/**
 * NEOVĚŘENÝ ROČNÍ POPLATEK (TER) → „—“ (rozhodnutí majitele 29. 12. 2026; pravidlo č. 1: raději žádné číslo než špatné).
 *
 * Fondy, u kterých zdroj dat uvádí nepravděpodobný TER a hodnotu se nepodařilo ověřit u emitenta. Web u nich poplatek
 * neukazuje nikde: řádek fondu projde `skryjTer` hned po načtení (volá ho `opravIndex` v src/lib/opravyIndexu.ts, tedy
 * detail, titulek a popisek, srovnávač, porovnání, žebříčky, hledání).
 * Skrývá se VŽDY, i když zdroj hodnotu změní – položku smaže člověk, až TER ověří u emitenta.
 * FORMÁT: jeden fond = jeden řádek (čte ho scripts/check-fund-data.mjs, blok „ter neovereny“: hlídá, že web číslo opravdu
 * neukazuje, a ozve se, když zdroj hodnotu změní).
 */
export interface NeoverenyTer { ticker: string; /** Hodnota zdroje při zápisu (%). */ zdroj: number; overeno: string; dukaz: string }

export const NEOVERENE_TER: Readonly<Record<string, NeoverenyTer>> = {
  'BGCROEX03189': { ticker: 'ECDC', zdroj: 6.5, overeno: '2026-12-29', dukaz: 'justETF uvádí 6,50 % (do 12/2026 měl web ze zdroje 1,38 %), fond pod 1 mil. €; web emitenta byl při kontrole nedostupný, skutečný TER neověřen' },
};

/** Věta o TER v popisu fondu od zdroje („The ETF's TER (total expense ratio) amounts to 6.50% p.a..“). */
const VETA_TER = /[^.]*\bTER\b[^.%]*[\d.,]+\s*%(?:\s*p\.\s?a\.)?\.?\s*/gi;

/** Řádek fondu bez poplatku, když je fond v seznamu (jen pole, která řádek má); jinak tentýž objekt. */
export function skryjTer<T>(radek: T): T {
  if (!radek || typeof radek !== 'object') return radek;
  const r = radek as Record<string, unknown>;
  if (typeof r.isin !== 'string' || !(r.isin in NEOVERENE_TER)) return radek;
  const out: Record<string, unknown> = { ...r };
  for (const k of ['ter', 'ter_numeric']) if (k in out) out[k] = null;
  for (const k of ['description_cs', 'description_en']) if (typeof out[k] === 'string') out[k] = (out[k] as string).replace(VETA_TER, '');
  return out as T;
}
