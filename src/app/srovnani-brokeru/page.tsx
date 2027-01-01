import { ROK_TEXTU } from '@/lib/rokDat';
import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import {
  TrendingUp, Landmark, BookOpen, Calculator, BarChart3, ArrowRight,
} from 'lucide-react';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import SrovnaniBrokeruClient from '@/components/design-preview/SrovnaniBrokeruClient';
import { reviewHref } from '@/components/design-preview/brokerReviewHref';
import { RoboKarta, FaqSeznam, AutorBox, doporuceniProfily } from '@/components/design-preview/brokerUI';
import { brokeriAbecedne, roboPoradci, cenikyOverenyIso, cenikyOverenyStr, prikladNakupu } from '@/data/brokerData';
import { getTotalETFCount } from '@/lib/etf-data';
import { clanekSchema } from '@/lib/redakce';
import { nactiKurzCnb, datumKurzu } from '@/lib/kurzCnb';
import { titulek } from '@/lib/seoTitulek';

/* /srovnani-brokeru = DETAILNÍ TABULKA parametrů. Průvodce „kde koupit“ (rozhodnutí + spočítané náklady)
   je na /kde-koupit; doporučení podle profilu je na obou stránkách ZE STEJNÉHO zdroje (brokerUI). */

export const revalidate = 86400;

export const metadata: Metadata = {
  title: titulek(`Srovnání brokerů pro ETF ${ROK_TEXTU} – poplatky, směna, ochrana, daně`),
  description:
    'Srovnání 5 brokerů pro ETF a robo-poradce Portu vedle sebe: poplatek za nákup, směna měny, ochrana hotovosti a cenných papírů, zdanění českých dividend.',
  alternates: { canonical: '/srovnani-brokeru' },
};

/* Brokeři ABECEDNĚ, robo-poradce zvlášť na konci. Skóre /100 zrušeno rozhodnutím majitele 19. 10. 2026 (působilo jako
   doporučení) – ZAMERNA-ROZHODNUTI.md. */
const ordered = [...brokeriAbecedne, ...roboPoradci];

/** Částka spočítaného řádku tabulky (typický měsíční nákup; recenze ukazují 2 000 Kč, /kde-koupit libovolnou částku). */
const CASTKA_TABULKA = 5000;

const FAQ = [
  {
    q: 'Který broker je pro ETF nejbezpečnější?',
    a: 'Bezpečnost stojí na regulaci a ochraně, a ta se liší podle typu majetku. Hotovost na účtu u bank (Fio, DEGIRO přes flatexDEGIRO Bank) kryje pojištění vkladů do 100 000 EUR. U ostatních (XTB, Trading 212, IBKR, Portu) kryje hotovost i cenné papíry garanční fond se společným limitem: 90 % ztráty, nejvýš 20 000 EUR (XTB 100 % do 3 000 EUR a nad to 90 %, nejvýš 20 100 EUR). Cenné papíry u Fio a DEGIRO kryje garanční systém se stejným limitem (90 %, max. 20 000 EUR). Samotná ETF jsou vedená odděleně od majetku brokera – garanční fond nastupuje, kdyby při krachu brokera chyběla. U IBKR pro české klienty platí irský systém ICCL; americké SIPC se vztahuje jen na americkou entitu. U Trading 212 probíhá přesun z kyperské entity pod německou (BaFin) – ověřte u brokera, pod kterou je váš účet.',
  },
  {
    q: 'Jak se daní dividendy – 15 nebo 35 %?',
    a: 'Jsou to dva různé mechanismy. U amerických cenných papírů je bez formuláře W-8BEN srážková daň 30 %; s W-8BEN ji smlouva ČR–USA snižuje na 15 %. U irských UCITS ETF řeší srážku z amerických dividend správce fondu (15 %) a W-8BEN vůbec neřešíte – proto se pro Čechy volí irské fondy. Sazba 35 % je naopak český strop, který hrozí u dividend z nedoložených či nesmluvních zdrojů (typicky když dividendu vyplácí zahraniční broker bez statusu tuzemského plátce) – rozdíl pak dorovnáte v daňovém přiznání. Jde o zdanění dividend, ne kapitálových zisků.',
  },
  {
    q: 'Můžu mít účet u více brokerů najednou?',
    a: 'Ano. Kombinace je běžná – například levný nákup u jednoho brokera a robo-poradce pro automatickou část. Jen si hlídejte přehled o poplatcích a daních.',
  },
  {
    q: 'S jakým minimálním vkladem se dá začít?',
    a: 'DEGIRO, XTB, Fio a IBKR minimální vklad nemají, Trading 212 začíná od 1 EUR, Portu od 500 Kč. Reálně rozhoduje spíš poplatek za nákup u malé částky – spočítaný je na stránce Kde koupit ETF.',
  },
  {
    q: 'Kdo nabízí českou podporu?',
    a: 'Česky komunikují XTB (Po–Pá 8–18), Fio (infolinka Po–Pá 9–17) a Portu (pracovní dny). DEGIRO má web v češtině, ale podporu jen anglicky; Trading 212 a Interactive Brokers jen anglicky.',
  },
] as const;

export default async function SrovnaniBrokeruPage() {
  const etfCount = await getTotalETFCount();
  const etfCountLabel = etfCount > 0 ? `${(Math.floor(etfCount / 100) * 100).toLocaleString('cs-CZ')}+` : '—';
  const kurzy = await nactiKurzCnb();
  // Štítek „pro koho“ v hlavičce tabulky = stejné doporučení jako na /kde-koupit (jeden zdroj).
  const profil: Record<string, string> = {};
  for (const p of doporuceniProfily(kurzy)) profil[p.brokerId] ??= p.profil;
  // 3.6: spočítaný řádek „Nákup za 5 000 Kč celkem“ – stejný model jako „Nákup za 2 000 Kč“ v recenzích (prikladNakupu).
  // Bez kurzu ČNB řádek vůbec není (raději nic než částka bez kurzu).
  const priklad = kurzy ? {
    castka: CASTKA_TABULKA,
    tip: `Poplatek za nákup + směna korun na eura při nákupu evropského ETF za ${CASTKA_TABULKA.toLocaleString('cs-CZ')} Kč (burza Xetra, u DEGIRO ETF Selection Tradegate). Kurz ČNB k ${datumKurzu(kurzy)}. „od“ = část nákladu ceník neuvádí.`,
    hodnoty: Object.fromEntries(brokeriAbecedne.map((b) => [b.id, prikladNakupu(b, CASTKA_TABULKA, kurzy)])),
  } : null;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Domů', item: 'https://etfpruvodce.cz/' },
      { '@type': 'ListItem', position: 2, name: 'Kde koupit ETF', item: 'https://etfpruvodce.cz/kde-koupit' },
      { '@type': 'ListItem', position: 3, name: 'Srovnání brokerů pro ETF', item: 'https://etfpruvodce.cz/srovnani-brokeru' },
    ],
  };
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Srovnání brokerů pro ETF',
    itemListElement: ordered.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, url: `https://etfpruvodce.cz${reviewHref[b.id]}` })),
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  // Article: datum úpravy TEXTU a ceníků z redakce.ts (SEO audit kola 7: dřív dateModified = den dat fondů → každý den
  // „nově upraveno“, ačkoli ceníky byly ověřeny 18. 10.), obrázek, autor a vydavatel přes @id.
  const articleSchema = clanekSchema({ cesta: '/srovnani-brokeru', nadpis: `Srovnání brokerů pro ETF ${ROK_TEXTU}`, popis: String(metadata.description ?? '') });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
            <span className="flex items-center justify-center w-7 h-7 rounded-md bg-teal-700 text-white"><TrendingUp className="w-4 h-4" strokeWidth={2.5} /></span>
            ETF průvodce.cz
          </Link>
          <MobileMenu />
          <SiteNav />
          <HeaderSearch />
        </div>
      </header>

      <main id="obsah" className="max-w-6xl mx-auto px-4">
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link>
          <span>/</span>
          <Link href="/kde-koupit" className="hover:text-slate-700">Kde koupit ETF</Link>
          <span>/</span>
          <span className="text-slate-700">Srovnání brokerů</span>
        </nav>

        <section data-sekce="hero" className="pb-6">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight text-slate-900">Srovnání brokerů pro ETF {ROK_TEXTU}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600 leading-relaxed">
            {brokeriAbecedne.length} brokerů vedle sebe: poplatky, směna měny, ochrana hotovosti i cenných papírů, daně a podpora.
            Kolik stojí konkrétní nákup, máme spočítané na stránce <Link href="/kde-koupit#naklady" className="text-teal-700 underline underline-offset-2 hover:text-teal-800">Kde koupit ETF</Link>.
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            <span>Ceníky ověřeny <time dateTime={cenikyOverenyIso}>{cenikyOverenyStr}</time></span>
            {kurzy && <><span aria-hidden>·</span><span>kurz ČNB k{'\u00a0'}{datumKurzu(kurzy)}</span></>}
            <span aria-hidden>·</span>
            <span>bez provizí a reklamy</span>
            <span aria-hidden>·</span>
            <Link href="/kde-koupit#metodika" className="hover:text-slate-700 underline underline-offset-2">jak srovnáváme</Link>
          </p>
        </section>

        <section data-sekce="tabulka" className="space-y-3">
          <h2 className="sr-only">Srovnávací tabulka brokerů</h2>
          <SrovnaniBrokeruClient profil={profil} priklad={priklad} />
          <RoboKarta />
          <Link href="/kde-koupit#verdikt" className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition-colors hover:border-teal-300">
            <span><span className="font-medium text-slate-900">Který broker sedí na vaši situaci</span> <span className="text-slate-500">– a kolik vás stojí nákup pro vaši částku</span></span>
            <ArrowRight className="h-4 w-4 shrink-0 text-teal-700" />
          </Link>
        </section>

        <section data-sekce="faq" className="pt-10 pb-10 md:pt-14 md:pb-14">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-slate-900">Časté otázky</h2>
          <FaqSeznam items={FAQ} />
        </section>

        <section data-sekce="dal" className="pb-10">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Pokračujte dál</h2>
          <div className="mt-5 grid gap-3 grid-cols-2 lg:grid-cols-4">
            {[
              { href: '/kde-koupit', label: 'Kde koupit ETF', desc: 'Který broker a kolik stojí nákup.', icon: Landmark },
              { href: '/srovnani', label: 'Srovnání ETF fondů', desc: `Porovnejte ${etfCountLabel} fondů.`, icon: BarChart3 },
              { href: '/jak-zacit', label: 'Jak začít investovat', desc: 'Od základů k prvnímu nákupu.', icon: BookOpen },
              { href: '/kalkulacky', label: 'Kalkulačky', desc: 'Poplatky, výnosy i daně.', icon: Calculator },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors">
                <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-700 mb-3"><l.icon className="w-5 h-5" /></span>
                <span className="block text-sm font-semibold text-slate-900">{l.label}</span>
                <span className="block text-xs text-slate-500 mt-1 leading-snug">{l.desc}</span>
              </Link>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            <AutorBox>
              Brokery srovnáváme podle stejných parametrů z veřejných ceníků (<Link href="/kde-koupit#metodika" className="text-teal-700 hover:underline">jak srovnáváme</Link>), seřazené abecedně – žádné pořadí ani placené umístění.
            </AutorBox>
            <p className="text-xs leading-relaxed text-slate-500">
              <span>
                Zdroje: veřejné ceníky brokerů (ověřeny <time dateTime={cenikyOverenyIso}>{cenikyOverenyStr}</time>), ČNB. Před založením účtu si podmínky ověřte i na webu brokera.
              </span>
            </p>
            <InvestmentDisclaimer variant="inline" />
          </div>
        </section>

      </main>
    </div>
  );
}
