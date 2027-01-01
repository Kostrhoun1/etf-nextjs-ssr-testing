import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import {
  TrendingUp, User, Database, Calculator,
  Wallet, Scale, Landmark, Receipt,
} from 'lucide-react';
import { SectionHead } from '@/components/design-preview/CategoryUI';
import { FaqSeznam } from '@/components/design-preview/brokerUI';
import InfoTip from '@/components/design-preview/InfoTip';
import BacktestWidget from '@/components/design-preview/BacktestWidget';
import { TELO_VYCHOZI, SCENARE_Z_ODKAZU, PREHLED_PORTFOLII, PREHLED_START, PREHLED_VKLAD } from '@/lib/backtest/predpocitaneScenare';
import { predpocitejProWidget } from '@/lib/backtest/predpocet';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { ogImage } from '@/lib/ogImage';
import { titulek } from '@/lib/seoTitulek';

export const revalidate = 86400;
export const metadata: Metadata = {
  // Self-canonical: na stránku vedou odkazy s parametry (FB, presety, přesměrování) – ty
  // nemají být samostatné URL ve vyhledávači (deep dive 17. 10. 2026).
  alternates: { canonical: '/backtest' },
  title: titulek('Backtest portfolia ETF zdarma: výsledky v korunách od roku 2000'),
  description:
    'Backtest ETF portfolia zdarma a bez registrace. Výnos, největší pokles a kolísavost v korunách na skutečných datech od roku 2000, i s pravidelnými vklady.',
  openGraph: {
    title: 'Backtest portfolia ETF zdarma: výnosy a propady v korunách',
    description:
      'Otestujte své portfolio na reálných denních datech od roku 2000 – zhodnocení, největší pokles a kolísavost v Kč.',
    url: 'https://etfpruvodce.cz/backtest',
    type: 'website',
    images: [ogImage({ title: 'Backtest portfolia ETF: výnosy a propady v korunách', eyebrow: 'Nástroj zdarma', stat: '2000–2026', statLabel: 'reálná denní data, výsledky v Kč' })],
  },
};

/**
 * VÝSLEDEK HNED PO OTEVŘENÍ (result-first; revize 18. 10. 2026, úkol 3.1 listopadu 2026).
 * Výchozí scénář (100 % S&P 500 od 1/2005, 100 000 Kč + 5 000 Kč měsíčně) a scénáře, na které vedou odkazy z FB
 * a Media (`SCENARE_Z_ODKAZU`, dnes Buffettovo 90/10), se spočítají při renderu stránky STEJNOU cestou jako
 * POST /api/backtest/simulate (pripravPozadavek → simulateAndSerialize) a vloží se do HTML zkrácené na to, co widget
 * kreslí (`zkratProWidget`). Prohlížeč pak API nevolá – až po změně vstupů.
 *
 * KDY SE POČÍTÁ: při buildu (do limitů Vercelu se nepočítá) a pak nejvýš jednou denně při ISR (revalidate 1 den,
 * stejně jako ostatní stránky s předpočtem – kratší ani no-store NEPOUŽÍVAT, viz ZAMERNA-ROZHODNUTI.md „kolo 5 A“).
 * Jedno přegenerování = 2 výpočty nad týmiž daty z mezipaměti (~0,3 s CPU) místo výpočtu při každé návštěvě.
 * Denně, ne jen při sobotní přestavbě: indexy a kurzy přibývají každý pracovní den a živé API po první změně
 * vstupu počítá do dneška – týden starý předpočet by vedle něj ukazoval jiné „Data k …“. Datum posledního bodu
 * je u výsledku i v patičce (každé číslo má datum). Při chybě null → widget zavolá API (raději nic než špatně).
 */
async function predpocitejScenare() {
  const dnes = new Date().toISOString().split('T')[0];
  const [vychozi, zOdkazu, prehled] = await Promise.all([
    predpocitejProWidget(TELO_VYCHOZI, dnes),
    Promise.all(SCENARE_Z_ODKAZU.map((s) => predpocitejProWidget(s.telo, dnes))),
    Promise.all(PREHLED_PORTFOLII.map((s) => predpocitejProWidget(s.telo, dnes))),
  ]);
  const spocitane = zOdkazu.filter((x): x is NonNullable<typeof x> => x != null);
  return {
    vychozi: vychozi?.vysledek ?? null,
    // Do widgetu jen klíč a výsledek; kontrolní údaje (pro denní kontrolu) jdou do HTML zvlášť.
    zOdkazu: spocitane.map(({ klic, vysledek }) => ({ klic, vysledek })),
    // Tabulka hotových portfolií: jen když se spočítala VŠECHNA a končí stejným dnem (jinak by řádky neměřily totéž).
    prehled: radkyPrehledu(prehled),
    kontroly: [vychozi, ...spocitane].filter((x): x is NonNullable<typeof x> => x != null).map((x) => x.kontrola),
  };
}

type Predpocet = Awaited<ReturnType<typeof predpocitejProWidget>>;
function radkyPrehledu(vysledky: Predpocet[]) {
  const radky = vysledky.flatMap((x, i) => {
    const evo = x?.vysledek.evolution;
    const cagr = x?.vysledek.summary.cagr;
    const pokles = x?.vysledek.risk.maxDrawdown?.depth;
    if (!x || !evo?.length || cagr == null || pokles == null) return [];
    const { nazev, slozeni, odkaz } = PREHLED_PORTFOLII[i];
    return [{ nazev, slozeni, odkaz, kontrola: x.kontrola, hodnota: x.vysledek.summary.netAssetValue, cagr, pokles, od: evo[0].date.slice(0, 10), do: evo[evo.length - 1].date.slice(0, 10) }];
  });
  const stejneObdobi = new Set(radky.map((r) => `${r.od}|${r.do}`)).size === 1;
  return radky.length === PREHLED_PORTFOLII.length && stejneObdobi && radky[0].od === PREHLED_START ? radky : null;
}

const den = (iso: string) => new Date(iso).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
const kc = (v: number) => `${Math.round(v).toLocaleString('cs-CZ')}\u00a0Kč`;
const pct = (v: number) => `${(v * 100).toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−')}\u00a0%`;

export default async function BacktestPreview() {
  const { vychozi, zOdkazu, prehled, kontroly } = await predpocitejScenare();
  const posledniDen = vychozi?.evolution[vychozi.evolution.length - 1]?.date;
  const datumDat = posledniDen
    ? new Date(posledniDen).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : null;

  /* ---------- FAQ + JSON-LD ---------- */
  const vlozeno = vychozi?.summary.amountInvested;
  const faqs = [
    {
      q: 'Kde si udělám backtest portfolia zdarma a v korunách?',
      a: 'Přímo na této stránce. Backtest ETF průvodce je zdarma, v češtině a bez registrace. Výsledky počítá rovnou v korunách (přepnout je můžete na eura nebo dolary) na denních datech, v korunách od ledna 2000. Složíte si portfolio z indexů nebo z konkrétních ETF, zadáte vklady a uvidíte konečnou hodnotu, roční zhodnocení, největší pokles i kolísavost.',
    },
    ...(vychozi && vlozeno && posledniDen ? [{
      q: 'Kolik bych dnes měl, kdybych pravidelně investoval do S&P 500?',
      a: `Příklad z backtestu: 100 000 Kč na začátku a 5 000 Kč měsíčně od ledna 2005 do indexu S&P 500 znamená vloženo ${kc(vlozeno)}. K ${den(posledniDen)} by z toho bylo ${kc(vychozi.summary.netAssetValue)}, v korunách a po poplatcích fondu, před zdaněním a bez poplatků brokera. Cestou by portfolio zažilo i hluboký propad. Jiný vklad, období nebo fond si nastavíte v nástroji nahoře. Minulé výnosy nezaručují budoucí.`,
    }] : []),
    {
      q: 'Můžu otestovat vlastní portfolio nebo konkrétní ETF, například VWCE?',
      a: 'Ano. V části „Složení“ vyhledáte fond podle názvu, tickeru nebo ISIN a nastavíte váhu v procentech. Evropské fondy bývají mladé, proto backtest použije delší historii indexu, který fond sleduje, a přepočítá ji na poplatek vybraného fondu. Některé fondy otestovat nejde, protože k nim historii indexu nemáme (například MSCI World nebo měnově zajištěné třídy); nástroj to u nich napíše.',
    },
    {
      q: 'Proč na korunách záleží?',
      a: 'Stejné portfolio má v korunách jiný výnos než v dolarech nebo eurech, protože se mezitím mění i kurz. Zahraniční nástroje často ukazují výsledek v dolarech nebo eurech. Tady se každý den historie přepočítává tehdejším kurzem, takže vidíte, kolik by měl český investor.',
    },
    {
      q: 'Co je backtest portfolia?',
      a: 'Backtest je historický test investiční strategie – ukáže, jak by se vaše portfolio chovalo v minulosti na reálných tržních datech: jakým tempem rostlo, jak silně kolísalo a jaké zažilo propady. Minulá výkonnost nezaručuje budoucí výnosy.',
    },
    {
      q: 'Jak výsledky backtestu správně číst?',
      a: 'Backtest je mapa minulosti, ne věštba. Ukazuje povahu strategie – jak rostla, kolísala a jak hluboké propady přinášela. Dívejte se vždy na dvojici výnos + největší pokles: vysoký výnos s 50% propadem se v reálu těžko drží. Výchozí nastavení vrací portfolio k zadaným vahám jednou ročně (vyvážení), jinou frekvenci zvolíte v nastavení.',
    },
    {
      q: 'Odkud bere backtest historická data?',
      a: 'Z denních cen skutečných fondů, které dané trhy sledují – například S&P 500 z fondu SPDR S&P 500 (SPY) od roku 1993, akcie celého světa z fondu Vanguard Total World (VT) od června 2008, evropské dluhopisy z evropských fondů iShares a Xtrackers. U každé složky najdete zdroj pod ikonou ⓘ. Data jsou v měně daného fondu (většinou v dolarech, evropské dluhopisy v eurech) a do korun se přepočítávají historickými denními kurzy; kurzy máme od ledna 2000, proto výpočet v korunách začíná nejdřív tehdy. Výpočet běží na našem serveru nad celou historií, ne z odhadu.',
    },
    {
      q: 'Jsou ve výsledku započtené poplatky?',
      a: 'Poplatky fondů ano – data jsou ceny skutečných fondů, jejich roční poplatek je v nich už obsažený. U konkrétního fondu, který si vyhledáte (např. VWCE), výpočet data přepočítá na jeho poplatek. Poplatky brokera, spready ani daně backtest nezahrnuje.',
    },
    {
      q: 'Co znamená roční zhodnocení (CAGR)?',
      a: 'Roční zhodnocení (CAGR) je průměrné roční tempo růstu portfolia se zohledněním složeného úročení. Na rozdíl od prostého průměru ukazuje, jakým tempem hodnota skutečně rostla rok za rokem. Je časově vážené – nezáleží na tom, kdy a kolik jste vkládali, takže je srovnatelné mezi portfolii. U portfolia z více složek ho pravidelné vklady mohou nepatrně ovlivnit, protože se rozdělují podle cílových vah.',
    },
    {
      q: 'Proč se „zhodnocení vašich vkladů“ liší od ročního zhodnocení?',
      a: 'Roční zhodnocení (CAGR) popisuje portfolio samotné. Zhodnocení vašich vkladů (vnitřní výnosové procento, XIRR) počítá s tím, kdy jste který vklad poslali: pozdější vklady byly investované kratší dobu a zažily jiné roky než počáteční vklad. Je to stálý roční výnos, který by ze stejných vkladů udělal stejnou částku – proto ho můžete přímo porovnat s investiční kalkulačkou.',
    },
    {
      q: 'Co znamená „Celý svět“ a „USA + zbytek světa“?',
      a: 'Celý svět = akcie z vyspělých i rozvíjejících se trhů v jednom fondu (Vanguard Total World, VT); data má od června 2008. Pro delší historii nabízíme USA + zbytek světa: 60 % S&P 500 a 40 % akcií mimo USA od roku 2000. Je to přiblížení – podíl USA ve světovém indexu byl po většinu té doby nižší než 60 %.',
    },
    {
      q: 'Proč se „Známé krize“ liší od tabulky největších propadů?',
      a: 'Jde o dvě různá měření. Známé krize měří propad jen uvnitř pevného okna krize (například medvědí trh leden–říjen 2022). Tabulka největších propadů hledá propady od vrcholu po dno bez ohledu na kalendář – může tedy začít už před oknem krize nebo skončit po něm a ukázat proto hlubší číslo.',
    },
    {
      q: 'Co je maximální pokles a proč na něm záleží?',
      a: 'Maximální pokles (drawdown) je největší propad hodnoty portfolia od předchozího vrcholu po dno. Ukazuje nejhorší situaci, kterou byste v daném období zažili. Pokles o 50 % znamená, že portfolio dočasně ztratilo polovinu hodnoty – a právě toto číslo prozradí, kolik nervů by držení vyžadovalo.',
    },
    {
      q: 'Jsou výsledky backtestu spolehlivé pro budoucnost?',
      a: 'Ne. Backtest ukazuje minulost: minulé výnosy se nemusí opakovat a trh se v dalších letech může chovat úplně jinak. Je užitečný k pochopení povahy strategie – jak kolísá a jak hluboké propady přináší – nikoli jako předpověď.',
    },
  ];
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  /* Nástroj jako webová aplikace zdarma (1. 1. 2027): AI asistenti nevěděli, že je zdarma a počítá v Kč. Jen fakta ze stránky,
     žádné hodnocení ani počty uživatelů. */
  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Backtest portfolia ETF – ETF průvodce.cz',
    url: 'https://etfpruvodce.cz/backtest',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    inLanguage: 'cs-CZ',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'CZK' },
    description: 'Backtest portfolia z ETF a indexů zdarma a bez registrace, výsledky v korunách (CZK), eurech nebo dolarech.',
    featureList: [
      'Výsledky v korunách (CZK), eurech nebo dolarech', 'Denní data, v korunách od ledna 2000', 'Jednorázový i pravidelný vklad',
      'Vlastní složení portfolia nebo konkrétní ETF', 'Největší pokles, kolísavost a roční zhodnocení', 'Porovnání až tří portfolií', 'Výnos po české inflaci',
    ],
    publisher: { '@id': 'https://etfpruvodce.cz/#organization' },
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Domů', item: 'https://etfpruvodce.cz/' },
      { '@type': 'ListItem', position: 2, name: 'Kalkulačky', item: 'https://etfpruvodce.cz/kalkulacky' },
      { '@type': 'ListItem', position: 3, name: 'Backtest portfolia ETF', item: 'https://etfpruvodce.cz/backtest' },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }} />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex items-center justify-center w-7 h-7 rounded-md bg-teal-700 text-white">
              <TrendingUp className="w-4 h-4" strokeWidth={2.5} />
            </span>
            ETF průvodce.cz
          </Link>
          <MobileMenu />
          <SiteNav />
          <HeaderSearch />
        </div>
      </header>

      <main id="obsah" className="max-w-6xl mx-auto px-4">
        {/* Breadcrumb */}
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-400 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-600">Domů</Link>
          <span>/</span>
          <Link href="/kalkulacky" className="hover:text-slate-600">Kalkulačky</Link>
          <span>/</span>
          <span className="text-slate-600">Backtest portfolia</span>
        </nav>

        {/* ÚVOD – nadpis + jedna věta. Dřív tmavý hero s tlačítkem „Spustit backtest“ a nástroj až
            na druhé obrazovce (revize 18. 10. 2026). Výsledek je teď hned pod nadpisem. */}
        <section data-sekce="backtest-uvod" className="pb-5">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Backtest portfolia ETF zdarma a v korunách</h1>
          <p data-odpoved="backtest" className="mt-1.5 text-sm md:text-base text-slate-600 max-w-3xl leading-relaxed">
            {/* nowrap: závorka se na mobilu odtrhávala od pojmu s ⓘ */}
            Jak by vaše portfolio obstálo v minulosti <span className="whitespace-nowrap">(<InfoTip label="Backtest = historický test strategie na skutečných datech: kolik by vydělala, jak kolísala a jak hluboko klesala.">backtest</InfoTip>)</span> – výnos i propady v korunách, na skutečných datech od roku 2000. Zdarma a bez registrace.
          </p>
        </section>

        {/* NÁSTROJ – výsledek výchozího scénáře a scénářů z odkazů je předpočítaný na serveru */}
        <section id="backtest" className="pb-12 scroll-mt-16">
          <BacktestWidget initialResult={vychozi} predpocty={zOdkazu} />
          {/* Kontrolní údaje předpočtů: denní kontrola (check-fund-data.mjs, kolo5 A) je porovná s živým API. */}
          {kontroly.map((k) => <span key={k} hidden data-kontrola-backtest={k} />)}
        </section>

        {/* UKÁZKA V KORUNÁCH – čitelná i bez spuštění nástroje (vyhledávače a AI nástroj nespouštějí) */}
        {prehled && (
          <section data-sekce="prehled-portfolii" className="pb-10">
            <SectionHead title={`Kolik by dnes bylo ze ${kc(PREHLED_VKLAD)}`} desc={`Pět hotových portfolií na stejném období: jednorázový vklad ${den(prehled[0].od)}, stav k ${den(prehled[0].do)}. Vše v korunách, po poplatcích fondů, před daní a bez poplatků brokera.`} />
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-[13px] sm:text-sm">
                <caption className="sr-only">Backtest pěti portfolií v korunách, vklad {kc(PREHLED_VKLAD)}, {den(prehled[0].od)} až {den(prehled[0].do)}</caption>
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th scope="col" className="px-2.5 md:px-4 py-2.5 text-left font-medium">Portfolio</th>
                    <th scope="col" className="px-1.5 md:px-4 py-2.5 text-right font-medium">Hodnota</th>
                    <th scope="col" className="px-1.5 md:px-4 py-2.5 text-right font-medium">Ročně</th>
                    <th scope="col" className="px-2.5 md:px-4 py-2.5 text-right font-medium"><span className="sm:hidden">Pokles</span><span className="hidden sm:inline">Největší pokles</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {prehled.map((p) => (
                    <tr key={p.nazev} data-kontrola-backtest={p.kontrola}>
                      <th scope="row" className="px-2.5 md:px-4 py-2.5 text-left font-normal">
                        <a href={p.odkaz} className="inline-flex min-h-11 items-center font-medium text-teal-700 hover:underline">{p.nazev}</a>
                        <span className="block text-xs text-slate-500 leading-snug">{p.slozeni}</span>
                      </th>
                      <td className="px-1.5 md:px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{kc(p.hodnota)}</td>
                      <td className="px-1.5 md:px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{pct(p.cagr)}</td>
                      <td className="px-2.5 md:px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{pct(p.pokles)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              Období začíná dnem, od kterého má data fond celého světa. Trhy tehdy klesaly už od podzimu 2007, takže největší pokles je tu menší než při výpočtu z delší historie. Pořadí není žebříček ani doporučení; minulé výnosy nezaručují budoucí.
            </p>
          </section>
        )}

        {/* FAQ (sem se přesunulo i „Jak výsledky správně číst“) */}
        <section data-sekce="faq" className="pb-10">
          <SectionHead title="Časté otázky" />
          <FaqSeznam items={faqs} />
        </section>

        {/* POKRAČUJTE DÁL */}
        <section data-sekce="pokracujte" className="pb-10">
          <SectionHead title="Pokračujte dál" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {([
              ['/kolik-vydelaly-etf', 'Kolik vydělaly akcie v Kč', TrendingUp],
              ['/investicni-kalkulacka', 'Investiční kalkulačka', Calculator],
              ['/kalkulacka', 'Kalkulačka poplatků', Wallet],
              ['/portfolio-strategie', 'Modelová portfolia', Scale],
              ['/dane-z-etf', 'Daně z ETF', Receipt],
              ['/kde-koupit', 'Kde koupit ETF', Landmark],
            ] as [string, string, typeof Wallet][]).map(([href, label, Icon]) => (
              <Link key={href} href={href} className="group flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-teal-300 hover:bg-teal-50/40 transition-all">
                <span className="flex items-center justify-center w-8 h-8 rounded-md bg-slate-100 text-slate-500 group-hover:bg-teal-100 group-hover:text-teal-700 transition-colors shrink-0"><Icon className="w-4 h-4" /></span>
                <span className="font-medium text-slate-800 text-sm leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Autor + zdroje + jediné obecné upozornění (dřív 5 varování na jedné stránce) */}
        <section data-sekce="autor" className="pb-12">
          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 text-slate-500 shrink-0"><User className="w-5 h-5" /></span>
              <div>
                <p className="font-semibold text-slate-900">Tomáš Kostrhoun</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Autor ETF průvodce.cz s více než 12 lety praxe v českém bankovnictví. Nástroj i data stavíme nezávisle, na veřejných historických datech – bez placeného pořadí.{' '}
                  <Link href="/o-nas" className="text-teal-700 hover:underline">O autorovi</Link>
                </p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
              <p className="flex items-start gap-1.5 text-xs text-slate-500"><Database className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Zdroje: denní ceny fondů sledujících dané trhy (zdroj každé složky pod ⓘ), historické referenční kurzy ECB, index spotřebitelských cen ČSÚ (výnos po inflaci).{datumDat ? ` Data k ${datumDat}.` : ''}</p>
              <InvestmentDisclaimer variant="inline" />
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}
