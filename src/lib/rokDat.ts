/**
 * LETOPOČET NA WEBU (1. 1. 2027) – dvě různé věci, které se na přelomu roku nesmí zaměnit:
 *
 *  1) rok DAT: výnos „od začátku roku“ patří k roku dne výnosů (returns_as_of), ne k dnešku. 1. 1. 2027 měl web data
 *     k 29. 12. 2026 – letopočet z dneška by z výnosu za rok 2026 udělal „letos = od 1. 1. 2027: +20,4 %“ (pravidlo č. 1).
 *  2) rok TEXTU: titulky typu „Srovnání brokerů pro ETF 2027“ = dnešní rok v Praze, aby se nemusely v lednu přepisovat.
 *
 * Hlídá scripts/rokDat.test.mjs a scripts/check-fund-data.mjs („rok dat“).
 */
export const rokVPraze = (d: Date = new Date()): number =>
  Number(new Intl.DateTimeFormat('en', { timeZone: 'Europe/Prague', year: 'numeric' }).format(d));

/** Rok do titulků a nadpisů. */
export const ROK_TEXTU: number = rokVPraze();

/** Rok dne výnosů (datumVynosu vrací poledne UTC); bez data dnešní rok. */
export const rokDatVynosu = (den: Date | null | undefined, dnes: Date = new Date()): number =>
  den ? den.getUTCFullYear() : rokVPraze(dnes);

/** Popisek sloupce „od začátku roku“: „letos“, jen když data opravdu jsou z letoška; jinak letopočet dat („2026“). */
export const popisekRokuDat = (rokDat: number, dnes: Date = new Date()): string =>
  rokDat === rokVPraze(dnes) ? 'letos' : String(rokDat);
