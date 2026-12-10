/**
 * Zákonné parametry výpočtu čisté mzdy zaměstnance po letech (kalkulačka /cisty-plat).
 *
 * PRAVIDLO Č. 1: každý rok jen s ověřením proti oficiálnímu zdroji (Sbírka zákonů, ČSSZ, MPSV, Finanční správa).
 * Rok, který není ověřený (`overeno: false`), kalkulačka NENABÍZÍ – raději žádné číslo než špatné.
 * Každá změna = regresní případ v scripts/qa-kalkulacky.mjs (nezávislý přepočet).
 *
 * Odvozené částky (počítá se z průměrné a minimální mzdy, ne ručně):
 *  - hranice 23% sazby zálohy = 3× průměrná mzda měsíčně (§ 38h ZDP; ročně 36×),
 *  - strop sociálního pojištění = 48× průměrná mzda ročně (maximální vyměřovací základ),
 *  - daňový bonus jen při příjmu ≥ ½ minimální mzdy (§ 35d odst. 4 ZDP),
 *  - minimální vyměřovací základ zdravotního pojištění = minimální mzda.
 */

export type RokMzdy = 2026 | 2027;

export interface ParametryMzdy {
  rok: RokMzdy;
  /** Ověřeno proti oficiálním zdrojům – jinak se rok v kalkulačce nenabízí. */
  overeno: boolean;
  /** Průměrná mzda pro účely ZDP a pojistného (Kč). */
  prumernaMzda: number;
  /** Minimální mzda (Kč měsíčně) = minimální vyměřovací základ zdravotního pojištění. */
  minimalniMzda: number;
  /** Sociální pojištění zaměstnance (6,5 % důchodové + 0,6 % nemocenské). */
  socialniZamestnanec: number;
  /** Sleva na pojistném pro pracujícího starobního důchodce (důchodová část). */
  slevaDuchodce: number;
  /** Zdravotní pojištění celkem (zaměstnanec ⅓, zaměstnavatel ⅔). */
  zdravotniCelkem: number;
  /** Sociální pojištění zaměstnavatele. */
  socialniZamestnavatel: number;
  sazbaZakladni: number;
  sazbaVysoka: number;
  /** Sleva na poplatníka (Kč měsíčně). */
  slevaPoplatnik: number;
  /** Daňové zvýhodnění na 1., 2., 3. a další dítě (Kč měsíčně). */
  deti: [number, number, number];
  /** Sleva na invaliditu 1./2. stupně (Kč měsíčně). */
  invalidita12: number;
  /** Měsíční daňový bonus pod touto částkou se nevyplácí (§ 35d odst. 4 ZDP). */
  minBonus: number;
  /** Kdy a proti čemu ověřeno (zobrazuje se u kalkulačky). */
  zdroj: string;
  /** Předpisy pro průměrnou a minimální mzdu (patička kalkulačky). */
  predpisy: string;
}

export const PARAMETRY_MZDY: Record<RokMzdy, ParametryMzdy> = {
  2026: {
    rok: 2026,
    overeno: true,
    prumernaMzda: 48967, // NV 365/2025 Sb.
    minimalniMzda: 22400,
    socialniZamestnanec: 0.071,
    slevaDuchodce: 0.065,
    zdravotniCelkem: 0.135,
    socialniZamestnavatel: 0.248,
    sazbaZakladni: 0.15,
    sazbaVysoka: 0.23,
    slevaPoplatnik: 2570,
    deti: [1267, 1860, 2320],
    invalidita12: 210,
    minBonus: 50,
    zdroj: 'ověřeno 22. 10. 2026 (ZDP, ČSSZ – Přehled údajů pro sociální zabezpečení 2026, VZP)',
    predpisy: 'průměrná mzda dle nařízení vlády č. 365/2025 Sb., minimální mzda dle sdělení MPSV č. 356/2025 Sb.',
  },
  2027: {
    rok: 2027,
    overeno: false, // DOPLNIT po ověření proti oficiálním zdrojům (9.–10. 12. 2026 probíhá)
    prumernaMzda: 51663,
    minimalniMzda: 24900,
    socialniZamestnanec: 0.071,
    slevaDuchodce: 0.065,
    zdravotniCelkem: 0.135,
    socialniZamestnavatel: 0.248,
    sazbaZakladni: 0.15,
    sazbaVysoka: 0.23,
    slevaPoplatnik: 2570,
    deti: [1267, 1860, 2320],
    invalidita12: 210,
    minBonus: 50,
    zdroj: '',
    predpisy: '',
  },
};

/** Roky, které kalkulačka nabízí (jen ověřené), vzestupně. */
export const ROKY_MZDY: RokMzdy[] = (Object.keys(PARAMETRY_MZDY).map(Number) as RokMzdy[])
  .filter((r) => PARAMETRY_MZDY[r].overeno)
  .sort((a, b) => a - b);

/** Rok podle data v Praze; když daný rok není ověřený, nejbližší starší ověřený. */
export function vychoziRokMzdy(d: Date = new Date()): RokMzdy {
  const rok = Number(new Intl.DateTimeFormat('en', { timeZone: 'Europe/Prague', year: 'numeric' }).format(d));
  const kandidati = ROKY_MZDY.filter((r) => r <= rok);
  return kandidati.length ? kandidati[kandidati.length - 1] : ROKY_MZDY[0];
}

/** Odvozené měsíční částky. */
export function odvozene(p: ParametryMzdy) {
  return {
    hraniceVysokeSazby: (p.prumernaMzda * 36) / 12,
    stropSocialniRocne: 48 * p.prumernaMzda,
    stropSocialniMesicne: (48 * p.prumernaMzda) / 12,
    bonusMinPrijem: p.minimalniMzda / 2,
  };
}
