import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import { TrendingUp, Compass, ShieldCheck, Wallet, Sparkles } from 'lucide-react';
import EtfSelector, { type UkazkaFondu, type PortfolioKlid, type PropadKategorie } from '@/components/design-preview/EtfSelector';
import { QUESTIONS, CATS } from '@/components/design-preview/vyberEtfData';
import { portfolioModels, PORTFOLIO_BACKTEST, BACKTEST_BENCHMARK, backtestOdkaz } from '@/components/design-preview/portfolioData';
import { INDEX_BY_CODE } from '@/lib/backtest/indexes';
import { predpocitejPortfolio } from '@/lib/backtest/predpocet';
import { vynosyFonduSDatem } from '@/lib/vynosyFonduSDatem';
import { titulek } from '@/lib/seoTitulek';
import { FaqSeznam } from '@/components/design-preview/brokerUI';

/* Ukázkový fond každé kategorie výsledku – velký, běžně dostupný fond; výnos za 5 let v Kč z dat fondu s datem.
   Akumulační i distribuční třída: příklad se vybírá podle odpovědi „Co s dividendami?“ (revize 19. 10. 2026:
   „Vyplácet na účet“ ukázalo akumulační SXR8 a pod ním „Hledejte distribuční“). Třídy ověřeny v etf_funds 19. 10. 2026. */
const UKAZKOVE_FONDY: Record<string, { acc: string; dist: string }> = {
  world: { acc: 'IE00BK5BQT80', dist: 'IE00B3RBWM25' },     // Vanguard FTSE All-World – VWCE / VWRL
  usa: { acc: 'IE00B5BMR087', dist: 'IE00B3XXRP09' },       // iShares Core S&P 500 SXR8 / Vanguard S&P 500 VUSA
  europe: { acc: 'IE00B4K48X80', dist: 'IE00B1YZSC51' },    // iShares Core MSCI Europe Acc / Dist
  dividends: { acc: 'IE00BK5BR626', dist: 'IE00B8GKDB10' }, // Vanguard FTSE All-World High Dividend Yield VGWE / VHYL
  tech: { acc: 'IE00B3WJKG14', dist: 'IE00BGQYRS42' },      // iShares S&P 500 IT (QDVE) / Xtrackers MSCI USA IT 1D (XUTC)
  esg: { acc: 'IE00BYX2JD69', dist: 'IE00BDZZTM54' },       // iShares MSCI World SRI EUR Acc / USD Dist
  bonds: { acc: 'IE00B3VTMJ91', dist: 'IE00B14X4Q57' },     // iShares € Govt Bond 1-3yr Acc / Dist – krátký horizont
};

/* Max. propad z backtestu ke KAŽDÉMU výsledku (revize 19. 10. 2026: „Zvládnu střední výkyvy + USA“ → 100 % S&P 500
   bez zmínky o propadu). Řada = index z manifestu, který kategorii odpovídá; kde v datech není (technologie, ESG),
   propad neuvádíme a ukážeme srovnání s nejbližším širokým trhem – viditelně jako „pro srovnání“.
   SPOLEČNÝ START (audit nástrojů 22. 10. 2026, K1 – kritická): dřív měl každý typ vlastní start (svět 6/2008, USA 1/2000,
   Evropa 3/2005, dividendy 11/2006) → kvíz srovnával −32,1 % světa s −71,7 % USA, přitom S&P 500 od 6/2008 má −32,0 %.
   Teď všechny kategorie počítají od NEJPOZDĚJŠÍHO začátku dat (= první den fondu VT, 26. 6. 2008), stejně jako modelová
   portfolia. Delší historii (dot-com 2000–2002) ukazujeme zvlášť a s vlastním obdobím jen jako fakt o délce propadu. */
const PROPAD_KATEGORIE: Record<string, { kod: string; nazev: string; jenSrovnani?: string }> = {
  world: { kod: 'ftse_all_world', nazev: 'akcie celého světa (fond VT)' },
  usa: { kod: 'sp500', nazev: 'S&P 500 (fond SPY)' },
  europe: { kod: 'ftse_europe', nazev: 'evropské akcie (fond VGK)' },
  dividends: { kod: 'us_dividend', nazev: 'americké dividendové akcie (fond VYM)' },
  tech: { kod: 'sp500', nazev: 'S&P 500 (fond SPY)', jenSrovnani: 'Řadu technologického indexu v datech nemáme, propad technologických fondů proto neuvádíme.' },
  esg: { kod: 'ftse_all_world', nazev: 'akcie celého světa (fond VT)', jenSrovnani: 'Řadu ESG indexu v datech nemáme, propad ESG fondů proto neuvádíme.' },
  bonds: { kod: 'eur_govt_bond_1_3y', nazev: 'státní dluhopisy eurozóny 1–3 roky (fond iShares € Govt Bond 1-3yr)' },
};

/* Časté dotazy – viditelné na stránce (sbalovací) i ve FAQPage. Fakta bez čísel, která by stárla. */
const FAQ = [
  {
    q: 'Jak si vybrat správný ETF?',
    a: 'Vyjděte z investičního horizontu (jak dlouho nebudete peníze potřebovat), z toho, jak velký propad unesete, a z cíle (růst, nebo pravidelný příjem). Průvodce podle odpovědí ukáže, které typy ETF a modelová portfolia odpovídají – se skutečnými výnosy v korunách.',
  },
  {
    q: 'Je lepší celosvětový ETF, nebo S&P 500?',
    a: 'Celosvětový ETF (např. FTSE All-World) dává nejširší rozložení bez nutnosti hádat region. S&P 500 je koncentrovaná sázka na 500 největších amerických firem, obvykle s nižšími poplatky, ale 100 % v USA. Celosvětový fond rozkládá riziko do více zemí.',
  },
] as const;

export const revalidate = 86400;
export const metadata: Metadata = {
  // Self-canonical: na stránku vedou odkazy s parametry (FB, presety, přesměrování) – ty
  // nemají být samostatné URL ve vyhledávači (deep dive 17. 10. 2026).
  alternates: { canonical: '/vyber-etf' },
  title: titulek('Který ETF si vybrat? Průvodce výběrem pro české investory'),
  description: 'Odpovězte na 4 otázky a průvodce podle horizontu, rizika a cíle ukáže, které typy ETF a modelová portfolia odpovídají – se skutečnými výnosy v korunách.',
};

export default async function VyberEtfPage() {
  // Skutečná čísla do výsledku (pravidlo č. 1: s datem). Při chybě prázdné → výsledek ukáže „—“ / bez karty.
  const fondyRaw = await vynosyFonduSDatem(Object.values(UKAZKOVE_FONDY).flatMap((x) => [x.acc, x.dist]));
  const fondy: Record<string, { acc?: UkazkaFondu; dist?: UkazkaFondu }> = {};
  for (const [k, tridy] of Object.entries(UKAZKOVE_FONDY)) {
    fondy[k] = {};
    for (const t of ['acc', 'dist'] as const) {
      const isin = tridy[t];
      const f = fondyRaw[isin];
      if (f?.nazev) fondy[k][t] = { isin, nazev: f.nazev, ticker: f.ticker, r5: f.r5, datum: f.datum };
    }
  }

  // Max. propad každé kategorie – stejné jádro jako /backtest (předpočet, Kč, 100 000 Kč, bez vkladů).
  const kody = [...new Set(Object.values(PROPAD_KATEGORIE).map((x) => x.kod))];
  // K1: JEDEN start pro všechny = nejpozdější začátek dat (nejdřív 1/2000, od té doby máme kurzy koruny).
  const spolecnyStart = kody.map((kod) => INDEX_BY_CODE[kod]?.since ?? '2000-01-03').reduce((a, b) => (a > b ? a : b), '2000-01-03');
  const startKodu = (kod: string) => { void kod; return spolecnyStart; };
  const vypocty = await Promise.all(kody.map((kod) => predpocitejPortfolio([{ indexCode: kod, weight: 1, ter: 0 }], startKodu(kod))));
  // SEO audit 6b: řada dluhopisů 1–3 roky (monthly v manifestu) měla poslední bod s dnešním datem zapsaný během
  // obchodního dne (= včerejší závěr) → kvíz psal „Backtest 1/2008 – 20. 10.“, ostatní „– 19. 10.“. Všechny výsledky
  // proto končí SPOLEČNÝM posledním dnem (nejkratší řada); delší řady se přepočtou do něj.
  const konce = vypocty.map((r) => r?.evolution?.at(-1)?.date?.slice(0, 10)).filter((d): d is string => !!d);
  const spolecnyKonec = konce.length ? konce.reduce((a, b) => (a < b ? a : b)) : null;
  if (spolecnyKonec) {
    await Promise.all(kody.map(async (kod, i) => {
      const k = vypocty[i]?.evolution?.at(-1)?.date?.slice(0, 10);
      if (k && k > spolecnyKonec) vypocty[i] = await predpocitejPortfolio([{ indexCode: kod, weight: 1, ter: 0 }], startKodu(kod), 'CZK', spolecnyKonec);
    }));
  }
  const propadKodu = Object.fromEntries(kody.map((kod, i) => [kod, vypocty[i]]));
  /* Délka propadu na DELŠÍ historii (V15, audit 22. 10. 2026): „3–10 let + USA“ ukazovalo 100 % akcie bez varování,
     že S&P 500 se v korunách po roce 2000 vracel na vrchol přes 13 let. Fakt s VLASTNÍM obdobím (od 1/2000), ne do
     srovnání kategorií. Konec = společný konec ostatních výsledků. */
  const dlouha = await predpocitejPortfolio([{ indexCode: 'sp500', weight: 1, ter: 0 }], '2000-01-03', 'CZK', spolecnyKonec ?? undefined);
  const dlouhyPropad: PropadKategorie | null = dlouha && dlouha.evolution.length > 1 ? {
    nazev: 'S&P 500 (fond SPY)', maxPokles: dlouha.risk.maxDrawdown.depth, vrchol: dlouha.risk.maxDrawdown.startDate ?? null,
    dno: dlouha.risk.maxDrawdown.troughDate, navrat: dlouha.risk.maxDrawdown.recovered && dlouha.risk.maxDrawdown.endDate ? dlouha.risk.maxDrawdown.endDate : null,
    od: dlouha.evolution[0].date.slice(0, 10), do: dlouha.evolution[dlouha.evolution.length - 1].date.slice(0, 10),
  } : null;
  const kontrolaHistorie = dlouha && dlouhyPropad
    ? `/backtest?slozeni=sp500:100&start=2000-01-03&amount=100000&contrib=none&vyvazovani=yearly&do=${dlouhyPropad.do}|${dlouha.summary.cagr}|${dlouha.summary.netAssetValue}|${dlouha.kurzyDo ?? ''}`
    : null;
  const propady: Record<string, PropadKategorie | null> = Object.fromEntries(Object.entries(PROPAD_KATEGORIE).map(([k, def]) => {
    const r = propadKodu[def.kod];
    const ev = r?.evolution ?? [];
    const dd = r?.risk.maxDrawdown;
    if (!r || ev.length < 2 || !dd) return [k, null];
    return [k, {
      nazev: def.nazev, jenSrovnani: def.jenSrovnani, maxPokles: dd.depth, vrchol: dd.startDate ?? null, dno: dd.troughDate,
      navrat: dd.recovered && dd.endDate ? dd.endDate : null, od: ev[0].date.slice(0, 10), do: ev[ev.length - 1].date.slice(0, 10),
    }];
  }));
  // Kontrolní údaje pro denní kontrolu dat (check-fund-data.mjs, kolo5 A): odkaz do backtestu|CAGR|konečná hodnota|kurz.
  const kontroly = kody.flatMap((kod, i) => {
    const r = vypocty[i]; const ev = r?.evolution ?? [];
    if (!r || ev.length < 2) return [];
    const q = `slozeni=${kod}:100&start=${startKodu(kod)}&amount=100000&contrib=none&vyvazovani=yearly&do=${ev[ev.length - 1].date.slice(0, 10)}`;
    return [`/backtest?${q}|${r.summary.cagr}|${r.summary.netAssetValue}|${r.kurzyDo ?? ''}`];
  });
  /* „Chci hlavně klid“ = konzervativní modelová portfolia; „Zvládnu střední výkyvy“ = umírněná (s menší částí dluhopisů,
     V15: dřív odpověď „střední“ nic neměnila – vracela totéž co „velké výkyvy“). Historie ze stejného předpočtu jako
     /portfolio-strategie, start = první den VT (stejný jako u propadů kategorií). */
  const klidna = portfolioModels.filter((m) => m.risk === 'Konzervativní' && PORTFOLIO_BACKTEST[m.slug]);
  const umirnena = portfolioModels.filter((m) => m.risk === 'Umírněné' && PORTFOLIO_BACKTEST[m.slug]);
  const sDluhopisy = [...klidna, ...umirnena];
  const start = sDluhopisy[0] ? PORTFOLIO_BACKTEST[sDluhopisy[0].slug].start : null;
  const [vysledky, bench] = await Promise.all([
    Promise.all(sDluhopisy.map((m) => predpocitejPortfolio(PORTFOLIO_BACKTEST[m.slug].items, PORTFOLIO_BACKTEST[m.slug].start))),
    start ? predpocitejPortfolio([BACKTEST_BENCHMARK], start) : Promise.resolve(null),
  ]);
  const naKartu = (m: (typeof sDluhopisy)[number], i: number): PortfolioKlid[] => {
    const r = vysledky[i];
    const ev = r?.evolution ?? [];
    return r && ev.length > 1 ? [{
      slug: m.slug, nazev: m.name, cagr: r.summary.cagr, maxPokles: r.risk.maxDrawdown.depth,
      vrchol: r.risk.maxDrawdown.startDate ?? null, dno: r.risk.maxDrawdown.troughDate,
      od: ev[0].date.slice(0, 10), do: ev[ev.length - 1].date.slice(0, 10), nahrada: PORTFOLIO_BACKTEST[m.slug].nahrada,
    }] : [];
  };
  const portfoliaKlid: PortfolioKlid[] = klidna.flatMap((m, i) => naKartu(m, i));
  const portfoliaUmirnena: PortfolioKlid[] = umirnena.flatMap((m, i) => naKartu(m, klidna.length + i));
  for (const [i, m] of sDluhopisy.entries()) {
    const r = vysledky[i]; const ev = r?.evolution ?? [];
    const odkaz = r && ev.length > 1 ? backtestOdkaz(m.slug, ev[ev.length - 1].date.slice(0, 10)) : null;
    if (r && odkaz) kontroly.push(`${odkaz}|${r.summary.cagr}|${r.summary.netAssetValue}|${r.kurzyDo ?? ''}`);
  }
  const akcie = bench ? { cagr: bench.summary.cagr, maxPokles: bench.risk.maxDrawdown.depth } : null;

  // FAQ je vidět i na stránce (SEO audit kola 7: FAQPage bez viditelných otázek = porušení pravidel Googlu).
  const faqSchema = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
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

      <main id="obsah" className="max-w-3xl mx-auto px-4 pb-20">
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link><span>/</span>
          <span className="text-slate-700">Který ETF vybrat</span>
        </nav>

        {/* Kontrolní údaje pro denní kontrolu dat – čísla výsledků musí sedět s živým backtestem (kolo5 A). */}
        <div hidden>
          {kontroly.map((k) => <span key={k} data-kontrola-backtest={k} />)}
          {/* Fakt o délce propadu na delší historii (vlastní období, mimo srovnání kategorií) – kontrola zvlášť. */}
          {kontrolaHistorie && <span data-kontrola-backtest-historie={kontrolaHistorie} />}
        </div>
        <section id="kviz-uvod" className="pb-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700"><Sparkles className="w-3.5 h-3.5" /> Průvodce výběrem</span>
          <h1 className="mt-3 text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Který ETF si vybrat?</h1>
          <p className="mt-2 text-slate-600 leading-relaxed">
            Odpovězte na 4 otázky a podle horizontu, rizika a cíle uvidíte, které typy ETF odpovídají –
            se <strong>skutečnými výnosy v korunách</strong> a českým daňovým kontextem. Zdarma, bez registrace.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5"><Compass className="w-3.5 h-3.5" /> 4 otázky, ~30 vteřin</span>
            <span className="inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Výnosy v Kč</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Vzdělávací, ne poradenství</span>
          </div>
        </section>

        <EtfSelector fondy={fondy} portfoliaKlid={portfoliaKlid} portfoliaUmirnena={portfoliaUmirnena} akcie={akcie} propady={propady} dlouhyPropad={dlouhyPropad} />

        {/* Serverem vykreslený popis průvodce (SEO audit 20. 10. 2026: v HTML bylo 77 slov, kvíz se vykreslí až v prohlížeči).
            Otázky a kategorie ze stejných dat jako kvíz (vyberEtfData.ts). Popis faktů, ne doporučení. */}
        <section data-sekce="jak-pruvodce-funguje" className="mt-12 space-y-4 text-[15px] text-slate-700 leading-relaxed">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">Jak průvodce funguje</h2>
          <p>
            Průvodce nevybírá konkrétní fond za vás. Podle čtyř odpovědí ukáže, který <strong>typ</strong> ETF jim odpovídá,
            a k němu skutečná čísla z našich dat: výnos ukázkového fondu za 5 let v korunách (s datem, ke kterému platí),
            největší historický propad podobného trhu z backtestu v korunách a odkaz na žebříček, kde fondy daného typu
            porovnáte podle poplatku, velikosti a výnosu. Pravidla jsou pevná – stejné odpovědi dají vždy stejný výsledek.
          </p>
          <h3 className="pt-2 text-base font-semibold text-slate-900">Na co se průvodce ptá</h3>
          <ol className="list-decimal pl-5 space-y-2">
            {QUESTIONS.map((q) => (
              <li key={q.key}>
                <strong>{q.q}</strong> – {q.options.map((o) => o.label).join(' / ')}.
                {q.help && <span className="block text-sm text-slate-500">{q.help}</span>}
              </li>
            ))}
          </ol>
          <h3 className="pt-2 text-base font-semibold text-slate-900">Jaké výsledky může ukázat</h3>
          <ul className="list-disc pl-5 space-y-1.5">
            {Object.values(CATS).map((c) => (
              <li key={c.slug}>
                <Link href={`/nejlepsi-etf/${c.slug}`} className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">{c.label}</Link> – {c.why}.
              </li>
            ))}
          </ul>
          <p>
            Při horizontu kratším než 3 roky ukáže průvodce dluhopisové ETF s upozorněním, že i ty v korunách kolísají.
            Když nechcete velké propady, uvidíte nejdřív konzervativní modelová portfolia s dluhopisy, při středních výkyvech
            umírněná portfolia s menší částí dluhopisů – obojí s historií z backtestu – a akciové ETF až jako druhou možnost.
            Při horizontu 3–10 let ukáže, jak dlouho v minulosti trval návrat akcií na předchozí vrchol. Největší propady všech
            typů fondů počítá ze stejného období, aby šly porovnat. U každého výsledku je vysvětlený rozdíl mezi akumulační
            a distribuční třídou a jak se v Česku daní.
          </p>
          <p className="text-sm text-slate-500">
            Jde o vzdělávací nástroj, ne investiční poradenství. Odkud čísla pocházejí, popisuje{' '}
            <Link href="/metodika" className="underline underline-offset-2 hover:text-slate-700">metodika</Link>; všechna portfolia
            najdete v <Link href="/portfolio-strategie" className="underline underline-offset-2 hover:text-slate-700">modelových portfoliích</Link>.
          </p>
        </section>

        <section data-sekce="faq" className="mt-12">
          <h2 className="mb-4 text-xl md:text-2xl font-bold tracking-tight text-slate-900">Časté dotazy</h2>
          <FaqSeznam items={FAQ} />
          <p className="mt-4 text-sm text-slate-600 leading-relaxed">
            Jak si celý svět a S&amp;P 500 vedly v korunách, ukazuje článek{' '}
            <Link href="/sp500-nebo-cely-svet" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">S&amp;P 500, nebo celý svět?</Link>;
            proč fond místo jednotlivých akcií, vysvětluje{' '}
            <Link href="/etf-vs-akcie" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">ETF vs. akcie</Link>.
          </p>
        </section>
      </main>
    </div>
  );
}
