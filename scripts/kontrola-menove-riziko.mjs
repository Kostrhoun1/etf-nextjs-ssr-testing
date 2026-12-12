// Kontrola článku /menove-riziko-etf (10. 12. 2026; pravidlo č. 1, bod 4 – každá oprava má kontrolu).
//
// Co se opravilo: analýza dílu 5 videa (reports/video/dil5-overeni-v2.md, dil5-revize-odbornik.md) vyvrátila věty
//   „přesnou částku [zajištění] nikdy neznáte dopředu“ – cena je známá předem z forwardových bodů (ČNB je zveřejňuje denně),
//   „cenu platíte každý rok“ – podle úrokového rozdílu zajištění i vynáší (euro do Kč 10. 12. 2026 +0,90 %/r, 2022–23 dolar),
//   „do CZK jen několik malých fondů“ – ETF zajištěná do Kč existují od 2026, podílové fondy s Kč třídou déle.
// Kontrola hlídá, že se vyvrácené věty nevrátí (zdroj i stránka) a že každá uvedená cena zajištění (−0,65 % / +0,90 %)
// má u sebe datum; cena zajištění starší než ~6 měsíců = upozornění (forwardové body se mění, PRAVIDLO Č. 1 bod 2).
//
// Čistá funkce bez sítě – check-fund-data.mjs ji volá se zdrojem stránky a HTML z webu, test kontrolaMenoveRiziko.test.mjs
// s pevnými vzorky.

export const VYVRACENE = [
  [/nikdy neznáte dopředu/i, '„přesnou částku nikdy neznáte dopředu“ – cena zajištění je známá předem z forwardových bodů (ČNB)'],
  [/(jen|pouze) několik malých fondů/i, '„do CZK jen několik malých fondů“ – ETF zajištěná do Kč od 2026, podílové fondy s Kč třídou déle'],
  [/cenu platíte každý rok/i, '„cenu platíte každý rok“ – podle úrokového rozdílu zajištění i vynáší (euro do Kč, dolar 2022–23)'],
  [/ukrajují z výnosu každý rok/i, '„náklady na hedging ukrajují z výnosu každý rok“ – zajištění může i vynášet'],
];

// Cena zajištění v textu: „0,65 %“ (dolar → Kč) a „0,90 %“ (euro → Kč), s/bez znaménka.
const CENA = /(?<![\d,])[−+-]?0,(65|90) %/g;
const DATUM = /\b\d{1,2}\. ?\d{1,2}\. ?20\d\d\b/;
const OKNO = 220; // znaků před i za cenou – datum musí být ve stejné větě / odstavci

/** Text stránky z HTML (bez skriptů a značek); nezalomitelné mezery (číslo + jednotka, od 12/2026 v celém webu) → mezera. */
export const textZHtml = (h) => h.replace(/<!-- -->/g, '').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;|\u00a0|\u202f|\u2060/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

/** Stránky s cenou zajištění: článek a kalkulačka kurzového dopadu (FAQ „Existuje ETF zajištěné proti koruně?“, 10. 12. 2026). */
export const STRANKY = {
  '/menove-riziko-etf': { soubor: 'src/app/menove-riziko-etf/page.tsx', vyvracene: VYVRACENE },
  '/kurzovy-dopad': {
    soubor: 'src/app/kurzovy-dopad/page.tsx',
    vyvracene: [
      ...VYVRACENE,
      [/několik malých ETF/i, '„několik malých ETF“ – ETF zajištěná do Kč existují od 2026 (4 třídy), podílové fondy s Kč třídou déle'],
      [/reálně neexistují/i, '„fondy zajištěné proti koruně reálně neexistují“ – ETF zajištěná do Kč existují od 2026'],
      [/zajištění navíc něco stojí/i, '„zajištění navíc něco stojí“ – cena dle úrokového rozdílu, u eura do Kč zajištění vynáší'],
      [/\bKBC\b/, 'jméno bankovní skupiny (KBC) – redakční hranice: bankovní skupiny nejmenujeme'],
    ],
  },
};

/**
 * @param {{ cesta?: string, zdroj?: string, html?: string, dnes?: Date }} vstup  zdroj = page.tsx stránky, html = stránka z webu
 * @returns {{ chyby: string[], upozorneni: string[], nasazeno: boolean }}  nasazeno = web už má opravu (značka data-cena-zajisteni-k)
 */
export function kontrolaStranky({ cesta = '/menove-riziko-etf', zdroj = '', html = '', dnes = new Date() } = {}) {
  const { soubor, vyvracene } = STRANKY[cesta];
  const chyby = [], upozorneni = [];
  const nasazeno = /data-cena-zajisteni-k="/.test(html);

  // 1) Zdroj v repu – vyvrácené věty nesmí být zpět, značka data ceny musí být.
  if (zdroj) {
    for (const [re, proc] of vyvracene) if (re.test(zdroj)) chyby.push(`${soubor}: ${proc}`);
    if (!/data-cena-zajisteni-k="\d{4}-\d{2}-\d{2}"/.test(zdroj)) chyby.push(`${soubor}: chybí data-cena-zajisteni-k (den, ke kterému platí cena zajištění)`);
  }

  // 2) Stránka na webu (jen po nasazení opravy – do té doby produkce staré věty ještě má).
  if (html && nasazeno) {
    const t = textZHtml(html);
    for (const [re, proc] of vyvracene) if (re.test(t)) chyby.push(`${cesta}: ${proc}`);
    for (const m of t.matchAll(CENA)) {
      const okoli = t.slice(Math.max(0, m.index - OKNO), m.index + m[0].length + OKNO);
      if (!DATUM.test(okoli)) chyby.push(`${cesta}: cena zajištění „${m[0]}“ bez data – „…${t.slice(Math.max(0, m.index - 60), m.index + 40).trim()}…“`);
    }
    if (!/0,65 %/.test(t)) chyby.push(`${cesta}: chybí cena zajištění dolaru (0,65 % k datu forwardových bodů ČNB)`);
  }

  // 3) Stáří ceny zajištění (zdroj i web): forwardové body se mění → po ~6 měsících aktualizovat z ČNB.
  const k = (html.match(/data-cena-zajisteni-k="(\d{4}-\d{2}-\d{2})"/) ?? zdroj.match(/data-cena-zajisteni-k="(\d{4}-\d{2}-\d{2})"/))?.[1];
  if (k) {
    const dni = Math.floor((dnes.getTime() - Date.parse(`${k}T12:00:00Z`)) / 864e5);
    if (dni > 183) upozorneni.push(`${cesta}: cena zajištění k ${k} je ${dni} dní stará – přepočítat z forwardových bodů ČNB (USD/CZK, EUR/CZK 3M) a upravit text i data-cena-zajisteni-k`);
  }
  return { chyby, upozorneni, nasazeno };
}

/** Článek /menove-riziko-etf (zpětně kompatibilní název). */
export const kontrolaMenoveRiziko = (vstup = {}) => kontrolaStranky({ ...vstup, cesta: '/menove-riziko-etf' });
