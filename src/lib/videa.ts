/* Naše videa na YouTube – JEDNO místo pro údaje videí: fasáda na stránce (src/components/VideoFasada.tsx), stránky videí
   /videa a /videa/<slug> (hlavní obsah = video → Google ho může ukázat ve výsledcích s „klíčovými momenty“), JSON-LD
   VideoObject a sitemapa (src/app/sitemap.ts).
   Soukromí (bez cookie lišty, CLAUDE.md): stránka načte jen lokální náhled z /public/videa; přehrávač
   z youtube-nocookie.com se vloží až po kliknutí. Hlídá scripts/prod-smoke.mjs („VIDEO fasáda“, „VIDEO stránka“).

   Texty (název, popis, kapitoly, zdroje) jsou z finálních podkladů videí schválených majitelem:
   etf-video-vyroba/finalni_videa/<díl>/05-nazev-popis-stitky.md (stav 10. 12. 2026). Žádná čísla navíc (pravidlo č. 1).
   Přepis: src/data/videa/<slug>.json ze SRT titulků (scripts/videa-prepis.mjs).

   NOVÝ DÍL: doplnit sem záznam, náhled z YouTube 1280×720 do public/videa/<slug>-yt.webp (cwebp -q 80 -m 6),
   přepis skriptem, test scripts/videa.test.mjs (očekávaná délka a datum).
   Díl se zveřejněním v budoucnu se na webu NEUKÁŽE; objeví se sám po datu přes ISR (viz okamzikZverejneni), bez nasazení.
   Ověřit: ID YouTube je 11 znaků (test), datum a délka podle podkladů. */

import { embedUrl, type VideoZaklad } from '@/lib/videaEmbed';
import { isoDelka, casText, type Kapitola } from '@/lib/prepis';

export { embedUrl };
export type { Kapitola };

export type Odkaz = { href: string; label: string };
export type Zdroj = { text: string; href?: string };

export type Video = VideoZaklad & {
  /** Adresa stránky videa /videa/<slug>; zároveň název náhledu a souboru přepisu. */
  slug: string;
  dil: number;
  /** Krátký věcný popis obsahu (JSON-LD description, sitemapa) – první odstavec popisu na YouTube. */
  popis: string;
  /** Meta description stránky videa (100–160 znaků, hlídá check-fund-data blok kolo6b). */
  metaPopis: string;
  /** Další odstavce úvodu na stránce videa (z popisu na YouTube). */
  uvod: string[];
  /** Zveřejnění na YouTube, ISO 8601 s časovou zónou. */
  zverejneno: string;
  /** Náhled na tematických stránkách (sekce „Raději video?“), když se liší od náhledu z YouTube (`nahled`) –
      ZAMERNA-ROZHODNUTI.md „Video na stránkách“: na obsahových stránkách „čistý“ datový snímek bez obličeje. */
  nahledClanek?: string;
  /** Délka v celých sekundách, jak ji ukazuje přehrávač YouTube (= délka souboru zaokrouhlená dolů). */
  delkaS: number;
  /** Délka ISO 8601 (JSON-LD duration). */
  delka: string;
  /** Kapitoly videa (časy z popisu na YouTube). */
  kapitoly: Kapitola[];
  /** Fondy zmíněné ve videu (ISIN → detail fondu). Bez poplatků a velikostí – ty jsou živě na detailu. */
  fondy?: { nazev: string; isin: string }[];
  zdrojeNadpis: string;
  zdroje: Zdroj[];
  souvisejici: Odkaz[];
  upozorneni: string;
};

type Zadani = Omit<Video, 'delka' | 'delkaText'>;
const video = (v: Zadani): Video => ({ ...v, delka: isoDelka(v.delkaS), delkaText: casText(v.delkaS) });

/** Zástupné ID dílu, který ještě není nahraný na YouTube. Díl s ním se na webu nikdy neukáže (viz `jeZverejneno`). */
export const ID_CEKA_NA_NAHRANI = 'DOPLNIT-ID-PO-NAHRANI-NA-YOUTUBE';
/** Skutečné YouTube ID má 11 znaků [A-Za-z0-9_-]. */
export const maPlatneId = (v: Pick<Video, 'id'>) => /^[A-Za-z0-9_-]{11}$/.test(v.id);

const NE_DOPORUCENI = 'Vzdělávací video, ne investiční doporučení. Minulé výnosy nezaručují budoucí.';

export const VIDEA = {
  jakVybratSp500: video({
    id: '5nuchgqEWZQ',
    slug: 'jak-vybrat-etf-sp500',
    dil: 1,
    nazev: 'ETF na S&P 500: jak vybrat ten nejlepší a nepřijít o výnos',
    popis: 'ETF na S&P 500: jak vybrat ten nejlepší a na co si dát pozor, aby vám z výnosu něco zůstalo. Porovnáváme ETF na S&P 500 podle poplatků (TER), akumulace a distribuce (Acc vs. Dist), měny a velikosti fondu – pohledem českého investora v korunách.',
    metaPopis: 'Video: jak vybrat ETF na S&P 500 – poplatek (TER), velikost fondu, Acc vs. Dist, replikace a skryté kritérium měny. Kapitoly, celý přepis a zdroje.',
    uvod: [
      'Největší fond na S&P 500 vykázal v roce 2025 přes 17 %, ale český investor neměl skoro nic. Ukážeme vám čtyři kritéria, podle kterých vybrat ETF na S&P 500, a páté, skryté, které rozhodlo o celém roce.',
    ],
    nahled: '/videa/jak-vybrat-etf-sp500-yt.webp',
    nahledClanek: '/videa/jak-vybrat-etf-sp500.webp',
    // YouTube: zveřejněno 2026-12-06T22:00:03-08:00 (stránka videa, ověřeno 10. 12. 2026).
    zverejneno: '2026-12-07T07:00:00+01:00',
    // Soubor má 420,5 s; přehrávač YouTube ukazuje 7:00 (ověřeno v embedu 9. 12. 2026).
    delkaS: 420,
    kapitoly: [
      { cas: 0, nazev: 'Rok 2025: +17 %, a Čech skoro nic' },
      { cas: 39, nazev: '1. Poplatek' },
      { cas: 74, nazev: '2. Velikost fondu' },
      { cas: 101, nazev: '3. Akumulační, nebo distribuční' },
      { cas: 163, nazev: '4. Fyzický, nebo swapový' },
      { cas: 244, nazev: '5. Skryté kritérium' },
      { cas: 326, nazev: 'Naše doporučení' },
      { cas: 403, nazev: 'Závěr' },
    ],
    fondy: [
      { nazev: 'iShares Core S&P 500 UCITS ETF (Acc)', isin: 'IE00B5BMR087' },
      { nazev: 'SPDR S&P 500 UCITS ETF (Acc)', isin: 'IE000XZSV718' },
      { nazev: 'Invesco S&P 500 UCITS ETF (Acc)', isin: 'IE00B3YCGJ38' },
      { nazev: 'iShares S&P 500 EUR Hedged UCITS ETF (Acc)', isin: 'IE00B3ZW0K18' },
      { nazev: 'BlueSphere US Equity UCITS ETF CZK Hedged', isin: 'IE000AZ0ORF1' },
    ],
    zdrojeNadpis: 'Zdroje čísel (stav k 4. 12. 2026)',
    zdroje: [
      { text: 'Výnosy fondů, poplatky (TER), velikosti: justETF (data na etfpruvodce.cz), kurzy ČNB.' },
      { text: 'Rok 2025 a letošek v korunách: upravené ceny Yahoo Finance (CSPX.L, IBCF.DE) a kurzy ČNB; letos = 31. 12. 2025 – 4. 12. 2026.' },
      { text: 'Swap vs. fyzický fond: Yahoo Finance (SPXS.L, CSPX.L, ESE.PA, SXR8.DE), 30. 11. 2021 – 30. 11. 2026; ověřeno proti justETF.' },
      { text: 'Příklad spoření: 10 000 Kč na začátku měsíce, 20 let, 7 % ročně před poplatky – ilustrace, ne předpověď.' },
      { text: 'Srážková daň USA z dividend 15 % (fyzické irské fondy), swapové fondy ji dnes neplatí (26 CFR 1.871-15).' },
    ],
    souvisejici: [
      { href: '/jaky-sp500-etf', label: 'Který S&P 500 ETF vybrat' },
      { href: '/nejlepsi-etf/nejlepsi-sp500-etf', label: 'Žebříček nejlepších ETF na S&P 500' },
      { href: '/akumulacni-vs-distribucni-etf', label: 'Akumulační, nebo distribuční ETF' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko ETF' },
      { href: '/kurzovy-dopad', label: 'Kalkulačka kurzového dopadu' },
      { href: '/dane-z-etf', label: 'Daně z ETF' },
      { href: '/kde-koupit', label: 'Kde koupit ETF' },
    ],
    upozorneni: NE_DOPORUCENI,
  }),
  sp500NeboSvet: video({
    id: 'JgNTjrFdD3g',
    slug: 'sp500-nebo-cely-svet',
    dil: 2,
    nazev: 'S&P 500, nebo celý svět (MSCI World)? Co říká 125 let dat',
    popis: 'S&P 500, nebo celý svět (MSCI World, FTSE All-World)? Porovnáváme ETF na S&P 500 a celosvětová ETF na 125 letech dat – Japonsko, Británie, USA – a co z toho plyne pro českého investora.',
    metaPopis: 'Video: S&P 500, nebo celý svět? 125 let dat o střídání vedoucích burz, studie 39 zemí a čísla v korunách. Kapitoly, celý přepis a zdroje.',
    uvod: [
      'Rok 1900 patřil Británii, konec 80. let Japonsku, dnes vládne Amerika. Každá generace měla svého jasného vítěze – a každá si myslela, že to tak zůstane. Ukážeme 125 let dat, studii 39 zemí včetně Československa a čísla v korunách od roku 2008.',
    ],
    nahled: '/videa/sp500-nebo-cely-svet-yt.webp',
    nahledClanek: '/videa/sp500-nebo-cely-svet.webp',
    // YouTube: zveřejněno 2026-12-09T22:00:11-08:00 (stránka videa, ověřeno 10. 12. 2026).
    zverejneno: '2026-12-10T07:00:00+01:00',
    // Soubor má 529,4 s = 8:49 (ffprobe 9. 12. 2026).
    delkaS: 529,
    kapitoly: [
      { cas: 0, nazev: 'Pád velmocí: Británie, Japonsko, Amerika' },
      { cas: 60, nazev: '125 let dat: Dimson, Marsh, Staunton' },
      { cas: 156, nazev: 'Studie: kolik stojí sázka na jednu zemi (i Československo)' },
      { cas: 290, nazev: 'Naše data v korunách' },
      { cas: 339, nazev: 'Dnes: drahá Amerika?' },
      { cas: 381, nazev: 'Celý svět není opak Ameriky' },
      { cas: 412, nazev: 'Koruna a poplatek' },
      { cas: 434, nazev: 'Co bychom koupili my' },
      { cas: 489, nazev: 'Závěr' },
    ],
    fondy: [
      { nazev: 'Vanguard FTSE All-World UCITS ETF (USD) Acc', isin: 'IE00BK5BQT80' },
      { nazev: 'Amundi Prime All Country World UCITS ETF Acc', isin: 'IE0003XJA0J9' },
      { nazev: 'Vanguard FTSE Global All-Cap UCITS ETF Acc', isin: 'IE000VAHT5T0' },
      { nazev: 'iShares Core S&P 500 UCITS ETF (Acc)', isin: 'IE00B5BMR087' },
    ],
    zdrojeNadpis: 'Studie a zdroje',
    zdroje: [
      { text: 'Dimson, Marsh, Staunton: UBS Global Investment Returns Yearbook 2026 (souhrn); Credit Suisse Global Investment Returns Yearbook 2019 a 2015 (souhrny).' },
      { text: 'E. Dimson: Learning from history, prezentace EDHEC, 10. 9. 2024 (snímky 5 a 17).' },
      { text: 'Anarkulova, Cederburg, O’Doherty: Stocks for the long run? Evidence from a broad sample of developed markets, Journal of Financial Economics 143(1), 2022.', href: 'https://doi.org/10.1016/j.jfineco.2021.06.040' },
      { text: 'Anarkulova, Cederburg, O’Doherty: Long-Horizon Losses in Stocks, Bonds, and Bills (pracovní verze 11/2022), SSRN 3964908.' },
      { text: 'R. Shiller: data CAPE (shillerdata.com), aktualizace 4. 12. 2026.' },
      { text: 'Podíly zemí dnes: MSCI ACWI factsheet k 30. 11. 2026; Vanguard FTSE All-World factsheet k 31. 10. 2026.' },
      { text: 'Výnosy v Kč: fondy SPY a VT, upravené ceny Yahoo Finance a kurzy ČNB (data webu k 4. 12. 2026); Nikkei 225 Yahoo Finance.' },
      { text: 'Poplatky a velikosti fondů podle justETF k 2. 12. 2026 – aktuální hodnoty najdete na detailu fondu.' },
      { text: 'Obrázky a klipy: Wikimedia Commons (volná díla, CC BY / CC BY-SA – autoři v obraze), Pexels (licence Pexels).' },
    ],
    souvisejici: [
      { href: '/sp500-nebo-cely-svet', label: 'S&P 500, nebo celý svět – čísla v korunách od roku 2008' },
      { href: '/nejlepsi-etf/nejlepsi-celosvetove-etf', label: 'Nejlepší celosvětové ETF (žebříček)' },
      { href: '/svetove-etf-indexy', label: 'Který světový index: S&P 500, MSCI World, FTSE All-World' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko ETF' },
      { href: '/dane-z-etf', label: 'Daně z ETF (časový test 3 roky)' },
      { href: '/kde-koupit', label: 'Kde koupit ETF' },
    ],
    upozorneni: NE_DOPORUCENI,
  }),
  mytyOEtf: video({
    id: 'dvZWrJTlviY',
    slug: '10-mytu-o-etf',
    dil: 3,
    nazev: '10 mýtů o ETF, které vás stojí peníze',
    popis: '10 mýtů o ETF, kterým věří začátečníci i zkušení investoři – a co k nim říkají data: jsou ETF kasino, co když ETF zkrachuje, daně z ETF, kolik peněz potřebujete na začátek, co dělat v krizi a jestli aktivní fondy porazí index.',
    metaPopis: 'Video: 10 mýtů o ETF a co k nim říkají data – kasino, krach fondu, daně, kolik peněz na začátek, krize a aktivní fondy. Kapitoly, přepis a zdroje.',
    uvod: [
      'Na ETF potřebujete hodně peněz? Víc fondů znamená líp rozložené riziko? A je investování do akcií jako kasino? Projdeme 10 mýtů, které o ETF uslyšíte u piva, v práci i v komentářích. U každého ukážeme, co říkají data. Od nejmenšího po ten, kterému věří i zkušení investoři.',
    ],
    nahled: '/videa/10-mytu-o-etf-yt.webp',
    // Snímek z videa v 5:37 (graf S&P 1871–2025, „1 z 1 620“, se zdrojem), kreslená postava zakrytá pozadím.
    nahledClanek: '/videa/10-mytu-o-etf.webp',
    // Naplánováno na YouTube na po 14. 12. 2026 7:00 (GMT+1) – 05-nazev-popis-stitky.md.
    zverejneno: '2026-12-14T07:00:00+01:00',
    // Soubor má 627,8 s → 10:28 (podklady videa; rozhodnutí 10. 12. 2026 – po zveřejnění ověřit v přehrávači).
    delkaS: 628,
    kapitoly: [
      { cas: 0, nazev: '10 mýtů o ETF' },
      { cas: 24, nazev: '10. Na investování potřebuju hodně peněz' },
      { cas: 76, nazev: '9. Čím víc ETF, tím líp rozložené' },
      { cas: 133, nazev: '8. Koupím v eurech a dolar mě nezajímá' },
      { cas: 192, nazev: '7. Když ETF zkrachuje, přijdu o všechno' },
      { cas: 242, nazev: '6. Daně z ETF jsou složité' },
      { cas: 302, nazev: '5. Investovat do akcií je jako hrát v kasinu' },
      { cas: 359, nazev: '4. Když přijde krize, je lepší prodat' },
      { cas: 412, nazev: '3. Počkám, až trh spadne, a pak nakoupím' },
      { cas: 465, nazev: '2. Stačí vybrat pár dobrých akcií' },
      { cas: 516, nazev: '1. Dobrý manažer index porazí' },
      { cas: 575, nazev: 'Závěr' },
    ],
    zdrojeNadpis: 'Zdroje',
    zdroje: [
      { text: 'Minimální vklady k 6. 12. 2026 (pro doložení, ne doporučení): XTB Investiční plány od 15 EUR (xtb.com/cz/investicni-plany), Portu od 500 Kč (portu.cz), Trading 212 nejmenší pokyn 1 EUR, zlomkové podíly (trading212.com).' },
      { text: 'MSCI World Index factsheet k 30. 11. 2026 (USA 72,85 %).' },
      { text: 'iShares Core S&P 500 UCITS ETF (Acc): výnos 2025 v USD +17,58 % (iShares); kurzy ECB (EUR/USD 1,0389 → 1,1750) a ČNB (USD/CZK 24,237 → 20,632), 31. 12. 2024 → 31. 12. 2025.' },
      { text: 'Směrnice UCITS 2009/65/ES, čl. 22 odst. 5 a 8 (oddělený majetek fondu u depozitáře).' },
      { text: 'Zákon o daních z příjmů 586/1992 Sb., § 4 odst. 1 písm. t) a u) a § 8 (stav 2026). Nejde o daňové poradenství.' },
      { text: 'R. Shiller, ie_data.xls: S&P Composite s dividendami po inflaci, měsíčně 1/1871–12/2025 (staženo 6. 12. 2026). Kontrola: J.P. Morgan Guide to the Markets U.S. 4Q 2026, s. 60.' },
      { text: 'S&P 500 Total Return (Yahoo Finance): 2007–2012 a 2020, výpočet etfpruvodce.cz.' },
      { text: 'J.P. Morgan Asset Management, Guide to Retirement 2026, s. 41 (data k 31. 12. 2025).' },
      { text: 'H. Bessembinder: Do stocks outperform Treasury bills?, Journal of Financial Economics 129(3), 2018, s. 440–457.' },
      { text: 'S&P Dow Jones Indices, SPIVA U.S. Mid-Year 2026, Report 1a (data k 30. 6. 2026).' },
      { text: 'Hudba a zvuky: knihovna ElevenLabs.' },
    ],
    souvisejici: [
      { href: '/pruvodce', label: 'Co jsou ETF – průvodce pro začátečníky' },
      { href: '/jak-zacit', label: 'Jak začít investovat do ETF' },
      { href: '/dane-z-etf', label: 'Daně z ETF (časový test 3 roky)' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko ETF' },
      { href: '/kde-koupit', label: 'Kde koupit ETF' },
      { href: '/nejlepsi-etf/nejlepsi-celosvetove-etf', label: 'Nejlepší celosvětové ETF (žebříček)' },
      { href: '/srovnani', label: 'Srovnání ETF s výnosy v korunách' },
    ],
    upozorneni: NE_DOPORUCENI,
  }),
  akcieVDuchodu: video({
    id: 'Xg7iiuSQieA',
    slug: 'akcie-nebo-dluhopisy-v-duchodu',
    dil: 4,
    nazev: 'Akcie, nebo dluhopisy v důchodu? Studie z 39 zemí',
    popis: 'Akcie, nebo dluhopisy v důchodu? Rozbor studie z 39 zemí o investování na celý život: target-date fondy, inflace, protiinflační dluhopisy a co z toho plyne pro českého investora.',
    metaPopis: 'Video: akcie, nebo dluhopisy v důchodu? Studie z 39 zemí, námitky kritiků, inflace a protiinflační dluhopis pohledem Čecha. Kapitoly, přepis, zdroje.',
    uvod: [
      'Čím starší, tím víc dluhopisů – poučka, kterou slyší skoro každý. Studie s daty z 39 zemí od roku 1890 (včetně Česka a Československa) ji prověřila milionem simulovaných životů. Ukážeme, co vyšlo, co na to říkají kritici – a co z toho plyne pro českého investora: koruna, inflace podle ČSÚ, protiinflační Dluhopis Republiky, daně z ETF a státní důchod.',
    ],
    nahled: '/videa/akcie-nebo-dluhopisy-v-duchodu-yt.webp',
    // Snímek z videa ve 4:48,6 (výsledky studie „Kolika párům ze 100 došly úspory“, se zdrojem).
    nahledClanek: '/videa/akcie-nebo-dluhopisy-v-duchodu.webp',
    // Naplánováno na YouTube na čt 17. 12. 2026 7:00 (GMT+1) – 05-nazev-popis-stitky.md.
    zverejneno: '2026-12-17T07:00:00+01:00',
    // Soubor má 803,2 s = 13:23.
    delkaS: 803,
    kapitoly: [
      { cas: 0, nazev: 'Německo 1923: „bezpečné“ úspory' },
      { cas: 66, nazev: 'Poučka „čím starší, tím víc dluhopisů“' },
      { cas: 131, nazev: 'Studie: 39 zemí, milion životů' },
      { cas: 250, nazev: 'Výsledky: komu došly úspory' },
      { cas: 313, nazev: 'Proč dluhopisy nejsou tak bezpečné' },
      { cas: 356, nazev: 'Námitky: Asness, Swedroe, ročenka výnosů' },
      { cas: 488, nazev: 'Naše data v korunách' },
      { cas: 558, nazev: 'A co český investor?' },
      { cas: 596, nazev: 'Protiinflační dluhopis' },
      { cas: 676, nazev: 'Kdo má pravdu – tři otázky pro vás' },
      { cas: 750, nazev: 'Závěr' },
    ],
    zdrojeNadpis: 'Studie a zdroje (fakta k 10. 12. 2026)',
    zdroje: [
      { text: 'Anarkulova, Cederburg, O’Doherty: Beyond the Status Quo: A Critical Assessment of Lifecycle Investment Advice – ve videu pracovní verze 6. 12. 2024 (AEA 2025).', href: 'https://www.aeaweb.org/conference/2025/program/paper/EFddaa8b' },
      { text: 'Táž studie na SSRN (abstract 4590406) – revize z 3/2025 má podle podcastu Rational Reminder (ep. 350, 27. 3. 2025) stejná klíčová čísla.', href: 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=4590406' },
      { text: 'Cliff Asness (AQR): Why Not 100% Equities, 12. 2. 2024.', href: 'https://www.aqr.com/Insights/Perspectives/Why-Not-100-Equities' },
      { text: 'Larry Swedroe: Should Long-Term Investors Be 100% in Equities?, Morningstar.' },
      { text: 'Dimson, Marsh, Staunton: UBS Global Investment Returns Yearbook 2026 (souhrn, s. 7 a 12); Credit Suisse Global Investment Returns Yearbook 2015 (s. 44, 46, 47).' },
      { text: 'Hyperinflace 1923: Deutscher Bundestag, 100 Jahre Weimar – Hyperinflation.', href: 'https://www.bundestag.de/parlament/geschichte/100-jahre-weimar/hyperinflation-970722' },
      { text: 'Inflace v ČR: Český statistický úřad.', href: 'https://csu.gov.cz/mira_inflace' },
      { text: 'Protiinflační dluhopis: emisní podmínky protiinflačního Dluhopisu Republiky (Ministerstvo financí ČR, 1. 12. 2026, bod 16).' },
      { text: 'Daně: zákon č. 586/1992 Sb., o daních z příjmů, § 4 odst. 1 písm. u).', href: 'https://www.zakonyprolidi.cz/cs/1992-586' },
      { text: 'Důchod: zákon č. 155/1995 Sb., o důchodovém pojištění, § 67; ČSSZ.', href: 'https://www.zakonyprolidi.cz/cs/1995-155' },
      { text: 'Naše data v Kč: měsíční konce 6/2008–12/2025, upravené ceny fondů VT a XGLE, kurzy ECB, mix 60 % svět + 40 % státní dluhopisy eurozóny s měsíčním rebalancováním; bez daní a poplatků brokera; nezávisle přepočteno 10. 12. 2026. Odhad celé krize 2007–09: 45 % VTI + 55 % VEU, upravené ceny Yahoo, kurzy ECB (mimo data webu).' },
      { text: 'Fotografie: Bundesarchiv Bild 102-00104, Georg Pahl, 1923, CC BY-SA 3.0 DE (Wikimedia Commons).' },
      { text: 'Dobový film: „La ville pendant l’occupation“, Düsseldorf 1923, Camille Sauvageot, Archives de la Planète – Musée départemental Albert-Kahn, CC BY-SA 4.0 (Wikimedia Commons).' },
      { text: 'Videoklipy: Pexels (licence Pexels).' },
    ],
    souvisejici: [
      { href: '/backtest', label: 'Backtest: vyzkoušejte si vlastní rozložení v korunách' },
      { href: '/pravidlo-4-procent', label: 'Pravidlo 4 % v korunách' },
      { href: '/fire', label: 'FIRE v Česku: kolik potřebujete na finanční nezávislost' },
      { href: '/sp500-nebo-cely-svet', label: 'S&P 500, nebo celý svět – čísla v korunách' },
      { href: '/nejlepsi-etf/nejlepsi-celosvetove-etf', label: 'Nejlepší celosvětové ETF (žebříček)' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko ETF' },
      { href: '/dane-z-etf', label: 'Daně z ETF (časový test 3 roky)' },
    ],
    upozorneni: 'Vzdělávací video, ne investiční ani daňové doporučení. Minulé výnosy nezaručují budoucí.',
  }),
  menoveRizikoZajisteni: video({
    // ID z YouTube (soukromé, naplánované na 21. 12. 2026 7:00) – JEDINÉ místo pro ID dílu 5.
    id: 'Qfzp-W7ovoU',
    slug: 'menove-riziko-zajisteni-do-korun',
    dil: 5,
    nazev: 'Měnové riziko ETF: vyplatí se zajištění do korun?',
    popis: 'Měnové riziko ETF: vyplatí se zajištění do korun? Koupíte světové ETF a s ním i dolar. Na datech od roku 1993 ukážeme, kdy zajištění do korun pomohlo, kdy uškodilo, kolik dnes stojí a co bychom udělali my.',
    metaPopis: 'Video: vyplatí se u ETF zajištění do korun? Data od roku 1993, cena zajištění dolaru, ETF zajištěná do korun a pozor na „EUR hedged“. Kapitoly, přepis, zdroje.',
    uvod: [
      'Koupíte světové ETF a s ním i dolar. Na datech od roku 1993 ukážeme, kdy zajištění do korun pomohlo, kdy uškodilo, kolik dnes stojí a co bychom udělali my.',
    ],
    nahled: '/videa/menove-riziko-zajisteni-do-korun-yt.webp',
    // Snímek z videa v 6:41 (graf „Svět v Kč 12/2008 → 12/2025“ se zdrojem v patičce), bez obličeje a bez titulku.
    nahledClanek: '/videa/menove-riziko-zajisteni-do-korun.webp',
    // Naplánováno na YouTube na po 21. 12. 2026 7:00 (SEČ) – 05-nazev-popis-stitky.md.
    zverejneno: '2026-12-21T07:00:00+01:00',
    // Soubor má 759,13 s = 12:39 (ffprobe 16. 12. 2026).
    delkaS: 759,
    kapitoly: [
      { cas: 0, nazev: 'Přes půl milionu korun navíc' },
      { cas: 48, nazev: 'Co je měnové riziko ETF' },
      { cas: 100, nazev: 'Kurz koruny jako druhý trh' },
      { cas: 145, nazev: 'Jak funguje zajištění (forward)' },
      { cas: 192, nazev: 'Kolik zajištění dolaru stojí' },
      { cas: 247, nazev: 'ETF zajištěná do korun v praxi' },
      { cas: 302, nazev: 'Jde to udělat sám?' },
      { cas: 350, nazev: 'Zlom v roce 2009' },
      { cas: 437, nazev: 'Dolarový polštář v krizích' },
      { cas: 510, nazev: 'Kdy se zajištění vyplatí' },
      { cas: 560, nazev: 'Deset tisíc možných budoucností' },
      { cas: 601, nazev: 'Pozor na „EUR hedged“' },
      { cas: 635, nazev: 'Co bychom udělali my' },
      { cas: 703, nazev: 'Závěr' },
    ],
    zdrojeNadpis: 'Zdroje a výpočty (fakta k 10. 12. 2026)',
    zdroje: [
      { text: 'Akcie vyspělých zemí a USA s dividendami: Kenneth R. French Data Library, měsíčně 1/1993–10/2026.' },
      { text: 'Kurzy koruny a forwardové body: Česká národní banka; cena zajištění dolaru k 10. 12. 2026. Do 5/2001 odhad ze sazeb OECD.' },
      { text: 'Zajištění v simulacích: jen dolar, náklady 0,30 procentního bodu ročně, bez poplatků fondů a daní. Simulace: 10 000 cest poskládaných z dvanáctiměsíčních úseků historie. Nejde o předpověď.' },
      { text: 'Zajištěná ETF: ceny a dokumenty emitenta, průzkum etfpruvodce.cz k 10. 12. 2026.' },
      { text: 'MSCI World Index factsheet k 30. 11. 2026.' },
      { text: 'ČNB, čnBlog: Komárek a Motl, 29. 9. 2021 (dlouhodobé posilování koruny).' },
      { text: 'Videoklipy: Pexels (licence Pexels).' },
    ],
    souvisejici: [
      { href: '/kurzovy-dopad', label: 'Kalkulačka kurzového dopadu' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko u ETF – potřebujete zajištěný fond?' },
      { href: '/srovnani', label: 'Srovnání ETF s výnosy v korunách' },
      { href: '/jaky-sp500-etf', label: 'Který S&P 500 ETF vybrat' },
      { href: '/sp500-nebo-cely-svet', label: 'S&P 500, nebo celý svět – čísla v korunách' },
      { href: '/dane-z-etf', label: 'Daně z ETF (časový test 3 roky)' },
    ],
    upozorneni: 'Vzdělávací video, ne investiční ani daňové doporučení. Minulé výnosy nezaručují budoucí.',
  }),
  // Nahráno na YouTube 20. 12. 2026 (4K), naplánováno na 23. 12. 2026 7:00; ID ověřeno v YouTube Studiu.
  aiBublina: video({
    id: 'Oa5jmFl1Dak',
    slug: 'praskne-ai-bublina',
    dil: 6,
    nazev: 'Praskne AI bublina? Co to udělá s vaším ETF',
    popis: 'Praskne AI bublina? Revoluce v IT už probíhá: AI dnes píše většinu nového kódu u největších firem. Otázka není, zda se svět mění, ale kdo na tom vydělá, a co to znamená pro vaše ETF.',
    metaPopis: 'Video: praskne AI bublina? Dotcom v korunách, kolik AI akcií držíte ve světovém ETF, pět scénářů a pravidelné investování. Kapitoly, přepis, zdroje.',
    uvod: [
      'Od železnic po dotcom a v pěti scénářích (AI bublina, pomalá adopce, AI jako elektřina, stroje u počítače, AI předčí lidi) ukážeme, kolik AI akcií už držíte ve světovém ETF, i když je nekupujete, a jak na to u pravidelného investování v korunách.',
    ],
    nahled: '/videa/praskne-ai-bublina-yt.webp',
    nahledClanek: '/videa/praskne-ai-bublina.webp',
    // Naplánováno na YouTube na st 23. 12. 2026 7:00 (GMT+1) – 05-nazev-popis-stitky.md, rozhodnutí majitele 18. 12.
    zverejneno: '2026-12-23T07:00:00+01:00',
    // Soubor 1040,27 s (ffprobe, 4K verze nahraná na YouTube); kapitoly ověřeny proti nahraným titulkům 20. 12. 2026.
    delkaS: 1040,
    kapitoly: [
      { cas: 0, nazev: 'Revoluce už běží, ale vyděláte na ní?' },
      { cas: 69, nazev: 'Sázka na AI, kterou už držíte' },
      { cas: 126, nazev: 'Je to drahé? Ukazatel CAPE' },
      { cas: 165, nazev: 'Co říká historie technologických revolucí' },
      { cas: 262, nazev: 'Dá se bublina poznat dopředu?' },
      { cas: 314, nazev: 'Kde už revoluce probíhá' },
      { cas: 383, nazev: 'Kolik AI přinese ekonomice' },
      { cas: 414, nazev: 'Pět dveří: kdo vydělá' },
      { cas: 444, nazev: 'První dveře: bublina praskne' },
      { cas: 491, nazev: 'Druhé dveře: revoluce, jen pomalejší' },
      { cas: 517, nazev: 'Třetí dveře: AI jako elektřina' },
      { cas: 588, nazev: 'Čtvrté dveře: stroje u počítače' },
      { cas: 660, nazev: 'Páté dveře: AI předčí lidi' },
      { cas: 734, nazev: 'Co mají všechny dveře společné' },
      { cas: 757, nazev: 'A co český investor? Koruna' },
      { cas: 796, nazev: 'Pravidelné investování od roku 2000' },
      { cas: 864, nazev: 'Jak dopadl investor z roku 2000' },
      { cas: 930, nazev: 'Co bychom udělali my' },
      { cas: 995, nazev: 'Závěr: bublina, nebo revoluce?' },
    ],
    zdrojeNadpis: 'Zdroje a výpočty (data k 17. 12. 2026)',
    zdroje: [
      { text: 'Výnosy v korunách (včetně dividend): ceny fondů a indexů (Nasdaq-100, S&P 500, MSCI World, polovodiče) přepočtené kurzy ČNB. Americké fondy a indexy jsou ilustrace, v Česku koupíte evropské obdoby (UCITS). Cisco: ceny Yahoo Finance, výpočet etfpruvodce.cz.' },
      { text: 'Koncentrace: složení S&P 500 k 17. 12. 2026, MSCI World factsheet k 30. 11. 2026.' },
      { text: 'CAPE: R. Shiller, měsíční data (12/2026).' },
      { text: 'Historie: železnice A. Odlyzko (2010); automobilky S. Klepper (2001); technologie vs. trh Dimson, Marsh, Staunton, Global Investment Returns Yearbook 2026; IBM vs. Standard Oil J. Siegel (2005); vítězové mezi inovátory W. Nordhaus (NBER, 2004) a H. Bessembinder (JFE, 2018); Británie 1780–1900 R. Allen, Engelsova pauza (2009).' },
      { text: 'Bubliny: Greenwood, Shleifer, You (JFE, 2019); Bank of England FSR 7/2026; MMF GFSR 10/2026. Vlákna 2001: New York Times 2001 (podle CSE Magazine), Merrill Lynch 3/2001.' },
      { text: 'AI v praxi: Google, S. Pichai, 4/2026 (tvrzení firmy); METR 2025/2026 (zkušení vývojáři); Epoch AI 9/2026 (cena AI); tržby OpenAI a Anthropic (údaje firem a tisk, 2025–2026); Erdős, arXiv 2605.20695 (5/2026); IMO 2025 (zlatá medaile); ČSÚ 11/2026 (AI ve firmách).' },
      { text: 'Dopad na HDP a práci: Wharton 2025; MMF 1/2026 (Reuters); NBER, Bloom a kol. 2026 (produktivita podle manažerů); Korinek a Suh (2024); Chow, Halperin, Mazlish (pracovní článek, 6/2026); IEA 2026 (spotřeba datacenter); Foxconn (Lupa 2026); Salesforce a Adobe (Yahoo Finance 2026); Stanford 8/2026 (zaměstnanost mladých); ČNB 2026; BCG pro MPSV 2025.' },
      { text: 'Předpovědi: Metaculus (čteno 18. 12. 2026); AI Impacts, Grace a kol. 2026 (průzkum výzkumníků AI je názor, ne měření). Scénáře ve videu jsou ilustrace, ne předpověď.' },
      { text: 'Japonsko: Nikkei 225, cenový index v jenech.' },
    ],
    souvisejici: [
      { href: '/ai-bublina-etf', label: 'Praskne AI bublina? Článek s čísly v korunách' },
      { href: '/jak-dlouho-v-minusu', label: 'Jak dlouho můžete být v minusu' },
      { href: '/sp500-nebo-cely-svet', label: 'S&P 500, nebo celý svět – čísla v korunách' },
      { href: '/menove-riziko-etf', label: 'Měnové riziko ETF' },
      { href: '/kurzovy-dopad', label: 'Kalkulačka kurzového dopadu' },
      { href: '/backtest', label: 'Backtest: vlastní zpětný test v korunách' },
    ],
    upozorneni: NE_DOPORUCENI,
  }),
} satisfies Record<string, Video>;

/** Všechny díly od nejstaršího. */
export const VSECHNA_VIDEA: Video[] = Object.values(VIDEA).sort((a, b) => a.dil - b.dil);

const BASE = 'https://etfpruvodce.cz';

/**
 * Okamžik, ke kterému se posuzuje zveřejnění dílu: TEĎ (při buildu = čas buildu, při přegenerování ISR = čas
 * přegenerování). Díl se tak objeví sám po datu zveřejnění BEZ dalšího nasazení (rozhodnutí 16. 12. 2026, díl 5):
 *  - stránka dílu /videa/<slug> se předgeneruje pro VŠECHNY díly; před datem je 404 a ISR (revalidate 6 h) ji po datu
 *    přegeneruje; totéž rozcestník /videa, sitemapa a tematické stránky s odkazem na video;
 *  - každá z těch stránek se přegeneruje nezávisle, takže odkaz se může na několik hodin objevit dřív než stránka
 *    dílu (rozdíl nejvýš do 6 h po datu); proto odkazy na díly zveřejněné po buildu stojí na tomtéž okamžiku.
 * VIDEA_K_DATU (ISO čas) = jen pro lokální ověření (simulace dne).
 */
export function okamzikZverejneni(): number {
  const s = process.env.VIDEA_K_DATU;
  const t = s ? Date.parse(s) : NaN;
  return Number.isFinite(t) ? t : Date.now();
}

/** Díl je venku na YouTube (k času buildu)? Díl naplánovaný do budoucna se na webu neukáže – a díl bez skutečného
 *  YouTube ID (zástupné `ID_CEKA_NA_NAHRANI`) taky ne, ani po datu zveřejnění. */
export const jeZverejneno = (v: Video, ted = okamzikZverejneni()) => maPlatneId(v) && Date.parse(v.zverejneno) <= ted;
export const zverejnenaVidea = (ted = okamzikZverejneni()) => VSECHNA_VIDEA.filter((v) => jeZverejneno(v, ted));

export const cestaVidea = (v: Video) => `/videa/${v.slug}`;
/** Video pro sekci na tematické stránce: s náhledem `nahledClanek`, pokud ho má. */
export const proClanek = (v: Video): Video => (v.nahledClanek ? { ...v, nahled: v.nahledClanek } : v);
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/**
 * JSON-LD VideoObject (schema.org) – JEN na stránce videa /videa/<slug> (hlavní obsah = video); tematické stránky
 * s fasádou VideoObject nemají (každé video jediný VideoObject, rozhodnutí 10. 12. 2026). `sKapitolami`:
 * přidá klipy (hasPart Clip) pro „klíčové momenty“ – odkaz klipu = stránka videa s ?t=<sekundy>
 * (stránka podle ?t= nastaví začátek přehrávání, src/components/VideoSKapitolami.tsx).
 */
export function videoSchema(v: Video, sKapitolami = false) {
  const stranka = `${BASE}${cestaVidea(v)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: v.nazev,
    description: v.popis,
    thumbnailUrl: [`${BASE}${v.nahled}`],
    uploadDate: v.zverejneno,
    duration: v.delka,
    embedUrl: embedUrl(v.id),
    contentUrl: watchUrl(v.id),
    inLanguage: 'cs',
    ...(sKapitolami
      ? {
          url: stranka,
          hasPart: v.kapitoly.map((k, i) => ({
            '@type': 'Clip',
            name: k.nazev,
            startOffset: k.cas,
            endOffset: v.kapitoly[i + 1]?.cas ?? v.delkaS,
            url: k.cas ? `${stranka}?t=${k.cas}` : stranka,
          })),
        }
      : {}),
  };
}
