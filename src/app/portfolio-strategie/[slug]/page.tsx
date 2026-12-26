import { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from '@/components/Odkaz';
import AutorBox from '@/components/design-preview/AutorBox';
import { clanekSchema } from '@/lib/redakce';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import { notFound } from 'next/navigation';
import {
  TrendingUp, ArrowRight, ArrowLeft, Target, CalendarDays,
  Layers, Wallet, BookOpen, Settings2, ThumbsUp, TrendingDown, History,
} from 'lucide-react';
import InfoTip from '@/components/design-preview/InfoTip';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { PortfolioBar, RizikoTecky, fmtPct } from '@/components/design-preview/portfolioComponents';
import {
  portfolioModels, PORTFOLIO_BACKTEST, BACKTEST_BENCHMARK, BEZ_HISTORIE, barvaSlozky, nazevSlozky, backtestOdkaz, narocnost,
} from '@/components/design-preview/portfolioData';
import PortfolioBacktest from '@/components/design-preview/PortfolioBacktest';
import { predpocitejPortfolio } from '@/lib/backtest/predpocet';
import { getPortfolioContent } from '@/components/design-preview/portfolioContent';
import { getMetricsByIsins } from '@/lib/etf-data';
import { vynosyFonduSDatem } from '@/lib/vynosyFonduSDatem';
import { titulek } from '@/lib/seoTitulek';

/* Srovnání bez backtestu (Dividendové): akcie celého světa = Vanguard FTSE All-World (VWCE). Kolo 8 (22. 10. 2026):
   dřív S&P 500, zatímco všechna ostatní portfolia se srovnávají s celým světem (backtest: VT, FTSE Global All Cap).
   VT v datech fondů není (americký fond), VWCE je jeho nejbližší evropský protějšek. */
const SVET_ISIN = 'IE00BK5BQT80';
const SROVNANI_NAZEV = 'akcie celého světa (VWCE)';

export const revalidate = 86400;

export function generateStaticParams() {
  return portfolioModels.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params;
  const m = portfolioModels.find((p) => p.slug === slug);
  if (!m) return { title: 'Portfolio', robots: { index: false, follow: false } };
  return {
    title: titulek(`${m.name} – složení, ETF a výnos v Kč`),
    description: popisPortfolia(m.name, m.tagline, !BEZ_HISTORIE[slug]),
    alternates: { canonical: `/portfolio-strategie/${slug}` },
  };
}

/** Popisek ≤ 160 znaků (SEO audit 6b); portfolio bez historie netvrdí „historii od roku 2008“. */
function popisPortfolia(nazev: string, tagline: string, sHistorii: boolean) {
  const konec = sHistorii ? 'Složení z ETF, riziko a historická výkonnost v korunách od roku 2008.' : 'Složení z ETF, konkrétní fondy a riziko. Historii v korunách neuvádíme (chybí data indexu).';
  const kandidati = [`${nazev}: ${tagline} ${konec}`, `${nazev}: ${tagline} Složení z ETF a ${sHistorii ? 'historie v Kč od 2008' : 'konkrétní fondy'}.`, `${nazev}: ${tagline.split(/[:—–]/)[0].trim().replace(/[.]$/, '')}. Složení z ETF, riziko${sHistorii ? ' a historie v Kč od 2008' : ''}.`, `${nazev} – modelové portfolio z ETF: složení, konkrétní fondy s ISIN, riziko${sHistorii ? ' a historická výkonnost v korunách od roku 2008 včetně největších propadů' : ' a co v historii chybí'}.`];
  return kandidati.find((k) => k.length <= 160 && k.length >= 110) ?? kandidati[kandidati.length - 1];
}

const pct = (v: number | null) =>
  v == null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−')} %`;

export default async function PortfolioDetailPreview(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const model = portfolioModels.find((p) => p.slug === slug);
  if (!model) notFound();
  const content = getPortfolioContent(slug);
  const btConfig = PORTFOLIO_BACKTEST[slug];
  // Výchozí (Kč) backtest se počítá tady, jednou za ISR render – ne 2× v prohlížeči při každém zobrazení.
  const [btPf, btBench, btJadro] = btConfig
    ? await Promise.all([
        predpocitejPortfolio(btConfig.items, btConfig.start),
        predpocitejPortfolio([BACKTEST_BENCHMARK], btConfig.start),
        btConfig.srovnaniJadro ? predpocitejPortfolio(btConfig.srovnaniJadro, btConfig.start) : Promise.resolve(null),
      ])
    : [null, null, null];
  const btInitial = btPf && btBench ? { pf: btPf, bench: btBench } : null;
  // Kurátorský max. pokles strategie (číslo z „do −15 %“).
  // Max. pokles: skutečný z backtestu (stejné období a měna jako srovnání), kurátorský odhad „do −40 %“ jen
  // když backtest chybí. Dřív byla na stránce tři různá čísla (revize 18. 10. 2026).
  const btDD = btPf?.risk.maxDrawdown.depth;
  const benchDD = btBench?.risk.maxDrawdown.depth;
  const ddZBacktestu = btDD != null && benchDD != null;
  // Bez backtestu žádný odhad „do −X %“ (pravidlo č. 1) → „—“.
  const pfMaxDD = ddZBacktestu ? btDD! * 100 : null;
  // Datum dat = poslední bod backtestu (dřív datum renderu „Data k 18. října“). Odkaz do backtestu počítá do téhož dne.
  const btDo = btPf?.evolution[btPf.evolution.length - 1]?.date.slice(0, 10);
  const btLink = backtestOdkaz(slug, btDo);

  /* Čísla v redakčním textu JEN z dat (pravidlo č. 1, revize 19. 10. 2026): značky v portfolioContent.ts se doplní
     z téhož backtestu jako tabulka historie. Chybí-li data → „—“. */
  const mr = (iso?: string | null) => (iso ? `${Number(iso.slice(5, 7))}/${iso.slice(0, 4)}` : '—');
  const pctTxt = (v?: number | null) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v * 100).toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`);
  const ddPf = btPf?.risk.maxDrawdown;
  const navratTxt = (() => {
    if (!ddPf) return '—';
    if (!ddPf.recovered || !ddPf.endDate) return 'zatím bez návratu na vrchol';
    const mes = Math.round((Date.parse(ddPf.endDate) - Date.parse(ddPf.troughDate)) / (30.44 * 864e5));
    // Kolo 7: doba od DNA (troughDate) – vždy s výchozím bodem.
    if (mes < 18) return `návrat na vrchol za ${Math.max(mes, 1)} měs. od dna`;
    const r = Math.round(mes / 12);
    return `návrat na vrchol za ~${r} ${r === 1 ? 'rok' : r < 5 ? 'roky' : 'let'} od dna`;
  })();
  const rok2022 = btPf?.returns.annualReturns.find((a) => a.year === 2022)?.return;
  const melciNezAkcie = btDD != null && benchDD != null && btDD > benchDD + 0.01;
  const doplnit = (t: string) => (melciNezAkcie ? t : t.replace('A mírnější propady než u čistých akcií: největší', 'Největší'))
    .replace(/\{maxPoklesAbs\}/g, ddPf ? pctTxt(Math.abs(ddPf.depth)).replace('+', '') : '—')
    .replace(/\{maxPokles\}/g, pctTxt(ddPf?.depth))
    .replace(/\{cagr\}/g, pctTxt(btPf?.summary.cagr))
    .replace(/\{cagrAkcie\}/g, pctTxt(btBench?.summary.cagr))
    .replace(/\{cagrJadro\}/g, pctTxt(btJadro?.summary.cagr))
    .replace(/\{obdobiPropadu\}/g, ddPf ? `vrchol ${mr(ddPf.startDate)} → dno ${mr(ddPf.troughDate)}` : '—')
    .replace(/\{navrat\}/g, navratTxt)
    .replace(/\{od\}/g, mr(btPf?.evolution[0]?.date))
    .replace(/\{maxPoklesAkcie\}/g, pctTxt(benchDD))
    .replace(/\{rok2022\}/g, pctTxt(rok2022));
  const btOd = btConfig ? new Date(btConfig.start).getFullYear() : null;

  const dateStr = btDo
    ? new Date(`${btDo}T00:00:00Z`).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : null;

  // Reálné metriky z DB pro složky portfolia + srovnání s celým světem (VWCE).
  const isins = model.allocations.map((a) => a.isin);
  const ret = await getMetricsByIsins([...isins, SVET_ISIN]);
  const sp = ret[SVET_ISIN];
  // Bez backtestu (Dividendové) = srovnání z dat fondů → datum, ke kterému data fondů platí (nejstarší ze složek).
  const datumyFondu = btConfig ? [] : Object.values(await vynosyFonduSDatem([...isins, SVET_ISIN])).map((f) => f.datum).filter((d): d is string => !!d).sort();
  const dateStrFondy = datumyFondu[0]
    ? new Date(`${datumyFondu[0]}T00:00:00Z`).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : null;
  const weighted = (key: 'return_1y_czk' | 'return_3y_czk' | 'volatility_1y') => {
    let sum = 0, w = 0;
    for (const a of model.allocations) {
      const v = ret[a.isin]?.[key];
      if (v != null) { sum += v * a.percentage; w += a.percentage; }
    }
    return w > 0 ? sum / w : null;
  };
  const perf1y = weighted('return_1y_czk');
  const perf3y = weighted('return_3y_czk');

  /* NÁKLADY PORTFOLIA. Vážený TER složek + kolik to dělá v korunách ročně.
     Samotné „0,18 %“ čtenáři nic neřekne; „1 800 Kč ročně z milionu“ ano – a je to
     přesně to číslo, které o strategii rozhoduje víc než odhad výnosu.
     Pokud některá složka TER v databázi nemá, vážíme jen pokrytou část a řekneme to. */
  const NAKLADY_PRIKLAD = 1_000_000;
  const terInfo = (() => {
    let sum = 0, w = 0;
    for (const a of model.allocations) {
      const v = ret[a.isin]?.ter_numeric;
      if (v != null) { sum += v * a.percentage; w += a.percentage; }
    }
    if (w <= 0) return null;
    const ter = sum / w;
    return { ter, pokryti: w, uplne: w >= 99.5, korunRocne: Math.round((ter / 100) * NAKLADY_PRIKLAD) };
  })();

  // Kolísavost portfolia: vážený průměr přeceňuje riziko (ignoruje diverzifikaci).
  // Počítáme přes kovarianční vzorec s konzervativní cross-asset korelací 0,3,
  // takže je vidět reálný efekt diverzifikace (nižší vol než u čistě akciového indexu).
  const RHO = 0.3;
  const pfVol = (() => {
    const parts = model.allocations
      .map((a) => ({ w: a.percentage / 100, s: ret[a.isin]?.volatility_1y }))
      .filter((x): x is { w: number; s: number } => x.s != null);
    if (parts.length === 0) return null;
    const wsum = parts.reduce((s, x) => s + x.w, 0);
    const p = parts.map((x) => ({ w: x.w / wsum, s: x.s }));
    let v = 0;
    for (let i = 0; i < p.length; i++)
      for (let j = 0; j < p.length; j++)
        v += p[i].w * p[j].w * p[i].s * p[j].s * (i === j ? 1 : RHO);
    return Math.sqrt(v);
  })();

  // Srovnání s celým světem (jen když máme obě strany).
  const cmp = (sp && (perf1y != null || pfVol != null)) ? {
    ret1y: { pf: perf1y, sp: sp.return_1y_czk },
    ret3y: { pf: perf3y, sp: sp.return_3y_czk },
    // Kolísavost portfolia je jen odhad (korelace 0,3) – jako „klidnější průběh“ ji neukazujeme (kolo 5: 95% akciové
    // portfolio vycházelo „klidnější“ než S&P 500, ačkoli propady má podobné). Ukazujeme jen data fondů.
    vol: { pf: null as number | null, sp: sp.volatility_1y },
    maxdd: { pf: pfMaxDD, sp: ddZBacktestu ? benchDD! * 100 : sp.max_drawdown_all },
  } : null;
  const fmtVol = (v: number | null) =>
    v == null ? '—' : `${v.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−')} %`;
  const fmtDD = (v: number | null) =>
    v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))} %`;
  const cmpNarrative = (() => {
    if (!cmp) return '';
    const parts: string[] = [];
    if (cmp.vol.pf != null && cmp.vol.sp != null) {
      parts.push(`Kolísavost tohoto portfolia je ${fmtVol(cmp.vol.pf)} oproti ${fmtVol(cmp.vol.sp)} u ${SROVNANI_NAZEV} – ${cmp.vol.pf < cmp.vol.sp ? 'tedy klidnější průběh s menšími výkyvy' : 'srovnatelný průběh'}.`);
    }
    if (cmp.maxdd.pf != null && cmp.maxdd.sp != null) {
      parts.push(`Nejhorší historický propad portfolia je zhruba ${fmtDD(cmp.maxdd.pf)} proti ${fmtDD(cmp.maxdd.sp)} ${ddZBacktestu ? `u 100% globálních akcií (od ${btOd}, v Kč)` : `u ${SROVNANI_NAZEV}`} – ${cmp.maxdd.pf > cmp.maxdd.sp + 3 ? 'v krizích tedy ztrácí méně' : cmp.maxdd.pf < cmp.maxdd.sp - 3 ? 'toto portfolio tedy padá v krizích ještě hlouběji než samotný index' : 'propady jsou podobně hluboké jako u čistě akciového indexu'}.`);
    }
    if (cmp.ret1y.pf != null && cmp.ret1y.sp != null) {
      parts.push(`Ve výnosu za poslední rok ${cmp.ret1y.pf < cmp.ret1y.sp ? 'zaostává za' : 'vede nad'} akciemi celého světa (VWCE): ${pct(cmp.ret1y.pf)} vs ${pct(cmp.ret1y.sp)}.`);
    }
    // Pravidlo č. 1: obecné tvrzení o diverzifikaci jen tam, kde ho data portfolia potvrzují
    // (test s uživateli 18. 10. 2026: akciové portfolio slibovalo „mělčí propady“ při propadu −33 % vs −32 %).
    const melci = cmp.maxdd.pf != null && cmp.maxdd.sp != null && cmp.maxdd.pf > cmp.maxdd.sp + 3;
    parts.push(melci
      ? 'To je jádro diverzifikace – menší výkyvy a mělčí propady výměnou za nižší růst. Kolísavost portfolia je odhad z kolísavosti složek při konzervativní korelaci 0,3; protože se aktiva nehýbou stejně, je skutečná ještě nižší.'
      : 'Portfolio je převážně akciové, takže v krizích lze čekat podobné propady jako u akciového indexu.');
    return parts.join(' ');
  })();

  // Výnos a max. pokles jsou JEN v tabulce historie (dřív stejné číslo 4× na stránce) – tady parametry strategie.
  const stats: { icon: typeof Target; label: ReactNode; value: string }[] = [
    ...(terInfo ? [{
      icon: Wallet,
      label: (
        <InfoTip label={`Vážený průměr ročních poplatků (TER) fondů v portfoliu podle jejich vah${terInfo.uplne ? '' : ` – z ${Math.round(terInfo.pokryti)} % portfolia, u zbytku poplatek v databázi nemáme`}. Strhává se průběžně z hodnoty fondu, nikoli fakturou.`}>
          Roční poplatek
        </InfoTip>
      ),
      value: `${terInfo.ter.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`,
    }] : []),
    { icon: CalendarDays, label: 'Typický horizont', value: model.horizon },
    { icon: Layers, label: 'Podíl akcií', value: fmtPct(model.stocksPct) },
  ];

  // Den dat = konec předpočtu backtestu, jinak den dat fondů (stejné jako „Data k …“ v hlavičce).
  const denDat = btDo ?? datumyFondu[0] ?? null;
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Domů', item: 'https://etfpruvodce.cz/' },
      { '@type': 'ListItem', position: 2, name: 'Modelová portfolia', item: 'https://etfpruvodce.cz/portfolio-strategie' },
      { '@type': 'ListItem', position: 3, name: model.name, item: `https://etfpruvodce.cz/portfolio-strategie/${slug}` },
    ],
  };
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(clanekSchema({ cesta: `/portfolio-strategie/${slug}`, nadpis: model.name, popis: model.tagline, denDat })) }} />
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

      <main id="obsah" className="max-w-6xl mx-auto px-4 pb-14" data-bez-backtestu={BEZ_HISTORIE[slug] ? '' : undefined}>
        {/* Breadcrumb */}
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link>
          <span>/</span>
          <Link href="/portfolio-strategie" className="hover:text-slate-700">Modelová portfolia</Link>
          <span>/</span>
          <span className="text-slate-700">{model.name}</span>
        </nav>

        {/* HERO */}
        <section className="pb-7">
          <div className="rounded-2xl bg-slate-900 text-white px-6 py-7 md:px-9 md:py-8">
            <RizikoTecky risk={model.risk} inverse />
            <h1 className="mt-3 text-2xl md:text-3xl font-bold tracking-tight leading-tight">{model.name}</h1>
            <p className="mt-2 max-w-2xl text-slate-300 text-sm md:text-base leading-relaxed">{model.tagline}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
              {(dateStr ?? dateStrFondy) && <span className="inline-flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> Data k {dateStr ?? dateStrFondy}</span>}
              <span className="inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Výnosy přepočtené do Kč</span>
            </div>
            {btLink && (
              <Link href={btLink} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-600">
                <History className="w-4 h-4" /> Otestovat v backtestu
              </Link>
            )}
          </div>
        </section>

        {/* O STRATEGII – úvod */}
        {content && (
          <section className="pb-8">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 mb-1 flex items-center gap-2"><BookOpen className="w-5 h-5 text-teal-700" /> O strategii</h2>
            <div className="mt-3 space-y-3 text-sm md:text-[15px] text-slate-700 leading-relaxed max-w-3xl">
              {content.intro.map((p, i) => <p key={i}>{doplnit(p)}</p>)}
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 max-w-3xl">
              <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-teal-50 text-teal-700 shrink-0"><Settings2 className="w-4 h-4" /></span>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Jak funguje</p>
                <p className="mt-0.5 text-sm text-slate-700 leading-relaxed">{doplnit(content.howItWorks)}</p>
              </div>
            </div>
          </section>
        )}

        {/* STATISTIKY */}
        <section data-sekce="statistiky" className="pb-8">
          <div className={`grid gap-2 sm:gap-3 ${stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {stats.map((s, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 leading-tight"><s.icon className="hidden sm:block w-3.5 h-3.5 shrink-0" /> {s.label}</div>
                <div className="mt-1 text-base sm:text-lg font-bold tabular-nums text-slate-900">{s.value}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{narocnost(model)}.</p>
        </section>

        {/* SLOŽENÍ */}
        <section data-sekce="slozeni" className="pb-8">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 mb-1">Složení portfolia</h2>
          <p className="text-sm text-slate-500 mb-4 leading-relaxed">Rozdělení mezi třídy aktiv a konkrétní ETF fondy, kterými portfolio poskládáte.</p>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <PortfolioBar model={model} />
          </div>

          {/* Mobil: fondy jako karty (tabulka se na 390 px ořezávala – „8“ bez %) */}
          <ul className="mt-4 space-y-2.5 md:hidden">
            {model.allocations.map((a, i) => {
              const r1 = ret[a.isin]?.return_1y_czk ?? null;
              const ter = ret[a.isin]?.ter_numeric;
              return (
                <li key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/etf/${a.isin}`} className="font-medium leading-snug text-teal-700 hover:text-teal-800">{a.etfName}</Link>
                    <span className="shrink-0 text-lg font-bold tabular-nums text-slate-900">{fmtPct(a.percentage)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: barvaSlozky(a) }} />{a.label}</span>
                    <span>TER <span className="tabular-nums text-slate-700">{ter != null ? `${ter.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %` : '—'}</span></span>
                    <span>1 rok v Kč <span className={`tabular-nums font-medium ${r1 == null ? 'text-slate-400' : r1 >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{pct(r1)}</span></span>
                  </div>
                  <span className="mt-1 block font-mono text-[11px] text-slate-400">{a.isin}</span>
                </li>
              );
            })}
          </ul>

          {/* Desktop: tabulka fondů */}
          <div className="mt-4 hidden md:block rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-left text-xs uppercase tracking-wide">
                  <th className="py-2.5 px-4 font-medium">Fond</th>
                  <th className="py-2.5 px-4 font-medium">Třída</th>
                  <th className="py-2.5 px-4 font-medium text-right">Váha</th>
                  <th className="py-2.5 px-4 font-medium text-right">TER</th>
                  <th className="py-2.5 px-4 font-medium text-right">Výnos 1R (Kč)</th>
                </tr>
              </thead>
              <tbody>
                {model.allocations.map((a, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="py-3 px-4">
                      <Link href={`/etf/${a.isin}`} className="font-medium text-teal-700 hover:text-teal-800">{a.etfName}</Link>
                      <span className="block text-xs text-slate-400 font-mono">{a.isin}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: barvaSlozky(a) }} />
                        {nazevSlozky(a)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-700 whitespace-nowrap">{fmtPct(a.percentage)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">{ret[a.isin]?.ter_numeric != null ? `${ret[a.isin]!.ter_numeric!.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %` : '—'}</td>
                    <td className={`py-3 px-4 text-right tabular-nums font-medium whitespace-nowrap ${ret[a.isin]?.return_1y_czk == null ? 'text-slate-400' : (ret[a.isin]?.return_1y_czk ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{pct(ret[a.isin]?.return_1y_czk ?? null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {terInfo && (
            <p className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-700 leading-relaxed">
              <span className="font-medium text-slate-900">Kolik portfolio stojí:</span>{' '}
              vážený roční poplatek je{' '}
              <span className="font-semibold tabular-nums">{terInfo.ter.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %</span>
              {' '}– z investovaného milionu korun tedy{' '}
              <span className="font-semibold tabular-nums">{terInfo.korunRocne.toLocaleString('cs-CZ')} Kč ročně</span>.
              {!terInfo.uplne && ` Počítáno z ${Math.round(terInfo.pokryti)} % portfolia – u zbylých fondů poplatek v databázi nemáme.`}
              {' '}Poplatek se strhává průběžně z hodnoty fondu, žádnou fakturu nedostanete.
              K tomu připočtěte náklady brokera (poplatek za nákup a případnou měnovou konverzi) –
              ty se u{' '}
              <Link href="/kde-koupit" className="text-teal-700 underline underline-offset-2 hover:text-teal-800">jednotlivých brokerů liší</Link>.
            </p>
          )}
        </section>

        {/* HISTORICKÁ VÝKONNOST – reálný backtest (dlouhodobě + chování v krizích) */}
        {btConfig ? (
          <section data-sekce="historie" className="pb-8" data-kontrola-backtest={btLink && btPf ? `${btLink}|${btPf.summary.cagr}|${btPf.summary.netAssetValue}|${btPf.kurzyDo ?? ''}` : undefined}>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 mb-1">Historická výkonnost a chování v krizích</h2>
            <p className="text-sm text-slate-500 mb-4 leading-relaxed">Jak by se toto portfolio chovalo na reálných datech{btPf?.evolution[0] ? ` od ${new Date(btPf.evolution[0].date).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })}` : ''} – růst, kolísavost, propady a krize.</p>
            {btConfig.nahrada && <p className="-mt-2 mb-4 text-sm text-slate-600 leading-relaxed">≈ {btConfig.nahrada}</p>}
            <PortfolioBacktest config={btConfig} portfolioName={model.name} initialCzk={btInitial} />
          </section>
        ) : cmp ? (
          <section className="pb-8">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 mb-1">Portfolio vs 100&nbsp;% akcie celého světa</h2>
            <p className="text-sm text-slate-500 mb-4 leading-relaxed">Reálná data fondů ve složení: jak si toto portfolio vede proti fondu akcií celého světa (VWCE, index FTSE All-World) – stejné srovnání jako u ostatních portfolií{dateStrFondy ? ` (data k ${dateStrFondy})` : ''}.</p>
            {BEZ_HISTORIE[slug] && <p className="-mt-2 mb-4 text-sm text-slate-600 leading-relaxed">Backtest od roku 2008 tu není. {BEZ_HISTORIE[slug]}</p>}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
              {[
                { label: 'Výnos za 1 rok (Kč)', pf: cmp.ret1y.pf, sp: cmp.ret1y.sp, kind: 'ret' as const },
                { label: 'Výnos za 3 roky (Kč)', pf: cmp.ret3y.pf, sp: cmp.ret3y.sp, kind: 'ret' as const },
                { label: 'Kolísavost za 1 rok (odhad)', pf: cmp.vol.pf, sp: cmp.vol.sp, kind: 'vol' as const },
                { label: 'Nejhorší historický propad', pf: cmp.maxdd.pf, sp: cmp.maxdd.sp, kind: 'dd' as const },
              ].filter((r) => r.pf != null && r.sp != null).map((r, i) => {
                const max = Math.max(Math.abs(r.pf as number), Math.abs(r.sp as number), 1);
                const fmt = r.kind === 'ret' ? pct : r.kind === 'dd' ? fmtDD : fmtVol;
                const rows = [
                  { who: 'Toto portfolio', v: r.pf as number, bar: 'bg-teal-600' },
                  { who: 'Celý svět (VWCE)', v: r.sp as number, bar: 'bg-slate-400' },
                ];
                return (
                  <div key={i}>
                    <p className="text-sm font-medium text-slate-700 mb-1.5">{r.label}</p>
                    <div className="space-y-1.5">
                      {rows.map((x) => (
                        <div key={x.who} className="flex items-center gap-2">
                          <span className="w-28 shrink-0 text-xs leading-tight text-slate-500">{x.who}</span>
                          <span className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <span className={`block h-full rounded-full ${x.bar}`} style={{ width: `${(Math.abs(x.v) / max) * 100}%` }} />
                          </span>
                          <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-800">{fmt(x.v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              <p className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed">{cmpNarrative}</p>
            </div>
          </section>
        ) : null}

        {/* SILNÉ / SLABÉ STRÁNKY */}
        {content && (
          <section className="pb-8">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-emerald-700 mb-2"><ThumbsUp className="w-4 h-4" /> Kdy září</p>
                <p className="text-sm text-emerald-900/90 leading-relaxed">{doplnit(content.strengths)}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-5">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-amber-700 mb-2"><TrendingDown className="w-4 h-4" /> Slabina</p>
                <p className="text-sm text-amber-900/90 leading-relaxed">{doplnit(content.weakness)}</p>
              </div>
            </div>
          </section>
        )}

        {/* PRO KOHO */}
        <section className="pb-8">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-teal-700"><Target className="w-4 h-4" /> Pro koho se hodí</p>
            <p className="mt-2 text-sm text-teal-900/90 leading-relaxed">„{model.forWhom}“</p>
          </div>
        </section>

        {/* DALŠÍ PORTFOLIA + SOUVISEJÍCÍ (SEO audit kola 7: detaily portfolií měly jen 2 příchozí odkazy – hub a homepage) */}
        <section data-sekce="dalsi-portfolia" className="pb-8">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Další modelová portfolia</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {portfolioModels.filter((p) => p.slug !== slug).map((p) => (
              <li key={p.slug}>
                <Link href={`/portfolio-strategie/${p.slug}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm hover:border-teal-300">
                  <span className="font-medium text-slate-900">{p.name}</span>
                  <span className="shrink-0 text-xs text-slate-500">{p.risk} · {p.stocksPct} % akcií</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Kolik si z portfolia lze ročně vybírat, ukazuje{' '}
            <Link href="/pravidlo-4-procent" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">pravidlo 4 % v korunách</Link>;
            jak dlouho trvaly propady, popisuje{' '}
            <Link href="/jak-dlouho-v-minusu" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">Jak dlouho v minusu</Link>.
          </p>
        </section>

        {/* CTA */}
        <section className="pb-8">
          <div className="flex flex-wrap gap-3">
            {btLink &&<Link href={btLink} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"><History className="w-4 h-4" /> Otestovat v backtestu</Link>}
            <Link href="/kde-koupit" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400">Kde ETF koupit <ArrowRight className="w-4 h-4" /></Link>
            <Link href="/srovnani" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400">Porovnat ETF</Link>
            {slug === 'globalni-jadro-small-cap-value' && (
              <Link href="/faktorove-etf" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400">Proč jen small-cap value? <ArrowRight className="w-4 h-4" /></Link>
            )}
            <Link href="/portfolio-strategie" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400"><ArrowLeft className="w-4 h-4" /> Všechna modelová portfolia</Link>
          </div>
        </section>

        <AutorBox cesta={`/portfolio-strategie/${slug}`} denDat={denDat} />
        <InvestmentDisclaimer variant="inline" />
      </main>
    </div>
  );
}
