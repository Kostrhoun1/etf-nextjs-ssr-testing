import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import {
  TrendingUp, User, Database, Calculator,
  Wallet, Scale, Landmark,
} from 'lucide-react';
import { SectionHead } from '@/components/design-preview/CategoryUI';
import { FaqSeznam } from '@/components/design-preview/brokerUI';
import InfoTip from '@/components/design-preview/InfoTip';
import BacktestWidget from '@/components/design-preview/BacktestWidget';
import { TELO_VYCHOZI, SCENARE_Z_ODKAZU } from '@/lib/backtest/predpocitaneScenare';
import { predpocitejProWidget } from '@/lib/backtest/predpocet';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { ogImage } from '@/lib/ogImage';
import { titulek } from '@/lib/seoTitulek';

export const revalidate = 86400;
export const metadata: Metadata = {
  // Self-canonical: na stránku vedou odkazy s parametry (FB, presety, přesměrování) – ty
  // nemají být samostatné URL ve vyhledávači (deep dive 17. 10. 2026).
  alternates: { canonical: '/backtest' },
  title: titulek('Backtest portfolia ETF: historický test výnosů a poklesů'),
  description:
    'Otestujte své ETF portfolio na reálných datech od roku 2000. Roční zhodnocení, největší pokles a kolísavost – v přepočtu na koruny, včetně grafu vývoje.',
  openGraph: {
    title: 'Backtest portfolia ETF: výnosy a propady v korunách',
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
  const [vychozi, ...zOdkazu] = await Promise.all([
    predpocitejProWidget(TELO_VYCHOZI, dnes),
    ...SCENARE_Z_ODKAZU.map((s) => predpocitejProWidget(s.telo, dnes)),
  ]);
  const spocitane = zOdkazu.filter((x): x is NonNullable<typeof x> => x != null);
  return {
    vychozi: vychozi?.vysledek ?? null,
    // Do widgetu jen klíč a výsledek; kontrolní údaje (pro denní kontrolu) jdou do HTML zvlášť.
    zOdkazu: spocitane.map(({ klic, vysledek }) => ({ klic, vysledek })),
    kontroly: [vychozi, ...spocitane].filter((x): x is NonNullable<typeof x> => x != null).map((x) => x.kontrola),
  };
}

export default async function BacktestPreview() {
  const { vychozi, zOdkazu, kontroly } = await predpocitejScenare();
  const posledniDen = vychozi?.evolution[vychozi.evolution.length - 1]?.date;
  const datumDat = posledniDen
    ? new Date(posledniDen).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : null;

  /* ---------- FAQ + JSON-LD ---------- */
  const faqs = [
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
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Backtest portfolia ETF</h1>
          <p className="mt-1.5 text-sm md:text-base text-slate-600 max-w-3xl leading-relaxed">
            {/* nowrap: závorka se na mobilu odtrhávala od pojmu s ⓘ */}
            Jak by vaše portfolio obstálo v minulosti <span className="whitespace-nowrap">(<InfoTip label="Backtest = historický test strategie na skutečných datech: kolik by vydělala, jak kolísala a jak hluboko klesala.">backtest</InfoTip>)</span> – výnos i propady v korunách, na reálných datech od roku 2000.
          </p>
        </section>

        {/* NÁSTROJ – výsledek výchozího scénáře a scénářů z odkazů je předpočítaný na serveru */}
        <section id="backtest" className="pb-12 scroll-mt-16">
          <BacktestWidget initialResult={vychozi} predpocty={zOdkazu} />
          {/* Kontrolní údaje předpočtů: denní kontrola (check-fund-data.mjs, kolo5 A) je porovná s živým API. */}
          {kontroly.map((k) => <span key={k} hidden data-kontrola-backtest={k} />)}
        </section>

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
              ['/srovnani', 'Srovnání ETF', TrendingUp],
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
