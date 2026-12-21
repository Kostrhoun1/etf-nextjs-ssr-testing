import type { MetadataRoute } from 'next';
import { categoryConfigs, getDataDatum } from '@/lib/etf-data';
import { dataClanku, datumUpravy } from '@/lib/redakce';
import { portfolioModels } from '@/components/design-preview/portfolioData';
import { fetchHeadIsins } from '@/lib/etf-head';
import { SITEMAP_PAIRS } from '@/lib/pairs';
import { cestaVidea, embedUrl, zverejnenaVidea } from '@/lib/videa';

/* Dynamická sitemapa – jen INDEXOVATELNÉ produkční URL (root routy nového webu).
   Vynecháno záměrně: /broker, /srovnani/porovnani, /prehled (noindex).

   /etf/[isin]: jen „hlava“ (AUM ≥ HEAD_MIN_SIZE z lib/etf-head), tedy detaily, které
   nemají googlebot-noindex. Dlouhý ocas do sitemapy nepatří – Googlu bychom
   posílali URL, které mu sami zakazujeme. */
const BASE = 'https://etfpruvodce.cz';
const BROKERS = ['degiro', 'xtb', 'trading212', 'ibkr', 'fio', 'portu'];

/* Next.js vkládá texty videí do XML bez escapování (resolve-route-data.js) – „S&P 500“ by sitemapu rozbilo. */
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* Sitemapa sahá do DB → jedna URL, přegenerovat stačí raz za den (1 ISR write/den). */
export const revalidate = 21600; // 6 h: díl videa se v sitemapě objeví sám po datu zveřejnění (src/lib/videa.ts)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // lastmod: dřív u VŠECH URL čas buildu – pro vyhledávače bezcenné (deep dive 17. 10. 2026).
  // Teď: stránky, jejichž čísla se denně přepočítávají z dat fondů (revalidate ≤ 1 den), dostanou
  // datum posledních dat (MAX scraping_date). Ostatní lastmod nemají – žádné datum je poctivější
  // než falešné. Detaily fondů se cachují až 30 dní, takže ani ty datum dat nedostanou.
  // SEO audit kola 7: když den dat nejde načíst, lastmod se VYNECHÁ (dřív tichý fallback na „dnes“ – pravidlo č. 1).
  // Redakční stránky (src/lib/redakce.ts) mají lastmod = skutečné datum úpravy textu; u stránek z dat pozdější z obou.
  const dataDate = await getDataDatum();
  const lastmod = (p: string): string | Date | undefined => {
    const cesta = p || '/';
    if (DATA_PAGES.test(p)) return dataClanku(cesta) ? datumUpravy(cesta, dataDate) || undefined : dataDate ?? undefined;
    return dataClanku(cesta) ? datumUpravy(cesta) || undefined : undefined;
  };
  const DATA_PAGES = /^(|\/srovnani|\/zebricky|\/nejlepsi-etf\/.*|\/srovnani\/[a-z0-9]+-vs-[a-z0-9]+)$/;
  const paths: { p: string; pr: number; cf?: 'weekly' | 'monthly' }[] = [
    { p: '', pr: 1 },
    { p: '/srovnani', pr: 0.9 },
    { p: '/zebricky', pr: 0.9 },
    { p: '/portfolio-strategie', pr: 0.8 },
    { p: '/kde-koupit', pr: 0.8 },
    { p: '/srovnani-brokeru', pr: 0.7 },
    { p: '/pruvodce', pr: 0.7 },
    { p: '/jak-zacit', pr: 0.7 },
    { p: '/vyber-etf', pr: 0.6 },
    { p: '/kalkulacky', pr: 0.6 },
    { p: '/fire', pr: 0.8 },
    { p: '/dane-z-etf', pr: 0.8 },
    { p: '/akumulacni-vs-distribucni-etf', pr: 0.7 },
    { p: '/svetove-etf-indexy', pr: 0.8 },
    { p: '/kolik-vydelaly-etf', pr: 0.8 },
    { p: '/co-rikaji-data', pr: 0.8 },
    { p: '/stroj-casu', pr: 0.8 },
    { p: '/sp500-nebo-cely-svet', pr: 0.8 },
    { p: '/jak-dlouho-v-minusu', pr: 0.8 },
    { p: '/pravidlo-4-procent', pr: 0.8 },
    { p: '/ai-bublina-etf', pr: 0.8 },
    { p: '/kolik-investovat-mesicne', pr: 0.8 },
    { p: '/jaky-sp500-etf', pr: 0.8 },
    { p: '/dca-vs-jednorazova', pr: 0.8 },
    { p: '/investovani-pro-deti', pr: 0.8 },
    { p: '/dip', pr: 0.8 },
    { p: '/etf-vs-akcie', pr: 0.8 },
    { p: '/menove-riziko-etf', pr: 0.7 },
    { p: '/faktorove-etf', pr: 0.8 },
    { p: '/faktorove-etf/momentum', pr: 0.7 },
    { p: '/faktorove-etf/value', pr: 0.7 },
    { p: '/faktorove-etf/small-cap', pr: 0.7 },
    { p: '/faktorove-etf/minimalni-volatilita', pr: 0.7 },
    { p: '/faktorove-etf/quality', pr: 0.7 },
    { p: '/faktorove-etf/dividendove-akcie', pr: 0.7 },
    { p: '/investicni-kalkulacka', pr: 0.6 },
    { p: '/fire-kalkulacka', pr: 0.6 },
    { p: '/backtest', pr: 0.6 },
    { p: '/monte-carlo', pr: 0.5 },
    { p: '/kurzovy-dopad', pr: 0.5 },
    { p: '/kalkulacka', pr: 0.5 },
    { p: '/hypotecni-kalkulacka', pr: 0.5 },
    { p: '/uverova-kalkulacka', pr: 0.5 },
    { p: '/nouzova-rezerva', pr: 0.5 },
    { p: '/cisty-plat', pr: 0.5 },
    { p: '/infografiky', pr: 0.5 },
    { p: '/o-nas', pr: 0.3 },
    { p: '/metodika', pr: 0.4 },
  ];
  for (const s of Object.keys(categoryConfigs)) paths.push({ p: `/nejlepsi-etf/${s}`, pr: 0.7 });
  for (const m of portfolioModels) paths.push({ p: `/portfolio-strategie/${m.slug}`, pr: 0.6 });
  for (const b of BROKERS) paths.push({ p: `/recenze/${b}`, pr: 0.6 });
  for (const pair of SITEMAP_PAIRS) paths.push({ p: `/srovnani/${pair}`, pr: 0.6 });
  // changefreq monthly = pravda: detaily fondů mají ISR revalidate 30 dní. Týdenní
  // hint by zval crawlera častěji a každý expirovaný render je Vercel ISR Write.
  for (const isin of await fetchHeadIsins()) paths.push({ p: `/etf/${isin}`, pr: 0.5, cf: 'monthly' });

  const mapa: MetadataRoute.Sitemap = paths.map(({ p, pr, cf }) => {
    const lm = lastmod(p);
    return {
      url: BASE + p,
      ...(lm ? { lastModified: lm } : {}),
      changeFrequency: cf ?? 'weekly',
      priority: pr,
    };
  });

  // Videa (12. 2026): rozcestník + stránka každého zveřejněného dílu s rozšířením video:video (Google video sitemap).
  // Jen díly zveřejněné k času přegenerování (ISR 6 h) – stejná podmínka jako stránky /videa/<slug> (src/lib/videa.ts).
  // player_loc = přehrávač youtube-nocookie (jako embedUrl v JSON-LD); content_loc ne – watch URL YouTube není soubor videa.
  // lastmod = den zveřejnění (stránka videa se po zveřejnění věcně nemění).
  const videa = zverejnenaVidea();
  if (videa.length) {
    mapa.push({ url: `${BASE}/videa`, lastModified: videa.map((v) => v.zverejneno).sort().at(-1), changeFrequency: 'weekly', priority: 0.6 });
    for (const v of videa) {
      mapa.push({
        url: BASE + cestaVidea(v),
        lastModified: v.zverejneno,
        changeFrequency: 'monthly',
        priority: 0.6,
        videos: [{
          title: xml(v.nazev),
          thumbnail_loc: `${BASE}${v.nahled}`,
          description: xml(v.popis),
          player_loc: embedUrl(v.id),
          duration: v.delkaS,
          publication_date: v.zverejneno,
          family_friendly: 'yes',
        }],
      });
    }
  }
  return mapa;
}
