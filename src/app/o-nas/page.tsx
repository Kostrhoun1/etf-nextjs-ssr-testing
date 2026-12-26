import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import AboutHeader from '@/components/design-preview/AboutHeader';
import InfoTip from '@/components/design-preview/InfoTip';
import { getETFCountLabel } from '@/lib/etf-data';
import {
  Linkedin, Mail, ArrowRight, History, Landmark, Users, Award,
  Database, Coins, Scale, BookOpen, ShieldCheck, ExternalLink,
} from 'lucide-react';
import { titulek } from '@/lib/seoTitulek';
import { drobeckySchema } from '@/lib/redakce';

export const revalidate = 86400;

// Preview build → noindex. Ostrá /o-nas se MÁ indexovat (autoritní signál):
// na ostré routě se robots přepne na index:true (viz generateCanonicalMetadata).
export async function generateMetadata(): Promise<Metadata> {
  const count = await getETFCountLabel(); // jedno číslo pro celý web („4 900+“)
  return {
  // Self-canonical: na stránku vedou odkazy s parametry (FB, presety, přesměrování) – ty
  // nemají být samostatné URL ve vyhledávači (deep dive 17. 10. 2026).
  alternates: { canonical: '/o-nas' },
    title: titulek('O nás – kdo stojí za ETF průvodce.cz (Tomáš Kostrhoun)'),
    description:
      `Za ETF průvodce.cz stojí Tomáš Kostrhoun – 12+ let v bankovnictví (MONETA Money Bank, Česká spořitelna). Nezávislý srovnávač ${count} ETF s výnosy v korunách.`,
  };
}

// JSON-LD: AboutPage + ProfilePage s hlavní entitou Person (autor). Organization je jednou v layoutu (AuthorSchema,
// @id …/#organization) – dřív tu byl druhý uzel se stejným @id a jiným popisem („Největší srovnávač…“), SEO audit kola 7.
// Jen fakta, která jsou na stránce vidět (role, praxe, LinkedIn).
const PERSON = {
  '@type': 'Person',
  '@id': 'https://etfpruvodce.cz/o-nas#tomas-kostrhoun',
  name: 'Tomáš Kostrhoun',
  jobTitle: 'Zakladatel a autor',
  description:
    'Zakladatel a autor ETF průvodce.cz. 12+ let praxe v českém bankovnictví (MONETA Money Bank, Česká spořitelna).',
  sameAs: [
    'https://www.linkedin.com/in/tomas-kostrhoun-b34a6831',
    'https://x.com/ETFpruvodce',
  ],
  url: 'https://etfpruvodce.cz/o-nas',
  worksFor: { '@type': 'Organization', '@id': 'https://etfpruvodce.cz/#organization', name: 'ETF průvodce.cz' },
  alumniOf: [
    { '@type': 'Organization', name: 'MONETA Money Bank' },
    { '@type': 'Organization', name: 'Česká spořitelna' },
  ],
  knowsAbout: ['ETF', 'investování', 'osobní finance', 'pasivní investování', 'finanční trhy'],
};

const STRANKA = {
  '@context': 'https://schema.org',
  '@type': ['AboutPage', 'ProfilePage'],
  '@id': 'https://etfpruvodce.cz/o-nas#stranka',
  url: 'https://etfpruvodce.cz/o-nas',
  name: 'Kdo stojí za ETF průvodce.cz',
  inLanguage: 'cs-CZ',
  isPartOf: { '@id': 'https://etfpruvodce.cz/#website' },
  about: { '@id': 'https://etfpruvodce.cz/#organization' },
  mainEntity: PERSON,
};

const EXPERTISE = [
  { icon: History, value: '12+ let', label: 'v bankovnictví', desc: 'Řízení byznysu, produktů a rizika v retailovém bankovnictví.' },
  { icon: Landmark, value: '150+ mld Kč', label: 'spravované portfolio', desc: 'Hodnota portfolia, které jsem v bankovnictví řídil.' },
  { icon: Users, value: '30+ lidí', label: 'vedení týmu', desc: 'Přímé vedení obchodního a produktového týmu.' },
  { icon: Award, value: 'První v ČR', label: 'online hypotéka', desc: 'Uvedení první plně online hypotéky na český trh.' },
];

const METODIKA = [
  {
    icon: Database,
    title: 'Data z tisíců fondů',
    desc: 'Žebříčky a srovnání čerpají z databáze tisíců evropských UCITS ETF, kterou denně aktualizujeme.',
  },
  {
    icon: Coins,
    title: 'Výnosy přepočtené do korun',
    desc: 'Vlastní výpočet pro českého investora – vidíte reálný výnos v Kč, ne jen v měně fondu.',
  },
  {
    icon: Scale,
    title: 'Nezávislé pořadí',
    desc: (
      <>
        Fondy řadíme podle reálných parametrů – <InfoTip label="Total Expense Ratio – roční poplatek za správu fondu, strhává se automaticky z hodnoty.">TER</InfoTip>, výnosů a velikosti, nikdy ne podle provize.
      </>
    ),
  },
  {
    icon: BookOpen,
    title: 'Vzdělávací charakter',
    desc: 'Web informuje a vzdělává. Nedáváme investiční doporučení ani neříkáme, co konkrétně kupovat.',
  },
];

export default async function AboutPage() {
  const countLabel = await getETFCountLabel(); // jedno číslo pro celý web („4 900+“)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRANKA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(drobeckySchema([['O nás', '/o-nas']])) }} />

      <AboutHeader />

      <main id="obsah" className="max-w-4xl mx-auto px-4">
        {/* Breadcrumb */}
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-400 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-600">Domů</Link>
          <span>/</span>
          <span className="text-slate-600">O nás</span>
        </nav>

        {/* HERO – kdo za webem stojí */}
        <section className="pb-8">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
            Kdo stojí za ETF průvodce.cz
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-2xl">
            ETF průvodce.cz je nezávislý srovnávač ETF pro české investory. Nestojí za ním anonymní
            redakce, ale konkrétní člověk s více než 12 lety praxe v českém bankovnictví.
          </p>

          {/* Karta autora */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <span className="flex items-center justify-center w-20 h-20 shrink-0 rounded-full bg-teal-50 text-teal-700 text-2xl font-bold tracking-tight">
                TK
              </span>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-slate-900">Tomáš Kostrhoun</h2>
                <p className="text-sm font-medium text-teal-700">Zakladatel a autor</p>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                  12+ let v bankovnictví – MONETA Money Bank a Česká spořitelna.
                </p>
                <a
                  href="https://www.linkedin.com/in/tomas-kostrhoun-b34a6831"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors"
                >
                  <Linkedin className="w-4 h-4" /> LinkedIn
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* BIO – zkrácené, skenovatelné */}
        <section className="pb-10">
          <h2 className="text-2xl font-bold tracking-tight mb-4">Pár slov ode mě</h2>
          <div className="space-y-4 text-base text-slate-600 leading-relaxed max-w-2xl">
            <p>
              Přes 12 let jsem se pohyboval v českém bankovnictví – mimo jiné v MONETA Money Bank
              a České spořitelně. Vedl jsem týmy, řídil portfolio v hodnotě přes 150 miliard korun
              a pomáhal uvést na trh první plně online hypotéku v Česku.
            </p>
            <p>
              Při té práci jsem znovu a znovu narážel na jedno: nízkou finanční gramotnost. Lidé často
              nevěděli, jak investiční produkty porovnat podle nákladů, a jednoduchá a levná řešení
              znali málo. ETF přitom dělají investování dostupné každému –
              nízké náklady, široká diverzifikace, transparentnost.
            </p>
            <p>
              ETF průvodce.cz jsem založil proto, aby měl český investor nezávislý zdroj postavený na
              datech, ne na provizích. Vše počítám z reálných čísel a hlavně z pohledu člověka, který
              investuje v korunách.
            </p>
          </div>
        </section>

        {/* EXPERTÍZA – ikonové proof karty */}
        <section className="pb-10">
          <h2 className="text-2xl font-bold tracking-tight mb-1">Z čeho ta zkušenost vychází</h2>
          <p className="text-sm text-slate-500 mb-5">Konkrétní, ověřitelná čísla z mé kariéry ve financích.</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {EXPERTISE.map((e) => (
              <div key={e.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-700 mb-3">
                  <e.icon className="w-5 h-5" />
                </span>
                <span className="block text-lg font-bold text-slate-900 tabular-nums leading-tight">{e.value}</span>
                <span className="block text-sm font-medium text-slate-700">{e.label}</span>
                <span className="block text-xs text-slate-500 mt-1.5 leading-snug">{e.desc}</span>
              </div>
            ))}
          </div>
        </section>

        {/* JAK TVOŘÍME OBSAH / METODIKA (kotva #metodika – odkaz „Odkud čísla bereme“ z homepage) */}
        <section id="metodika" className="pb-10 scroll-mt-20">
          <h2 className="text-2xl font-bold tracking-tight mb-1">Jak tvoříme obsah</h2>
          <p className="text-sm text-slate-500 mb-5">Odkud bereme data a podle čeho řadíme fondy.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {METODIKA.map((m, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3">
                <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-teal-50 text-teal-700">
                  <m.icon className="w-5 h-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {m.icon === Database ? `Data z ${countLabel} fondů` : m.title}
                  </span>
                  <span className="block text-sm text-slate-500 mt-0.5 leading-relaxed">{m.desc}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/metodika" className="inline-flex items-center gap-1.5 text-teal-700 font-medium hover:text-teal-800">
              Podrobná metodika a zdroje dat <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/pruvodce" className="inline-flex items-center gap-1.5 text-teal-700 font-medium hover:text-teal-800">
              Jak fungují ETF <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/srovnani" className="inline-flex items-center gap-1.5 text-teal-700 font-medium hover:text-teal-800">
              Srovnat fondy podle dat <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* NEZÁVISLOST / NEKOMERČNÍ */}
        <section className="pb-10">
          <h2 className="text-2xl font-bold tracking-tight mb-5">Nezávislý a nekomerční</h2>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-emerald-100 text-emerald-700">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div className="text-base text-slate-700 leading-relaxed space-y-3">
                <p className="text-slate-900 font-medium">
                  Web je pro vás zdarma a čistě vzdělávací. Nebereme žádné provize od brokerů ani reklamu –
                  na rozdíl od většiny podobných webů, které z affiliate provizí žijí.
                </p>
                <p>
                  Díky tomu vás nemáme důvod tlačit ke konkrétnímu produktu. Fondy řadíme podle reálných
                  parametrů – poplatků, výnosů a velikosti. Brokery nebodujeme ani z nich nesestavujeme pořadí: ve srovnání
                  jsou abecedně se stejnými údaji z veřejných ceníků a kalkulačka je seřadí jen podle nákladů
                  pro částku, kterou zadáte. Cílem je, abyste se rozhodli dobře pro sebe, ne pro nás.
                </p>
                <Link href="/kde-koupit" className="inline-flex items-center gap-1.5 text-teal-700 font-medium hover:text-teal-800">
                  Srovnání brokerů pro české investory <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* KONTAKT */}
        <section className="pb-10">
          <h2 className="text-2xl font-bold tracking-tight mb-5">Kontakt</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <a
              href="mailto:info@etfpruvodce.cz"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
            >
              <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-slate-100 text-slate-600">
                <Mail className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">E-mail</span>
                <span className="block text-xs text-slate-500 truncate">info@etfpruvodce.cz</span>
              </span>
            </a>
            <a
              href="https://x.com/ETFpruvodce"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
            >
              <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-slate-100 text-slate-600">
                <ExternalLink className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">X (Twitter)</span>
                <span className="block text-xs text-slate-500 truncate">@ETFpruvodce</span>
              </span>
            </a>
            <a
              href="https://www.linkedin.com/in/tomas-kostrhoun-b34a6831"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
            >
              <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-slate-100 text-slate-600">
                <Linkedin className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">LinkedIn</span>
                <span className="block text-xs text-slate-500 truncate">Tomáš Kostrhoun</span>
              </span>
            </a>
          </div>
        </section>

        {/* DISCLAIMER – na konec obsahu (YMYL) */}
        <section className="pb-10">
          <aside
            role="note"
            aria-label="Upozornění na investiční riziko"
            className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 leading-relaxed"
          >
            <span className="font-semibold">Upozornění:</span> Obsah na ETF průvodce.cz má pouze
            vzdělávací a informativní charakter a <strong>nepředstavuje investiční doporučení</strong>{' '}
            ani nabídku k nákupu či prodeji cenných papírů. Minulá výkonnost není zárukou budoucích
            výnosů a hodnota investice může kolísat. Před investováním zvažte své cíle a rizikový
            profil, případně se poraďte s licencovaným poradcem.
          </aside>
        </section>
      </main>

      {/* Patička (vzor homepage) */}
    </div>
  );
}
