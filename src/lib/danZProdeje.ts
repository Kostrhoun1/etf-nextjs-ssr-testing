/**
 * Daň z prodeje ETF u fyzické osoby – jádro kalkulačky na /dane-z-etf a zdroj čísel v návodu (1. 1. 2027).
 *
 * Ověřeno 1. 1. 2027 v ZDP (znění pro rok 2026 i od 1. 1. 2027 – § 4 odst. 1 písm. t), u), § 10 odst. 4, 5) a v úředních
 * tiskopisech 25 5405 vzor 30 a Příloha č. 2 vzor 22 (ř. 207–209 → ř. 40).
 * Zjednodušení (napsaná i na stránce): jeden prodej, sazba 15 % (nad hranicí základu 23 %), soukromý majetek, bez slev na dani a ostatních příjmů.
 *
 * Hodnotový test: úhrn VŠECH prodejů cenných papírů za rok (příjem, ne zisk) – doslovné znění zákona nevyjímá ani prodeje
 * po 3 letech. Při překročení se nedaní jen část nad limit, ale celý zisk.
 */
export const SAZBA = 0.15;
export const SAZBA_VYSSI = 0.23;
export const LIMIT_HODNOTOVY = 100_000;
/** Osvobozený příjem nad tuto částku se oznamuje (§ 38v), každý zvlášť. */
export const LIMIT_OZNAMENI = 5_000_000;
/** Hranice základu daně pro 23 % za rok 2026: 36 × 48 967 Kč (pokyny k přiznání 5405/1 vz. 34, ř. 57). Test ji porovná s mzdaParametry. */
export const HRANICE_23 = 1_762_812;

export interface VstupProdeje {
  /** Nákupní cena včetně poplatků za nákup (Kč). */
  nakup: number;
  /** Prodejní cena (Kč) – hrubý příjem. */
  prodej: number;
  /** Poplatky za prodej (Kč). */
  poplatky: number;
  /** Ostatní prodeje cenných papírů v témže roce (Kč, příjem). */
  ostatniProdeje: number;
  /** Držení delší než 3 roky. */
  pres3Roky: boolean;
}
export type DuvodDane = 'casovy' | 'hodnotovy' | 'ztrata' | 'zdanit';
export interface VysledekProdeje {
  duvod: DuvodDane;
  /** Skutečný zisk (záporný = ztráta). */
  zisk: number;
  dan: number;
  /** Samotný zisk přesáhl hranici pro 23 % → daň je nejméně tato (s mzdou může být vyšší). */
  nejmene: boolean;
  /** Osvobozený příjem nad 5 mil. Kč se musí oznámit. */
  oznamit: boolean;
  /** Řádky Přílohy č. 2; null u osvobozeného prodeje (do přiznání se neuvádí). */
  radky: { r207: number; r208: number; r209: number } | null;
}

export function danZProdeje(v: VstupProdeje): VysledekProdeje {
  const vydaje = v.nakup + v.poplatky;
  const zisk = v.prodej - vydaje;
  if (v.pres3Roky) return { duvod: 'casovy', zisk, dan: 0, nejmene: false, oznamit: v.prodej > LIMIT_OZNAMENI, radky: null };
  if (v.prodej + v.ostatniProdeje <= LIMIT_HODNOTOVY) return { duvod: 'hodnotovy', zisk, dan: 0, nejmene: false, oznamit: false, radky: null };
  // Výdaje nejvýše do výše příjmů – ztráta se do dalších let nepřenáší (§ 10 odst. 4).
  // Řádky v celých korunách a rozdíl ze zaokrouhlených, ať 207 − 208 = 209 přesně sedí i s haléři.
  const r207 = Math.round(v.prodej);
  const r208 = Math.min(Math.round(vydaje), r207);
  const r209 = r207 - r208;
  return { duvod: r209 > 0 ? 'zdanit' : 'ztrata', zisk, dan: Math.min(r209, HRANICE_23) * SAZBA + Math.max(0, r209 - HRANICE_23) * SAZBA_VYSSI, nejmene: r209 > HRANICE_23, oznamit: false, radky: { r207, r208, r209 } };
}

/**
 * Přiznání, které se podává v aktuální sezóně. PO 1. 7. 2027 AKTUALIZOVAT (hlídá check-fund-data.mjs, blok „DANĚ PŘIZNÁNÍ“).
 * Termíny: daňový kalendář MF (Finanční zpravodaj 21/2026) + § 136 a § 33 odst. 4 daňového řádu.
 * Jednotný kurz: 2025 = Pokyn GFŘ-D-75; za 2026 k 1. 1. 2027 nevyšel → null = stránka to řekne, číslo neodhaduje.
 */
export const PRIZNANI = {
  rok: 2026,
  limitZamestnanec: 20_000,
  limitZamestnanecDalsiRok: 40_000,
  limitObecny: 50_000,
  limitObecnyDalsiRok: 100_000,
  terminy: { papirove: '1. 4. 2027', elektronicky: '3. 5. 2027', poradce: '1. 7. 2027' },
  jednotnyKurz: {
    2025: { eur: 24.66, usd: 21.84, pokyn: 'GFŘ-D-75' },
    2026: null as null | { eur: number; usd: number; pokyn: string },
  },
} as const;
