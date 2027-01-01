import { ROK_TEXTU } from '@/lib/rokDat';
import { Metadata } from 'next';
import { ogImage } from '@/lib/ogImage';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import { TrendingUp, ArrowRight, User, Database, Info, Calculator, Wallet, Coins, Landmark, Scale, ShieldCheck, HelpCircle, Target, PiggyBank, Clock, LineChart, BookOpen, AlertTriangle, ChevronDown } from 'lucide-react';
import { SectionHead } from '@/components/design-preview/CategoryUI';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { titulek } from '@/lib/seoTitulek';
import { upravenoDlouze, clanekSchema, ogObrazek } from '@/lib/redakce';
import SouvisejiciZebricky from '@/components/design-preview/SouvisejiciZebricky';
import ResponzivniTabulka, { bunky } from '@/components/design-preview/ResponzivniTabulka';

export const revalidate = 86400;
export const metadata: Metadata = {
  title: titulek('Kolik investovat měsíčně, abyste měli milion (nebo rentu)'),
  description:
    'Kolik naspoříte pravidelným měsíčním vkladem do ETF za 10, 20 i 30 let v korunách, kolik měsíčně potřebujete na první milion a kolik na rentu. Srozumitelně.',
  alternates: { canonical: '/kolik-investovat-mesicne' },
  openGraph: {
    title: 'Kolik investovat měsíčně, abyste měli milion (nebo rentu)',
    description:
      'Kolik naspoříte pravidelným vkladem do ETF v korunách – 10/20/30 let, kolik měsíčně na milion, kolik na rentu. Vzdělávací a nezávislé.',
    url: 'https://etfpruvodce.cz/kolik-investovat-mesicne',
    images: [ogImage({ title: 'Kolik investovat měsíčně, abyste měli milion (nebo rentu)', eyebrow: 'Kalkulačka' })],
    type: 'article',
  },
};

/* Budoucí hodnota pravidelného měsíčního vkladu (spořicí anuita). */
// Měsíční sazba EFEKTIVNÍ: (1 + r)^(1/12) − 1, aby „7 % ročně“ bylo opravdu 7 % ročně. Dřív r/12
// = 7,23 % ročně (audit výpočtů 17. 10. 2026; stejně jako investiční kalkulačka).
const mesicni = (annual: number) => Math.pow(1 + annual, 1 / 12) - 1;
const fv = (pmt: number, annual: number, years: number) => {
  const r = mesicni(annual), n = years * 12;
  return pmt * ((Math.pow(1 + r, n) - 1) / r);
};
/* Kolik měsíčně je potřeba na cílovou částku. */
const need = (target: number, annual: number, years: number) => {
  const r = mesicni(annual), n = years * 12;
  return target / ((Math.pow(1 + r, n) - 1) / r);
};

// Modelový PŘEDPOKLAD nominálního výnosu p.a. (zaokrouhlený), ne změřený historický průměr – skutečné výnosy v Kč podle
// období ukazuje /kolik-vydelaly-etf (audit nástrojů 22. 10. 2026, S1). Vklad vždy na KONCI měsíce (S3).
const RATE = 0.07;
/* Pravidlo 4 % = 25× roční výdaje = 300× měsíční. Opatrnější výběr 3,5 % (≈ 28,6× ročních výdajů) – audit 22. 10. 2026 (S2):
   v korunách by u startů 2000–2002 z čistě akciového portfolia 4 % nevydržela a u startu 2000 ani 3,5 % a 3 %
   (/pravidlo-4-procent, data k 22. 10. 2026: S&P 500 3 % došly 9/2017, celý svět 3 % 10/2018). */
const VYBER = 0.04;
const VYBER_OPATRNE = 0.035;
const naRentu = (mesicne: number, vyber: number) => (mesicne * 12) / vyber;
const MONTHLY = [1000, 3000, 5000, 10000];
const HORIZONS = [10, 20, 30];

/* Kč: nad milion „X,XX mil.“, jinak plné číslo. */
const kc = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mil. Kč`
    : `${Math.round(v).toLocaleString('cs-CZ')} Kč`;
const kcRound = (v: number) => `${Math.round(v).toLocaleString('cs-CZ')} Kč`;
const mil = (v: number) => `${(v / 1_000_000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} mil. Kč`;

export default async function KolikInvestovat() {
  const upraveno = upravenoDlouze('/kolik-investovat-mesicne'); // datum úpravy TEXTU (redakce.ts), ne den dat fondů

  const faqs = [
    {
      q: 'Kolik musím investovat měsíčně, abych měl milion?',
      a: `Záleží hlavně na čase. Při modelovém výnosu 7 % ročně stačí na první milion zhruba ${Math.round(need(1_000_000, RATE, 30)).toLocaleString('cs-CZ')} Kč měsíčně, pokud investujete 30 let, ${Math.round(need(1_000_000, RATE, 20)).toLocaleString('cs-CZ')} Kč při 20 letech a ${Math.round(need(1_000_000, RATE, 10)).toLocaleString('cs-CZ')} Kč při 10 letech. Čím dřív začnete, tím míň musíte odkládat – práci za vás udělá složené úročení.`,
    },
    {
      q: 'S jakým výnosem mám počítat u ETF?',
      a: 'Tabulky na této stránce počítají s modelovým předpokladem 7 % ročně nominálně (zaokrouhleně, před inflací) – není to změřený ani zaručený průměr. Skutečný historický výnos v korunách se podle zvoleného období a indexu liší o několik procentních bodů ročně; s daty k dnešku ho ukazuje článek Kolik vydělaly ETF (celý svět od 7/2008, S&P 500 od 1/2000). Trh navíc kolísá a jednotlivé roky mohou být hluboko v mínusu i výrazně v plusu. Proto níže ukazujeme i opatrnější 5 % a optimističtější 9 % a v investiční kalkulačce si zadáte vlastní výnos.',
    },
    {
      q: 'Jsou ta čísla po zdanění a inflaci?',
      a: 'Ne – tabulky ukazují nominální hodnotu před inflací a bez daní. Reálná kupní síla bude nižší (milion za 30 let koupí méně než dnes). Na druhou stranu při držbě ETF déle než 3 roky je zisk z prodeje v Česku za splnění podmínek osvobozen od daně. Investiční kalkulačka pod výsledkem ukáže i přibližnou hodnotu v dnešních cenách (při inflaci 2 % ročně, cíl ČNB).',
    },
    {
      q: 'Je lepší investovat pravidelně, nebo jednorázově?',
      a: 'Pokud máte peníze k dispozici hned, historicky mírně vyhrává jednorázová investice (trh většinu času roste). Pravidelné investování (DCA) je ale pro většinu lidí přirozenější – investujete z výplaty, rozložíte nákupy v čase a nemusíte řešit „správný okamžik“. Nejdůležitější je vůbec začít a vydržet.',
    },
    {
      q: 'Kolik potřebuji naspořit na rentu?',
      a: `Podle pravidla 4 % zhruba 25násobek ročních výdajů (300násobek měsíčních). Renta 20 000 Kč měsíčně tak vyžaduje kolem ${mil(naRentu(20000, VYBER))}, renta 30 000 Kč kolem ${mil(naRentu(30000, VYBER))}. Pravidlo ale pochází z amerických dat v dolarech: v korunách by u startů v letech 2000–2002 z čistě akciového portfolia peníze došly (rozbor v článku Pravidlo 4 % v korunách). Opatrnější výběr 3,5 % ročně znamená zhruba 29násobek ročních výdajů – pro rentu 20 000 Kč kolem ${mil(naRentu(20000, VYBER_OPATRNE))}; ani ten ale u startu v roce 2000 v korunách nevydržel. Detailně to řešíme v průvodci FIRE a ve FIRE kalkulačce.`,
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
      { '@type': 'ListItem', position: 2, name: 'Kolik investovat měsíčně', item: 'https://etfpruvodce.cz/kolik-investovat-mesicne' },
    ],
  };

  const millionMonthly = HORIZONS.map((y) => ({ y, pmt: need(1_000_000, RATE, y) }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(clanekSchema({ cesta: '/kolik-investovat-mesicne', nadpis: 'Kolik investovat měsíčně, abyste měli milion (nebo rentu)?', popis: typeof metadata.description === 'string' ? metadata.description : undefined, obrazek: ogObrazek(metadata) })) }} />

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
          <span className="text-slate-600">Kolik investovat měsíčně</span>
        </nav>

        {/* HERO */}
        <section className="pb-7">
          <div className="rounded-2xl bg-slate-900 text-white px-6 py-8 md:px-9 md:py-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-teal-200">
              <PiggyBank className="w-3.5 h-3.5" /> Vzdělávací pilíř · vše v Kč
            </span>
            <h1 className="mt-3 text-2xl md:text-4xl font-bold tracking-tight leading-tight max-w-3xl">
              Kolik investovat měsíčně, abyste měli milion (nebo rentu)?
            </h1>
            <p className="mt-3 text-slate-300 text-sm md:text-base leading-relaxed max-w-2xl">
              Kolik naspoříte pravidelným vkladem do ETF – <strong className="text-white">v korunách</strong> pro 10, 20 i 30 let.
              Příklad: na první milion stačí <strong className="text-white">~{Math.round(need(1_000_000, RATE, 30)).toLocaleString('cs-CZ')} Kč měsíčně</strong>,
              když investujete 30 let při modelovém výnosu ~7 % ročně (nominálně, před inflací).
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/investicni-kalkulacka" className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors">
                <Calculator className="w-4 h-4" /> Spočítat pro moje číslo
              </Link>
              <Link href="/fire" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors">
                <Target className="w-4 h-4" /> Kolik na rentu (FIRE)
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Výnosy v Kč</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Nezávislé a nekomerční</span>
              <span className="inline-flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Aktualizováno {upraveno}</span>
            </div>
          </div>
        </section>

        {/* ÚVOD */}
        <section className="pb-9">
          <div className="max-w-3xl text-[15px] text-slate-600 leading-relaxed space-y-3">
            <p>
              „Kolik mám investovat?“ je špatně položená otázka. Správně zní: <strong className="text-slate-900">kolik
              chci mít – a za jak dlouho?</strong> Zbytek je aritmetika, kterou za vás odpracuje složené úročení.
            </p>
            <p>
              Počítáme s modelovým předpokladem <strong className="text-slate-900">7 % ročně</strong> (zaokrouhlený nominální
              výnos před inflací – ne změřený ani zaručený průměr) a s pravidelným měsíčním vkladem na konci každého měsíce,
              který reinvestujete. Všechno v korunách. Kolik ETF skutečně vydělaly v různých obdobích, ukazuje{' '}
              <Link href="/kolik-vydelaly-etf" className="text-teal-700 hover:underline">Kolik vydělaly ETF</Link> (celý svět od 7/2008,
              S&amp;P 500 od 1/2000, data k dnešku).
            </p>
          </div>
        </section>

        {/* 1. TABULKA: kolik naspořím */}
        <section className="pb-10">
          <SectionHead title="Kolik naspoříte měsíčním vkladem" desc="Budoucí hodnota pravidelné investice (vklad na konci každého měsíce) při modelových 7 % ročně. Vidíte, jak čas dělá většinu práce – vklad roste lineárně, ale výsledek exponenciálně." />
          {/* Kolo 8: na mobilu byly sloupce „Za 30 let“ a „Vloženo“ mimo obrazovku → sdílená responzivní tabulka (karty). */}
          <ResponzivniTabulka
            popis="Kolik naspoříte měsíčním vkladem (na konci měsíce) při modelových 7 % ročně"
            sloupce={[{ nazev: 'Měsíčně' }, ...HORIZONS.map((y) => ({ nazev: `Za ${y} let` })), { nazev: 'Vloženo (30 let)', nazevKarta: 'Vloženo za 30 let' }]}
            radky={MONTHLY.map((pmt) => ({
              key: String(pmt),
              bunky: bunky(
                <span className="tabular-nums">{pmt.toLocaleString('cs-CZ')} Kč měsíčně</span>,
                ...HORIZONS.map((y) => <span key={y} className="font-medium text-teal-700">{kc(fv(pmt, RATE, y))}</span>),
                <span className="text-slate-500">{kcRound(pmt * 360)}</span>,
              ),
            }))}
          />
          <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-3xl">
            <Info className="inline w-4 h-4 text-slate-400 mr-1 -mt-0.5" />
            Porovnejte „Za 30 let“ a „Vloženo“: kdo 30 let posílá 5 000 Kč měsíčně, vloží 1,8 milionu – ale na účtu má{' '}
            <strong className="text-slate-700">{kc(fv(5000, RATE, 30))}</strong>. Ten rozdíl vydělaly výnosy z výnosů.
          </p>
        </section>

        {/* 2. KOLIK NA MILION */}
        <section className="pb-10">
          <SectionHead title="Kolik měsíčně na první milion" desc="Stejná otázka z druhé strany. A hlavní ponaučení: začít dřív je mnohem silnější než posílat víc." />
          <div className="grid gap-3 sm:grid-cols-3">
            {millionMonthly.map(({ y, pmt }) => (
              <div key={y} className="rounded-lg border border-slate-200 bg-white p-5 text-center">
                <p className="text-xs text-slate-500 uppercase tracking-wide">za {y} let</p>
                <p className="mt-1 text-2xl font-bold text-teal-700 tabular-nums">{Math.round(pmt).toLocaleString('cs-CZ')} Kč</p>
                <p className="text-xs text-slate-400 mt-0.5">měsíčně</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-teal-100 bg-teal-50/50 p-4">
            <Clock className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-700 leading-relaxed">
              Kdo začne v 30 a odkládá <strong>{Math.round(need(1_000_000, RATE, 30)).toLocaleString('cs-CZ')} Kč</strong> měsíčně, má
              v 60 milion. Kdo začne až v 50 a chce ho mít taky v 60, musí posílat{' '}
              <strong>{Math.round(need(1_000_000, RATE, 10)).toLocaleString('cs-CZ')} Kč</strong> – tedy{' '}
              {(need(1_000_000, RATE, 10) / need(1_000_000, RATE, 30)).toLocaleString('cs-CZ', { maximumFractionDigits: 0 })}× víc.
              Nejlevnější palivo k cíli je čas, ne výše vkladu.
            </p>
          </div>
        </section>

        {/* 3. VÝNOS ROZHODUJE */}
        <section className="pb-10">
          <SectionHead title="Kolik změní výnos" desc="Výnos není zaručený. Podívejte se, jak by dopadlo 5 000 Kč měsíčně po 30 letech při různých ročních výnosech." />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0.05, 0.07, 0.09].map((a) => (
              <div key={a} className={`rounded-lg border bg-white p-5 text-center ${a === RATE ? 'border-teal-300 ring-1 ring-teal-100' : 'border-slate-200'}`}>
                <p className="text-xs text-slate-500 uppercase tracking-wide">{(a * 100).toLocaleString('cs-CZ')} % ročně</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{kc(fv(5000, a, 30))}</p>
                <p className="text-xs text-slate-400 mt-0.5">{a === RATE ? 'náš modelový předpoklad' : a < RATE ? 'opatrnější' : 'optimističtější'}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-3xl">
            <Info className="inline w-4 h-4 text-slate-400 mr-1 -mt-0.5" />
            Dva procentní body ročně udělají za 30 let rozdíl v milionech. Proto se u ETF vyplatí hlídat i poplatek (TER) –
            každé procento navíc si ukrojí právě z tohoto výsledku. <Link href="/kalkulacka" className="text-teal-700 hover:underline">Dopad poplatků spočítáte tady</Link>.
          </p>
        </section>

        {/* 4. OD MILIONU K RENTĚ */}
        <section className="pb-10">
          <SectionHead title="Od milionu k rentě" desc="Milion je milník, ne cíl. Kolik potřebujete, aby vás portfolio uživilo – podle pravidla 4 % (25násobek ročních výdajů) a opatrněji při výběru 3,5 %." />
          <ResponzivniTabulka
            popis="Kolik naspořit na měsíční rentu podle pravidla 4 %"
            sloupce={[{ nazev: 'Chci rentu měsíčně' }, { nazev: 'Pravidlo 4 % (300×)', nazevKarta: 'Výběr 4\u00a0%' }, { nazev: 'Opatrněji 3,5 %', nazevKarta: 'Výběr 3,5\u00a0%' }]}
            radky={[15000, 20000, 30000, 40000].map((m) => ({
              key: String(m),
              bunky: bunky(
                <span className="tabular-nums">{m.toLocaleString('cs-CZ')} Kč měsíčně</span>,
                <span className="font-semibold text-teal-700">{kc(naRentu(m, VYBER))}</span>,
                <span className="text-slate-700">{kc(naRentu(m, VYBER_OPATRNE))}</span>,
              ),
            }))}
          />
          <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-3xl" data-vyhrada-4-procenta>
            <AlertTriangle className="inline w-4 h-4 text-slate-400 mr-1 -mt-0.5" />
            Pravidlo 4 % pochází z amerických dat v dolarech a není to záruka. V korunách by u startů v letech 2000–2002
            z čistě akciového portfolia peníze došly a u startu v roce 2000 by nevydržel ani výběr 3,5 % či 3 % – rozbor
            podle roku startu najdete v článku{' '}
            <Link href="/pravidlo-4-procent" className="text-teal-700 hover:underline">Pravidlo 4 % v korunách</Link>. Sloupec
            s výběrem 3,5 % ukazuje, o kolik víc je potřeba naspořit při opatrnějším plánu; ani to není záruka.
          </p>
          <div className="mt-4">
            <Link href="/fire" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800">
              Celý průvodce cestou k rentě: FIRE a finanční nezávislost <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* 5. CO ČÍSLA NEZOHLEDŇUJÍ – poctivé caveaty */}
        <section className="pb-10">
          <SectionHead title="Tři věci, které tabulky nezohledňují" desc="Ať nejsou čekání zbytečně růžová. Poctivě k tomu, co realitu mění." />
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              [AlertTriangle, 'Inflace', 'Milion za 30 let koupí méně než dnes. Reálná (inflací očištěná) hodnota je nižší – investiční kalkulačka ji ukáže v dnešních cenách.'],
              [Scale, 'Kolísání trhu', 'Výnos není lineárních 7 % každý rok. Přijdou i hluboké propady; klíčové je nepanikařit a vydržet.'],
              [Coins, 'Daně', 'Dobrá zpráva: při držbě ETF déle než 3 roky je zisk z prodeje v Česku za splnění podmínek osvobozen.'],
            ] as [typeof AlertTriangle, string, string][]).map(([Icon, t, d]) => (
              <div key={t} className="rounded-lg border border-slate-200 bg-white p-5">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 mb-3"><Icon className="w-5 h-5" /></span>
                <p className="font-semibold text-slate-900">{t}</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-3xl">
            <Info className="inline w-4 h-4 text-slate-400 mr-1 -mt-0.5" />
            Víc o zdanění v průvodci <Link href="/dane-z-etf" className="text-teal-700 hover:underline">Daně z ETF</Link>,
            hodnotu v dnešních cenách (při inflaci 2 % ročně) ukáže <Link href="/investicni-kalkulacka" className="text-teal-700 hover:underline">investiční kalkulačka</Link>.
            Kolik ETF reálně vydělaly v minulosti (v Kč) rozebírá <Link href="/kolik-vydelaly-etf" className="text-teal-700 hover:underline">Kolik vydělaly akcie</Link>.
          </p>
        </section>

        {/* 6. NÁSTROJE */}
        <section className="pb-10">
          <SectionHead title="Spočítejte si to přesně" desc="Zadejte vlastní čísla – tabulky výše jsou modelové." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ['/investicni-kalkulacka', 'Investiční kalkulačka', 'Váš vklad, výnos, horizont – v Kč', Calculator],
              ['/monte-carlo', 'Monte Carlo', 'Pravděpodobnostní scénáře, ne jedno číslo', LineChart],
              ['/backtest', 'Backtest portfolia', 'Jak by strategie prošla historií', Scale],
              ['/fire', 'Průvodce FIRE', 'Kolik potřebujete k rentě', Target],
              ['/svetove-etf-indexy', 'Který světový ETF', 'Do čeho ty peníze vlastně poslat', TrendingUp],
              ['/kalkulacka', 'Kalkulačka poplatků', 'Kolik ukrojí TER za desítky let', Wallet],
              ['/investovani-pro-deti', 'Investování pro děti', 'Kolik naspoříte dítěti do 18 let', PiggyBank],
              // SEO audit kola 7: slabě prolinkované stránky; 12 položek = mřížka 2 i 3 sloupce bez díry.
              ['/cisty-plat', `Čistá mzda ${ROK_TEXTU}`, 'Kolik vám z hrubé mzdy zbude k investování', Coins],
              ['/nouzova-rezerva', 'Nouzová rezerva', 'Kolik mít stranou, než začnete investovat', ShieldCheck],
              ['/dca-vs-jednorazova', 'Pravidelně, nebo najednou?', 'DCA vs. jednorázově: co říkají data', Clock],
              ['/jak-dlouho-v-minusu', 'Jak dlouho v minusu', 'Jak dlouho trvaly propady trhu v korunách', AlertTriangle],
              ['/pravidlo-4-procent', 'Pravidlo 4 %', 'Kolik si z portfolia pak ročně vybírat', BookOpen],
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

        {/* 7. FAQ */}
        <section className="pb-10">
          <SectionHead title="Časté otázky" />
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
        <SouvisejiciZebricky nadpis="Žebříčky k tématu" slugy={['nejlepsi-celosvetove-etf', 'nejlepsi-sp500-etf', 'nejlepsi-akumulacni-etf']} />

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
              <p className="flex items-start gap-1.5"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Výpočty jsou modelové (7 % p.a., před inflací a daněmi) a mají vzdělávací charakter. Nejde o investiční doporučení a skutečné výnosy se liší. Aktualizováno {upraveno}.</p>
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
