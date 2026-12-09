/* Naše videa na YouTube vložená do tematických stránek (schváleno majitelem, vydání s přestavbou 12. 12. 2026).
   Jedno místo pro údaje videa: fasáda na stránce (src/components/VideoFasada.tsx) i JSON-LD VideoObject.
   Soukromí (bez cookie lišty, CLAUDE.md): stránka načte jen lokální náhled z /public/videa; přehrávač
   z youtube-nocookie.com se vloží až po kliknutí. Hlídá scripts/prod-smoke.mjs („VIDEO fasáda“). */

export type Video = {
  /** YouTube ID videa. */
  id: string;
  /** Název videa (jako na YouTube). */
  nazev: string;
  /** Krátký věcný popis obsahu (JSON-LD description). */
  popis: string;
  /** Lokální náhled 1280×720 v /public (žádný požadavek na ytimg.com). */
  nahled: string;
  /** Zveřejnění na YouTube, ISO 8601 s časovou zónou. */
  zverejneno: string;
  /** Délka ISO 8601 (JSON-LD duration). */
  delka: string;
  /** Délka pro čtenáře, např. „7:01“. */
  delkaText: string;
};

export const VIDEA = {
  jakVybratSp500: {
    id: '5nuchgqEWZQ',
    nazev: 'Jak vybrat ETF na S&P 500',
    popis: 'Podle čeho vybrat ETF na S&P 500: poplatek (TER), velikost fondu, akumulační, nebo distribuční, fyzická, nebo swapová replikace – a proč fond, který v roce 2025 vydělal v dolarech přes 17 %, vynesl českému investorovi v korunách skoro nic.',
    nahled: '/videa/jak-vybrat-etf-sp500.webp',
    zverejneno: '2026-12-07T07:00:00+01:00',
    // Soubor má 420,5 s; přehrávač YouTube ukazuje 7:00 (ověřeno v embedu 9. 12. 2026) → stejně i tady, ne 7:01.
    delka: 'PT7M',
    delkaText: '7:00',
  },
  sp500NeboSvet: {
    id: 'JgNTjrFdD3g',
    nazev: 'S&P 500, nebo celý svět? Co říká 125 let dat',
    popis: 'S&P 500, nebo celý svět (FTSE All-World, MSCI ACWI)? 125 let dat o tom, jak se střídaly vedoucí burzy (Británie, Japonsko, USA), studie 39 zemí včetně Československa a srovnání S&P 500 s celým světem v korunách od roku 2008.',
    nahled: '/videa/sp500-nebo-cely-svet.webp',
    zverejneno: '2026-12-10T07:00:00+01:00',
    // Soubor má 529,4 s = 8:49 (ffprobe 9. 12. 2026).
    delka: 'PT8M49S',
    delkaText: '8:49',
  },
} satisfies Record<string, Video>;

const BASE = 'https://etfpruvodce.cz';

export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}`;

/** JSON-LD VideoObject (schema.org) pro stránku s vloženým videem. */
export function videoSchema(v: Video) {
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: v.nazev,
    description: v.popis,
    thumbnailUrl: [`${BASE}${v.nahled}`],
    uploadDate: v.zverejneno,
    duration: v.delka,
    embedUrl: embedUrl(v.id),
    contentUrl: `https://www.youtube.com/watch?v=${v.id}`,
    inLanguage: 'cs',
  };
}
