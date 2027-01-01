export const MEZERY = /[\s  ]/g;

/** Proč text není číslo: necele = desetinné číslo v poli pro celá čísla („2,5“ osoby),
 *  nejasne = „1.000“ v desetinném poli, kde může jít o 1 i o 1 000, neplatne = nesmysl („1,2,3“). */
export type CisloChyba = 'necele' | 'nejasne' | 'neplatne';

/**
 * Text → číslo (audit nástrojů 22. 10. 2026, V1: „15.000“ se četlo jako 15 Kč, „1.000.000“ jako prázdné).
 *
 * PRAVIDLA (ZAMERNA-ROZHODNUTI.md, „Audit nástrojů – kalkulačky“):
 *  - mezery se ignorují („22 000“),
 *  - tečka/čárka mezi skupinami po 3 číslicích („1.000“, „100.000“, „1.000.000“, „1,000“) = ODDĚLOVAČ TISÍCŮ:
 *      · v poli pro celá čísla (Kč, roky, osoby) vždy,
 *      · v desetinném poli (%, sazba) jen při ≥ 2 oddělovačích („1.000.000“); jeden oddělovač („1.000“)
 *        je tam nejednoznačný → když pole nepřipouští hodnoty ≥ 1 000 (max < 1 000, všechna procentní pole),
 *        bereme ho jako desetinnou tečku (1,000 = 1); jinak NEČÍSLO s hláškou „nejednoznačné“,
 *  - obě znaménka zároveň („1.000,5“, „1,000.5“): poslední = desetinné, první = tisíce (musí sedět po 3),
 *  - jinak tečka i čárka = desetinná („2,5“, „4.9“),
 *  - v poli pro celá čísla je desetinné číslo („2,5“) CHYBA s hláškou – žádné tiché zaokrouhlení na 3.
 * Raději žádné číslo než špatné (pravidlo č. 1). Nezávislé případy: scripts/qa-kalkulacky.mjs.
 */
export function rozborCisla(text: string, desetinna = true, max?: number): { n: number | null; chyba?: CisloChyba } {
  const t = text.replace(MEZERY, '');
  if (t === '' || t === '-') return { n: null };
  const m = /^(-?)([\d.,]+)$/.exec(t);
  if (!m) return { n: null, chyba: 'neplatne' };
  const [, znamenko, telo] = m;
  const tisice = (s: string, sep: string) => new RegExp(`^[1-9]\\d{0,2}(\\${sep}\\d{3})+$`).test(s);
  let cislo: string;
  const tecek = (telo.match(/\./g) || []).length;
  const carek = (telo.match(/,/g) || []).length;
  if (tecek === 0 && carek === 0) {
    cislo = telo;
  } else if (tecek > 0 && carek > 0) {
    const des = telo.lastIndexOf('.') > telo.lastIndexOf(',') ? '.' : ',';
    const tis = des === '.' ? ',' : '.';
    const i = telo.lastIndexOf(des);
    const cela = telo.slice(0, i), zlomek = telo.slice(i + 1);
    if ((des === '.' ? tecek : carek) !== 1 || !tisice(cela, tis) || !/^\d*$/.test(zlomek)) return { n: null, chyba: 'neplatne' };
    cislo = `${cela.split(tis).join('')}.${zlomek || '0'}`;
  } else {
    const sep = tecek ? '.' : ',';
    if ((tecek || carek) >= 2) {
      if (!tisice(telo, sep)) return { n: null, chyba: 'neplatne' };
      cislo = telo.split(sep).join('');
    } else {
      const [a, b] = telo.split(sep);
      if (b === '') cislo = a || '0'; // nedopsané „15.“ / „15,“
      else if (b.length === 3 && /^[1-9]\d{0,2}$/.test(a)) {
        if (!desetinna) cislo = a + b; // celé číslo: „15.000“ = 15 000
        else if (max != null && max < 1000) cislo = `${a}.${b}`; // procenta: „1.000“ = 1
        else return { n: null, chyba: 'nejasne' };
      } else cislo = `${a || '0'}.${b}`;
    }
  }
  const n = Number(znamenko + cislo);
  if (!Number.isFinite(n)) return { n: null, chyba: 'neplatne' };
  if (!desetinna && !Number.isInteger(n)) return { n: null, chyba: 'necele' };
  return { n };
}

/** Text → číslo, nebo null (prázdné / nedopsané / neplatné). Pravidla viz `rozborCisla`. */
export function parseCislo(text: string, desetinna = true, max?: number): number | null {
  return rozborCisla(text, desetinna, max).n;
}

/** Nejdřív celé číslo (tečka/čárka po třech číslicích = tisíce); jen když vyjde desetinné, vezmou se haléře. */
export function rozborCastky(text: string): { n: number | null; chyba?: CisloChyba } {
  const cele = rozborCisla(text, false);
  return cele.chyba === 'necele' ? rozborCisla(text, true) : cele;
}
