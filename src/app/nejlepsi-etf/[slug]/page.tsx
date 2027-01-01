import { Metadata } from 'next';
import { cache as reactCache } from 'react';
import Link from '@/components/Odkaz';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import { notFound } from 'next/navigation';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import {
  TrendingUp, ArrowRight, ArrowLeft, Trophy, Coins, AlertTriangle,
  Wallet, BookOpen, ChevronDown, ListChecks,
} from 'lucide-react';
import {
  getTopETFsForCategory, getCategoryCount, getFlagshipComposition, categoryConfigs, getVyberKarty,
  type ETFBasicInfo, getDataDatum, inceptionYear,
} from '@/lib/etf-data';
import { datumVynosu, datumVynosuIso, jineDatumVynosu, vynosyPozadu } from '@/lib/datumVynosu';
import { titulekZebricku, popisekZebricku, klicovaCislaZebricku, terText, velikostText, datumText, pctText, zamerZebricku, type DataZebricku, type FondSeo } from '@/lib/zebrickySeo';
import KlicovaCisla from '@/components/design-preview/KlicovaCisla';
import { porovnejNejlevnejsi, odlehleIsiny } from '@/lib/trhy';
import { bezOdlehlychVynosu, bezOdlehlehoVynosu, VYNOS_NEOVERENY_TEXT } from '@/lib/vynosNeovereny';
import { ter, money, shortName, nbsp, SectionHead, CompositionInfographic, CategoryIndexes, slozeniPouzitelne } from '@/components/design-preview/CategoryUI';
import { getCategoryContent, categoryLead } from '@/components/design-preview/categoryContent';
import { FaqSeznam } from '@/components/design-preview/brokerUI';
import InfoTip from '@/components/design-preview/InfoTip';
import AktualnostDat, { nejstarsiDatum } from '@/components/design-preview/AktualnostDat';
import { topIndexesForCategory, topBondFamilies } from '@/components/design-preview/indexDescriptions';
import CompareButton from '@/components/design-preview/CompareButton';
import EmitentLogo from '@/components/home/EmitentLogo';
import TabulkaFondu, { type RadekFondu } from '@/components/zebricky/TabulkaFondu';
import SouvisejiciZebricky from '@/components/design-preview/SouvisejiciZebricky';
import { SOUVISEJICI, RADKU_TABULKY_VYCHOZI } from '@/lib/zebrickySouvisejici';
import { HEAD_MIN_SIZE } from '@/lib/etf-head';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import { zobrazovanyTicker } from '@/lib/ticker';
import { detectHedging } from '@/utils/hedgingDetection';
import { tridaFondu, tridaText, jeSvycarskyFond } from '@/lib/nazevFondu';
import { distKind } from '@/utils/distribution';
import { SLOZENI_TEMATU, radekSlozeni, vetySlozeni, type SlozeniFondu, type RadekSlozeniTematu } from '@/lib/slozeniTematu';

export const revalidate = 86400;
export const dynamicParams = true;

/** Kolik fondů posíláme do tabulky (největší napřed). Větší kategorie (dluhopisy, akcie) odkazují
 *  na srovnávač – stovky řádků v HTML by stránku zpomalily a nikdo je nečte. */
const MAX_V_TABULCE = 300;
/** 3.4 (11. 11. 2026): kategorie do PLNA_DO fondů má v tabulce VŠECHNY fondy (dřív ESG 403 → jen 300 největších).
 *  Nad tím (Největší, Nejlevnější, akciové, dluhopisové, akumulační, distribuční – 780 až 2 300 fondů) zůstává 300 řádků
 *  a odkaz na srovnávač se stejným prahem velikosti a řazením (celý seznam tam běží na klientu nad cachovaným API).
 *  Plná tabulka by u nich byla +0,4–0,5 MB HTML (měřeno 11. 11.: 300 řádků = 71 kB dat). Počet se zjistí dotazem count
 *  (getCategoryCount) PŘED výpisem – stejné dva dotazy jako dřív, jen za sebou; CPU za běhu se nemění (čekání na DB). */
const PLNA_DO = 500;

const NB_ = '\u00a0';
const datumIso = (d: string) => (([y, m, dd]) => `${+dd}.${NB_}${+m}.${NB_}${y}`)(d.split('-'));
const pct1 = (v: number) => `${v.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${NB_}%`;

/** „Co v AI ETF doopravdy je“ – složení největších fondů tématu (src/lib/slozeniTematu.ts). */
function SlozeniTematu({ nadpis, radky, vety, popis, srovnaniK, srovnaniNazev }: { nadpis: string; radky: RadekSlozeniTematu[]; vety: string[]; popis: string; srovnaniK: string | null; srovnaniNazev: string | null }) {
  const dnySlozeni = [...new Set(radky.map((r) => r.slozeniK).filter((d): d is string => !!d))].sort();
  const obdobi = dnySlozeni.length ? (dnySlozeni.length === 1 ? datumIso(dnySlozeni[0]) : `${datumIso(dnySlozeni[0])} až ${datumIso(dnySlozeni[dnySlozeni.length - 1])}`) : null;
  const maShodu = radky.some((r) => r.shoda != null);
  return (
    <section data-sekce="slozeni-tematu" className="pb-10" aria-labelledby="slozeni-tematu-h">
      <SectionHead id="slozeni-tematu-h" title={nadpis} desc={`${radky.length} největších fondů vedle sebe: kolik firem drží, jakou váhu má 10 největších pozic a kolik z nich je i v indexu ${popis}.`} />
      {vety.length > 0 && <p className="mb-4 max-w-3xl text-[15px] leading-relaxed text-slate-700" data-slozeni-vety>{vety.join(' ')}</p>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="hidden md:grid md:grid-cols-[minmax(0,1.3fr)_5.5rem_7.5rem_minmax(0,2fr)_7rem] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>Fond</span><span className="text-right">Firem</span><span className="text-right">10 největších</span><span>Tři největší pozice</span>{maShodu ? <span className="text-right">Shoda s {popis}</span> : <span />}
        </div>
        <ul className="divide-y divide-slate-100">
          {radky.map((r) => (
            <li key={r.isin} data-slozeni-isin={r.isin} data-top10={r.top10 ?? ''} data-shoda={r.shoda ?? ''} data-slozeni-k={r.slozeniK ?? ''} className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-4 py-3 text-sm md:grid-cols-[minmax(0,1.3fr)_5.5rem_7.5rem_minmax(0,2fr)_7rem] md:items-center md:gap-3">
              <Link href={`/etf/${r.isin}`} className="col-span-2 min-w-0 font-semibold text-slate-900 hover:text-teal-700 md:col-span-1">
                {r.ticker ?? shortName(r.nazev)}<span className="block truncate text-xs font-normal text-slate-500">{shortName(r.nazev)}</span>
              </Link>
              <span className="text-slate-700 md:text-right"><span className="text-slate-500 md:hidden">Firem: </span>{r.pocetPozic != null ? r.pocetPozic.toLocaleString('cs-CZ') : '—'}</span>
              <span className="text-slate-700 md:text-right"><span className="text-slate-500 md:hidden">10 největších: </span>{r.top10 != null ? pct1(r.top10) : '—'}</span>
              <span className="col-span-2 text-slate-700 md:col-span-1">
                <span className="text-slate-500 md:hidden">Největší: </span>
                {r.top3.map((p, i) => <span key={p.name}>{i > 0 ? ', ' : ''}{p.name}{NB_}<span className="text-slate-500">{pct1(p.weight)}</span></span>)}
              </span>
              <span className="col-span-2 text-slate-700 md:col-span-1 md:text-right">
                {maShodu && <><span className="text-slate-500 md:hidden">Shoda s {popis}: </span>{r.shoda != null ? `${r.shoda} z${NB_}10` : '—'}</>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        {obdobi ? `Složení podle emitentů k ${obdobi} (zveřejňuje se se zpožděním několika týdnů). ` : ''}
        „10 největších“ = podíl 10 největších pozic na majetku fondu.{maShodu ? ` „Shoda“ = kolik z 10 největších pozic fondu je i mezi 10 největšími pozicemi indexu ${popis} (${srovnaniNazev ? shortName(srovnaniNazev) : popis}${srovnaniK ? `, složení k ${datumIso(srovnaniK)}` : ''}).` : ''}
      </p>
    </section>
  );
}

/**
 * Kterou dimenzi složení preferovat v infografice podle typu kategorie.
 * Sektorové/tematické kategorie ukážou top pozice (co konkrétně držíte),
 * ostatní geografické rozložení. Fallback řeší sama komponenta.
 */
function preferredDimension(slug: string): 'country' | 'sector' | 'holding' {
  const holdingFirst = [
    'technologicke', 'ai-', 'nasdaq', 'cloud', 'robotika', 'kyberbezpecnost',
    'healthcare', 'biotechnologie', 'financni', 'energeticke', 'prumyslove',
    'spotrebitelske', 'infrastrukturni', 'defense', 'clean-energy',
    'obnovitelne', 'realitni', 'nemovitostni', 'value', 'growth', 'small-cap',
    'dividendove', 'ai-etf', 'kyber',
  ];
  if (holdingFirst.some((k) => slug.includes(k))) return 'holding';
  return 'country';
}

/* Kategorie, u kterých dává smysl odkázat na pilíř „Světové ETF – který index“
   (porovnání MSCI World / FTSE All-World / ACWI / S&P 500 napříč žebříčky).
   Silo: pilíř = hub „který index“, žebříček = užší seznam pro daný index. */
const WORLD_INDEX_SLUGS = new Set([
  'nejlepsi-celosvetove-etf', 'nejlepsi-msci-world-etf', 'nejlepsi-sp500-etf',
  'nejlepsi-americke-etf', 'nejlepsi-evropske-etf', 'nejlepsi-emerging-markets-etf',
  'nejlepsi-technologicke-etf', 'nejlevnejsi-etf',
]);

/* Proklik do srovnávače s předvyplněným filtrem – jen tam, kde filtr srovnávače odpovídá kategorii
   (index = kanonický název z src/utils/indexNormalization.ts, kat = třída aktiv). Jinde obecný odkaz. */
/* Odkaz pod tabulkou. `prah: true` = přidat práh velikosti žebříčku (minvel), ať srovnávač neukáže tisíce fondů pod prahem.
   3.4: i velké žebříčky nad PLNA_DO (Největší, Nejlevnější, akumulační, distribuční) mají odkaz na celý seznam ve srovnávači
   se stejným řazením jako tabulka – dřív končily u 300 řádků jen obecným „Všechny fondy ve srovnávači“. */
const SROVNAVAC: Record<string, { q: string; text: string; prah?: boolean }> = {
  'nejlepsi-etf-2026': { q: '', text: 'Všechny fondy ve srovnávači', prah: true },
  'nejlevnejsi-etf': { q: 'sort=ter&smer=asc', text: 'Všechny fondy podle TER ve srovnávači', prah: true },
  'nejlepsi-akumulacni-etf': { q: 'vyplata=acc', text: 'Všechny akumulační fondy ve srovnávači', prah: true },
  'nejlepsi-distribucni-etf': { q: 'vyplata=dist', text: 'Všechny distribuční fondy ve srovnávači', prah: true },
  'nejlepsi-sp500-etf': { q: `index=${encodeURIComponent('S&P 500')}`, text: 'Fondy na S&P 500 ve srovnávači' },
  'nejlepsi-msci-world-etf': { q: `index=${encodeURIComponent('MSCI World')}`, text: 'Fondy na MSCI World ve srovnávači' },
  'nejlepsi-nasdaq-etf': { q: `index=${encodeURIComponent('Nasdaq 100')}`, text: 'Fondy na Nasdaq-100 ve srovnávači' },
  'nejlepsi-akciove-etf': { q: 'kat=Akcie', text: 'Všechny akciové fondy ve srovnávači', prah: true },
  'nejlepsi-dluhopisove-etf': { q: 'kat=Dluhopisy', text: 'Všechny dluhopisové fondy ve srovnávači', prah: true },
  'nejlepsi-komoditni-etf': { q: 'kat=Komodity', text: 'Všechny komoditní fondy ve srovnávači', prah: true },
};

/* Související průvodce a analýzy (SEO audit kola 6): žebříček = srovnání VŠECH fondů („nejlepší S&P 500 ETF“),
   /jaky-sp500-etf = průvodce výběrem mezi hlavními fondy („jaký S&P 500 ETF vybrat“) – prolinkované obousměrně,
   ať si stránky nekonkurují. Faktorové analýzy (/faktorove-etf/*) měly jen po jednom interním odkazu. */
const SOUVISI: Record<string, { href: string; text: string }[]> = {
  'nejlepsi-sp500-etf': [{ href: '/jaky-sp500-etf', text: 'Jaký S&P 500 ETF vybrat: CSPX, VUAA, SPYL, nebo VUSA?' }],
  'nejlepsi-value-etf': [{ href: '/faktorove-etf/value', text: 'Value faktor v datech: jak si vedl v korunách' }],
  'nejlepsi-small-cap-etf': [{ href: '/faktorove-etf/small-cap', text: 'Malé firmy (small cap) v datech: výnos a propady v korunách' }],
  'nejlepsi-dividendove-etf': [{ href: '/faktorove-etf/dividendove-akcie', text: 'Dividendové akcie v datech: výnos v korunách' }],
};

/** Varianty indexu s jinou metodikou – nevyhrávají „nejvyšší výnos“ (liší se metodikou, ne kvalitou fondu;
 *  revize 18. 10. 2026: v S&P 500 vyhrával „S&P 500 Leaders“). */
const VARIANTA = /\b(ESG|SRI|Screened|Scored|Leaders|Paris|Climate|PAB|CTB|Equal Weight|Hedged|Islamic|Active|Enhanced|Socially Responsible|Low Carbon|Fossil)\b/i;

/** Varianta indexu „ex-…“ (EM ex-China, Europe ex UK…) = jiný trh než hlavní index kategorie (kolo 7, 22. 10. 2026:
 *  v Emerging markets vyhrával „Nejvýkonnější“ 84X0 EM ex-China +91,6 %). Na karty se nevybírá – v tabulce zůstává. */
const EX_VARIANTA = /\bex[- ][a-z]/i;
/** Kde „ex-“ na kartách smí být: široké smíšené seznamy (všechny fondy) a Asie a Pacifik (MSCI Pacific ex Japan je
 *  tam hlavní index kategorie, ne odbočka). */
const EX_NA_KARTACH = new Set(['nejlepsi-etf-2026', 'nejlepsi-akciove-etf', 'nejlepsi-dluhopisove-etf', 'nejlevnejsi-etf',
  'nejlepsi-akumulacni-etf', 'nejlepsi-distribucni-etf', 'nejlepsi-esg-etf', 'nejlepsi-asijsko-pacificke-etf']);

/** Nezlomitelná pomlčka v rozsahu čísel („0‑1yr“, „1‑3yr“) – „Bond 0-1yr“ se v tabulce lámal na pomlčce (kolo 7). */
const nezlomitelne = (s: string) => s.replace(/(\d)-(\d)/g, '$1\u2011$2');

/** Měna zajištění třídy fondu („EUR“…), „ano“ = zajištěná bez poznané měny, null = nezajištěná.
 *  JEDNA funkce pro celý web (src/utils/hedgingDetection.ts) – stejná jako srovnávač a porovnání. */
function zajisteni(nazev: string): string | null {
  const h = detectHedging(nazev);
  return h.isHedged ? h.hedgedCurrency ?? 'ano' : null;
}

/** Krátký název fondu: bez „UCITS ETF…“ a koncové závorky. (shortName z CategoryUI maže všechno od první
 *  závorky po poslední – „UBS ETF (CH) Gold (USD) A-dis“ pak bylo „UBS ETF A-dis“.) */
function nazevFondu(n: string): string {
  let k = n.replace(/\s+UCITS\b.*$/i, '')
    // Kolo 6: švýcarské fondy nemají „UCITS“ – třída na konci zůstávala („UBS ETF (CH) Gold (USD) A-dis“,
    // „Swisscanto (CH) Gold ETF EA EUR“). Kód třídy pryč; měnu a zajištění ukazuje druhý řádek / „· USD“.
    .replace(/\s+(?:ETF|ETC|ETP)\s+EAH?\s+[A-Z]{3}\b.*$/, '')
    .replace(/\s+[AIUE]-(?:acc|dis)\s*$/i, '');
  for (let i = 0; i < 3; i++) k = k.replace(/\s+(?:hedged\s+)?\((?:USD|EUR|CHF|GBP|JPY)\)\s*$/i, '');
  k = k.replace(/\s+\([^()]*\)\s*$/, '').replace(/\bETF\s+\(CH\)/, '(CH)').trim();
  return k || n;
}

/** Krátké názvy pro tabulku: když dva fondy vyjdou stejně (6× „UBS MSCI ACWI SF“), připojí se měna třídy.
 *  Kolo 5 (19. 10. 2026): dřív syrový konec názvu („· 1C“, „· 4C“, „· USD acc“ vs „· USD Acc“, „· USD Ukdis“).
 *  Teď normalizovaně ze sdílené funkce (src/lib/nazevFondu.ts): v názvu jen měna třídy, výplatu (akumulační/
 *  distribuční) a měnové zajištění ukazuje druhý řádek; kód třídy se neukazuje. Revize kola 2: řádky nešly odlišit. */
function kratkeNazvy(fondy: { name: string; distribution_policy?: string | null; ticker?: string | null }[]): string[] {
  const kratke = fondy.map((f) => nazevFondu(f.name));
  const duplicity = (xs: string[]) => {
    const pocet = new Map<string, number>();
    xs.forEach((k) => pocet.set(k, (pocet.get(k) ?? 0) + 1));
    return (k: string) => (pocet.get(k) ?? 0) > 1;
  };
  // 1) měna třídy („· USD“), 2) celá třída – výplata, měna, zajištění („· Acc · USD“, „· Dist · zajištěno do EUR“).
  // SEO audit 6b: 5× „UBS MSCI ACWI SF“, 2× „… · USD“ se v tabulce nedaly rozlišit. Kolo 7: ticker se do názvu už
  // NEpřidává – řádek ho ukazuje hned pod názvem („… 1-3yr · Acc (IS0F)“ + „IS0F“ = ticker dvakrát).
  const dupl1 = duplicity(kratke);
  const krok1 = kratke.map((k, i) => {
    if (!dupl1(k)) return k;
    const mena = tridaFondu(fondy[i].name).mena;
    return mena ? `${k}\u00a0· ${mena}` : k;
  });
  const dupl2 = duplicity(krok1);
  const krok2 = krok1.map((k, i) => {
    if (!dupl2(k)) return k;
    const t = tridaText(tridaFondu(fondy[i].name, fondy[i].distribution_policy));
    return t ? `${kratke[i]}\u00a0· ${t}` : k;
  });
  return krok2.map(nezlomitelne);
}

/** Indexové kategorie: fondy sledují STEJNÝ podklad (index, kov, bitcoin) a liší se hlavně poplatkem a třídou.
 *  „Nejvýkonnější“ by tu ukazoval šum (rozdíl 1–2 p. b. mezi třídami) – místo něj neutrální „Jak vybrat“. */
/** Široké smíšené žebříčky: karta „Nejvýkonnější“ ZÁMĚRNĚ chybí (ZAMERNA-ROZHODNUTI.md, kolo 6) – vyhrávaly úzké
 *  sektorové sázky (polovodiče +228 %, konvertibilní dluhopisy +45 %) a první velké zelené číslo působilo jako tip. */
// Kolo 8: i nejlevnější, akumulační a distribuční – výběr podle poplatku/třídy, ne podle trhu (vyhrávaly polovodiče
// +296 % a Staked Solana +303,8 %).
const BEZ_VYKONU = new Set(['nejlepsi-etf-2026', 'nejlepsi-akciove-etf', 'nejlepsi-dluhopisove-etf', 'nejlevnejsi-etf', 'nejlepsi-akumulacni-etf', 'nejlepsi-distribucni-etf']);

/** Žebříčky, kde se v jedné tabulce míchají akcie s dluhopisy, komoditami a peněžním trhem → štítek typu v řádku
 *  (SEO audit 6b, Markéta: v „Nejlepší ETF 2026“ nebylo poznat, že zlato je ETC a XEON peněžní trh). */
const SMISENE = new Set(['nejlepsi-etf-2026', 'nejlevnejsi-etf', 'nejlepsi-akumulacni-etf', 'nejlepsi-distribucni-etf', 'nejlepsi-esg-etf']);
function druhProduktu(kategorie: string | null | undefined, nazev: string): string | null {
  switch (kategorie) {
    case 'Komodity': return /\bUCITS\b/i.test(nazev) ? 'komodity' : 'ETC';
    case 'Krypto': return 'krypto ETP';
    case 'Peněžní trh': return 'peněžní trh';
    case 'Dluhopisy': return 'dluhopisy';
    case 'Nemovitosti': return 'nemovitosti';
    default: return null;
  }
}

/** Práh velikosti pro karty „Vybrané podle dat“ – stejný jako homepage (MIN_VELIKOST_VITEZE v src/lib/trhy.ts). */
const PRAH_KARET = 100;

/** Burza pro rozlišení stejného tickeru („GOLD“ = Amundi Physical Gold na Euronextu i EUWAX Gold ve Stuttgartu). */
function burzaTickeru(e: Record<string, unknown>, ticker: string): string | null {
  for (let i = 1; i <= 10; i++) {
    if (String(e[`exchange_${i}_ticker`] ?? '').trim() !== ticker) continue;
    const b = String(e[`exchange_${i}_name`] ?? '').trim();
    if (!b) continue;
    return b.replace(/^Euronext\s+/i, '').replace(/\s+Stock Exchange$/i, '').replace(/^London$/, 'Londýn')
      .replace(/^Borsa Italiana$/i, 'Milán').replace(/^SIX Swiss Exchange$/i, 'SIX').replace(/^XETRA$/i, 'Xetra');
  }
  return null;
}

/** Ticker pro žebříček: když stejný ticker mají v jednom žebříčku různé fondy, připojí se burza (kolo 6). */
function tickeryBezDuplicit(fondy: ETFBasicInfo[]): Map<string, string | null> {
  const tk = fondy.map((e) => zobrazovanyTicker(e as unknown as Record<string, unknown>));
  const kolik = new Map<string, number>();
  tk.forEach((t) => { if (t) kolik.set(t, (kolik.get(t) ?? 0) + 1); });
  return new Map(fondy.map((e, i) => {
    const t = tk[i];
    if (!t || (kolik.get(t) ?? 0) < 2) return [e.isin, t];
    const b = burzaTickeru(e as unknown as Record<string, unknown>, t);
    return [e.isin, b ? `${t} (${b})` : `${t} · ${e.isin}`];
  }));
}

const INDEXOVE: Record<string, 'akcie' | 'komodita' | 'krypto'> = {
  'nejlepsi-sp500-etf': 'akcie', 'nejlepsi-msci-world-etf': 'akcie', 'nejlepsi-nasdaq-etf': 'akcie',
  'nejlepsi-celosvetove-etf': 'akcie', 'nejlepsi-dax-etf': 'akcie', 'nejlepsi-stoxx600-etf': 'akcie', 'nejlepsi-ftse100-etf': 'akcie',
  // Kolo 7 (22. 10. 2026): „Nejvýkonnější“ v Emerging markets vyhrávaly jiné trhy a metodiky (EM ex-China +91,6 %, Value
  // faktor, ESG, Islamic); mezi fondy na hlavní index (MSCI EM / EM IMI / FTSE EM) je rozdíl jen šum tříd → jako indexové.
  'nejlepsi-emerging-markets-etf': 'akcie',
  'nejlepsi-zlato-etf': 'komodita', 'nejlepsi-stribro-etf': 'komodita', 'nejlepsi-bitcoin-etf': 'krypto',
};

// Revize 3. 12. 2026 (art director, kolo 9 mobilu): „Fondy sledují stejný index“ na celosvětových ETF neplatí (FTSE All-World,
// MSCI ACWI, ACWI IMI…), stejně u rozvíjejících se trhů (MSCI EM, EM IMI, FTSE EM). Indexové chování stránky (bez karty
// „Nejvýkonnější“) zůstává, jen texty říkají „podobné indexy“. Hlídá kontrola „kolo12 stejný index“ v check-fund-data.mjs.
const VICE_INDEXU = new Set(['nejlepsi-celosvetove-etf', 'nejlepsi-emerging-markets-etf']);

/** Riziko „Hlavička: podrobnosti…“ → [hlavička, zbytek]. Hlavička jde do krátkého bodu, zbytek do rozbalení. */
function rozdelRiziko(t: string): [string, string] {
  const m = t.match(/^(.{8,90}?)(?::\s|\s[–-]\s|\.\s)([\s\S]+)$/);
  if (!m) return [t, ''];
  const zbytek = m[2].trim();
  return [m[1].trim(), zbytek.charAt(0).toUpperCase() + zbytek.slice(1)];
}

/** „Jak vybrat mezi fondy na stejný index“ – fakta, ne doporučení. Desktop: karta se seznamem.
 *  Mobil: jeden kompaktní rozbalovací řádek („1 TER · 2 velikost · …“), ať tabulka začíná výš. */
/** Kolo 5 (nezávislá začátečnice: „jedna věta obyčejnou češtinou nad tabulkou, čím se fondy liší“). Jen fakta o tom, co
 *  v seznamu je – žádné doporučení konkrétního fondu (jsme srovnávač). */
function uvodSeznamu(slug: string, indexova: 'akcie' | 'komodita' | 'krypto' | undefined): string {
  if (slug === 'nejlepsi-zlato-etf') return 'Na zlato jsou hlavně ETC – kupují se jako ETF a liší se hlavně poplatkem.';
  if (slug === 'nejlepsi-stribro-etf') return 'Na stříbro jsou hlavně ETC – kupují se jako ETF a liší se hlavně poplatkem.';
  if (slug === 'nejlepsi-bitcoin-etf') return 'Na bitcoin jsou ETP – kupují se jako ETF a liší se poplatkem a úschovou.';
  if (indexova === 'akcie' && VICE_INDEXU.has(slug)) return 'Fondy sledují podobné, ne stejné indexy – liší se šíří indexu, poplatkem a velikostí.';
  if (indexova === 'akcie') return 'Fondy sledují stejný index – liší se poplatkem, velikostí a dividendami.';
  if (slug === 'nejlepsi-dividendove-etf') return 'Fondy vyplácejí dividendy – liší se jejich výší, celkovým výnosem a poplatkem.';
  if (slug === 'nejlepsi-etf-2026' || slug === 'nejlevnejsi-etf' || slug === 'nejlepsi-akumulacni-etf' || slug === 'nejlepsi-distribucni-etf')
    return 'Jsou tu akcie, dluhopisy i komodity – nejdřív rozhoduje, do čeho fond investuje.';
  if (/dluhopis|high-yield/.test(slug)) return 'Fondy se liší tím, čí dluhopisy drží, na jak dlouho a v jaké měně.';
  return 'Fondy investují do různých trhů – o výnosu rozhoduje hlavně trh, pak poplatek.';
}

function JakVybrat({ druh, jenSeznam = false, podobne = false }: { druh: 'akcie' | 'komodita' | 'krypto' | 'siroke' | 'dividendy'; jenSeznam?: boolean; podobne?: boolean }) {
  const nadpis = druh === 'akcie' ? (podobne ? 'Jak vybrat mezi fondy na podobné indexy' : 'Jak vybrat mezi fondy na stejný index') : druh === 'siroke' ? 'Jak vybrat ETF ze žebříčku'
    : druh === 'dividendy' ? 'Jak vybrat dividendové ETF' : 'Jak vybrat mezi produkty na stejný podklad';
  const kdeKoupit: [string, string, React.ReactNode] = ['kde koupit', 'Kde ho koupíte', <>ne každý broker má každý fond. <Link href="/kde-koupit" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">Kde koupit</Link></>];
  // Kolo 3 (Markéta): návod chyběl právě na širokých žebříčcích (1 780 fondů), kde je výběr nejtěžší. Fakta, ne doporučení.
  const body: [string, string, React.ReactNode][] = druh === 'siroke' ? [
    ['trh', 'Trh nebo index', 'na co fond investuje (celý svět, USA, Evropa, jeden sektor…); fondy na různé trhy se liší výnosem i kolísáním'],
    ['poplatek', 'Poplatek ročně (TER)', 'strhává se každý rok z hodnoty fondu'],
    ['velikost', 'Velikost fondu', 'spravovaný majetek; malé fondy správci ruší častěji'],
    ['akum./dist.', 'Akumulační, nebo distribuční', 'dividendy fond reinvestuje, nebo vyplácí'],
    kdeKoupit,
  ] : druh === 'dividendy' ? [
    ['dividenda', 'Dividendový výnos', 'kolik fond vyplatil za posledních 12 měsíců; není zaručený, fond ho může snížit'],
    ['celkový výnos', 'Celkový výnos', 'dividendy plus změna ceny – vysoká dividenda neznamená vysoký celkový výnos'],
    ['poplatek', 'Poplatek ročně (TER)', 'strhává se každý rok z hodnoty fondu'],
    ['daň', 'Daň z dividend', <>vyplacené dividendy se v Česku daní. <Link href="/dane-z-etf" className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">Daně z ETF</Link></>],
    kdeKoupit,
  ] : [
    ['TER', 'Poplatek (TER)', 'strhává se každý rok z hodnoty fondu'],
    ['velikost', 'Velikost fondu', 'spravovaný majetek; malé fondy správci ruší častěji'],
    druh === 'akcie'
      ? ['akum./dist.', 'Akumulační, nebo distribuční', 'dividendy fond reinvestuje, nebo vyplácí']
      : druh === 'krypto'
        // SEO audit 6b (Markéta): u bitcoinu rozhoduje krytí a úschova, ne měnové zajištění.
        ? ['krytí', 'Krytí, úschova a emitent', 'zda je produkt krytý skutečným bitcoinem, kdo ho uschovává a kdo produkt vydává (ETP je dluhový cenný papír emitenta)']
        : ['zajištění', 'Zajištěná, nebo nezajištěná třída', 'zajištěná třída tlumí výkyvy dolaru vůči euru – vůči koruně ne'],
    kdeKoupit,
  ];
  const cislo = (i: number) => (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-teal-800 ring-1 ring-slate-200">{i + 1}</span>
  );
  // Kolo 7 mobilní revize (Markéta): Swap, PEA, IMI, ESG v názvech fondů nebyly nikde vysvětlené.
  // Jen na mobilu (rozbalení z věty nad seznamem) – na počítači odsouval tabulku o 146 px (desktop má zůstat beze změny).
  const slovnicek = jenSeznam && (druh === 'akcie' || druh === 'siroke' || druh === 'dividendy');
  const seznam = (
    <>
      <ol className="space-y-1.5 text-sm text-slate-700">
        {body.map(([, co, proc], i) => (
          <li key={co} className="flex gap-2">{cislo(i)}<span><span className="font-medium text-slate-900">{co}</span> – {proc}</span></li>
        ))}
      </ol>
      {slovnicek && (
        <p data-slovnicek className="mt-2.5 border-t border-slate-200 pt-2 text-[13px] leading-relaxed text-slate-600">
          <span className="font-medium text-slate-800">Zkratky v názvech:</span> Acc = akumulační, Dist = distribuční ·
          Swap = fond kopíruje index smlouvou s bankou místo nákupu akcií · ESG = bez části firem (např. zbraně, uhlí) ·
          IMI = i malé firmy · PEA = verze pro francouzský daňový účet, českému investorovi výhodu nedává.
        </p>
      )}
    </>
  );
  // Kolo 5: na mobilu se návod rozbaluje z věty nad seznamem – jen seznam bodů, bez vlastního rozbalovače.
  if (jenSeznam) return <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3" data-sekce="jak-vybrat">{seznam}</div>;
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70" data-sekce="jak-vybrat">
      <details className="group md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5">
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600"><ListChecks className="w-3.5 h-3.5 shrink-0" /> {nadpis}</span>
            <span className="mt-0.5 block truncate text-[13px] text-slate-700">{body.map(([k], i) => `${i + 1} ${k}`).join(' · ')}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-3.5 pb-3">{seznam}</div>
      </details>
      <div className="hidden md:block p-5">
        <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600"><ListChecks className="w-3.5 h-3.5" /> {nadpis}</h3>
        {seznam}
      </div>
    </div>
  );
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

const num = (v: unknown): number | null => (v == null || Number.isNaN(Number(v)) ? null : Number(v));
const fmtDatum = (d: Date) => d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
const pctKc = (v: number | null) =>
  v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`;
/** Skloňování „fond“ (1 fond, 2–4 fondy, 5+ fondů). */
const fondu = (n: number) => (n === 1 ? 'fond' : n >= 2 && n <= 4 ? 'fondy' : 'fondů');

export function generateStaticParams() {
  return Object.keys(categoryConfigs).map((slug) => ({ slug }));
}

/** Data žebříčku – JEDNOU za render (React cache): generateMetadata i stránka čtou stejné dotazy a stejný výpočet karet,
 *  takže titulek/popisek nemůžou ukázat jiné číslo než stránka a metadata nepřidávají žádný dotaz (free tier). */
const nactiZebricek = reactCache(async (slug: string) => {
  const cfg = categoryConfigs[slug];
  const [pocetDb, dataDatum, odlehle] = await Promise.all([getCategoryCount(cfg), getDataDatum(), odlehleIsiny()]);
  // Výpadek načtení dne dat = výjimka → ISR ponechá poslední dobrou verzi. 11. 11. 2026 se žebříček vládních dluhopisů
  // vykreslil bez „Data k“, bez odpovědi nahoře a s obecným popiskem a zůstal tak 24 h v ISR cache (pravidlo č. 1: každé
  // číslo má datum). Hlídá statická kontrola v scripts/check-fund-data.mjs (kolo6 seo zebricky).
  if (!dataDatum) throw new Error(`[zebricek ${slug}] den dat se nenačetl – ponechávám předchozí verzi stránky`);
  // Počet neznámý (chyba dotazu) → bezpečně 300 (dřívější chování), ne neomezený výpis.
  const limit = pocetDb != null && pocetDb <= PLNA_DO ? PLNA_DO : MAX_V_TABULCE;
  const all = await getTopETFsForCategory({ ...cfg, limit });
  // Kolo 6b: fond s výnosem mimo svůj trh (src/lib/vynosNeovereny.ts) – výnosy null → „—“ v tabulce, mimo karty/medián/odpověď.
  const etfs = bezOdlehlychVynosu(all, odlehle).filter((e) => e.ter_numeric != null || e.fund_size_numeric != null);
  // Počet fondů v kategorii: z DB (count), jinak aspoň kolik jsme načetli – nikdy nevymyšlený.
  const celkem = Math.max(pocetDb ?? 0, etfs.length);
  const prah = cfg.filters.minFundSize ?? 10;

  // Výběr podle dat: největší, nejlevnější, nejvýkonnější za 3 roky (při nedostatku 3R dat za 1 rok).
  const bySize = [...etfs].filter((e) => e.fund_size_numeric != null).sort((a, b) => (b.fund_size_numeric! - a.fund_size_numeric!));
  const indexova = INDEXOVE[slug];
  // „Nejvýkonnější“ jen u kategorií s různými podklady (sektory, regiony…), ne u indexových a širokých smíšených.
  const sVykonem = !indexova && !BEZ_VYKONU.has(slug);
  // Kolo 6: karty z CELÉ kategorie, ne z 300 načtených fondů. Když tabulka nenese všechno (velké kategorie,
  // žebříček řazený podle TER), načtou se kandidáti zvlášť lehkým dotazem – práh je vždy 100 mil. €.
  const castecneNacteno = celkem > etfs.length || cfg.sortBy === 'ter_numeric';
  const vyberDb0 = castecneNacteno ? await getVyberKarty(cfg, PRAH_KARET, sVykonem) : null;
  const vyberDb = vyberDb0 && {
    levne: bezOdlehlychVynosu(vyberDb0.levne, odlehle),
    nejvetsi: bezOdlehlehoVynosu(vyberDb0.nejvetsi, odlehle),
    velke: bezOdlehlychVynosu(vyberDb0.velke, odlehle),
    vsechny: vyberDb0.vsechny && bezOdlehlychVynosu(vyberDb0.vsechny, odlehle),
    nejvetsiJeCH: vyberDb0.nejvetsiJeCH,
    levneVse: vyberDb0.levneVse,
  };
  // Švýcarské fondy (sídlo CH, jeSvycarskyFond) se na karty nevybírají – v tabulce zůstávají se štítkem (SEO audit 6b).
  const mimoCH = (xs: ETFBasicInfo[]) => xs.filter((e) => !jeSvycarskyFond(e.isin, e.name));
  // Kolo 7: varianty „ex-…“ (jiný trh) na karty nejdou – kromě širokých seznamů a Asie a Pacifiku (EX_NA_KARTACH).
  const bezEx = EX_NA_KARTACH.has(slug) ? (xs: ETFBasicInfo[]) => xs : (xs: ETFBasicInfo[]) => xs.filter((e) => !EX_VARIANTA.test(e.name));
  const zdrojLevne = bezEx(castecneNacteno ? (vyberDb?.levne ?? []) : mimoCH(etfs));
  const zdrojVykon = bezEx(castecneNacteno ? (vyberDb?.vsechny ?? []) : mimoCH(etfs));
  const nejvetsi = castecneNacteno ? (bezEx(vyberDb?.velke ?? [])[0] ?? null) : (bezEx(mimoCH(bySize))[0] ?? null);
  const nejvetsiJeCH = castecneNacteno ? !!vyberDb?.nejvetsiJeCH : !!bySize[0] && jeSvycarskyFond(bySize[0].isin, bySize[0].name);
  // Nejvýkonnější: jen „čisté“ třídy (ne ESG/Screened/Leaders, ne měnově zajištěné – liší se metodikou nebo
  // měnou, ne kvalitou fondu) a fondy ≥ 100 mil. €. Momentum za 12 měsíců je u indexových kategorií spíš
  // šum (revize 18. 10. 2026) → primárně 3 roky v Kč, když je má aspoň 3 fondy.
  const jeEsgKategorie = /esg|udrzitel|klima|zajist|hedg|equal|stejne-vah/i.test(slug);
  // Kolo 7 (D1, 22. 10. 2026): do „Nejvýkonnějšího“ a mediánu jen fondy s výnosy ke STEJNÉMU dni jako „Data k …“
  // stránky – i 1–2 dny rozdílu jsou jiné období (dřív se vylučovalo až zpoždění > 3 pracovní dny).
  const denDat = dataDatum ? dataDatum.toISOString().slice(0, 10) : null;
  const kandidati = zdrojVykon.filter((e) => (e.fund_size_numeric ?? 0) >= PRAH_KARET && (jeEsgKategorie || (!VARIANTA.test(e.name) && !zajisteni(e.name)))
    && denDat != null && datumVynosuIso(e) === denDat);
  // Nejnižší poplatek = PRAVIDLO HOMEPAGE (porovnejNejlevnejsi v src/lib/trhy.ts): nejnižší TER > 0, při shodě
  // akumulační třída, pak větší fond; jen fondy nad 100 mil. € a bez měnového zajištění.
  const jeZajistKategorie = /zajist|hedg/i.test(slug);
  const proPravidlo = (e: ETFBasicInfo) => ({ ter: e.ter_numeric, acc: distKind(e.distribution_policy) === 'acc', velikost: e.fund_size_numeric, r1: e.return_1y });
  const byTer = zdrojLevne
    .filter((e) => e.ter_numeric != null && e.ter_numeric > 0 && (e.fund_size_numeric ?? 0) >= PRAH_KARET && (jeZajistKategorie || !zajisteni(e.name)))
    .sort((a, b) => porovnejNejlevnejsi(proPravidlo(a), proPravidlo(b)));
  // Kolo 7 mobilní revize (Markéta, 3. 12. 2026): „FUSD 0,25 %, stejný poplatek mají ještě 3 fondy v celé kategorii“, tabulka
  // ukázala 5. Počet vynechával švýcarské fondy a varianty „ex-…“ (LGGE), které se jen nevybírají na kartu. Teď počítá přesně
  // to, co věta říká: všechny fondy nad PRAH_KARET bez měnového zajištění se stejným TER (hlídá kontrola „kolo11 stejný TER“).
  const zdrojStejny = castecneNacteno ? (vyberDb?.levneVse ?? []) : etfs;
  const stejnyTer = byTer[0] ? zdrojStejny.filter((e) => e.isin !== byTer[0].isin && e.ter_numeric === byTer[0].ter_numeric
    && (e.fund_size_numeric ?? 0) >= PRAH_KARET && (jeZajistKategorie || !zajisteni(e.name))).length : 0;
  // Revize 2. 12. 2026 (dividendové: titulek „TER od 0,12 %“, karta 0,25 %, tabulka 0,12 %; test na mobilu: „dlaždice
  // odporuje tabulce“): když je v tabulce fond s nižším poplatkem nebo vyšším výnosem než na kartě, karta ho jmenuje
  // a řekne, PROČ ho nevybírá (konkrétní důvod toho fondu, ne obecný seznam). Jen u žebříčků s celou kategorií v tabulce.
  const proc = (e: ETFBasicInfo, vykon = false): string[] => [
    ...(jeSvycarskyFond(e.isin, e.name) ? ['sídlo ve Švýcarsku – v Česku ho nabízí jen část brokerů'] : []),
    ...(zajisteni(e.name) && !(vykon ? jeEsgKategorie : jeZajistKategorie) ? ['měnově zajištěná třída'] : []),
    ...((e.fund_size_numeric ?? 0) < PRAH_KARET ? [`menší než ${PRAH_KARET}\u00a0mil.\u00a0€`] : []),
    ...(!EX_NA_KARTACH.has(slug) && EX_VARIANTA.test(e.name) ? ['jiný trh (varianta „ex-…“)'] : []),
    ...(vykon && !jeEsgKategorie && VARIANTA.test(e.name) ? ['jiná metodika indexu (ESG, faktor apod.)'] : []),
    ...(vykon && (denDat == null || datumVynosuIso(e) !== denDat) ? ['výnosy k jinému dni'] : []),
  ];
  const levnejsiVTabulce = !castecneNacteno && byTer[0]
    ? etfs.filter((e) => e.ter_numeric != null && e.ter_numeric > 0 && e.ter_numeric < byTer[0].ter_numeric! && proc(e).length)
      .sort((a, b) => a.ter_numeric! - b.ter_numeric!)[0] ?? null
    : null;
  // Kolo 9 (Markéta: „dvě závorky a dvě nejnižší čísla“): proč mají fondy s nižším poplatkem než karta smůlu – jen typy
  // (švýcarské, malé…), aby úvod mohl říct jednou krátkou větou „Nižší poplatek (od 0,12 %) mají jen švýcarské fondy.“
  // Kolo 9b (Markéta: „švýcarské nebo malé“ – CHDVD 10 mld. € je švýcarský, ne malý): každý typ s vlastním nejnižším TER.
  const nizsiDuvody = (() => {
    if (castecneNacteno || !byTer[0]) return [] as { d: string; od: number }[];
    const m = new Map<string, number>();
    for (const e of etfs.filter((x) => x.ter_numeric != null && x.ter_numeric > 0 && x.ter_numeric < byTer[0].ter_numeric!)) {
      const typy = [
        ...(jeSvycarskyFond(e.isin, e.name) ? ['švýcarské'] : []),
        ...((e.fund_size_numeric ?? 0) < PRAH_KARET ? ['malé'] : []),
        ...(zajisteni(e.name) && !jeZajistKategorie ? ['měnově zajištěné'] : []),
        ...(!EX_NA_KARTACH.has(slug) && EX_VARIANTA.test(e.name) ? ['úžeji zaměřené (ex-…)'] : []),
      ];
      for (const t of typy) m.set(t, Math.min(m.get(t) ?? Infinity, e.ter_numeric!));
    }
    return [...m].map(([d, od]) => ({ d, od })).sort((a, b) => a.od - b.od);
  })();
  const s3 = kandidati.filter((e) => e.return_3y_czk != null);
  const vykonObdobi: '3y' | '1y' = s3.length >= 3 ? '3y' : '1y';
  const byPerf = (vykonObdobi === '3y' ? s3 : kandidati.filter((e) => e.return_1y_czk != null))
    .sort((a, b) => vykonObdobi === '3y' ? (b.return_3y_czk! - a.return_3y_czk!) : (b.return_1y_czk! - a.return_1y_czk!));
  const hodnotaVykonu = (e: ETFBasicInfo) => (vykonObdobi === '3y' ? e.return_3y_czk : e.return_1y_czk)!;
  const medianVykonu = sVykonem && byPerf[0] ? median(byPerf.map(hodnotaVykonu)) : null;

  // „TER od“ (titulek) = nejnižší TER > 0 v CELÉ kategorii – jen když ho z načtených dat umíme ověřit:
  // celá kategorie v tabulce, žebříček řazený podle TER (první řádek), nebo práh žebříčku ≥ 100 mil. €
  // (pak lehký dotaz karet nese nejlevnější fondy celé kategorie). Jinak null → v titulku chybí.
  const terKladne = (xs: ETFBasicInfo[]) => xs.map((e) => e.ter_numeric).filter((t): t is number => t != null && t > 0);
  const terOd = !castecneNacteno ? (terKladne(etfs).length ? Math.min(...terKladne(etfs)) : null)
    : cfg.sortBy === 'ter_numeric' && cfg.sortOrder === 'asc' && cfg.filters.minTer === 0 ? (terKladne(etfs.slice(0, 1))[0] ?? null)
    : prah >= PRAH_KARET && vyberDb ? (terKladne(vyberDb.levne).length ? Math.min(...terKladne(vyberDb.levne)) : null)
    : null;

  const neovereneVynosy = etfs.filter((e) => odlehle.has(e.isin));

  return {
    cfg, etfs, pocetDb, celkem, prah, dataDatum, bySize, indexova, sVykonem, nejvetsi, nejvetsiJeCH, jeEsgKategorie,
    byTer, stejnyTer, levnejsiVTabulce, proc, castecneNacteno, vykonObdobi, byPerf, hodnotaVykonu, medianVykonu, terOd, neovereneVynosy, nizsiDuvody,
  };
});

type Zebricek = Awaited<ReturnType<typeof nactiZebricek>>;

/** Fond pro titulek/popisek/odpověď: krátký název, ticker a den, ke kterému platí jeho data. */
const fondSeo = (e: ETFBasicInfo): FondSeo => ({
  nazev: nazevFondu(e.name),
  ticker: zobrazovanyTicker(e as unknown as Record<string, unknown>),
  datum: datumVynosu(e),
});

/** Vstup pro src/lib/zebrickySeo.ts – jen čísla, která stránka sama ukazuje. */
function dataSeo(z: Zebricek): DataZebricku {
  const L = z.byTer[0];
  const V = z.nejvetsi;
  return {
    nazev: z.cfg.title,
    datum: z.dataDatum,
    celkem: z.celkem,
    prah: z.prah,
    terOd: z.terOd,
    nizsiDuvody: z.nizsiDuvody,
    nejlevnejsi: L && L.ter_numeric != null ? { ...fondSeo(L), ter: L.ter_numeric, stejnyTer: z.stejnyTer } : null,
    nejvetsi: V ? { ...fondSeo(V), velikost: num(V.fund_size_numeric), r1Kc: num(V.return_1y_czk), mimoCH: z.nejvetsiJeCH } : null,
    median: z.medianVykonu != null ? { hodnota: z.medianVykonu, obdobi: z.vykonObdobi, pocet: z.byPerf.length, bezVariant: !z.jeEsgKategorie } : null,
    prahKaret: PRAH_KARET,
    // Kolo 7: podklady pro popisek podle záměru stránky (zebrickySeo.ts, ZAMER). Největší = z tabulky řazené podle
    // velikosti (jen u takových žebříčků je pořadí úplné), bez švýcarských fondů jako karty; nejlevnější = pravidlo karty.
    slug: z.cfg.slug,
    topVelikost: z.cfg.sortBy === 'fund_size_numeric' ? {
      fondy: z.bySize.filter((e) => !jeSvycarskyFond(e.isin, e.name)).slice(0, 3)
        .map((e) => ({ ...fondSeo(e), velikost: num(e.fund_size_numeric)! })),
      mimoCH: z.bySize.slice(0, 3).some((e) => jeSvycarskyFond(e.isin, e.name)),
    } : undefined,
    topTer: z.byTer.slice(0, 3).map((e) => ({ ...fondSeo(e), ter: e.ter_numeric! })),
  };
}

/** Samostatný blok „Klíčová čísla k {datum}“ (kolo 7): stejná data jako popisek a odpověď nahoře. */
function KlicovaZebricku({ z }: { z: Zebricek }) {
  const m = z.byPerf.length ? median(z.byPerf.map(z.hodnotaVykonu)) : null;
  const k = klicovaCislaZebricku(dataSeo(z), m != null ? { hodnota: m, obdobi: z.vykonObdobi, pocet: z.byPerf.length } : null);
  return k ? <KlicovaCisla datum={k.datum} radky={k.radky} zdroje={k.zdroje} /> : null;
}

/**
 * ODPOVĚĎ NAHOŘE (kolo 7, 22. 10. 2026): nejvýš 2 krátké věty – 1) den dat, počet fondů a největší fond,
 * 2) nejnižší poplatek. Dřív 3 věty (první ~45 slov) a u dividendových/dluhopisových se v jednom odstavci míchal práh
 * žebříčku („nad 50 mil. €“) s prahem karet („nad 100 mil. €“) → práh karet jde do poznámky (vysvětlivka). Medián a výnos
 * ukazují karty. Čísla = karty stránky (dataSeo); fond s jiným dnem dat nese své datum. Titulek a popisek dál
 * src/lib/zebrickySeo.ts. Hlídá check-fund-data (kolo6 seo zebricky – začíná „K {den}“, počet = data-pocet-fondu; kolo7).
 */
function odpovedNahore(d: DataZebricku): { vety: string[]; poznamka: string | null } {
  if (!d.datum || d.celkem <= 0) return { vety: [], poznamka: null };
  const NB = '\u00a0';
  const den = datumText(d.datum);
  const kDni = (f: FondSeo) => (f.datum && datumText(f.datum) !== den ? ` (data k${NB}${datumText(f.datum)})` : '');
  const jmeno = (f: FondSeo) => (f.ticker ? `${f.nazev} (${f.ticker})` : f.nazev) + kDni(f);
  const L = d.nejlevnejsi, V = d.nejvetsi;
  const tentyz = !!L && !!V && L.nazev === V.nazev && L.ticker === V.ticker;
  const sloveso = d.celkem >= 2 && d.celkem <= 4 ? 'jsou' : 'je';
  // Kolo 8: úvod podle záměru stránky (ZAMER v src/lib/zebrickySeo.ts) – dřív měla „2026“, S&P 500, americké, akumulační
  // a nejlevnější tutéž úvodní větu „… největší je SXR8“ a druhou „Nejnižší poplatek má SPYL“. Nejvýš 2 věty, jeden práh.
  const zamer = zamerZebricku(d.slug);
  const zaklad = `K${NB}${den} ${sloveso} v${NB}žebříčku ${d.celkem.toLocaleString('cs-CZ')} ${fondu(d.celkem)} nad ${d.prah}${NB}mil.${NB}€`;
  // Kolo 4 (Markéta: „ještě 12“, v tabulce 8): počet je z celé kategorie, tabulka velkých žebříčků nese jen 300 fondů.
  // Práh karet (100 mil. €) do věty nepatří – úvod smí mít jen jeden práh (kontrola kolo7); vysvětluje ho ⓘ za větou.
  const dalsiTer = (n: number) => (n > 0 ? `, stejný ${n >= 2 && n <= 4 ? 'mají' : 'má'} ještě ${n} ${n === 1 ? 'další fond' : n <= 4 ? 'další fondy' : 'dalších fondů'}` : '');
  const velky = V && V.velikost != null ? `${jmeno(V)} s${NB}majetkem ${velikostText(V.velikost)}` : null;
  // Kolo 3 (Markéta, dividendové: titulek „TER od 0,12 %“ × věta „nejnižší má FUSD 0,25 %“): když je v žebříčku nižší TER,
  // věta řekne, mezi kterými fondy je to nejnižší (číslo prahu ne – ve větě smí být jen jeden práh; ⓘ za větou ho uvádí).
  // Kolo 8 (Markéta: titulek „TER od 0,12 %“ × úvod „FUSD 0,25 %“) – věta řekne i nejnižší poplatek celého žebříčku.
  const jinyMin = !!L && d.terOd != null && L.ter !== d.terOd;
  const duvody = d.nizsiDuvody ?? [];
  // Úvod smí mít nejvýš 2 věty (kontrola kolo7) → nižší poplatky jiných typů fondů jako dovětek téže věty.
  const castiNizsi = duvody.map((x) => `${x.d} fondy (od ${terText(x.od)})`);
  const nizsiDovetek = jinyMin
    ? (castiNizsi.length
      ? `; nižší mají už jen ${castiNizsi.slice(0, -1).join(', ')}${castiNizsi.length > 1 ? ' a ' : ''}${castiNizsi[castiNizsi.length - 1]}`
      : `; nižší (od ${terText(d.terOd!)}) mají jen fondy, které do tohoto srovnání nepočítáme`)
    : '';
  const levny = L ? `${jmeno(L)}: TER ${terText(L.ter)}${dalsiTer(L.stejnyTer)}${nizsiDovetek}` : null;
  const mimoCH = V?.mimoCH ? ' mimo švýcarské fondy' : '';
  let vety: string[];
  if (zamer && !tentyz && (velky || levny)) {
    const s1 = (pokr: string, zbytek: string | null) => `${zaklad}${pokr}${zbytek ? `; ${zbytek}` : ''}.`;
    if (zamer === 'nejlevnejsi') {
      vety = [s1(', seřazených od nejnižšího ročního poplatku (TER)', levny ? `nejnižší má ${levny}` : null)];
      if (velky) vety.push(`Největší z${NB}nich${mimoCH} je ${velky}.`);
    } else if (zamer === 'nejvetsi') {
      vety = [s1(' napříč akciemi, dluhopisy i komoditami', velky ? `největší${mimoCH} je ${velky}` : null)];
      if (levny) vety.push(`Nejnižší poplatek má ${levny}.`);
    } else if (zamer === 'index') {
      vety = [s1(` na index S&P${NB}500 (500 velkých amerických firem)`, velky ? `největší${mimoCH} je ${velky}` : null)];
      if (levny) vety.push(`Fondy na stejný index se liší hlavně poplatkem – nejnižší má ${levny}.`);
    } else if (zamer === 'trh') {
      vety = [s1(' na americké akcie – široký trh (S&P 500, MSCI USA) i Nasdaq-100', velky ? `největší${mimoCH} je ${velky}` : null)];
      if (d.median) vety.push(`Medián výnosu ${d.median.obdobi === '3y' ? 'za 3 roky' : 'za 12 měsíců'} v${NB}Kč je ${pctText(d.median.hodnota)} (${d.median.pocet.toLocaleString('cs-CZ')} ${fondu(d.median.pocet)}${d.median.bezVariant ? ' bez zajištěných a ESG tříd' : ''}).`);
      else if (levny) vety.push(`Nejnižší poplatek má ${levny}.`);
    } else {
      vety = [s1(', které dividendy nevyplácejí, ale reinvestují do fondu', velky ? `největší${mimoCH} je ${velky}` : null)];
      if (levny) vety.push(`Nejnižší poplatek mezi akumulačními třídami má ${levny}.`);
    }
  } else {
    let prvni = zaklad;
    if (V && V.velikost != null) {
      prvni += tentyz && L
        ? `; největší a zároveň nejlevnější${mimoCH} je ${jmeno(V)} – ${velikostText(V.velikost)}, TER ${terText(L.ter)}.`
        : `; největší${mimoCH} je ${jmeno(V)} s${NB}majetkem ${velikostText(V.velikost)}.`;
    } else prvni += '.';
    vety = [prvni];
    if (L && !tentyz) vety.push(`Nejnižší poplatek má ${levny}.`);
  }
  const poznamka = L || V
    ? `Největší a nejlevnější fond vybíráme mezi fondy nad ${d.prahKaret}${NB}mil.${NB}€ bez měnového zajištění (nejlevnější s TER vyšším než 0 %)${duvody.some((x) => x.d === 'malé') ? `; „malé“ = pod ${d.prahKaret}${NB}mil.${NB}€` : ''}.${d.prah !== d.prahKaret ? ` Žebříček sám bere fondy od ${d.prah}${NB}mil.${NB}€.` : ''}`
    : null;
  return { vety, poznamka };
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params;
  const cfg = categoryConfigs[slug];
  if (!cfg) return { title: 'Žebříček ETF', robots: { index: false, follow: false } };
  const d = dataSeo(await nactiZebricek(slug));
  return {
    // Absolutní titulek: značku webu přidává titulekZebricku jen tam, kde se vejde do ~65 znaků.
    title: { absolute: titulekZebricku(d) },
    description: popisekZebricku(d) ?? (cfg.metaDescription || cfg.description),
    alternates: { canonical: `/nejlepsi-etf/${slug}` },
  };
}

export default async function CategoryDetailPreview(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const cfg = categoryConfigs[slug];
  if (!cfg) notFound();

  const z = await nactiZebricek(slug);
  const {
    etfs, pocetDb, celkem, prah, bySize, indexova, sVykonem, nejvetsi, jeEsgKategorie,
    byTer, stejnyTer, levnejsiVTabulce, proc, castecneNacteno, vykonObdobi, byPerf, hodnotaVykonu, medianVykonu,
  } = z;
  // Datum dat: bez tichého fallbacku na dnešek (pravidlo č. 1) – když se nenačte, štítek „Data k“ chybí.
  const dataDate = z.dataDatum;
  const content = getCategoryContent(slug);
  const nejstarsi = nejstarsiDatum(etfs);
  const datumText = dataDate ? fmtDatum(dataDate) : '—';
  const prahText = `${PRAH_KARET} mil. €`;
  const dalsiFondy = (n: number) => (n === 1 ? 'další fond' : n <= 4 ? 'další fondy' : 'dalších fondů');
  // GEO „odpověď nahoře“: nejvýš 2 krátké věty z dat stránky s datem (kolo 7, odpovedNahore).
  const { vety: odpoved, poznamka: odpovedPoznamka } = odpovedNahore(dataSeo(z));
  // Kolo 4: na mobilu jen první část první věty (do středníku) a zbytek po „více“ – celé slovo, žádné useknutí, seznam výš.
  const celyUvod = odpoved.join(' ');
  const strednik = odpoved[0]?.indexOf('; ') ?? -1;
  const uvodA = strednik > 0 ? odpoved[0].slice(0, strednik) : (odpoved[0] ?? '');
  const uvodB = strednik > 0 ? celyUvod.slice(strednik) : odpoved.slice(1).join(' ') ? ` ${odpoved.slice(1).join(' ')}` : '';
  const souvisi = SOUVISI[slug] ?? [];

  const recos: { tag: string; icon: typeof Trophy; etf: ETFBasicInfo; hodnota: string; popis: string; pravidlo?: string; vyber?: string }[] = [];
  // Kolo 4 (všichni tři hodnotitelé): když má tabulka lepší číslo než dlaždice, dlaždice na mobilu řekne v titulku, z čeho vybírá.
  const kratce = (duvody: string[]) => duvody.map((d) => (/Švýcarsku/.test(d) ? 'mimo švýc. fondy' : /zajištěná/.test(d) ? 'bez zajištěných' : /menší než/.test(d) ? `nad ${PRAH_KARET}\u00a0mil.\u00a0€` : /ex-/.test(d) ? 'bez „ex-“ variant' : /metodika/.test(d) ? 'bez ESG a faktorů' : /jinému dni/.test(d) ? 'stejný den dat' : d))[0];
  const KRATCE: Record<string, string> = { 'Největší fond': 'Největší', 'Nejnižší poplatek': 'Nejlevnější' };
  let vyberVykonu: string | undefined;
  const pushReco = (tag: string, icon: typeof Trophy, etf: ETFBasicInfo | null | undefined, hodnota: string, popis: string, pravidlo?: string) => {
    if (!etf) return;
    const uz = recos.find((r) => r.etf.isin === etf.isin);
    // Kolo 6: když je nejvýkonnější zároveň největší (finanční ETF), karta se nezahodí – dostane oba štítky.
    if (uz) {
      uz.tag = `${KRATCE[uz.tag] ?? uz.tag} i ${tag.toLowerCase()}`;
      uz.pravidlo = [uz.pravidlo, `${tag}: ${hodnota.replace(/ /g, ' ')} ${popis}. ${pravidlo ?? ''}`.trim()].filter(Boolean).join(' ');
      return;
    }
    recos.push({ tag, icon, etf, hodnota, popis, pravidlo, vyber: tag === 'Nejnižší poplatek' && levnejsiVTabulce ? kratce(proc(levnejsiVTabulce)) : vyberVykonu });
  };
  pushReco('Největší fond', Trophy, nejvetsi, nejvetsi ? money(nejvetsi.fund_size_numeric) : '', 'spravovaný majetek',
    z.nejvetsiJeCH ? 'Největší fond mimo švýcarské fondy (sídlo CH) – ty v Česku nabízí jen část brokerů, proto je na karty nevybíráme; v tabulce zůstávají.' : undefined);
  const chPozn = levnejsiVTabulce ? ` V tabulce má nižší poplatek ${nazevFondu(levnejsiVTabulce.name)} (${ter(levnejsiVTabulce.ter_numeric)}) – na kartu ho nevybíráme: ${proc(levnejsiVTabulce).join(', ')}.` : '';
  pushReco('Nejnižší poplatek', Wallet, byTer[0], byTer[0] ? ter(byTer[0].ter_numeric) : '', 'roční poplatek',
    byTer[0] && stejnyTer > 0
      ? `Stejný poplatek ${ter(byTer[0].ter_numeric)} ${stejnyTer >= 2 && stejnyTer <= 4 ? 'mají' : 'má'} ${stejnyTer} ${dalsiFondy(stejnyTer)} – při shodě ukazujeme akumulační, pak větší fond. Jen fondy nad ${prahText} bez měnového zajištění.${chPozn}`
      : `Jen fondy nad ${prahText} bez měnového zajištění.${chPozn}`);
  if (sVykonem && byPerf[0]) {
    const v = hodnotaVykonu(byPerf[0]);
    const med = medianVykonu;
    const obdobi = vykonObdobi === '3y' ? 'za 3 roky' : 'za 12 měsíců';
    const hodnota3 = (e: ETFBasicInfo) => (vykonObdobi === '3y' ? e.return_3y_czk : e.return_1y_czk);
    const vyssiVTabulce = !castecneNacteno
      ? etfs.filter((e) => hodnota3(e) != null && hodnota3(e)! > v && proc(e, true).length).sort((a, b) => hodnota3(b)! - hodnota3(a)!)[0] ?? null
      : null;
    vyberVykonu = vyssiVTabulce ? kratce(proc(vyssiVTabulce, true)) : undefined;
    pushReco('Nejvýkonnější', TrendingUp, byPerf[0], pctKc(v),
      med != null ? `${obdobi} v Kč · medián ${pctKc(med)}` : `${obdobi} v Kč`,
      `Nejvyšší výnos ${obdobi} v Kč mezi ${byPerf.length} ${byPerf.length === 1 ? 'fondem' : 'fondy'} nad ${prahText}${jeEsgKategorie ? '' : ' (bez měnově zajištěných tříd a ESG variant)'}.`
        + (vyssiVTabulce ? ` V tabulce má vyšší výnos ${nazevFondu(vyssiVTabulce.name)} (${pctKc(hodnota3(vyssiVTabulce))}) – na kartu ho nevybíráme: ${proc(vyssiVTabulce, true).join(', ')}.` : ''));
  }
  // Co znamená „nejlepší“ – skutečná kritéria karet (kolo 6: slib „s nejdelší historií“ nic neplnil).
  const kriteria = ['největší fond', 'nejnižší poplatek',
    ...(recos.some((r) => /nejvýkonnější/i.test(r.tag)) ? [`nejvyšší výnos ${vykonObdobi === '3y' ? 'za 3 roky' : 'za 12 měsíců'} v Kč`] : [])];
  const slovoVyberu = slug === 'nejlevnejsi-etf' ? '„Nejlevnější“' : '„Nejlepší“';
  const kriteriaText = kriteria.length === 3 ? `${kriteria[0]}, ${kriteria[1]} a ${kriteria[2]}` : `${kriteria[0]} a ${kriteria[1]}`;

  // Tabulka – data pro klienta (bez fallbacku mezi měnami).
  // Jeden ticker webu (src/lib/ticker.ts); stejný ticker u dvou různých fondů v jednom žebříčku → s burzou.
  const tickery = tickeryBezDuplicit([...etfs, ...recos.map((r) => r.etf).filter((e) => !etfs.some((x) => x.isin === e.isin))]);
  const nazvy = kratkeNazvy(etfs.map((e) => ({ name: e.name, distribution_policy: e.distribution_policy, ticker: tickery.get(e.isin) ?? null })));
  const r1d = (v: unknown) => { const x = num(v as number | null); return x == null ? null : Math.round(x * 10) / 10; };
  const triNejvetsi = [...etfs].filter((e) => e.fund_size_numeric != null).sort((x, y) => Number(y.fund_size_numeric) - Number(x.fund_size_numeric)).slice(0, 3);
  const radky: RadekFondu[] = etfs.map((e, i) => {
    const k = distKind(e.distribution_policy);
    return {
      isin: e.isin,
      nazev: nazvy[i],
      ticker: tickery.get(e.isin) ?? null,
      emitent: e.fund_provider ?? null,
      rok: inceptionYear(e.inception_date),
      ter: num(e.ter_numeric),
      velikost: num(e.fund_size_numeric),
      // Kolo 8 (payload): výnosy zaokrouhlené na přesnost, kterou tabulka zobrazuje (1 desetinné místo, jako srovnávač) –
      // dřív 4 desetinná místa × 6 hodnot × 300 řádků. Měny se NEdopočítávají na klientu (přepočet kurzem by nebyl totožný s DB).
      r1: { CZK: r1d(e.return_1y_czk), EUR: r1d(e.return_1y), USD: r1d(e.return_1y_usd) },
      r3: { CZK: r1d(e.return_3y_czk), EUR: r1d(e.return_3y), USD: r1d(e.return_3y_usd) },
      typ: k === 'unknown' ? null : k,
      // Replikace (4. 12. 2026): jen známé hodnoty zdroje („Physical“, „Synthetic…“); prázdná = nic, nehádá se.
      ...((s) => (/synth|swap/.test(s) ? { repl: 'swap' as const } : /physical|full|sampl|optim/.test(s) ? { repl: 'fyzicky' as const } : {}))((e.replication ?? '').toLowerCase()),
      // Kolo 8 (payload): prázdné příznaky (null/false) se do dat pro klienta neposílají – 300 řádků × ~50 B.
      ...((z) => (z ? { zajisteni: z } : {}))(zajisteni(e.name)),
      ...((dv) => (dv ? { vynosyK: dv, vynosyPozadu: vynosyPozadu(e, dataDate) } : {}))(jineDatumVynosu(e, dataDate)),
      ...(jeSvycarskyFond(e.isin, e.name) ? { svycarsky: true } : {}),
      // Revize 2. 12. 2026: „—“ u velkého fondu bez důvodu v řádku – řádek ví, že výnos je skrytý záměrně.
      ...(z.neovereneVynosy.some((x) => x.isin === e.isin) ? { vynosSkryty: true as const } : {}),
      // Dividendový žebříček: dividendový výnos za 12 měsíců (ověřeno proti burze 3. 12. 2026, ZAMERNA-ROZHODNUTI.md).
      ...(slug === 'nejlepsi-dividendove-etf' ? { div: num(e.current_dividend_yield_numeric) } : {}),
      ...((d) => (d ? { druh: d } : {}))(SMISENE.has(slug) ? druhProduktu(e.category, e.name) : null),
    };
  });
  const maEtc = radky.some((r) => r.druh === 'ETC' || r.druh === 'krypto ETP');
  // Velké fondy (hlava katalogu, AUM ≥ HEAD_MIN_SIZE – ty jsou v sitemapě), které tabulka ve VÝCHOZÍM pohledu
  // neukáže (zajištěné třídy skryté, prvních KROK řádků) → serverový seznam odkazů, ať žádný detail z hlavy
  // nezůstane bez vnitřního odkazu (SEO audit 6b: 86 osiřelých detailů). Řazení výchozího pohledu = jako TabulkaFondu.
  const vychoziKlic = cfg.sortBy === 'ter_numeric' ? 'ter' : 'size';
  const vychoziPohled = radky
    .filter((r) => !r.zajisteni)
    .sort((a, b) => {
      if (vychoziKlic === 'size') return (b.velikost ?? -1) - (a.velikost ?? -1);
      const x = a.ter != null && a.ter > 0 ? a.ter : null, y = b.ter != null && b.ter > 0 ? b.ter : null;
      if (x == null || y == null) return x == null && y == null ? (b.velikost ?? 0) - (a.velikost ?? 0) : x == null ? 1 : -1;
      return x - y || Number(b.typ === 'acc') - Number(a.typ === 'acc') || (b.velikost ?? 0) - (a.velikost ?? 0);
    })
    .slice(0, RADKU_TABULKY_VYCHOZI);
  const videt = new Set(vychoziPohled.map((r) => r.isin));
  const dalsiVelke = radky.filter((r) => (r.velikost ?? 0) >= HEAD_MIN_SIZE && !videt.has(r.isin))
    .sort((a, b) => (b.velikost ?? 0) - (a.velikost ?? 0));
  const souvisejiciZebricky = (SOUVISEJICI[slug] ?? []).filter((x) => x !== slug && categoryConfigs[x]);

  const sr = SROVNAVAC[slug];
  // Odkaz „všechny … fondy“ nese i práh velikosti žebříčku – jinak srovnávač ukáže tisíce fondů místo počtu
  // ze žebříčku (kolo 6: „1 782 akciových“ vs. srovnávač bez prahu).
  const srovnavac = !sr ? { href: '/srovnani', text: 'Všechny fondy ve srovnávači' }
    : sr.prah ? { href: `/srovnani?${[sr.q, `minvel=${prah}`].filter(Boolean).join('&')}`, text: `${sr.text} (nad ${prah}\u00a0mil.\u00a0€)` }
    : { href: `/srovnani?${sr.q}`, text: sr.text };

  // Infografika „co v tom je“ – složení největšího fondu kategorie. Rozložení podle zemí jen když
  // něco říká: „USA 97 %“ u S&P 500 je informace s nulovou hodnotou → sektory.
  const flagship = nejvetsi ?? bySize[0];
  const composition = flagship ? await getFlagshipComposition(flagship.isin) : null;
  let prefer = preferredDimension(slug);

  // „Co v AI ETF doopravdy je“ (11. 12. 2026, src/lib/slozeniTematu.ts): složení největších fondů tématu vedle sebe
  // + shoda 10 největších pozic se širokým indexem. Bez měnově zajištěných tříd (stejné složení jako nezajištěná).
  const tema = SLOZENI_TEMATU[slug];
  let slozeniTematu: { nadpis: string; radky: RadekSlozeniTematu[]; vety: string[]; popis: string; srovnaniK: string | null; srovnaniNazev: string | null } | null = null;
  if (tema) {
    const naSlozeni = async (isin: string, ticker: string | null): Promise<SlozeniFondu | null> => {
      const c = await getFlagshipComposition(isin);
      return c ? { isin, ticker, nazev: c.name, pocetPozic: c.totalHoldings, holdings: c.holdings.map((h) => ({ name: h.name, weight: h.weight })), slozeniK: c.slozeniK } : null;
    };
    const kandidati = bySize.filter((e) => !zajisteni(e.name)).slice(0, tema.pocet + 3);
    const [srovnani, ...fondySlozeni] = await Promise.all([
      naSlozeni(tema.srovnani.isin, null),
      ...kandidati.map((e) => naSlozeni(e.isin, zobrazovanyTicker(e as unknown as Record<string, unknown>))),
    ]);
    const radky = fondySlozeni.filter((f): f is SlozeniFondu => !!f && f.holdings.length >= 3 && !!f.slozeniK)
      .slice(0, tema.pocet).map((f) => radekSlozeni(f, srovnani));
    if (radky.length >= 3) slozeniTematu = { nadpis: tema.nadpis, radky, vety: vetySlozeni(radky, tema.srovnani.popis), popis: tema.srovnani.popis, srovnaniK: srovnani?.slozeniK ?? null, srovnaniNazev: srovnani?.nazev ?? null };
  }
  if (prefer === 'country' && (composition?.countries?.[0]?.weight ?? 0) > 90) prefer = 'sector';

  // Reálně sledované indexy v kategorii (s odborným popisem) – datově řízené.
  // Dluhopisy: indexy se tříští na desítky variant (splatnost, měna, poskytovatel) – „Euro Government 2 z 259“.
  // Proto po rodinách (státní USA, státní eurozóna, firemní EUR…), kolo 6.
  const DLUHOPISOVE = ['nejlepsi-dluhopisove-etf', 'nejlepsi-vladni-dluhopisy-etf', 'nejlepsi-korporatni-dluhopisy-etf'];
  const rodiny = DLUHOPISOVE.includes(slug);
  const topIndexes = rodiny ? topBondFamilies(etfs) : topIndexesForCategory(etfs);
  const lead = categoryLead[slug] ?? cfg.description;
  // FAQ: „Pro koho“ (dřív dlouhý odstavec v boxu) jako první otázka; zbytek beze změny.
  const faqs = content ? [
    ...(content.forWhom ? [{ q: `K čemu investoři tyto fondy používají?`, a: content.forWhom }] : []),
    ...content.faqs,
  ] : [];
  const rizika = (content?.risks ?? []).slice(0, 3).map(rozdelRiziko);

  const faqSchema = faqs.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  } : null;

  const breadcrumbSchema = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Domů', item: 'https://etfpruvodce.cz/' },
      { '@type': 'ListItem', position: 2, name: 'Žebříčky ETF', item: 'https://etfpruvodce.cz/zebricky' },
      { '@type': 'ListItem', position: 3, name: cfg.title, item: `https://etfpruvodce.cz/nejlepsi-etf/${slug}` },
    ],
  };

  // Strukturovaná data = výchozí pohled tabulky (revize 2. 12. 2026): bez měnově zajištěných tříd a ve stejném pořadí.
  // U žebříčku nejlevnějších dřív začínala největším fondem (SXR8), tabulka nejlevnějším (SPYL). Hlídá kontrola-cisty-index.mjs.
  const proTer = (e: ETFBasicInfo) => ({ ter: e.ter_numeric, acc: distKind(e.distribution_policy) === 'acc', velikost: e.fund_size_numeric, r1: e.return_1y });
  const vychoziPoradi = (cfg.sortBy === 'ter_numeric'
    ? etfs.filter((e) => e.ter_numeric != null && e.ter_numeric > 0).sort((a, b) => porovnejNejlevnejsi(proTer(a), proTer(b)))
    : bySize).filter((e) => !zajisteni(e.name));
  const itemListSchema = vychoziPoradi.length > 0 ? {
    '@context': 'https://schema.org', '@type': 'ItemList', name: cfg.title,
    itemListElement: vychoziPoradi.slice(0, 10).map((e, i) => ({
      '@type': 'ListItem', position: i + 1,
      item: { '@type': 'FinancialProduct', name: shortName(e.name), identifier: e.isin, url: `https://etfpruvodce.cz/etf/${e.isin}` },
    })),
  } : null;

  const maSlozeni = slozeniPouzitelne(composition, prefer); // zlato, ropa: složení nemá smysl
  const slozeni = maSlozeni ? <CompositionInfographic comp={composition} prefer={prefer} fundLabel={flagship ? shortName(flagship.name) : undefined} /> : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      {itemListSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />}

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

      <main id="obsah" className="max-w-6xl mx-auto px-4 pb-28">
        {/* Breadcrumb */}
        <nav aria-label="Drobečková navigace" className="py-1.5 md:py-3 text-xs text-slate-500 flex items-center gap-1.5 min-w-0">
          <Link href="/" className="hover:text-slate-700">Domů</Link>
          <span>/</span>
          <Link href="/zebricky" className="hover:text-slate-700">Žebříčky</Link>
          <span>/</span>
          <span className="text-slate-700 truncate">{cfg.title}</span>
        </nav>

        {/* ÚVOD – krátký: název, jedna věta, počet fondů a datum. Žádná půlobrazovková infografika. */}
        <section data-sekce="uvod" className="pt-0 md:pt-2 pb-4 md:pb-6">
          <h1 className="text-[28px] max-[360px]:text-2xl md:text-4xl font-bold tracking-tight leading-tight text-slate-900">{cfg.title}</h1>
          {/* Odpověď nahoře (SEO/GEO, kolo 6): fakta z dat stránky s datem – počet, nejnižší poplatek, největší fond, výnos v Kč. */}
          {/* Mobil (revize 2. 12. 2026): odpověď má 6–7 řádků a tatáž čísla jsou hned pod ní v kartách → ukazují se 2 řádky
              (datum a počet fondů) a zbytek na klepnutí. Jen vzhled (line-clamp + zaškrtávací pole), v HTML je text celý. */}
          {odpoved.length > 0 && (
            <div className="relative mt-2 max-w-3xl">
              <input type="checkbox" id="odpoved-cela" aria-label="Zobrazit celou úvodní větu" className="peer sr-only" />
              {/* Kolo 4 (obě Markéty: věta useknutá uprostřed slova): na mobilu celá první věta, další věty po „více“. */}
              {/* Text odpovědi v <p> zůstává čistý (čte ho noční kontrola i vyhledávače); „… více / méně“ jsou mimo něj.
                  Na mobilu je <p> řádkový prvek, aby „… více“ navázalo na konec první části věty. */}
              <p data-odpoved="zebricek" className="max-md:inline text-sm md:text-base text-slate-800 leading-relaxed peer-checked:[&_.dalsi]:inline">{uvodA}
                {uvodB && <span className="dalsi hidden md:inline">{uvodB}</span>}
                {odpovedPoznamka && <span className={uvodB ? 'dalsi hidden md:inline' : ''}>{' '}<InfoTip label={odpovedPoznamka}>{null}</InfoTip></span>}</p>
              {uvodB && <label htmlFor="odpoved-cela" data-odpoved-vice className="md:hidden peer-checked:hidden relative cursor-pointer whitespace-nowrap text-sm font-medium text-teal-700 after:absolute after:-inset-2.5 after:content-['']">… více</label>}
              {uvodB && <label htmlFor="odpoved-cela" className="hidden peer-checked:inline md:!hidden cursor-pointer whitespace-nowrap text-sm font-medium text-teal-700"> méně</label>}
            </div>
          )}
          {/* Mobil: s odpovědí nahoře se popis kategorie neukazuje (zůstává v HTML) – ať tabulka nezačíná až pod ohybem (kolo 6). */}
          <p className={`mt-2 max-w-2xl text-sm md:text-[15px] text-slate-600 leading-relaxed ${odpoved.length > 0 ? 'hidden md:block' : ''}`}>{nbsp(lead)}</p>
          {souvisi.length > 0 && (
            <p className="hidden md:flex mt-1.5 flex-wrap gap-x-4 gap-y-1 text-sm">
              {souvisi.map((l) => (
                <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">{l.text} <ArrowRight className="w-3.5 h-3.5 shrink-0" /></Link>
              ))}
            </p>
          )}
          {/* Co znamená „nejlepší“ (Markéta, kolo 4: nadpis „Nejlepší…“ a pak jen „největší a nejlevnější“) */}
          {/* Kolo 6: mobil – jedna krátká věta + vysvětlivka (tabulka začínala až na 770–970 px). */}
          {/* Kolo 8: na „Nejlevnější ETF“ nadpis „Nejlepší“ není – vysvětlení podle toho, co stránka opravdu řadí. */}
          <p className="hidden md:block mt-1.5 max-w-2xl text-sm text-slate-500 leading-relaxed">
            {slug === 'nejlevnejsi-etf'
              ? <>„Nejlevnější“ = seřazené podle ročního poplatku (TER); karty nahoře: {kriteriaText} (fondy nad {prahText}). Tabulku si seřadíte sami. Pořadí není placené ani doporučení.</>
              : <>{slovoVyberu} = vybrané podle faktů: {kriteriaText} (fondy nad {prahText}). Tabulku si seřadíte sami. Pořadí není placené ani doporučení.</>}
          </p>
          <div className="mt-1.5 md:mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
            {/* Mobil (kolo 2): „podle faktů, ne doporučení“ a datum dat v jednom řádku. */}
            <span className="md:hidden text-[13px] text-slate-500 inline-flex items-center gap-1">
              {slug === 'nejlevnejsi-etf' ? 'Podle poplatku, ne doporučení' : 'Podle faktů, ne doporučení'}
              {/* Kolo 7 (Markéta): bublina mluvila o „kartách nahoře“, které na mobilu nejsou. */}
              <InfoTip label={`Nic nedoporučujeme – fondy jen porovnáváme podle faktů. V seznamu ${castecneNacteno ? `je ${cfg.sortBy === 'ter_numeric' ? '300 nejlevnějších' : '300 největších'} z ${celkem.toLocaleString('cs-CZ')} fondů nad ${prah} mil. € (ostatní najdete ve srovnávači)` : `jsou fondy nad ${prah} mil. € – verze zajištěné proti kurzu a téhož fondu v jiné měně jsou sbalené (počet je nad seznamem)`}; seřadíte si ho sami podle velikosti, poplatku nebo výnosu. Pořadí není placené.`}>{null}</InfoTip>
            </span>
            {/* Kolo 7: počet fondů nejvýš 2× (odpověď nahoře + věta nad tabulkou) – s odpovědí tu zůstává jen práh. */}
            <span data-pocet-fondu={pocetDb ?? undefined} className={`${odpoved.length > 0 ? 'hidden md:inline-flex' : 'inline-flex'} items-center gap-1`}>
              {odpoved.length > 0
                ? <span>Fondy nad {prah}{'\u00a0'}mil.{'\u00a0'}€</span>
                : <span><strong className="font-semibold text-slate-900 tabular-nums">{celkem.toLocaleString('cs-CZ')}</strong> {fondu(celkem)} nad {prah}{'\u00a0'}mil.{'\u00a0'}€</span>}
              <InfoTip label={`V žebříčku jsou fondy se spravovaným majetkem aspoň ${prah} mil. €. Vynecháváme pákové a inverzní produkty a fondy, jejichž data nebyla 14 dní aktualizována.`}>{null}</InfoTip>
            </span>
            {dataDate && <AktualnostDat datum={dataDate} nejstarsi={nejstarsi} />}
          </div>
        </section>

        {/* VYBRANÉ PODLE DAT – tři fondy, každý s jedním hlavním číslem */}
        {/* Kolo 5 (nezávislá začátečnice 6,5 i art director 7): na mobilu dlaždice opakovaly první řádek tabulky, odporovaly
            jejímu řazení a zabíraly první obrazovku → na mobilu se neukazují (v HTML zůstávají, na počítači beze změny).
            Odpověď, čím se fondy liší, dává na mobilu věta nad seznamem (uvodSeznamu). */}
        {recos.length > 0 && (
          <section data-sekce="vybrane" className="hidden md:block pb-4 md:pb-8" aria-labelledby="vybrane-h">
            {/* Mobil: nadpis jen pro čtečky – štítky dlaždic („Největší fond“, „Nejnižší poplatek“) mluví samy. */}
            <h2 id="vybrane-h" className="sr-only md:not-sr-only md:mb-2 md:text-xs md:font-semibold md:uppercase md:tracking-wide md:text-slate-500">Vybrané podle dat</h2>
            {/* Kolo 5: karty se neroztahují na výšku nejvyšší karty v řadě (u S&P 500 měla „Největší fond“ velkou prázdnou spodní část). */}
            {/* Kolo 7: bez karty „Jak vybrat“ (široké a neindexové žebříčky) mají karty stejnou výšku (Nejlepší ETF 2026, akciové:
                „Největší“ a „Nejnižší poplatek“ různě vysoké); vedle vysoké „Jak vybrat“ zůstávají podle obsahu (kolo 5). */}
            {/* Mobil (revize 2. 12. 2026): dlaždice VEDLE sebe (štítek, číslo, fond) místo řádků pod sebou – 2–3 karty a návod
                „Jak vybrat“ zabíraly ~250 px před tabulkou. Návod je na mobilu pod seznamem fondů (TabulkaFondu podTabulkou). */}
            {/* Kolo 2 (art director): tři dlaždice vedle sebe měly na 375 px 109 px a jména „VanEc…“ – na mobilu jsou v posuvném
                pásu (třetí vykukuje), dvě zůstávají vedle sebe. Na dlaždici jen štítek, číslo, co číslo znamená a ticker. */}
            <div className={`${recos.length >= 3 ? '-mx-4 flex snap-x scroll-px-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:overflow-visible md:px-0' : `grid ${recos.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`} gap-2 md:gap-3 ${indexova ? 'md:items-start' : 'md:items-stretch'} ${recos.length + (indexova ? 1 : 0) === 2 ? 'md:grid-cols-2 lg:max-w-4xl' : 'md:grid-cols-3'}`}>
              {recos.map(({ tag, icon: Icon, etf, hodnota, popis, pravidlo, vyber }) => {
                const tk = tickery.get(etf.isin) ?? zobrazovanyTicker(etf as unknown as Record<string, unknown>);
                return (
                  <div key={etf.isin} className={`group relative min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 md:p-5 md:flex md:flex-col hover:border-teal-300 hover:shadow-sm transition-all ${recos.length >= 3 ? 'w-[42vw] min-w-[8.25rem] max-w-[10rem] shrink-0 snap-start md:w-auto md:max-w-none' : ''}`}>
                    <div className="absolute right-3 top-3 z-10 hidden md:block">
                      <CompareButton isin={etf.isin} label={tk ?? shortName(etf.name)} variant="row" />
                    </div>
                    <Link href={`/etf/${etf.isin}`} className="flex min-w-0 flex-col md:items-stretch">
                      {/* Mobil: krátký štítek malými písmeny („Největší“, „Nejlevnější“, „Nejvýkonnější“) – verzálky se do dlaždice nevešly. */}
                      <span className="order-1 inline-flex items-center gap-1 md:gap-1.5 md:min-h-6 text-[11px] md:text-xs font-semibold md:uppercase leading-tight md:tracking-wide text-teal-700">
                        <Icon className="hidden md:block w-3.5 h-3.5" />
                        <span className="md:hidden">{Icon === TrendingUp ? 'Nejvyšší výnos' : (KRATCE[tag] ?? tag)}{vyber && <span className="font-normal text-slate-500"> · {vyber}</span>}</span><span className="hidden md:inline">{tag}</span>
                      </span>
                      <span className="order-2 md:order-3 mt-0.5 md:mt-3 md:flex md:items-baseline md:justify-between md:gap-3 md:border-t md:border-slate-100 md:pt-3">
                        {/* Kolo 3 (art director): na mobilu výnos v neutrální barvě – velké zelené číslo působilo jako vítěz/tip. */}
                        <span className={`block text-lg md:text-2xl font-bold tabular-nums whitespace-nowrap ${Icon === TrendingUp ? 'text-slate-900 md:text-emerald-700' : 'text-slate-900'}`}>{hodnota}{Icon === TrendingUp && <span className="md:hidden text-xs font-semibold text-slate-600"> {popis.startsWith('za 3') ? 'za 3 roky' : 'za rok'}</span>}</span>
                        <span className="hidden md:inline text-xs text-slate-500 text-right leading-snug">{popis}</span>
                        {/* Mobil: co číslo znamená („majetek fondu“, „poplatek ročně“, „za 3 roky v Kč“) – všechny dlaždice stejná stavba. */}
                        <span className={`md:hidden block truncate text-[11px] leading-tight text-slate-500 ${pravidlo ? 'pr-4' : ''}`}><span className="text-[12px] font-semibold text-slate-800">{tk ?? etf.isin}</span> · {Icon === TrendingUp ? 'v Kč' : Icon === Wallet ? 'ročně' : 'majetek'}</span>

                      </span>
                      <span className="order-3 md:order-2 md:mt-2.5 flex items-center gap-2.5 min-w-0">
                        <span className="hidden md:inline-flex"><EmitentLogo nazev={etf.name} size={32} monogram={etf.fund_provider} /></span>
                        <span className="min-w-0">
                          {/* Mobil: ticker je u čísla (jméno v šířce dlaždice bylo useknuté do nesrozumitelna); celé jméno pro čtečky. */}
                          <span className="sr-only md:hidden">{nazevFondu(etf.name)}</span>
                          <span className="hidden md:block text-[15px] font-semibold leading-snug text-slate-900 group-hover:text-teal-800 line-clamp-2">{nezlomitelne(nazevFondu(etf.name))}</span>
                          <span className="hidden md:block text-xs text-slate-500">{tk ?? etf.isin}</span>
                        </span>
                      </span>
                    </Link>
                    {pravidlo && <p className="hidden md:block mt-2 text-[11px] leading-snug text-slate-500">{pravidlo}</p>}
                    {/* Mobil: pravidlo výběru ve vysvětlivce vpravo nahoře, ať dlaždice zůstane nízká. */}
                    {pravidlo && <span className="md:hidden absolute right-0 bottom-0"><InfoTip label={pravidlo}>{null}</InfoTip></span>}
                  </div>
                );
              })}
              {indexova && <div className="hidden md:block min-w-0"><JakVybrat druh={indexova} podobne={VICE_INDEXU.has(slug)} /></div>}
            </div>
            {/* Kolo 3 (Markéta): dlaždice „Nejlevnější 0,25 %“ × tabulka začínající 0,12 % – na mobilu jedna věta pod dlaždicemi
                (podrobný důvod u konkrétní karty v ⓘ, na počítači pod kartou). */}

          </section>
        )}

        {/* VŠECHNY FONDY KATEGORIE – řaditelná tabulka */}
        {radky.length > 0 && (
          <section data-sekce="tabulka" className="pb-10" aria-labelledby="tabulka-h">
            <TabulkaFondu nadpisId="tabulka-h" radky={radky} celkem={celkem} vychozi={cfg.sortBy === 'ter_numeric' ? 'ter' : 'size'} datum={datumText} srovnavac={srovnavac} prah={prah}
              indexovy={!!indexova}
              podklad={!indexova ? undefined : indexova !== 'akcie' ? 'podklad' : VICE_INDEXU.has(slug) ? 'podobne' : 'index'}
              bezTypu={/zlato|stribro|bitcoin|komoditni|ropa/.test(slug)}
              nadTabulkou={(
                <>
                  {/* Kolo 5: jedna věta, čím se fondy liší, a z ní rozbalitelný návod (jeden řádek místo dvou bloků). */}
                  <details data-uvod-seznamu className="group">
                    <summary className="cursor-pointer list-none text-sm leading-relaxed text-slate-700 [&::-webkit-details-marker]:hidden">
                      {uvodSeznamu(slug, indexova)}{' '}
                      <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-semibold text-teal-700">Jak vybrat<ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" /></span>
                    </summary>
                    <div className="mt-2"><JakVybrat jenSeznam druh={indexova ?? (slug === 'nejlepsi-dividendove-etf' ? 'dividendy' : 'siroke')} /></div>
                  </details>
                </>
              )}
              podTabulkou={souvisi.length > 0 ? (
                <>
                  {souvisi.length > 0 && (
                    <p className="flex flex-col text-sm">
                      {souvisi.map((l) => (
                        <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center gap-1 font-semibold text-teal-700 hover:text-teal-800">{l.text} <ArrowRight className="h-4 w-4 shrink-0" /></Link>
                      ))}
                    </p>
                  )}
                </>
              ) : undefined}
              pocetPoznamek={(z.neovereneVynosy.length > 0 ? 1 : 0) + (maEtc ? 1 : 0)}
              poznamky={z.neovereneVynosy.length > 0 || maEtc ? (
                <>
                  {z.neovereneVynosy.length > 0 && (
                    <p key="neoverene" data-vynos-neovereny className="mt-2 text-xs text-slate-500">
                      {/* Kolo 8: seznam zahrnuje i ověřené chyby zdroje a třídy, které nesedí s jinou třídou téhož fondu. */}
                      {z.neovereneVynosy.map((e) => tickery.get(e.isin) ?? nazevFondu(e.name)).join(', ')}: výnosy neukazujeme („—“) – {VYNOS_NEOVERENY_TEXT.replace(/^Výnosy za období neukazujeme: /, '')}
                    </p>
                  )}
                  {/* Kolo 4 (art director): žlutý box o ETC uprostřed „šuplíku“ pod seznamem → na mobilu jako poznámka. */}
                  {maEtc && <p className="md:hidden mt-2 pb-2 text-xs text-slate-500"><strong className="font-semibold text-slate-700">ETC a ETP nejsou klasické fondy:</strong> jde o dluhové cenné papíry emitenta kryté kovem nebo kryptoměnou; zlato a další komodity nevyplácejí dividendy ani úroky.</p>}
                </>
              ) : undefined} />
            {maEtc && (
              <p data-sekce="vysvetlivka-druhu" className="hidden md:block mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm leading-relaxed text-amber-900">
                <strong>ETC a ETP nejsou klasické fondy:</strong> jde o dluhové cenné papíry emitenta kryté kovem nebo kryptoměnou.
                Zlato a další komodity nevyplácejí dividendy ani úroky – výnos plyne jen ze změny ceny, která umí roky stagnovat nebo padat.
              </p>
            )}
            {dalsiVelke.length > 0 && (
              <details data-sekce="dalsi-velke-fondy" className="group mt-3 hidden md:block rounded-xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 rounded-xl [&::-webkit-details-marker]:hidden">
                  {/* Kolo 7: dřív „Další velké fondy v žebříčku (280) – nad 2 mld. €, ve výchozím pohledu tabulky nejsou“. */}
                  <span>Rychlé odkazy na velké fondy <span className="font-normal text-slate-500">· nad {HEAD_MIN_SIZE / 1000}{'\u00a0'}mld.{'\u00a0'}€, které tabulka hned neukazuje</span></span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                {/* Kolo 8 (payload): 267 odkazů bylo ~70 KB (každý <li> + <Link> s 12 třídami v HTML i v RSC). Styl je teď
                    jednou na rodiči, odkazy jsou prosté <a> (zavřené <details> – prefetch netřeba), vzhled beze změny. */}
                <p className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-700 [&>a]:inline-flex [&>a]:items-center [&>a]:gap-1.5 [&>a]:rounded-lg [&>a]:border [&>a]:border-slate-200 [&>a]:px-2.5 [&>a]:py-1 [&>a:hover]:border-teal-300 [&>a:hover]:text-teal-800 [&_b]:font-semibold [&_em]:not-italic [&_em]:text-amber-800">
                  {dalsiVelke.map((r) => (
                    <a key={r.isin} href={`/etf/${r.isin}`}>{r.ticker && <b>{r.ticker}</b>}{r.nazev}{r.zajisteni && <em>· zajištěno</em>}</a>
                  ))}
                </p>
              </details>
            )}
            {/* Revize 22. 12. 2026: ze žebříčků šlo k nákupu nebo kvízu jen 0,7 % zobrazení (odkaz byl až na konci stránky). */}
            <p data-sekce="dalsi-krok" className="mt-3 flex flex-col gap-x-6 rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-sm sm:flex-row">
              {/* 1. 1. 2027: lidé přecházejí žebříček → fond → žebříček → další fond (GA4), na mobilu přitom porovnání nemělo žádný
                  viditelný vstup. Jedna pevná adresa na žebříček (ne kombinace) → čtení ISR cache neroste. */}
              {triNejvetsi.length >= 2 && (
                <Link prefetch={false} rel="nofollow" href={`/srovnani/porovnani?isins=${triNejvetsi.map((e) => e.isin).join(',')}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800">Porovnat {triNejvetsi.length === 2 ? 'dva' : 'tři'} největší vedle sebe <ArrowRight className="h-4 w-4 shrink-0" /></Link>
              )}
              <Link prefetch={false} href="/kde-koupit" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800">Kolik stojí nákup u brokera <ArrowRight className="h-4 w-4 shrink-0" /></Link>
              <Link prefetch={false} href="/vyber-etf" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800">Nevím, který vybrat: 4 otázky <ArrowRight className="h-4 w-4 shrink-0" /></Link>
            </p>
          </section>
        )}

        {/* CO V KATEGORII JE – složení největšího fondu + sledované indexy vedle sebe */}
        {(maSlozeni || topIndexes.length > 0) && (
          <section data-sekce="slozeni" className="pb-10">
            <SectionHead title="Co v kategorii je" desc={`${maSlozeni ? 'Složení největšího fondu a nejčastější ' : 'Nejčastější '}${rodiny ? 'skupiny indexů (podle typu dluhopisů), které' : 'indexy, které'} fondy v žebříčku sledují.`} />
            {/* grid-cols-1 + min-w-0: bez nich se sloupec natáhl podle obsahu a stránka na mobilu přetékala o ~22 px */}
            <div className={`grid grid-cols-1 gap-4 ${maSlozeni && topIndexes.length > 0 ? 'lg:grid-cols-2 lg:items-start' : ''}`}>
              {slozeni && <div className="min-w-0">{slozeni}</div>}
              {topIndexes.length > 0 && (
                <div className="min-w-0">
                  <CategoryIndexes indexes={topIndexes} total={etfs.length} sloupce={maSlozeni ? 1 : 2} zCeho={celkem > etfs.length ? (cfg.sortBy === 'ter_numeric' ? 'nejlevnějších fondů' : 'největších fondů') : 'fondů v žebříčku'} rodiny={rodiny} />
                  {WORLD_INDEX_SLUGS.has(slug) && (
                    <Link href="/svetove-etf-indexy" className="mt-3 inline-flex items-center gap-1.5 min-h-11 text-sm font-medium text-teal-700 hover:text-teal-800">
                      MSCI World, FTSE All-World, nebo S&amp;P 500? Srovnání indexů <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {slozeniTematu && <SlozeniTematu {...slozeniTematu} />}

        {/* KLÍČOVÁ ČÍSLA K DATU (GEO, SEO audit kola 7) – jen hlavní žebříčky (KLICOVA_CISLA_ZEBRICKY v zebrickySeo.ts). */}
        <KlicovaZebricku z={z} />

        {/* NA CO SI DÁT POZOR – max. 3 krátké body, podrobnosti po rozbalení (dřív 9řádkové odstavce ve žlutém boxu) */}
        {rizika.length > 0 && (
          <section data-sekce="rizika" className="pb-8">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"><AlertTriangle className="w-[18px] h-[18px] text-slate-500" /> Na co si dát pozor</h2>
            <ul className="mt-3 grid gap-2 md:grid-cols-3 md:items-start">
              {rizika.map(([hlava, detail]) => (
                <li key={hlava} className="min-w-0 rounded-xl border border-slate-200 bg-white">
                  {detail ? (
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-2 px-4 py-3 text-sm font-medium text-slate-900 hover:bg-slate-50 rounded-xl">
                        <span>{hlava}</span>
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="px-4 pb-3 text-sm leading-relaxed text-slate-600">{detail}</p>
                    </details>
                  ) : <p className="px-4 py-3 text-sm font-medium text-slate-900">{hlava}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* HLUBŠÍ VÝKLAD – dlouhý text schovaný do rozbalovacího bloku */}
        {content && (content.intro.length > 0 || content.verdict.length > 0) && (
          <section data-sekce="vyklad" className="pb-8">
            <details className="group rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <summary className="flex items-center justify-between gap-3 cursor-pointer list-none px-5 py-4 md:px-6 hover:bg-slate-50 transition-colors">
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-700 shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm md:text-base font-semibold text-slate-900 leading-tight">{content.introTitle}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">Podrobný rozbor kategorie a na co se při výběru dívat</span>
                  </span>
                </span>
                <ChevronDown className="w-5 h-5 text-slate-400 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-6 md:px-6 border-t border-slate-100">
                <div className="pt-5 space-y-3 text-sm md:text-[15px] text-slate-700 leading-relaxed max-w-3xl">
                  {content.intro.map((p, i) => <p key={i}>{p}</p>)}
                </div>
                {content.verdict.length > 0 && (
                  <div className="mt-6 rounded-xl border border-teal-100 bg-teal-50/60 p-5 max-w-3xl">
                    <p className="text-xs font-medium uppercase tracking-wide text-teal-700 mb-2">Na co se při výběru dívat</p>
                    <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
                      {content.verdict.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  </div>
                )}
              </div>
            </details>
          </section>
        )}

        {/* FAQ – jednotný spojený seznam (FaqSeznam) */}
        {faqs.length > 0 && (
          <section data-sekce="faq" className="pb-8">
            <SectionHead title="Časté dotazy" />
            <div className="max-w-3xl"><FaqSeznam items={faqs.map((f) => ({ q: nbsp(f.q), a: nbsp(f.a) }))} /></div>
          </section>
        )}

        {/* SOUVISEJÍCÍ ŽEBŘÍČKY – vzájemné odkazy mezi příbuznými kategoriemi (SEO audit 6b) */}
        <SouvisejiciZebricky slugy={souvisejiciZebricky} />

        {/* CTA */}
        <section data-sekce="dalsi-kroky" className="pb-8">
          <div className="flex flex-wrap gap-3">
            <Link href={srovnavac.href} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800">Porovnat fondy <ArrowRight className="w-4 h-4" /></Link>
            <Link href="/kde-koupit" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400"><Coins className="w-4 h-4" /> Kde koupit</Link>
            <Link href="/backtest" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400">Backtest portfolia v Kč</Link>
            <Link href="/dane-z-etf" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400">Jak se ETF daní</Link>
            <Link href="/zebricky" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400"><ArrowLeft className="w-4 h-4" /> Všechny žebříčky</Link>
          </div>
        </section>

        <InvestmentDisclaimer variant="inline" className="max-w-3xl" />
      </main>
    </div>
  );
}
