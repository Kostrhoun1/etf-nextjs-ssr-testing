import { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ogImage } from '@/lib/ogImage';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import { TrendingUp, ArrowRight, User, Database, Info, Calculator, Wallet, Coins, Landmark, Scale, ShieldCheck, HelpCircle, Globe, RefreshCw, ArrowLeftRight, CheckCircle2, BookOpen, AlertTriangle, ChevronDown } from 'lucide-react';
import { SectionHead } from '@/components/design-preview/CategoryUI';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { titulek } from '@/lib/seoTitulek';
import VideoFasada from '@/components/VideoFasada';
import VideoOdkaz from '@/components/VideoOdkaz';
import { VIDEA, jeZverejneno, proClanek } from '@/lib/videa';
import { upravenoDlouze, clanekSchema, ogObrazek } from '@/lib/redakce';
import SouvisejiciZebricky from '@/components/design-preview/SouvisejiciZebricky';
import ResponzivniTabulka, { bunky } from '@/components/design-preview/ResponzivniTabulka';

// 6 h (ne 24 h): díl 5 videa se na stránce objeví sám po 21. 12. 2026 7:00 bez nasazení (src/lib/videa.ts okamzikZverejneni).
export const revalidate = 21600;
export const metadata: Metadata = {
  title: titulek('Měnové riziko u ETF: potřebujete zajištěný (hedged) fond?'),
  description:
    'Fond v dolarech či eurech, život v korunách: kde měnové riziko opravdu vzniká (a kde ne), rozdíl mezi zajištěným a nezajištěným ETF a kdy má zajištění smysl.',
  alternates: { canonical: '/menove-riziko-etf' },
  openGraph: {
    title: 'Měnové riziko u ETF: potřebujete zajištěný (hedged) fond?',
    description:
      'Kde měnové riziko opravdu vzniká, rozdíl hedged vs unhedged a kdy má zajištění pro českého investora smysl. Vzdělávací a nezávislé.',
    url: 'https://etfpruvodce.cz/menove-riziko-etf',
    images: [ogImage({ title: 'Měnové riziko u ETF: potřebujete zajištěný (hedged) fond?', eyebrow: 'Měnové riziko' })],
    type: 'article',
  },
};

export default async function MenoveRizikoEtf() {
  const upraveno = upravenoDlouze('/menove-riziko-etf'); // datum úpravy TEXTU (redakce.ts), ne den dat fondů

  const faqs = [
    {
      q: 'Když koupím ETF v dolarech, nesu dolarové riziko?',
      a: 'Ne nutně. Měna, ve které se ETF obchoduje (USD, EUR), není totéž co měnové riziko. Rozhoduje, v jakých měnách jsou aktiva uvnitř fondu. Celosvětový akciový ETF drží firmy v desítkách měn – ať už koupíte jeho dolarovou, nebo eurovou třídu, vaše měnová expozice je stejná. Liší se jen měna, ve které nakupujete.',
    },
    {
      q: 'Jaký je rozdíl mezi zajištěným (hedged) a nezajištěným (unhedged) ETF?',
      a: 'Nezajištěný (unhedged) fond nechává měnové pohyby působit – když koruna oslabí, vaše zahraniční investice v korunách posílí, a naopak. Zajištěný (hedged) fond aktivně odstiňuje pohyb měny vůči zvolené bázi (nejčastěji EUR nebo USD), takže výnos víc kopíruje samotná aktiva. Zajištění má cenu danou rozdílem úrokových sazeb: podle něj výnos snižuje, nebo zvyšuje. Zajištění dolaru do korun k 10. 12. 2026 stálo zhruba 0,65 % ročně, zajištění eura do korun naopak vynášelo zhruba 0,90 % ročně (forwardové body ČNB).',
    },
    {
      q: 'Potřebuje český investor zajištěný ETF?',
      a: 'U dlouhodobého akciového portfolia se zajištění obvykle nepoužívá, ale ne proto, že by se měna „vyrušila“ – kurz může výnos v korunách ovlivnit i za deset let (S&P 500 za 10 let do 21. 10. 2026: 15,5 % ročně v dolarech, 13,9 % v korunách). Zajištění dolaru ale při ceně k 10. 12. 2026 ubírá ve fondu zhruba 0,95 % ročně (0,65 % trh podle forwardových bodů ČNB + asi 0,3 p. b. vyšší poplatek a další náklady) a v krizích vypíná „dolarový polštář“ – nezajištěné akcie v korunách tehdy často padaly méně. Navíc drtivá většina zajištěných ETF se zajišťuje do EUR nebo USD, ne do korun; ETF zajištěná do korun existují až od roku 2026. Zajištění dává větší smysl u dluhopisů, u krátkého investičního horizontu a dnes u eura, kde zajištění do korun vynáší.',
    },
    {
      q: 'Zajistí mě EUR hedged ETF proti pohybu koruny?',
      a: 'Ne. „EUR hedged“ znamená zajištění do eura, ne do koruny: dolarové riziko vymění za eurové a jako český investor pořád nesete riziko kurzu EUR/CZK (ten kolísá zhruba o polovinu méně než USD/CZK – 5,5 proti 11,2 % ročně, 1/1993–10/2026, kurzy ČNB). ETF zajištěná přímo do koruny se objevila až v roce 2026: čtyři třídy fondů BlueSphere (světové, americké, evropské a technologické akcie) s poplatkem 0,40–0,50 % ročně, vzniklé 15. 4. a 24. 6. 2026. Podílové fondy s korunovou zajištěnou třídou existují déle. Většina Čechů proto drží nezajištěný globální fond a měnový pohyb bere jako součást hry.',
    },
    {
      q: 'Kolik zajištění stojí?',
      a: 'Cena zajištění se odvíjí hlavně od rozdílu úrokových sazeb mezi měnami a na rozdíl od kurzu ji znáte předem: vyplývá z forwardových bodů, které ČNB denně zveřejňuje z mezibankovního trhu. K 10. 12. 2026 vycházelo zajištění dolaru do korun na −0,65 % ročně (ubírá), zajištění eura do korun na +0,90 % ročně (přidává). Ve fondu se k tomu přidá vyšší poplatek a další náklady, u korunových tříd zhruba 0,3 procentního bodu ročně (měřeno za 5–7 měsíců roku 2026). Cena se ale v čase mění: zajištění dolaru do korun v letech 1993–2000 vynášelo kolem 5–6 % ročně, v letech 2017–2021 stálo zhruba 1 % ročně a v letech 2022–2023 vynášelo asi 2,6 % ročně. Proto je dobré si ji čas od času ověřit.',
    },
    {
      q: 'Jak poznám, jestli je ETF zajištěný?',
      a: 'V názvu bývá „EUR Hedged“, „USD Hedged“ nebo zkratka „H“. V našem srovnávači navíc můžete filtrovat podle měnového zajištění (nezajištěné, EUR/USD/GBP/CHF zajištěné) a zvolený typ si ověřit. V dokumentech fondu se vyplatí ověřit i to, co přesně třída zajišťuje: může zajišťovat jen základní měnu fondu – korunová třída světového fondu BlueSphere zajišťuje jen dolar a jeny, eura či libry v ní dál kolísají (pololetní zpráva fondu k 30. 9. 2026). Jiné zajištěné třídy zajišťují každou měnu zvlášť.',
    },
  ];
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Domů', item: 'https://etfpruvodce.cz/' },
      { '@type': 'ListItem', position: 2, name: 'Měnové riziko u ETF', item: 'https://etfpruvodce.cz/menove-riziko-etf' },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(clanekSchema({ cesta: '/menove-riziko-etf', nadpis: 'Měnové riziko u ETF: potřebujete zajištěný fond?', popis: typeof metadata.description === 'string' ? metadata.description : undefined, obrazek: ogObrazek(metadata) })) }} />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex items-center justify-center w-7 h-7 rounded-md bg-teal-700 text-white"><TrendingUp className="w-4 h-4" strokeWidth={2.5} /></span>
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
          <span className="text-slate-600">Měnové riziko u ETF</span>
        </nav>

        {/* HERO */}
        <section className="pb-7">
          <div className="rounded-2xl bg-slate-900 text-white px-6 py-8 md:px-9 md:py-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-teal-200">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Vzdělávací pilíř
            </span>
            <h1 className="mt-3 text-2xl md:text-4xl font-bold tracking-tight leading-tight max-w-3xl">
              Měnové riziko u ETF: potřebujete zajištěný fond?
            </h1>
            <p className="mt-3 text-slate-300 text-sm md:text-base leading-relaxed max-w-2xl">
              Investujete do fondu v dolarech nebo eurech, ale žijete a utrácíte v korunách. Vysvětlíme, kde měnové
              riziko <strong className="text-white">opravdu vzniká</strong> (a kde ne), rozdíl mezi zajištěným
              a nezajištěným ETF a kdy má hedging pro Čecha smysl.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/kurzovy-dopad" className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors">
                <Calculator className="w-4 h-4" /> Spočítat kurzový dopad
              </Link>
              <Link href="/srovnani" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors">
                <Scale className="w-4 h-4" /> Filtrovat podle zajištění
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Pohled českého investora (Kč)</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Nezávislé a nekomerční</span>
              <span className="inline-flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Aktualizováno {upraveno}</span>
            </div>
          </div>
        </section>

        {/* ÚVOD */}
        <section className="pb-9">
          <div className="max-w-3xl text-[15px] text-slate-600 leading-relaxed space-y-3">
            <p>
              Skoro každý český investor do ETF řeší stejnou obavu: „Kupuju fond v dolarech – co když dolar spadne?“
              Je to logická otázka, ale skrývá <strong className="text-slate-900">jeden velký omyl</strong>, kvůli
              kterému lidé zbytečně platí za zajištění, které nepotřebují.
            </p>
            <p>Začneme tím omylem – ušetří vám to peníze i starosti.</p>
          </div>
        </section>

        {/* 1. KDE VZNIKÁ RIZIKO – mýtus měny fondu */}
        <section className="pb-10">
          <SectionHead title="Mýtus č. 1: „Fond v dolarech = dolarové riziko“" desc="Měna, ve které se ETF obchoduje, není totéž co vaše měnové riziko. To je klíč k celému tématu." />
          <div className="rounded-xl border border-slate-200 bg-white p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex items-center justify-center w-11 h-11 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 shrink-0"><AlertTriangle className="w-5 h-5" /></span>
              <div className="text-[15px] text-slate-600 leading-relaxed space-y-3">
                <p>
                  Celosvětový akciový ETF drží firmy v <strong className="text-slate-900">desítkách měn</strong> –
                  americké v dolarech, japonské v jenech, evropské v eurech. Vaše skutečné měnové riziko je tahle
                  směsice, <strong className="text-slate-900">ne měna, ve které fond nakupujete</strong>.
                </p>
                <p>
                  Praktický důsledek: koupit dolarovou, nebo eurovou třídu <em>téhož</em> fondu je z hlediska měnového
                  rizika <strong className="text-slate-900">úplně jedno</strong>. Liší se jen měna, ve které
                  obchodujete (a případný drobný poplatek za směnu u brokera). Podkladová aktiva – a tím i vaše
                  expozice – zůstávají stejná.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. HEDGED VS UNHEDGED */}
        <section className="pb-10">
          <SectionHead title="Zajištěný (hedged) vs. nezajištěný (unhedged)" desc="Skutečné rozhodnutí není o měně nákupu, ale o tom, jestli fond měnové pohyby aktivně odstiňuje." />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-700 border border-slate-200 mb-3"><Globe className="w-5 h-5" /></span>
              <p className="font-semibold text-slate-900">Nezajištěný (unhedged)</p>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Nechává měnové pohyby působit. Když koruna oslabí, vaše zahraniční investice v korunách posílí – a naopak.
                <strong className="text-slate-800"> Bez dodatečných nákladů</strong>. V krizích dolar často posílil a nezajištěné akcie
                v korunách padaly méně (viz dolarový polštář níže). Standard pro dlouhodobé akciové portfolio.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 mb-3"><ShieldCheck className="w-5 h-5" /></span>
              <p className="font-semibold text-slate-900">Zajištěný (hedged)</p>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Aktivně odstiňuje pohyb měny vůči zvolené bázi (nejčastěji EUR nebo USD, od roku 2026 i Kč), takže výnos víc
                kopíruje samotná aktiva. <strong className="text-slate-800">Má to cenu, kterou znáte předem</strong>: podle
                rozdílu úrokových sazeb výnos snižuje, nebo zvyšuje. U dolaru do korun to k 10. 12. 2026 stálo, u eura vynášelo.
              </p>
            </div>
          </div>
          <div className="mt-3 max-w-3xl text-sm text-slate-600 leading-relaxed space-y-2">
            <p>
              <strong className="text-slate-800">Jak se zajišťuje:</strong> zajištěná třída prodává cizí měnu dopředu
              měnovým forwardem a ten zpravidla každý měsíc obnovuje (na trhu se tomu říká devizový swap). Kurz, za který
              dopředu prodává, je známý už při uzavření – proto i cenu zajištění znáte předem. Zajišťuje se vůči
              <strong className="text-slate-800"> základní měně fondu</strong>: korunová třída světového fondu BlueSphere
              zajišťuje jen dolar, jeny, eura či libry v ní dál kolísají (pololetní zpráva fondu k 30. 9. 2026). Jiné
              zajištěné třídy zajišťují každou měnu zvlášť – co přesně, uvádějí dokumenty fondu.
            </p>
            <p>
              Zajistit se dá i mimo fond: některé investiční platformy nabízejí měnové zajištění jako službu v portfoliu.
              Používají stejné nástroje (forwardy nebo swapy) a část hotovosti drží jako kolaterál. Cena se i tam odvíjí
              od úrokového rozdílu mezi měnami.
            </p>
          </div>
        </section>

        {/* 3. POTŘEBUJE HO ČECH – hlavní odpověď */}
        <section className="pb-10">
          <SectionHead title="Potřebuje ho český investor? Většinou ne" desc="Měna výnos v korunách ovlivňuje i dlouhodobě. Zajištění ji umí odstínit, ale má svou cenu a háčky." />
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              // Kolo 8 (22. 10. 2026): dřív „měna se přes čas vyrovnává … do velké míry vyruší“ – data to nepotvrzují (koruna
              // dlouhodobě posilovala). Čísla: Yahoo SPY adj. close × kurz ČNB, nezávisle ověřeno proti backtestu webu (shoda
              // ×4,231/×3,681 a ×8,143/×7,832): 21. 10. 2016 → 21. 10. 2026 USD 15,52 %/r, CZK 13,92 %/r, kurz 24,820 → 21,593;
              // 20. 10. 2006 → 21. 10. 2026 USD 11,05 %/r, CZK 10,84 %/r, kurz 22,454 → 21,593 Kč/USD.
              [TrendingUp, 'Měna se nevyruší sama', 'S&P 500 za 10 let do 21. 10. 2026 vydělal 15,5 % ročně v dolarech, ale 13,9 % v korunách – dolar mezitím zlevnil z 24,82 na 21,59 Kč. Za 20 let byl rozdíl menší (11,1 proti 10,8 % ročně), protože kurz skončil blízko výchozího.'],
              // Díl 5 videa (10. 12. 2026, reports/video/dil5-overeni-v2.md #9, #13, #16, #22–#24, #27): cena zajištění z forwardových
              // bodů ČNB 10. 12. 2026 (USD/CZK 3M −36,51 / 22,546 × 4 = −0,648 %; EUR/CZK +55,21 / 24,470 × 4 = +0,902 %); náklady
              // korunových tříd ≈ 0,3 p. b. (TER +0,1 + zbytek ≈ 0,2; NAV emitenta 6/2026 → 12/2026); 2022–23 body ø +2,59 %.
              // Dřív tvrzení, že cenu zajištění předem neznáte a vždy ji platíte – vyvráceno (vrácení hlídá scripts/kontrola-menove-riziko.mjs).
              [Coins, 'Zajištění dolaru dnes stojí', <>Cenu zajištění znáte předem z forwardových bodů, které denně zveřejňuje ČNB. K 10. 12. 2026 vycházelo zajištění dolaru do korun na −0,65 % ročně, ve fondu i s vyšším poplatkem a dalšími náklady zhruba −0,95 %. Cena se ale mění s úrokovým rozdílem: v letech 2022–2023 zajištění dolaru naopak vynášelo asi 2,6 % ročně.</>],
              [Landmark, 'Do korun se zajišťuje zřídka', <>Většina zajištěných tříd se zajišťuje do EUR nebo USD – „EUR hedged“ vymění dolarové riziko za eurové, před pohybem koruny nechrání. ETF zajištěná do korun se objevila až v roce 2026: čtyři třídy na{' '}
                <Link href="/etf/IE000YC7FPB6" className="font-medium text-teal-700 hover:underline">světové</Link>,{' '}
                <Link href="/etf/IE000AZ0ORF1" className="font-medium text-teal-700 hover:underline">americké</Link>,{' '}
                <Link href="/etf/IE000K5XQD29" className="font-medium text-teal-700 hover:underline">evropské</Link> a{' '}
                <Link href="/etf/IE000W1W8IY2" className="font-medium text-teal-700 hover:underline">technologické</Link> akcie s poplatkem 0,40–0,50 % ročně. Podílové fondy s korunovou zajištěnou třídou existují déle.</>],
            ] as [typeof TrendingUp, string, ReactNode][]).map(([Icon, t, d]) => (
              <div key={t} className="rounded-lg border border-slate-200 bg-white p-5">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-700 border border-slate-200 mb-3"><Icon className="w-5 h-5" /></span>
                <p className="font-semibold text-slate-900">{t}</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-3xl">
            <Info className="inline w-4 h-4 text-slate-400 mr-1 -mt-0.5" />
            Proto většina dlouhodobých investorů drží <strong className="text-slate-700">nezajištěný</strong> globální
            akciový fond a měnový pohyb bere jako součást hry – s vědomím, že může výnos v korunách na roky snížit i zvýšit.
            Když koruna posiluje, trvá návrat nad vklad déle: S&amp;P 500 koupený v lednu 2000 byl v korunách v minusu
            déle než v dolarech (<Link href="/jak-dlouho-v-minusu" className="font-medium text-teal-700 hover:underline">rozbor Jak dlouho v minusu</Link>).
            Naše výnosy jsou přepočtené do korun, takže reálný dopad kurzu vidíte přímo.
          </p>
        </section>

        {/* 3b. DOLAROVÝ POLŠTÁŘ (díl 5 videa, 10. 12. 2026) – čísla: K. French Developed (s dividendami) × kurzy ČNB, měsíčně;
            nezávisle přepočteno z holých dat v reports/video/dil5-overeni-v1.md #37–#41 a dil5-overeni-v2.md #40–#42. */}
        <section className="pb-10" data-sekce="dolarovy-polstar">
          <SectionHead title="Dolarový polštář: proč nezajištěné akcie v krizích často padaly méně" desc="Když akcie padají, dolar vůči koruně často posílí. Zajištění tenhle polštář vypíná." />
          <div className="max-w-3xl text-[15px] text-slate-600 leading-relaxed space-y-3">
            <p>
              Když trhy padají, investoři často utíkají do dolaru. Dolar posílí, koruna oslabí – a nezajištěné akcie
              v korunách ztratí méně než v dolarech. Kdo zajistí, polštář vypne: zajištěná verze se v krizích chovala
              zhruba jako akcie v dolarech.
            </p>
          </div>
          <ResponzivniTabulka
            className="mt-4 max-w-3xl"
            popis="Propady akcií vyspělých zemí v dolarech a nezajištěně v korunách"
            sloupce={[
              { nazev: 'Období' },
              { nazev: 'Akcie v USD', zarovnani: 'right' },
              { nazev: 'Nezajištěně v Kč', zarovnani: 'right' },
              { nazev: 'V korunách', zarovnani: 'right' },
            ]}
            radky={[
              { key: 'krize', bunky: bunky(<>Finanční krize <span className="text-slate-400 font-normal">(10/2007 → 2/2009)</span></>, '−53,6 %', '−44,7 %', 'o 8,9 bodu méně') },
              { key: 'covid', bunky: bunky(<>Covid <span className="text-slate-400 font-normal">(12/2019 → 3/2020)</span></>, '−21,8 %', '−13,7 %', 'o 8,1 bodu méně') },
              { key: '2022', bunky: bunky(<>Rok 2022 <span className="text-slate-400 font-normal">(12/2021 → 9/2022)</span></>, '−25,5 %', '−14,5 %', 'o 11,0 bodu méně') },
              { key: 'bublina', zvyraznit: true, bunky: bunky(<>Internetová bublina <span className="text-slate-400 font-normal">(3/2000 → 3/2003)</span></>, '−43,4 %', '−55,4 %', 'o 12,0 bodu více') },
            ]}
          />
          <div className="mt-3 max-w-3xl text-[15px] text-slate-600 leading-relaxed space-y-3">
            <p>
              Polštář ale <strong className="text-slate-900">nefunguje vždy</strong>: po splasknutí internetové bubliny koruna
              silně posilovala (dolar zlevnil z 37,25 na 29,32 Kč), takže nezajištěné akcie v korunách ztratily víc než
              v dolarech. Celkově zajištění kolísání skoro nezměnilo: v letech 2/1993–10/2026 kolísaly akcie vyspělých zemí
              v korunách bez zajištění o 14,7 % ročně, se zajištěným dolarem o 15,3 % ročně.
            </p>
          </div>
          <p className="mt-2 max-w-3xl text-xs text-slate-400 leading-relaxed">
            Akcie vyspělých zemí s dividendami (Kenneth R. French Data Library, Developed Markets), měsíční data, kurzy ČNB
            ke konci měsíce. Zajištěná verze = model měsíčně obnovovaného forwardu (forwardové body ČNB, do 5/2001 rozdíl
            úrokových sazeb OECD; náklady 0,3 p. b. ročně), zajištěn jen dolar. Výpočet etfpruvodce.cz, nezávisle přepočteno
            z holých dat 10. 12. 2026.
          </p>
        </section>

        {/* 4. KDY DÁVÁ ZAJIŠTĚNÍ SMYSL */}
        <section className="pb-10">
          <SectionHead title="Kdy zajištění naopak smysl dává" desc="Nejde o to, že hedging je špatný – jen se hodí do jiných situací než k dlouhodobým akciím v dolarech." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              [ShieldCheck, 'Dluhopisové ETF', 'U dluhopisů je vlastní výnos nízký, takže měnové výkyvy ho můžou snadno „přebít“. Zajištění tu má větší opodstatnění.'],
              [RefreshCw, 'Krátký horizont', 'Když peníze budete potřebovat za pár let, nemáte čas nechat měnové pohyby vyrovnat – větší jistota může být cennější.'],
              [Coins, 'Měna s nižšími úroky (dnes euro)', 'Když má cizí měna nižší úroky než koruna, zajištění k výnosu přidává. U eura do korun vycházelo k 10. 12. 2026 na +0,90 % ročně (forwardové body ČNB); po nákladech fondu zhruba 0,3 p. b. by prohrálo, jen kdyby koruna k euru oslabovala rychleji než asi o 0,6 % ročně. Týká se to fondů se základní měnou euro, např. evropských akcií.'],
            ] as [typeof ShieldCheck, string, string][]).map(([Icon, t, d]) => (
              <div key={t} className="rounded-lg border border-slate-200 bg-white p-5">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 mb-3"><Icon className="w-5 h-5" /></span>
                <p className="font-semibold text-slate-900">{t}</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4b. JAK ČTEME DATA (závěr sjednocený s dílem 5 videa, 10. 12. 2026). Bod zvratu: 0,65 + 0,30 = 0,95 %/r, s chybějícím
            polštářem ≈ 1,46 %/r (simulace, dil5-overeni-v2.md #45–#47); USD/CZK 28,557 (31. 1. 1993) → 20,632 (31. 12. 2025) =
            −0,98 %/r (oba kurzy ČNB ověřeny v #48, zde jen aritmetika); kolísání #42–#43; 12měs. úseky > 10 p. b. 39,6 % (#44). */}
        <section className="pb-10" data-sekce="jak-cteme-data" data-cena-zajisteni-k="2026-12-10">
          <SectionHead title="Jak čteme data my" desc="Není to doporučení, jen jak čteme data. Každý máte jiný horizont i jiné výdaje." />
          <div className="rounded-xl border border-slate-200 bg-white p-5 md:p-6">
            <ul className="space-y-3 text-[15px] text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-1 text-teal-700 shrink-0" />
                <span>
                  <strong className="text-slate-900">Akcie na 10 a více let:</strong> při ceně zajištění dolaru k 10. 12. 2026 bychom
                  za něj nepřipláceli. Vyplatilo by se, jen kdyby koruna k dolaru posilovala zhruba o 1–1,5 % ročně (0,95 % cena
                  zajištění ve fondu, s chybějícím polštářem asi 1,5 %). Za celou historii koruny (1/1993 → 12/2025) posilovala
                  k dolaru zhruba o 1 % ročně – to je celý dosavadní průměr, ne rezerva.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-1 text-teal-700 shrink-0" />
                <span>
                  <strong className="text-slate-900">Nanejvýš zajistit část:</strong> napůl zajištěné akcie vyspělých zemí kolísaly
                  o něco méně (13,9 % ročně) než nezajištěné (14,7 %) i plně zajištěné (15,3 %; 2/1993–10/2026).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-1 text-teal-700 shrink-0" />
                <span>
                  <strong className="text-slate-900">Investice v eurech jsou dnes opačný případ:</strong> u dluhopisů eurozóny nebo
                  fondů evropských akcií zajištění do korun při ceně k 10. 12. 2026 nestojí, ale vynáší. Zvážili bychom ho hlavně
                  u dluhopisů v eurech; jak u eura vychází krize, jsme nepočítali.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-1 text-teal-700 shrink-0" />
                <span>
                  <strong className="text-slate-900">Peníze na příštích pár let v korunách:</strong> kurz umí za jediný rok pohnout
                  výsledkem o víc než 10 procentních bodů – u akcií vyspělých zemí se to stalo ve 4 z 10 dvanáctiměsíčních úseků
                  (1993–2026).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-1 text-teal-700 shrink-0" />
                <span>
                  <strong className="text-slate-900">Cenu zajištění čas od času ověřit:</strong> za pár let může být jiná. U dolaru
                  se pohybovala od zisku kolem 5–6 % ročně v 90. letech po náklad zhruba 1 % ročně v letech 2017–2021.
                </span>
              </li>
            </ul>
            <p className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400 leading-relaxed">
              Cena zajištění k 10. 12. 2026: forwardové body ČNB (USD/CZK 3M −36,51 při kurzu 22,546 → −0,65 % ročně; EUR/CZK 3M
              +55,21 při kurzu 24,470 → +0,90 % ročně), náklady fondu zhruba 0,3 p. b. ročně (korunové třídy BlueSphere proti
              nezajištěným třídám téhož fondu, NAV emitenta 5–6/2026 → 12/2026). Hranice 1–1,5 % předpokládá, že cena zajištění
              zůstane jako 10. 12. 2026. Akcie: K. French (Developed Markets, s dividendami), kurzy ČNB; výpočet etfpruvodce.cz.
            </p>
          </div>
        </section>

        {/* 5. NÁSTROJE */}
        <section className="pb-10">
          <SectionHead title="Ověřte si to na číslech" desc="Spočítejte kurzový dopad na vlastní investici a najděte fondy podle typu zajištění." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ['/kurzovy-dopad', 'Kalkulačka kurzového dopadu', 'Jak pohyb kurzu mění výnos v Kč', Calculator],
              ['/srovnani', 'Srovnávač ETF', 'Filtr podle měnového zajištění', Scale],
              ['/svetove-etf-indexy', 'Světové ETF: který index', 'MSCI World vs FTSE All-World', Globe],
              ['/akumulacni-vs-distribucni-etf', 'Akumulační vs. distribuční', 'Který typ výplaty zvolit', RefreshCw],
              ['/dane-z-etf', 'Daně z ETF', 'Časový test, dividendy, DIP', Landmark],
              ['/pruvodce', 'Co jsou ETF', 'Základy pro úplné začátečníky', BookOpen],
            ] as [string, string, string, typeof Wallet][]).map(([href, label, desc, Icon]) => (
              <Link key={href} href={href} className="group flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 hover:border-teal-300 hover:shadow-sm transition-all">
                <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-teal-50 text-teal-700 shrink-0 group-hover:bg-teal-100 transition-colors"><Icon className="w-4 h-4" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 group-hover:text-teal-700">{label}</span>
                  <span className="block text-xs text-slate-500 leading-relaxed">{desc}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-700 shrink-0 ml-auto" />
              </Link>
            ))}
          </div>
        </section>

        {/* 6. FAQ */}
        <section className="pb-10">
          <SectionHead title="Časté otázky o měnovém riziku" />
          <div className="space-y-2">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-lg border border-slate-200 bg-white">
                <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer list-none">
                  <span className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    <HelpCircle className="w-4 h-4 text-teal-700 shrink-0" /> {f.q}
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform shrink-0" aria-hidden="true" />
                </summary>
                <p className="px-4 pb-4 text-sm text-slate-600 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Žebříčky k tématu (SEO audit 6b – prolinkování článků a žebříčků) */}
        <SouvisejiciZebricky nadpis="Žebříčky k tématu" slugy={['nejlepsi-sp500-etf', 'nejlepsi-msci-world-etf', 'nejlepsi-dluhopisove-etf']} />

        {/* Video díl 5 – fasáda: YouTube až po kliknutí. VideoObject má jen stránka videa /videa/<slug>. Díl se ukáže sám
            po datu zveřejnění (ISR, revalidate 6 h; src/lib/videa.ts okamzikZverejneni), bez nasazení. */}
        {jeZverejneno(VIDEA.menoveRizikoZajisteni) && (
          <section className="pb-10" data-sekce="video">
            <SectionHead title="Raději video?" desc="Data od roku 1993: kdy zajištění do korun pomohlo, kdy uškodilo a kolik dnes stojí." />
            <div className="max-w-3xl">
              <VideoFasada video={proClanek(VIDEA.menoveRizikoZajisteni)} />
              <VideoOdkaz video={VIDEA.menoveRizikoZajisteni} />
            </div>
          </section>
        )}

        {/* E-E-A-T patička */}
        <section className="pb-8">
          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 text-slate-500 shrink-0"><User className="w-5 h-5" /></span>
              <div>
                <p className="font-semibold text-slate-900">Tomáš Kostrhoun</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Autor ETF průvodce.cz s více než 12 lety praxe v českém bankovnictví. Obsah tvoříme nezávisle a nekomerčně – bez provizí a placeného pořadí.{' '}
                  <Link href="/o-nas" className="text-teal-700 hover:underline">O autorovi</Link>
                </p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400 space-y-1">
              <p className="flex items-start gap-1.5"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Vzdělávací obsah, není investičním doporučením. Měnový vývoj nelze předvídat. Aktualizováno {upraveno}.</p>
            </div>
          </div>
        </section>

        {/* DISCLAIMER */}
        <section className="pb-12">
          <InvestmentDisclaimer />
        </section>
      </main>

    </div>
  );
}
