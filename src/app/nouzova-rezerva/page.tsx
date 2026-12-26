import { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import { TrendingUp, ArrowRight, User, CalendarDays, Database, Info, Calculator, ShieldAlert, Wallet, PiggyBank, Landmark, Clock, HelpCircle, BookOpen, ShieldCheck, Crown, Scale, Coins, CheckCircle2, XCircle, Target, ChevronDown } from 'lucide-react';
import { SectionHead } from '@/components/design-preview/CategoryUI';
import NouzovaRezervaWidget from '@/components/design-preview/NouzovaRezervaWidget';
import InfoTip from '@/components/design-preview/InfoTip';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { titulek } from '@/lib/seoTitulek';
import { upravenoDlouze } from '@/lib/redakce';

export const revalidate = 86400;
export const metadata: Metadata = {
  // Self-canonical: na stránku vedou odkazy s parametry (FB, presety, přesměrování) – ty
  // nemají být samostatné URL ve vyhledávači (deep dive 17. 10. 2026).
  alternates: { canonical: '/nouzova-rezerva' },
  title: titulek('Kalkulačka nouzové rezervy: kolik si naspořit a za jak dlouho'),
  description:
    'Spočítejte si v korunách optimální velikost nouzové rezervy podle své situace – kolik vám chybí dospořit a za jak dlouho při vašem tempu spoření.',
};

export default async function NouzovaRezervaPreview() {
  const upraveno = upravenoDlouze('/nouzova-rezerva'); // datum úpravy TEXTU (redakce.ts), ne den dat fondů

  /* ---------- FAQ + JSON-LD ---------- */
  const faqs = [
    {
      q: 'Kolik měsíců výdajů má nouzová rezerva pokrýt?',
      // Sjednoceno s kalkulačkou (audit nástrojů 22. 10. 2026, V12): pravidlo REZERVA_PRAVIDLO v NouzovaRezervaWidget.tsx.
      a: 'Závisí na vaší situaci. Kalkulačka výše počítá podle našeho redakčního pravidla: zaměstnanec 3 měsíce výdajů, OSVČ a práce na dohody 6 měsíců. Za každý rizikový faktor přidá měsíc (středně stabilní práce, nestabilní práce dva, smlouva na dobu určitou, pravidelné splátky, jediný příjem ve větší domácnosti, věk 50+, základní vzdělání), u zaměstnance nejvýš na 6 měsíců, u OSVČ nejvýš na 12. Domácnost se dvěma a více osobami a pravidelnými splátkami má rezervu nejméně na 6 měsíců. Jde o rozumný odhad, ne výsledek studie.',
    },
    {
      q: 'Z jakých výdajů se rezerva počítá?',
      a: 'Počítají se pouze nezbytné měsíční výdaje – bydlení, jídlo, doprava, pojištění, splátky a léky. Zbytné položky jako dovolená, restaurace nebo spoření do rezervy nezapočítávejte. Smyslem je, aby vám rezerva pokryla nutný provoz domácnosti, když vypadne příjem.',
    },
    {
      q: 'Kde nouzovou rezervu držet?',
      a: 'Rezerva musí být kdykoli po ruce, takže patří na spořicí účet v korunách s okamžitou dostupností, případně z části na krátkodobý termínovaný vklad. Nepatří do akcií, ETF ani kryptoměn – ty mohou klesnout právě ve chvíli, kdy peníze potřebujete. Rezerva není investice, ale pojistka likvidity.',
    },
    {
      q: 'Mám nejdřív spořit na rezervu, nebo investovat?',
      a: 'Nejdřív rezerva. Bez ní byste museli v krizi prodávat investice za nevýhodnou cenu. Doporučený postup: nejprve menší základ (rezerva na 1 měsíc), pak dobudování plné rezervy a teprve potom pravidelné investování do ETF. Rezerva je vlastně pojistka vašich budoucích investic.',
    },
    {
      q: 'Jak často velikost rezervy přehodnotit?',
      a: 'Ideálně jednou ročně a vždy při větší životní změně – narození dítěte, koupi nemovitosti, změně zaměstnání, nemoci nebo výrazné změně výdajů. Rezerva má odpovídat vaší aktuální situaci, ne té, jakou jste měli před lety.',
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
      { '@type': 'ListItem', position: 3, name: 'Kalkulačka nouzové rezervy', item: 'https://etfpruvodce.cz/nouzova-rezerva' },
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
          <span className="text-slate-600">Kalkulačka nouzové rezervy</span>
        </nav>

        {/* HERO */}
        <section className="pb-7">
          <div className="rounded-2xl bg-slate-900 text-white px-6 py-7 md:px-9 md:py-8">
            <div className="md:flex md:items-center md:justify-between gap-8">
              <div className="max-w-xl">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight">Kalkulačka nouzové rezervy</h1>
                <p className="mt-2 text-slate-300 text-sm md:text-base leading-relaxed">
                  Spočítejte si, jak velkou{' '}
                  <InfoTip label="Peníze stranou na nečekané výpadky příjmu nebo velké výdaje (ztráta práce, nemoc, oprava). Drží se likvidně, ne v investicích.">nouzovou rezervu</InfoTip>
                  {' '}potřebujete, kolik vám chybí dospořit a za jak dlouho ji při svém tempu spoření vybudujete – vše v korunách.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5"><User className="w-3.5 h-3.5" />
                    <Link href="/o-nas" className="text-slate-200 hover:text-white">Tomáš Kostrhoun</Link>
                  </span>
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> Aktualizováno {upraveno}</span>
                  <span className="inline-flex items-center gap-1.5"><Coins className="w-3.5 h-3.5" /> Výpočet v korunách</span>
                </div>
                {/* 3.2: na mobilu bez tlačítek – kalkulačka je hned pod úvodem */}
                <div className="mt-5 hidden md:flex flex-wrap gap-2.5">
                  <Link href="#kalkulacka" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">Spustit kalkulačku</Link>
                  <Link href="/kalkulacky" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/10">Další kalkulačky</Link>
                </div>
              </div>

              {/* Mini-vysvětlení tří doporučených velikostí */}
              <div className="mt-6 md:mt-0 md:w-72 shrink-0 grid grid-cols-3 md:grid-cols-1 gap-2.5">
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 md:px-4 py-3">
                  <p className="text-xs text-slate-400">Zaměstnanec</p>
                  <p className="text-base sm:text-lg font-bold tabular-nums">3–6 měsíců</p>
                  <p className="text-xs text-slate-400">podle rizik</p>
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 md:px-4 py-3">
                  <p className="text-xs text-slate-400">Rodina se splátkami</p>
                  <p className="text-base sm:text-lg font-bold tabular-nums">aspoň 6 měsíců</p>
                  <p className="text-xs text-slate-400">vyšší závazky</p>
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 md:px-4 py-3">
                  <p className="text-xs text-slate-400">OSVČ, dohody</p>
                  <p className="text-base sm:text-lg font-bold tabular-nums text-emerald-400">6–12 měsíců</p>
                  <p className="text-xs text-slate-400">vyšší rezerva</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* KALKULAČKA */}
        <section id="kalkulacka" className="pb-10 scroll-mt-16">
          <SectionHead title="Spočítejte si svou rezervu" desc="Zadejte své výdaje a situaci. Výsledek ukáže cílovou částku, kolik vám chybí a za jak dlouho ji naspoříte." />
          <NouzovaRezervaWidget />
        </section>

        {/* PROČ REZERVA – edukace POD kalkulačkou (3.2, 11. 11. 2026: dřív nad ní – výsledek byl na mobilu ~2 000 px dolů) */}
        <section className="pb-10">
          <SectionHead title="Proč mít nouzovou rezervu" desc="Krátké vysvětlení k výpočtu výše." />
          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            <p className="text-sm text-slate-600 leading-relaxed">
              Nouzová rezerva je <strong className="text-slate-900">polštář pro nečekané výpadky</strong> – ztrátu zaměstnání,
              nemoc nebo velkou opravu. Díky ní nemusíte sahat na dluh ani prodávat investice ve špatnou chvíli.
            </p>
            <div className="mt-3 rounded-lg bg-teal-50 border border-teal-200 px-4 py-3 text-sm text-teal-900 flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Rezerva je <strong>pojistka likvidity</strong> – ne investice. Cílem je dostupnost, ne výnos.</span>
            </div>
            <ul className="mt-5 grid sm:grid-cols-3 gap-3">
              {([
                [ShieldAlert, 'Tlumí výpadek příjmu', 'Pokryje nutné výdaje, když přijdete o práci nebo onemocníte.'],
                [Wallet, 'Brání zadlužení', 'Nemusíte řešit nečekané výdaje drahou půjčkou nebo kreditkou.'],
                [TrendingUp, 'Chrání investice', 'V krizi nemusíte prodávat ETF se ztrátou kvůli hotovosti.'],
              ] as [typeof ShieldAlert, string, string][]).map(([Icon, t, d]) => (
                <li key={t} className="rounded-lg bg-slate-50 p-3">
                  <span className="flex items-center gap-2 font-medium text-slate-900 text-sm"><Icon className="w-4 h-4 text-teal-700 shrink-0" /> {t}</span>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* JAK SE VELIKOST POČÍTÁ – edukace vetkaná */}
        <section className="pb-10">
          <SectionHead title="Jak kalkulačka velikost počítá" desc="Žádná magie – naše jednoduché redakční pravidlo, ne výsledek studie." />
          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            {/* Sjednoceno s widgetem a FAQ (audit nástrojů 22. 10. 2026, V12/S26): REZERVA_PRAVIDLO v NouzovaRezervaWidget.tsx. */}
            <p className="text-sm text-slate-600 leading-relaxed">
              Základ určuje <strong className="text-slate-900">typ příjmu</strong>: zaměstnanec 3 měsíce výdajů, OSVČ a práce
              na dohody 6 měsíců. Za každý rizikový faktor přidáme měsíc – středně stabilní práce (nestabilní dva), smlouva na
              dobu určitou, pravidelné splátky, jediný příjem v domácnosti se 3 a více osobami, věk 50+ a základní vzdělání.
              Zaměstnanec má nejvýš 6 měsíců, OSVČ nejvýš 12; domácnost se dvěma a více osobami a pravidelnými splátkami
              nejméně 6 měsíců.
            </p>

          </div>
        </section>

        {/* KDE DRŽET REZERVU */}
        <section className="pb-10">
          <SectionHead title="Kde nouzovou rezervu držet" desc="Rezerva musí být kdykoli po ruce – proto patří jen na likvidní a bezpečná místa." />
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-emerald-200 bg-white p-5">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900 mb-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Vhodná místa
              </h3>
              <ul className="space-y-3 text-sm">
                {([
                  ['Spořicí účet v korunách', 'Okamžitá dostupnost, pojištěno do 100 000 €, bez měnového rizika. Hlavní pilíř rezervy.'],
                  ['Krátkodobý termínovaný vklad', 'Splatnost 3–6 měsíců, mírně vyšší úrok, garance. Vhodný pro menší část rezervy.'],
                ] as [string, string][]).map(([t, d]) => (
                  <li key={t}>
                    <p className="font-medium text-slate-900">{t}</p>
                    <p className="text-slate-500 leading-relaxed">{d}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-red-200 bg-white p-5">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900 mb-3">
                <XCircle className="w-4 h-4 text-red-600 shrink-0" /> Nevhodná místa
              </h3>
              <ul className="space-y-3 text-sm">
                {([
                  ['Akciové ETF a akcie', 'Vysoká kolísavost – hodnota může spadnout právě ve chvíli, kdy peníze potřebujete.'],
                  ['Kryptoměny', 'Extrémní kolísavost a regulatorní rizika. Pro rezervu nepoužitelné.'],
                  ['Dlouhodobé dluhopisy', 'Citlivé na pohyb úrokových sazeb, hodnota může kolísat.'],
                ] as [string, string][]).map(([t, d]) => (
                  <li key={t}>
                    <p className="font-medium text-slate-900">{t}</p>
                    <p className="text-slate-500 leading-relaxed">{d}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-3">
            <Link href="/pruvodce" className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-medium text-sm">
              Až budete mít rezervu, podívejte se na ETF <ArrowRight className="w-4 h-4" />
            </Link>
          </p>
          {/* SEO audit kola 7: rezerva se počítá z čistých výdajů/příjmu → kalkulačka čisté mzdy (měla 2 příchozí odkazy). */}
          <p className="mt-2 text-sm text-slate-600">
            Nevíte přesně, kolik vám z hrubé mzdy zbude? Spočítá to{' '}
            <Link href="/cisty-plat" className="font-medium text-teal-700 hover:underline">kalkulačka čisté mzdy</Link>.
          </p>
        </section>

        {/* FAQ */}
        <section className="pb-10">
          <SectionHead title="Časté dotazy" />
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

        {/* TRUST PRUH */}
        <section className="pb-10">
          <div className="grid sm:grid-cols-3 gap-4">
            {([
              [ShieldCheck, 'Nezávislý průvodce', 'Bez placeného pořadí a reklamních doporučení.'],
              [Crown, '12+ let v českém bankovnictví', 'Obsah od jmenného autora, ne anonymně.'],
              [Calculator, 'Průhledný výpočet', 'Metodika i předpoklady jsou popsané přímo na stránce.'],
            ] as [typeof ShieldCheck, string, string][]).map(([Icon, t, d]) => (
              <div key={t} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-700 shrink-0"><Icon className="w-5 h-5" /></span>
                <span><span className="block font-semibold text-sm text-slate-900">{t}</span><span className="block text-xs text-slate-500 mt-0.5 leading-relaxed">{d}</span></span>
              </div>
            ))}
          </div>
        </section>

        {/* POKRAČUJTE DÁL */}
        <section className="pb-10">
          <SectionHead title="Pokračujte dál" />
          {/* Návaznost kalkulaček: rezerva → kolik zbývá z výplaty → kolik investovat (test 22. 10. 2026). */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2.5">
            {([
              ['/cisty-plat', 'Kolik vám zbývá?', 'Spočítejte si čistou mzdu a z ní, kolik můžete měsíčně odkládat.', Wallet],
              ['/kolik-investovat-mesicne', 'Kolik investovat měsíčně', 'Až máte rezervu, zbytek můžete pravidelně investovat.', Coins],
            ] as [string, string, string, typeof Wallet][]).map(([href, label, desc, Icon]) => (
              <Link key={href} href={href} className="group flex items-start gap-3 rounded-lg border border-teal-200 bg-teal-50/40 px-4 py-3 hover:border-teal-400 transition-all">
                <span className="flex items-center justify-center w-9 h-9 rounded-md bg-teal-100 text-teal-700 shrink-0"><Icon className="w-4 h-4" /></span>
                <span>
                  <span className="flex items-center gap-1 font-semibold text-slate-900 text-sm">{label} <ArrowRight className="w-3.5 h-3.5 text-teal-700" /></span>
                  <span className="block text-xs text-slate-500 mt-0.5 leading-snug">{desc}</span>
                </span>
              </Link>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {([
              ['/kalkulacky', 'Další kalkulačky', Calculator],
              ['/pruvodce', 'Co jsou ETF', BookOpen],
              ['/srovnani', 'Srovnání ETF', Scale],
              ['/kde-koupit', 'Kde koupit ETF', Landmark],
              ['/zebricky', 'Žebříčky ETF', TrendingUp],
              ['/portfolio-strategie', 'Modelová portfolia', PiggyBank],
            ] as [string, string, typeof Calculator][]).map(([href, label, Icon]) => (
              <Link key={href} href={href} className="group flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-teal-300 hover:bg-teal-50/40 transition-all">
                <span className="flex items-center justify-center w-8 h-8 rounded-md bg-slate-100 text-slate-500 group-hover:bg-teal-100 group-hover:text-teal-700 transition-colors shrink-0"><Icon className="w-4 h-4" /></span>
                <span className="font-medium text-slate-800 text-sm leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* E-E-A-T patička */}
        <section className="pb-6">
          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 text-slate-500 shrink-0"><User className="w-5 h-5" /></span>
              <div>
                <p className="font-semibold text-slate-900">Tomáš Kostrhoun</p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Autor ETF průvodce.cz s více než 12 lety praxe v českém bankovnictví. Kalkulačku stavíme nezávisle a srozumitelně, s otevřenou metodikou – bez placeného pořadí.{' '}
                  <Link href="/o-nas" className="text-teal-700 hover:underline">O autorovi</Link>
                </p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400 space-y-1">
              <p className="flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Předpoklady: zaměstnanec 3–6 měsíců, OSVČ 6–12 měsíců, +1 měsíc za rizikový faktor (redakční pravidlo), pouze nezbytné výdaje. Aktualizováno {upraveno}.</p>
              <p className="flex items-start gap-1.5"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Kalkulačka má vzdělávací charakter a pracuje s modelovými předpoklady – nezohledňuje inflaci, daně ani specifické životní situace. Nepředstavuje investiční ani finanční doporučení.</p>
            </div>
          </div>
        </section>

        {/* DISCLAIMER – na konci obsahu */}
        <section className="pb-12">
          <InvestmentDisclaimer />
        </section>
      </main>

    </div>
  );
}
