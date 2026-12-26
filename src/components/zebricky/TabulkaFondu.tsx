'use client';

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RADKU_TABULKY_VYCHOZI } from '@/lib/zebrickySouvisejici';
import Link from '@/components/Odkaz';
import { usePathname } from 'next/navigation';
import { ArrowRight, ArrowDown, ArrowUp, ChevronDown, SlidersHorizontal } from 'lucide-react';
import EmitentLogo from '@/components/home/EmitentLogo';
import InfoTip from '@/components/design-preview/InfoTip';
import CompareButton from '@/components/design-preview/CompareButton';
import { CURRENCIES, useCurrency, type Currency } from '@/components/design-preview/currencyStore';
import { mer } from '@/lib/mereni';

/* Kompletní tabulka fondů žebříčku /nejlepsi-etf/[slug] (revize 18. 10. 2026: stránka slibovala
   „30 fondů“, ale ukazovala jen 3× top 5). Data připraví server (page.tsx), tady jen řazení,
   filtr typu a stránkování – žádný dotaz z prohlížeče.
   Pravidlo č. 1: výnos v Kč/USD bez hodnoty = „—“, NIKDY EUR místo něj (proto ne pickReturn,
   který na bázi EUR padá zpět).
   Kolo 5: plovoucí záhlaví (sticky top-14 – předek nesmí mít overflow), mobil i ve výchozím
   pohledu ukazuje výnos za 1 rok, ovládání v jedné řadě má jednu výšku a jeden aktivní styl. */

export interface RadekFondu {
  isin: string;
  nazev: string;
  ticker: string | null;
  /** Emitent (fund_provider) – monogram, když nemáme logo (Ossiam…). */
  emitent: string | null;
  /** Rok vzniku fondu (z inception_date), null = neznámý. */
  rok: number | null;
  ter: number | null;
  velikost: number | null;
  /** Výnosy podle měny – bez fallbacku mezi měnami. */
  r1: Record<Currency, number | null>;
  r3: Record<Currency, number | null>;
  typ: 'acc' | 'dist' | null;
  /** Replikace (4. 12. 2026, video „Jak vybrat ETF na S&P 500“): fyzický fond drží akcie indexu, swapový dostává výnos
   *  indexu od banky podle smlouvy. Chybí = zdroj replikaci neuvádí (pak se nic neukazuje, nehádá se). */
  repl?: 'fyzicky' | 'swap';
  /** Měna zajištění („EUR“, „CHF“…), „ano“ když měna není poznat, null = nezajištěná třída. */
  zajisteni?: string | null;
  /** Den výnosů fondu („16. 10. 2026“) jen když se liší od „Data k …“ žebříčku (zpožděná řada u zdroje,
   *  src/lib/datumVynosu.ts); jinak chybí. */
  vynosyK?: string;
  /** Výnosy o víc než 3 pracovní dny starší než „Data k …“ (vynosyPozadu) → jantarový štítek; jinak šedý (kolo 7). */
  vynosyPozadu?: boolean;
  /** Švýcarský fond (sídlo CH) – štítek „sídlo CH – ověřte dostupnost u brokera“ (SEO audit 6b). */
  svycarsky?: boolean;
  /** Výnos záměrně skrytý (nesedí s ostatními fondy na stejný trh / s burzou – src/lib/vynosNeovereny.ts) → u „—“ vysvětlivka. */
  vynosSkryty?: true;
  /** Dividendový výnos za 12 měsíců v % – jen na dividendovém žebříčku (undefined = sloupec se neukazuje, null = „—“). */
  div?: number | null;
  /** Typ produktu ve smíšených žebříčcích („ETC“, „peněžní trh“, „dluhopisy“…); null = akcie / neukazovat. */
  druh?: string | null;
}

type Klic = 'size' | 'ter' | 'r1' | 'r3' | 'div';
// `uzky` = telefony pod 360 px (kolo 2, art director: „Výnos 1 r.“ se na 360 px lámal a na 320 px přetékal).
const RAZENI: { id: Klic; label: string; mobil: string; uzky?: string; kratce: string }[] = [
  { id: 'size', label: 'Největší', mobil: 'Největší', kratce: 'velikost fondu' },
  { id: 'ter', label: 'Nejlevnější', mobil: 'Nejlevnější', kratce: 'poplatek ročně' },
  { id: 'r1', label: 'Výnos 1 rok', mobil: 'Výnos 1 r.', uzky: '1 rok', kratce: 'výnos za 12 měs.' },
  { id: 'r3', label: 'Výnos 3 roky', mobil: 'Výnos 3 r.', uzky: '3 roky', kratce: 'výnos za 3 roky' },
  { id: 'div', label: 'Dividenda', mobil: 'Dividenda', uzky: 'Dividenda', kratce: 'dividendový výnos za 12 měsíců' },
];
// Kolo 7 (Markéta: „dividenda —“ u LDGL bez vysvětlení; fond vznikl 1/2026, celých 12 měsíců výplat ještě nemá).
const TEXT_BEZ_DIVIDENDY = 'Dividendu za celých 12 měsíců u tohoto fondu zdroj neuvádí – typicky u fondů mladších než rok.';
const TIP_DIVIDENDA = 'Dividendový výnos: kolik fond vyplatil za posledních 12 měsíců, v procentech dnešní ceny podílu. Minulé výplaty nezaručují budoucí – fond je může snížit.';
// Počet řádků ve výchozím pohledu – sdílený se žebříčkem (vypisuje velké fondy, které tabulka hned neukáže).
const KROK = RADKU_TABULKY_VYCHOZI;

const NB = ' ';
const cz = (v: number, d = 1) => v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number | null) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${cz(Math.abs(v))}${NB}%`);
const terF = (v: number | null) => (v == null ? '—' : `${cz(v, 2)}${NB}%`);
/* TER 0 % (kolo 7): u ETC a krypto ETP (Xetra-Gold, EUWAX Gold, CoinShares Staked…) nejsou náklady v TER – „0,00 %*“
   s poznámkou pod tabulkou, v řazení podle TER na konci (hodnota null). Ne „zdarma“. */
const TER_NULA_TEXT = 'Tento produkt nemá roční poplatek (TER 0 %), zdarma ale není – náklady se platí jinak, hlavně v rozdílu mezi nákupní a prodejní cenou.';
// Kolo 8 (Markéta: GLD2, GLDCO2 mají „—“ bez vysvětlení).
const TEXT_BEZ_VYNOSU = 'Výnos za celé toto období u fondu nemáme – nejčastěji proto, že je fond mladší.';
const TEXT_CH = 'Fond sídlí ve Švýcarsku, ne v EU – část brokerů ho českým investorům nenabízí. Dostupnost si ověřte u svého brokera.';
const TEXT_SWAP = 'Swapový fond nemusí držet akcie z indexu – výnos indexu mu podle smlouvy platí banka. Riziko protistrany omezují pravidla EU na 10 % majetku fondu.';
const TEXT_FYZICKY = 'Fyzický fond drží akcie z indexu (všechny, nebo jejich reprezentativní výběr).';
const TEXT_VYNOS_K ='Zdroj má ceny tohoto fondu z jiného dne – jeho výnos platí k uvedenému dni, ne ke dni dat ostatních fondů.';
const terUzel = (v: number | null) => (v === 0
  ? <span data-ter-nula title={TER_NULA_TEXT} className="cursor-help">{terF(0)}<sup className="text-slate-400">*</sup></span>
  : terF(v));
/** „16. 10. 2026“ → „16. 10.“ (letošní rok se neopakuje). */
const bezRoku = (d: string) => d.replace(new RegExp(`\\s*${new Date().getFullYear()}$`), '');
const jeVynos = (k: Klic) => k === 'r1' || k === 'r3';
const vel = (v: number | null) => (v == null ? '—' : v >= 1000 ? `${cz(v / 1000)}${NB}mld.${NB}€` : `${Math.round(v)}${NB}mil.${NB}€`);
const barva = (v: number | null) => (v == null ? 'text-slate-500' : v >= 0 ? 'text-emerald-700' : 'text-red-700');
const TEXT_SKRYTEHO = 'Výnos tohoto fondu neukazujeme: data od zdroje u něj nesedí s ostatními fondy na stejný trh. Raději žádné číslo než špatné.';
const n0 = (n: number) => n.toLocaleString('cs-CZ');
/** Skloňování „fond“ (1 fond, 2–4 fondy, 5+ fondů). */
const fondu = (n: number) => (n === 1 ? 'fond' : n >= 2 && n <= 4 ? 'fondy' : 'fondů');
/** „akumulační“ / „akumulačních“ podle počtu (1–4 vs. 5+). */
const typSlovo = (typ: 'vse' | 'acc' | 'dist', n: number) =>
  typ === 'vse' ? '' : `${typ === 'acc' ? 'akumulační' : 'distribuční'}${n >= 5 || n === 0 ? 'ch' : ''} `;
const curText: Record<Currency, string> = { CZK: 'v Kč', EUR: 'v EUR', USD: 'v USD' };

const TIP_ZAJISTENI = 'Měnově zajištěná třída je verze stejného fondu, která za poplatek tlumí výkyvy kurzu (např. dolaru vůči euru). Její výnos se proto liší od nezajištěné třídy – ve výchozím pohledu ji neukazujeme, aby se v jednom sloupci nemíchaly různé měny.';

/** Přepínač – jedna výška (mobil 44 px, desktop 40 px) a jeden aktivní styl pro všechny přepínače v řadě. */
function Prepinac<T extends string>({ label, moznosti, hodnota, onChange, mrizka }: {
  label: string;
  /** [hodnota, popisek, popisek na mobilu?, popisek pod 360 px?] */
  moznosti: readonly (readonly [T, string, string?, string?])[];
  hodnota: T;
  onChange: (v: T) => void;
  /** Roztáhnout na celou šířku (mobil: řazení ve 4 stejných sloupcích). */
  mrizka?: boolean;
}) {
  // Kolo 4 (art director): v posuvném pásu (5 voleb) byla obnovená aktivní volba useknutá – posunout ji do zorného pole.
  const pas = useRef<HTMLDivElement>(null);
  const [pretece, setPretece] = useState(false);
  useEffect(() => {
    const p = pas.current;
    if (!p || moznosti.length <= 4) return;
    const mer = () => setPretece(p.scrollWidth > p.clientWidth + 1 && p.scrollLeft + p.clientWidth < p.scrollWidth - 2);
    mer();
    p.addEventListener('scroll', mer, { passive: true });
    const ro = new ResizeObserver(mer); ro.observe(p);
    return () => { p.removeEventListener('scroll', mer); ro.disconnect(); };
  }, [moznosti.length]);
  useEffect(() => {
    if (!mrizka || moznosti.length <= 4) return;
    const p = pas.current, el = p?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!p || !el) return;
    // Kolo 8 (art director): obnovené řazení posunulo pás doprostřed („ětší“ useknuté) – posun jen tolik, aby byla
    // aktivní volba celá vidět, a od kraje po celých volbách.
    if (el.offsetLeft + el.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollLeft = el.offsetLeft + el.offsetWidth - p.clientWidth + 4;
    else if (el.offsetLeft < p.scrollLeft) p.scrollLeft = Math.max(0, el.offsetLeft - 4);
  }, [hodnota, mrizka, moznosti.length]);
  return (
    <>
    {/* Přechod do bílé jen když pás opravdu přetéká a není dojetý na konec (kolo 8: falešný přechod přes „3 roky“). */}
    {pretece && <span aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px z-10 w-8 rounded-r-lg bg-gradient-to-l from-white to-transparent sm:hidden" />}
    <div role="group" aria-label={label} ref={pas}
      className={`${mrizka ? (moznosti.length > 4 ? 'grid w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:inline-flex sm:w-auto' : 'grid w-full sm:inline-flex sm:w-auto') : 'inline-flex'} h-11 sm:h-10 gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5`}
      // Kolo 2: šířka segmentů podle obsahu (dřív 4 stejné – „Nejlevnější“ se na 320 px nevešel), text se nezalamuje.
      // Kolo 3: pět voleb (dividendový žebříček) se na telefon nevejde → posuvný pás místo mřížky.
      // Kolo 9 (art director): i pět voleb jako mřížka přes celou šířku (od kola 8 se vejdou i na 320 px).
      style={mrizka ? { gridTemplateColumns: `repeat(${moznosti.length}, auto)` } : undefined}>
      {moznosti.map(([id, l, m, u]) => (
        <button key={id} type="button" aria-pressed={hodnota === id} onClick={() => onChange(id)}
          // Kolo 7 (art director): pět voleb na 320–430 px přetékalo (344 px obsahu v 341 px) → krátké popisky až do 639 px,
          // užší okraje tlačítek a pás se posouvá po celých volbách.
          className={`h-full shrink-0 whitespace-nowrap rounded-md ${moznosti.length > 4 ? 'snap-start px-[7px] max-[379px]:px-1.5 max-[359px]:px-1 max-[359px]:text-xs min-[400px]:flex-1' : 'px-2'} sm:px-3 text-[13px] sm:text-sm font-medium leading-tight tabular-nums transition-colors ${hodnota === id ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
          {m
            // Kolo 8 (art director): na 430 px „Výnos 1 r.“, na 375 px „1 rok“ – na telefonu všude stejné krátké popisky.
            ? <>{u ? <span className="sm:hidden">{u}</span> : <span className="sm:hidden">{m}</span>}<span className="hidden sm:inline">{l}</span></>
            : l}
        </button>
      ))}
    </div>
    </>
  );
}

export default function TabulkaFondu({
  radky, celkem, vychozi = 'size', datum, srovnavac, nadpisId, prah, indexovy = false, podklad, poznamky, pocetPoznamek = 0, podTabulkou, jakVybrat = false, bezTypu = false, nadTabulkou,
}: {
  /** Na mobilu nad seznamem (pod nadpisem): věta, čím se fondy liší, a sbalený návod „Jak vybrat“ (kolo 5). Na počítači skryté. */
  nadTabulkou?: React.ReactNode;
  /** Komodity a krypto (zlato, stříbro, ropa, bitcoin): „akumulační“ v řádku nic neříká – zlato dividendy nemá (kolo 3). */
  bezTypu?: boolean;
  /** Pod seznamem je návod „Jak vybrat“ → v záhlaví sloupců na mobilu odkaz na něj (návod byl z první obrazovky pryč). */
  jakVybrat?: boolean;
  /** Žebříček na jeden podklad (S&P 500, zlato…): fondy se liší hlavně poplatkem → mobilní řádek ukazuje i TER
   *  (revize 2. 12. 2026: výchozí mobilní pohled ukazoval velikost a dvacetkrát skoro stejný výnos). */
  indexovy?: boolean;
  /** Co mají fondy indexového žebříčku společné – určuje poznámku u řazení podle výnosu (kolo 9: celosvětové ≠ stejný index). */
  podklad?: 'index' | 'podobne' | 'podklad';
  /** Poznámky k datům ze stránky (skryté výnosy…) – na mobilu se sbalí s poznámkami tabulky pod jedno tlačítko. */
  poznamky?: React.ReactNode;
  pocetPoznamek?: number;
  /** Obsah hned pod seznamem fondů jen na mobilu (návod „Jak vybrat“, který je na desktopu vedle karet). */
  podTabulkou?: React.ReactNode;
  /** id nadpisu tabulky (aria-labelledby sekce) – nadpis je tady, protože počet závisí na filtrech. */
  nadpisId?: string;
  radky: RadekFondu[];
  /** Kolik fondů do žebříčku patří celkem (může být víc, než kolik posíláme). */
  celkem: number;
  vychozi?: Klic;
  /** „18. 10. 2026“ – k jakému dni platí výnosy (do popisků sloupců). */
  datum: string;
  srovnavac: { href: string; text: string };
  /** Práh velikosti žebříčku v mil. € (do vysvětlivky u velkých kategorií). */
  prah?: number;
}) {
  const [cur, setCur] = useCurrency();
  const [klic, setKlic] = useState<Klic>(vychozi);
  const [vzestupne, setVzestupne] = useState(vychozi === 'ter');
  const [typ, setTyp] = useState<'vse' | 'acc' | 'dist'>('vse');
  // Výchozí: zajištěné třídy skryté – míchaly by výnosy v Kč s jinou měnou (revize kola 2). Přepínač zůstává.
  const [bezZajisteni, setBezZajisteni] = useState(true);
  // Kolo 8 (Markéta: „Swisscanto (CH) Gold 4× – verze v CHF/USD/EUR/GBP“): měnové verze téhož fondu ve výchozím pohledu v jednom řádku.
  const [vsechnyVerze, setVsechnyVerze] = useState(false);
  const [pocet, setPocet] = useState(KROK);
  const [poznamkyOtevrene, setPoznamkyOtevrene] = useState(false);
  const prvniNovy = useRef<number | null>(null);
  const [filtrOtevreny, setFiltrOtevreny] = useState(false);

  // Mobilní revize 2. 12. 2026: po návratu z detailu fondu se ztratilo řazení i filtr („po druhém návratu prohlížení
  // vzdám“). Stav tabulky si pamatujeme po dobu návštěvy (sessionStorage, na stránku žebříčku) a obnovíme po načtení –
  // až po hydrataci, aby se serverové a klientské HTML nelišilo. Bez úložiště (soukromé okno) se nic nestane.
  const cesta = usePathname();
  const KLIC_STAVU = `zebricek:${cesta}`;
  const [obnoveno, setObnoveno] = useState(false);
  // Kolo 4: useLayoutEffect = obnova před vykreslením na obrazovku (s useEffect 1–3 s svítilo „Největší“ nad jinak seřazeným seznamem).
  useLayoutEffect(() => {
    try {
      const u = JSON.parse(sessionStorage.getItem(KLIC_STAVU) ?? 'null');
      if (u && RAZENI.some((r) => r.id === u.klic)) {
        setKlic(u.klic); setVzestupne(!!u.vzestupne);
        if (u.typ === 'vse' || u.typ === 'acc' || u.typ === 'dist') setTyp(u.typ);
        setBezZajisteni(u.bezZajisteni !== false);
        if (Number.isFinite(u.pocet) && u.pocet >= KROK) setPocet(Math.min(u.pocet, 400));
        // Kolo 3: i měna výnosů (jinak se volba měny po přechodu na jinou stránku záměrně vrací na Kč – currencyStore.ts).
        if (u.cur === 'CZK' || u.cur === 'EUR' || u.cur === 'USD') setCur(u.cur);
      }
    } catch { /* bez úložiště */ }
    setObnoveno(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!obnoveno) return;
    try { sessionStorage.setItem(KLIC_STAVU, JSON.stringify({ klic, vzestupne, typ, bezZajisteni, pocet, cur })); } catch { /* bez úložiště */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obnoveno, klic, vzestupne, typ, bezZajisteni, pocet, cur]);

  const maOba = radky.some((r) => r.typ === 'acc') && radky.some((r) => r.typ === 'dist');
  // Fyzický/swapový jen tam, kde žebříček má obojí (jinak by štítek v každém řádku nic nerozlišoval).
  const maObeRepl = radky.some((r) => r.repl === 'swap') && radky.some((r) => r.repl === 'fyzicky');

  const r1 = (r: RadekFondu) => r.r1[cur];
  const r3 = (r: RadekFondu) => r.r3[cur];
  const hodnota = (r: RadekFondu, k: Klic) =>
    k === 'size' ? r.velikost : k === 'ter' ? (r.ter != null && r.ter > 0 ? r.ter : null) : k === 'div' ? (r.div ?? null) : k === 'r1' ? r1(r) : r3(r);
  // Dividendový žebříček (revize 3. 12. 2026, obě hodnocení: „dividendový žebříček neukazuje dividendu“): řazení podle
  // dividendy místo výnosu za 3 roky (ten zůstává v tabulce na počítači), na mobilu dividenda jako druhé číslo v řádku.
  const sDividendou = radky.some((r) => r.div !== undefined);
  // Kolo 3: i „Výnos 3 r.“ (dlaždice „Nejvýkonnější“ je za 3 roky a v tabulce nešla ověřit) – pět voleb, na mobilu posuvné.
  const PORADI = ['size', 'ter', 'div', 'r1', 'r3'];
  const razeni = sDividendou ? [...RAZENI].sort((a, b) => PORADI.indexOf(a.id) - PORADI.indexOf(b.id)) : RAZENI.filter((x) => x.id !== 'div');

  const vyber0 = useMemo(() => {
    const f = radky.filter((r) => (typ === 'vse' || r.typ === typ) && (!bezZajisteni || !r.zajisteni));
    // Bez hodnoty vždy na konec (nezávisle na směru) – „—“ nesmí vyhrát řazení.
    // Při shodě TER akumulační třída, pak větší fond – stejné pravidlo jako karta „Nejnižší poplatek“ a homepage (src/lib/trhy.ts).
    // Kolo 7 (D1): při řazení podle výnosu fondy s výnosy k JINÉMU dni (vynosyK) až na konec pod oddělovač – jejich
    // výnos je za jiné období a v pořadí by se srovnával nesrovnatelný (S&P 500: fondy k 16. 10. vedly 1R).
    const jinyDen = jeVynos(klic);
    return [...f].sort((a, b) => {
      const x = hodnota(a, klic), y = hodnota(b, klic);
      if (x == null && y == null) return (b.velikost ?? 0) - (a.velikost ?? 0);
      if (x == null) return 1;
      if (y == null) return -1;
      if (jinyDen && !!a.vynosyK !== !!b.vynosyK) return a.vynosyK ? 1 : -1;
      return (vzestupne ? x - y : y - x)
        || (klic === 'ter' ? Number(b.typ === 'acc') - Number(a.typ === 'acc') : 0)
        || (b.velikost ?? 0) - (a.velikost ?? 0);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radky, typ, bezZajisteni, klic, vzestupne, cur]);
  // Měnové verze: stejný název fondu, typ i zajištění a třída s JINOU měnou (Swisscanto CHF/USD/EUR/GBP). Řádky bez měny
  // ve třídě se nikdy neslučují (dva různé fondy se stejným názvem). Zůstává první podle aktuálního řazení.
  const { vyber, slouceno, verziU } = useMemo(() => {
    const klicVerze = (r: RadekFondu) => {
      const i0 = r.nazev.indexOf('\u00a0· ');
      const mena = i0 < 0 ? null : r.nazev.slice(i0 + 3).split('·').map((x) => x.trim()).find((x) => /^[A-Z]{3}$/.test(x)) ?? null;
      return mena ? { k: `${r.nazev.slice(0, i0)}|${r.typ}|${r.zajisteni ?? ''}`, mena } : null;
    };
    const meny = new Map<string, Set<string>>();
    for (const r of vyber0) { const v = klicVerze(r); if (v) meny.set(v.k, (meny.get(v.k) ?? new Set()).add(v.mena)); }
    if (vsechnyVerze) return { vyber: vyber0, slouceno: [...meny.values()].reduce((n, m) => n + (m.size > 1 ? m.size - 1 : 0), 0), verziU: new Map<string, string[]>() };
    const videno = new Set<string>(), verziU = new Map<string, string[]>();
    let slouceno = 0;
    const out = vyber0.filter((r) => {
      const v = klicVerze(r);
      if (!v || (meny.get(v.k)?.size ?? 0) < 2) return true;
      if (videno.has(v.k)) { slouceno++; return false; }
      videno.add(v.k); verziU.set(r.isin, [...meny.get(v.k)!].filter((m) => m !== v.mena));
      return true;
    });
    return { vyber: out, slouceno, verziU };
  }, [vyber0, vsechnyVerze]);

  const radit = (k: Klic, zHlavicky = false) => {
    if (zHlavicky && k === klic) setVzestupne((v) => !v);
    else { setKlic(k); setVzestupne(k === 'ter'); }
    setPocet(KROK);
    mer('zalozka', { s: 'tabulka', c: k });
  };

  // Kolo 6: počty JEDNOU větou („Ukazujeme 300 největších z 2 256 fondů nad 100 mil. €, bez 13 měnově zajištěných
  // tříd“) – dřív nadpis „287 fondů bez měnového zajištění“ + druhý řádek „300 největších z 2 256…“.
  const castecne = celkem > radky.length;
  const zajisteneVTypu = radky.filter((r) => r.zajisteni && (typ === 'vse' || r.typ === typ)).length;
  const skrytoZajistenych = bezZajisteni ? zajisteneVTypu : 0;
  const nadpis = 'Fondy v žebříčku';
  // SEO audit 6b: dřív „Ukazujeme 300 největších z 813 fondů, bez 64 zajištěných“ – ukázalo se ale 236 řádků.
  // Teď vždy skutečný počet řádků: „Ukazujeme 236 z 300 největších fondů (celkem 813 nad 50 mil. €); 64 … skrýváme“.
  // Kolo 8 (obě revize: „úvod 54 fondů, seznam 30“, „2 296 / 300 / 286“): věta začíná stejným počtem jako úvod stránky
  // („v žebříčku“) a říká, kolik je v seznamu a proč méně. Stojí hned pod tlačítkem „Zobrazit další“.
  const jeSlovo = (n: number) => (n >= 2 && n <= 4 ? 'jsou' : 'je');
  const veta = !castecne && typ === 'vse' && skrytoZajistenych === 0 && slouceno === 0
    ? `V seznamu ${celkem === 1 ? 'je jediný fond žebříčku' : `jsou všechny fondy žebříčku (${n0(celkem)})`}`
    : `V žebříčku ${jeSlovo(celkem)} ${n0(celkem)} ${fondu(celkem)}${prah ? ` nad ${prah}${NB}mil.${NB}€` : ''}, v seznamu ${n0(vyber.length)} ${typSlovo(typ, vyber.length)}${castecne ? `z ${n0(radky.length)} ${vychozi === 'ter' ? 'nejlevnějších' : 'největších'}` : ''}`.trimEnd();

  // Kolo 2: „Zobrazit další 1“ byl 44px ovladač kvůli jednomu fondu – když zbývá nejvýš 5, ukážou se hned všechny.
  const zobrazene = vyber.length - pocet <= 5 ? vyber : vyber.slice(0, pocet);
  const oddel = jeVynos(klic) ? zobrazene.findIndex((r) => !!r.vynosyK) : -1;
  const zbyva = vyber.length - zobrazene.length;
  useEffect(() => {
    if (prvniNovy.current == null) return;
    const el = document.querySelector<HTMLElement>(`[data-radek="${prvniNovy.current}"]`);
    prvniNovy.current = null;
    if (el) el.scrollIntoView({ block: 'start' });
  }, [pocet]);
  const terNula = zobrazene.some((r) => r.ter === 0);
  const dvojnici = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of vyber) { const i0 = r.nazev.indexOf('\u00a0· '); const k = `${i0 < 0 ? r.nazev : r.nazev.slice(0, i0)}|${r.typ}`; m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  }, [vyber]);
  // Revize 2. 12. 2026: příklad data se bere z tabulky – dřív natvrdo „k 16. 10.“, i když řádky měly „k 27. 11.“.
  const priklad = zobrazene.find((r) => r.vynosyK)?.vynosyK;
  const nPoznamek = (terNula ? 1 : 0) + (priklad ? 1 : 0) + pocetPoznamek;
  // Kolo 3 (Markéta): při řazení podle poplatku jsou produkty s TER 0 % na konci – oddělovač s důvodem, ne „chyba řazení“.
  const oddelTer = klic === 'ter' ? zobrazene.findIndex((r) => r.ter === 0) : -1;

  // Mobil: dvě čísla nad sebou – hlavní podle řazení a výnos za 1 rok (USP: výnos v Kč i ve výchozím pohledu).
  // Žebříček na jeden podklad: druhé číslo je poplatek (při řazení podle poplatku velikost) – výnos je u všech skoro stejný.
  const mobilVedlejsi: Klic = sDividendou ? (klic === 'div' ? 'r1' : 'div') : indexovy ? (klic === 'ter' ? 'size' : 'ter') : (klic === 'r1' ? 'size' : 'r1');
  // Kolo 9 (art director): štítek dne výnosu na mobilu jen když řádek výnos ukazuje (v řazení Největší/Poplatek tam není);
  // na počítači vždy (sloupce výnosů jsou vidět pořád).
  const stitekVynosu = jeVynos(klic) || jeVynos(mobilVedlejsi) ? '' : 'max-md:hidden';
  // Rozpětí výnosu za rok mezi fondy seznamu (jen indexové žebříčky, když řádek výnos neukazuje). Jen fondy s výnosy ke dni
  // dat stránky (bez štítku „výnos k …“) – jiné období by rozpětí roztáhlo.
  const rozpetiR1 = (() => {
    if (!indexovy || jeVynos(klic) || jeVynos(mobilVedlejsi)) return null;
    const v = vyber.filter((x) => !x.vynosyK).map(r1).filter((x): x is number => x != null);
    if (v.length < 2) return null;
    const lo = Math.min(...v), hi = Math.max(...v);
    return pct(lo) === pct(hi) ? pct(lo) : `${pct(lo)} až ${pct(hi)}`;
  })();
  // „3 roky celkem“: bez slova „celkem“ se +80 % četlo jako 80 % ročně (test se začátečnicí 2. 12. 2026).
  const popisSloupce = (k: Klic) => (k === 'size' ? 'Velikost' : k === 'ter' ? 'Poplatek ročně' : k === 'div' ? 'Dividenda/rok' : k === 'r1' ? `Výnos za 1 rok ${curText[cur]}` : `3 roky celkem ${curText[cur]}`);
  const textHodnoty = (k: Klic, v: number | null, r?: RadekFondu) => (k === 'size' ? vel(v) : k === 'ter' ? (r?.ter === 0 ? terUzel(0) : terF(v)) : k === 'div' ? terF(v) : pct(v));

  // Řadicí hlavička: tlačítko a vysvětlivka vedle sebe (InfoTip je tlačítko – nesmí být uvnitř jiného).
  const Hlavicka = ({ k, tip, children }: { k: Klic; tip?: string; children: React.ReactNode }) => (
    <span className="inline-flex items-center justify-end gap-1">
      <button type="button" onClick={() => radit(k, true)} className={`inline-flex items-center gap-1 hover:text-slate-900 ${klic === k ? 'text-slate-900 font-semibold' : ''}`}
        aria-label={`Řadit podle: ${RAZENI.find((r) => r.id === k)!.kratce}`}>
        {children}
        {klic === k && (vzestupne ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
      </button>
      {tip && <InfoTip label={tip}>{null}</InfoTip>}
    </span>
  );

  // Kolo 2 (Markéta): „zobrazit je“ pod seznamem sbalilo rozbalených 28 řádků na 20 – počet zůstává.
  const zmenZajisteni = (skryt: boolean) => { setBezZajisteni(skryt); };

  return (
    // Mobil (revize 2. 12. 2026): pořadí bloků se liší od desktopu jen vizuálně (flex order) – nadpis, řazení a hned
    // fondy; věta s počty, poznámky a méně používané přepínače až pod seznamem. Desktop beze změny.
    <div className="flex flex-col">
      <div className="order-1 flex items-center justify-between gap-3">
        <h2 id={nadpisId} className="text-lg md:text-2xl font-bold tracking-tight text-slate-900">{nadpis}</h2>
        {/* Mobil: typ fondu a měna výnosů jsou sbalené pod tlačítkem se současným nastavením (šetří 44 px nad seznamem). */}
        {/* Kolo 2: popisek je akce („Filtr“), ne stav („Vše · Kč“); změněné nastavení je vidět za tečkou. */}
        <button type="button" data-filtr-mobil aria-expanded={filtrOtevreny} aria-label="Filtr: typ fondu a měna výnosů" onClick={() => setFiltrOtevreny((v) => !v)}
          className={`sm:hidden inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium ${typ !== 'vse' || cur !== 'CZK' ? 'border-teal-300 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-700'}`}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filtr{typ !== 'vse' || cur !== 'CZK' ? ` · ${[typ === 'acc' ? 'akumulační' : typ === 'dist' ? 'distribuční' : null, cur !== 'CZK' ? cur : null].filter(Boolean).join(', ')}` : ''}
        </button>
      </div>
      {/* Kolo 3 (art director): pod seznamem na mobilu jedna karta (věta s počty + poznámky), ne čtyři styly pod sebou. */}
      {nadTabulkou && <div data-nad-tabulkou className="order-1 mt-2 md:hidden">{nadTabulkou}</div>}
      <p className={`order-5 md:order-2 mt-3 md:mt-1 md:mb-3 text-sm text-slate-500 leading-relaxed border border-slate-200 bg-white px-3 py-2 md:border-0 md:bg-transparent md:p-0 ${nPoznamek ? 'rounded-t-xl md:rounded-none' : 'rounded-xl md:rounded-none'}`} data-veta-pocty id="vysvetleni-poctu">
        {veta}
        {zajisteneVTypu > 0 ? (bezZajisteni
          ? <>; {n0(skrytoZajistenych)}{NB}{skrytoZajistenych === 1 ? 'měnově zajištěnou třídu' : skrytoZajistenych <= 4 ? 'měnově zajištěné třídy' : 'měnově zajištěných tříd'} skrýváme{' '}
              <InfoTip label={TIP_ZAJISTENI}>{null}</InfoTip>{'\u00a0· '}
              <button type="button" onClick={() => zmenZajisteni(false)} className="relative font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800 after:absolute after:-inset-3 after:content-['']">{skrytoZajistenych === 1 ? 'zobrazit ji' : 'zobrazit je'}</button></>
          : <>, včetně {n0(zajisteneVTypu)}{NB}měnově {zajisteneVTypu === 1 ? 'zajištěné třídy' : 'zajištěných tříd'}{' '}
              <InfoTip label={TIP_ZAJISTENI}>{null}</InfoTip>{'\u00a0· '}
              <button type="button" onClick={() => zmenZajisteni(true)} className="relative font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800 after:absolute after:-inset-3 after:content-['']">skrýt je</button></>)
          : '.'}
        {slouceno > 0 && <>{zajisteneVTypu > 0 ? '. ' : ' '}{vsechnyVerze ? 'Měnové verze téhož fondu ukazujeme zvlášť' : `${n0(slouceno)}${NB}${slouceno === 1 ? 'další měnovou verzi' : slouceno <= 4 ? 'další měnové verze' : 'dalších měnových verzí'} téhož fondu ukazujeme v${NB}jednom řádku`}{' · '}
          <button type="button" data-verze-prepinac onClick={() => setVsechnyVerze((v) => !v)} className="relative font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800 after:absolute after:-inset-3 after:content-['']">{vsechnyVerze ? 'sloučit' : 'ukázat zvlášť'}</button></>}
      </p>

      {/* Ovládání: řazení, typ, měna – jedna výška, jeden aktivní styl */}
      <div className="order-2 md:order-3 mt-2 md:mt-0 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative">
          <Prepinac label="Řazení fondů" mrizka hodnota={klic} onChange={(k) => radit(k)}
            moznosti={razeni.map((r) => [r.id, r.label, r.mobil, r.uzky] as const)} />
        </div>
        {/* Mobil: druhá řada přes celou šířku (kolo 6: nerovný pravý okraj vůči řazení nad ní). */}
        {/* Mobil: panel filtru pod sebou, celé české popisky (kolo 2: „Akum./Dist.“ a „CZK“ vedle „Kč“). */}
        <div className={`${filtrOtevreny ? 'grid' : 'hidden'} grid-cols-1 gap-2 rounded-xl bg-slate-100/70 p-2 sm:bg-transparent sm:p-0 sm:flex sm:flex-wrap sm:items-center`}>
          {maOba && !bezTypu && (
            <Prepinac label="Typ fondu" mrizka hodnota={typ} onChange={(t) => { setTyp(t); setPocet(KROK); }}
              moznosti={[['vse', 'Vše', 'Všechny'], ['acc', 'Akumulační', 'Akumulační'], ['dist', 'Distribuční', 'Distribuční']] as const} />
          )}
          <span className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:inline-flex">
            <span className="text-xs font-medium text-slate-500">Výnosy v</span>
            <Prepinac label="Měna výnosů" mrizka hodnota={cur} onChange={setCur} moznosti={CURRENCIES.map((c) => [c, c, c === 'CZK' ? 'Kč' : c] as const)} />
          </span>
        </div>
      </div>

      {/* Kolo 9 (art director: „úvod slibuje 59 fondů, seznam ukáže 31“ – vysvětlení bylo až pod seznamem): krátce nad seznamem. */}
      {(castecne || vyber.length !== celkem || rozpetiR1) && (
        <p data-pocty-nad className="order-3 mt-2 text-[13px] leading-snug text-slate-500 md:hidden">
          {/* Kolo 9 (Markéta: „1 780… 283 z 300… 14… 3“ vypadá jako rozpor): jedno číslo a důvod slovy, podrobnosti pod seznamem. */}
          {(castecne || vyber.length !== celkem) && <>V seznamu {n0(vyber.length)} z {n0(celkem)} {fondu(celkem)}</>}
          {(() => {
            const proc = [
              castecne ? `načítáme ${n0(radky.length)} ${vychozi === 'ter' ? 'nejlevnějších' : 'největších'}, ostatní jsou ve srovnávači` : null,
              skrytoZajistenych > 0 ? `${n0(skrytoZajistenych)} ${skrytoZajistenych === 1 ? 'třídu zajištěnou' : skrytoZajistenych <= 4 ? 'třídy zajištěné' : 'tříd zajištěných'} proti kurzu skrýváme` : null,
              slouceno > 0 && !vsechnyVerze ? `${n0(slouceno)} ${slouceno === 1 ? 'verzi' : slouceno <= 4 ? 'verze' : 'verzí'} téhož fondu v${NB}jiné měně ukazujeme v${NB}jednom řádku` : null,
              typ !== 'vse' ? `filtr: jen ${typ === 'acc' ? 'akumulační' : 'distribuční'}` : null,
            ].filter(Boolean);
            // Jedna řádka (kolo 9: dvouřádkové vysvětlení odsouvalo seznam o 44 px) – důvody v bublině, celá věta pod seznamem.
            return proc.length ? <span className="relative z-10">{'\u00a0'}<InfoTip label={`Proč méně: ${proc.join('; ')}. Podrobně pod seznamem.`}>{null}</InfoTip></span> : null;
          })()}
          {/* Kalibrace 3. 12. 2026 (art director: „výnos v Kč není ve výchozím pohledu“ – naše hlavní přednost): u žebříčků na
              jeden podklad je výnos fondů skoro stejný, proto v řádku poplatek a tady jedno rozpětí výnosu za rok. */}
          {rozpetiR1 && <span data-rozpeti-r1 className="block text-slate-600">Výnos za 1 rok {curText[cur]}: <strong className="font-semibold text-slate-800">{rozpetiR1}</strong> <span className="text-slate-500">(rozpětí fondů v seznamu)</span></span>}
        </p>
      )}
      {jeVynos(klic) && (
        <p data-vynos-pozor className="order-3 md:order-4 mt-2 text-[13px] leading-snug text-slate-600">{indexovy
          // Kolo 8 (obě revize): u fondů na stejný index řadí výnos hlavně šum (den kurzu, měna třídy), ne kvalita fondu.
          ? podklad === 'podobne'
            ? 'Fondy sledují podobné, ne stejné indexy – část rozdílu ve výnosu dává index (např. i s malými firmami), ne kvalita fondu.'
            : `${podklad === 'podklad' ? 'Produkty sledují stejný podklad' : 'Fondy sledují stejný index'} – rozdíly ve výnosu do zhruba půl procenta jsou většinou náhoda (jiný den kurzu, měna třídy). Dlouhodobě rozhoduje poplatek.`
          : 'Nejvyšší výnos za poslední období mívají úzké trhy a sektory – minulý výnos nezaručuje budoucí.'}</p>
      )}
      {klic === 'div' && (
        <p data-dividenda-pozor className="order-3 md:order-4 mt-2 text-[13px] leading-snug text-slate-600">Vysoká dividenda neznamená vysoký celkový výnos a fond ji může snížit – porovnejte i výnos za 1 rok.</p>
      )}
      <div className="order-3 md:order-4 mt-2 md:mt-3 rounded-2xl border border-slate-200 bg-white">
        {/* Plovoucí záhlaví sloupců: sticky pod hlavičkou webu (h-14). Předci tabulky nesmí mít overflow. */}
        <div className="sticky top-14 z-20 rounded-t-2xl border-b border-slate-200 bg-white shadow-[0_1px_0_rgba(15,23,42,0.04)]">
          {/* Desktop */}
          <div className={`hidden md:grid ${sDividendou ? 'md:grid-cols-[2rem_minmax(0,1fr)_5rem_6.5rem_5.5rem_6rem_6rem_6.5rem]' : 'md:grid-cols-[2rem_minmax(0,1fr)_5.5rem_7rem_6.5rem_6.5rem_6.5rem]'} gap-4 px-5 py-3 text-xs font-medium text-slate-500`}>
            <span>#</span>
            <span>Fond</span>
            <span className="text-right"><Hlavicka k="ter" tip="TER = roční poplatek fondu, strhává se z jeho hodnoty. Swapové fondy mohou mít navíc swap poplatek – detail u fondu.">TER</Hlavicka></span>
            <span className="text-right"><Hlavicka k="size">Velikost</Hlavicka></span>
            <span className="text-right"><Hlavicka k="r1" tip={`Celkový výnos za posledních 12 měsíců ${curText[cur]}, k ${datum}. Minulý výnos nezaručuje budoucí.`}>1 rok</Hlavicka></span>
            <span className="text-right"><Hlavicka k="r3" tip={`Celkový (ne roční) výnos za poslední 3 roky ${curText[cur]}, k ${datum}. Mladší fondy ho nemají („—“).`}>3 roky</Hlavicka></span>
            {sDividendou && <span className="text-right"><Hlavicka k="div" tip={`${TIP_DIVIDENDA} Údaj k ${datum}.`}>Dividenda</Hlavicka></span>}
            <span className="sr-only">Porovnat</span>
          </div>
          {/* Mobil: co znamenají dvě čísla vpravo */}
          <div className="md:hidden flex items-center justify-between gap-3 px-3 py-1.5 text-xs font-medium leading-tight text-slate-500">
            {jakVybrat
              ? <button type="button" data-jak-vybrat-odkaz onClick={() => { const d = document.querySelector<HTMLDetailsElement>('[data-pod-tabulkou] details'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }}
                  className="-my-1.5 inline-flex min-h-9 shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold text-teal-700">Jak vybrat? <ArrowDown className="h-3 w-3" /></button>
              : <span>Fond</span>}
            {/* Kolo 3 (Markéta): pojmy v řádcích vysvětlené na jednom místě – vysvětlivka v záhlaví sloupců. */}
            <span className="inline-flex items-center gap-0.5 text-right"><span><span className="text-slate-700">{popisSloupce(klic)}</span> · {popisSloupce(mobilVedlejsi)}</span>
              {/* Kolo 7 (art director): bublina měla ~75 slov a zakryla třetinu obrazovky → jen pojmy z řádků, krátce. */}
              <InfoTip label={bezTypu
                ? `Výnos = změna ceny ${curText[cur]} k ${datum}. Poplatek ročně se strhává z hodnoty produktu.`
                : `Výnos je celkový (cena i dividendy) ${curText[cur]} k ${datum}.${sDividendou ? ' Dividenda = kolik fond vyplatil za 12 měsíců, v % ceny.' : ''} Poplatek ročně se strhává z hodnoty fondu. Akumulační fond dividendy reinvestuje, distribuční je vyplácí.`}>{null}</InfoTip></span>
          </div>
        </div>

        <ol className="divide-y divide-slate-100">
          {zobrazene.map((r, i) => {
            const hlavni = hodnota(r, klic);
            const vedl = hodnota(r, mobilVedlejsi);
            // Třída za názvem („· Acc · USD“) už říká akumulační/distribuční – na mobilu se v řádku pod tím neopakuje.

            // Kolo 4 (Opus-Markéta: „Swisscanto třikrát = duplicita?“): u shodných názvů rozliší třídy měna – jasně jako „třída v CHF“.
            const iTr = r.nazev.indexOf('\u00a0· ');
            const tridaMena0 = iTr < 0 ? null : r.nazev.slice(iTr + 3).split('·').map((x) => x.trim()).find((x) => /^[A-Z]{3}$/.test(x)) ?? null;
            // Kolo 5: jen když se v seznamu opakuje tentýž název i typ (Swisscanto CHF/USD/EUR); jinak řádky rozliší typ a ticker.
            const tridaMena = tridaMena0 && (dvojnici.get(`${(iTr < 0 ? r.nazev : r.nazev.slice(0, iTr))}|${r.typ}`) ?? 0) > 1 ? tridaMena0 : null;
            return (
              <Fragment key={r.isin}>
              {i === oddelTer && i > 0 && (
                <li data-ter-nula-oddel className="bg-slate-100 px-4 md:px-5 py-2 text-xs leading-snug text-slate-600">
                  <strong className="font-semibold text-slate-800">Poplatek 0 %:</strong> u těchto produktů se náklady platí jinak než poplatkem (např. v rozpětí nákupní a prodejní ceny), proto jsou při řazení podle poplatku na konci.
                </li>
              )}
              {i === oddel && (
                <li data-jiny-den-oddel className="bg-slate-100 px-4 md:px-5 py-2 text-xs leading-snug text-slate-600">
                  <strong className="font-semibold text-slate-800">Výnosy k jinému dni – nesrovnatelné pořadí.</strong> Fondy níže mají výnosy k jinému dni než ostatní (zdroj má jejich ceny posunuté, den je u fondu), proto je řadíme až sem.
                </li>
              )}
              <li data-radek={i} className={`relative scroll-mt-28 grid grid-cols-[minmax(0,1fr)_auto] ${sDividendou ? 'md:grid-cols-[2rem_minmax(0,1fr)_5rem_6.5rem_5.5rem_6rem_6rem_6.5rem]' : 'md:grid-cols-[2rem_minmax(0,1fr)_5.5rem_7rem_6.5rem_6.5rem_6.5rem]'} gap-x-2 md:gap-x-4 items-center px-3 md:px-5 py-2.5 hover:bg-slate-50/70`}>
                {/* Kolo 7 (art director): pořadové číslo vedle titulku „Nejlepší…“ se na mobilu četlo jako hodnocení (1. místo = Korea +84,6 %). */}
                <span className="hidden md:block text-xs tabular-nums text-slate-500">{i + 1}</span>
                {/* Mobil: klikací je celý řádek (dřív jen levých ~240 z 340 px) – neviditelná vrstva přes řádek. */}
                <Link href={`/etf/${r.isin}`} className="group min-w-0 flex items-center gap-2.5 min-h-11 after:absolute after:inset-0 after:content-[''] md:after:hidden">
                  <span className="shrink-0 max-[399px]:hidden"><EmitentLogo nazev={r.nazev} size={28} monogram={r.emitent} /></span>
                  <span className="min-w-0 flex flex-col">
                    {/* Zkracuje se jen když se název opravdu nevejde (2 řádky), žádný pevný ořez. */}
                    {/* Kolo 8: rozlišující třída („· Acc · USD“) na vlastním řádku – v line-clamp-2 se u dlouhých názvů (high yield) uřízla. */}
                    {(() => {
                      const i0 = r.nazev.indexOf('\u00a0· ');
                      const hlavni = i0 < 0 ? r.nazev : r.nazev.slice(0, i0);
                      const trida = i0 < 0 ? null : r.nazev.slice(i0 + 3);
                      return <>
                        <span className="text-[15px] md:text-sm font-medium leading-snug text-slate-900 group-hover:text-teal-800 group-hover:underline underline-offset-2 line-clamp-3 max-[374px]:line-clamp-4 md:line-clamp-2 [overflow-wrap:anywhere] hyphens-auto" lang="en">{hlavni}</span>
                        {trida && <span data-trida className="hidden md:block text-xs font-medium text-slate-700">{trida}</span>}
                      </>;
                    })()}
                    <span className="tip-radek flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                      {/* Bez tickeru celý ISIN (useknutý „IE…ZB19“ působil jako rozbitý export) */}
                      <span className={r.ticker ? 'font-medium text-slate-600' : 'text-slate-500'}>{r.ticker ?? r.isin}</span>
                      {/* Kolo 3 (obě revize): měna třídy („USD“) se na mobilu neukazuje – byla jen u části fondů (jen u shodných názvů)
                          a četla se jako měna obchodu; tickery fondy rozliší. Na počítači zůstává řádek třídy pod názvem. */}
                      {r.typ && !bezTypu && <span className="whitespace-nowrap">· {r.typ === 'acc' ? 'akumulační' : 'distribuční'}</span>}
                      {r.repl && maObeRepl && <span data-repl={r.repl} className="whitespace-nowrap" title={r.repl === 'swap' ? TEXT_SWAP : TEXT_FYZICKY}>· {r.repl === 'swap' ? 'swapový' : 'fyzický'}</span>}
                      {tridaMena && <span className="md:hidden whitespace-nowrap">· verze v {tridaMena}</span>}
                      {/* Kolo 9 (art director: „+1 další měna“ neříká, o jakou jde): vyjmenované měny ostatních verzí. */}
                      {verziU.get(r.isin) && <span data-dalsi-meny className="whitespace-nowrap">· i v {verziU.get(r.isin)!.join(', ')}</span>}
                      {r.rok && <span className="hidden md:inline">· od {r.rok}</span>}
                      {r.zajisteni && <span className="rounded bg-amber-50 px-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">zajištěno{r.zajisteni !== 'ano' ? ` ${r.zajisteni}` : ''}</span>}
                      {/* Kolo 7: o 1–3 pracovní dny jinak = neutrální šedé „k 16. 10.“, jantarová jen výrazně pozadu (> 3 prac. dny). */}
                      {/* Kolo 9 (art director): štítek dne výnosu na mobilu jen když řádek výnos ukazuje (v řazení Největší/Poplatek výnos v řádku není). */}
                      {r.vynosyK && (r.vynosyPozadu
                        ? <span data-vynosy-k={r.vynosyK} data-vynosy-pozadu title="Zdroj má ceny tohoto fondu o víc než 3 pracovní dny pozadu – jeho výnosy platí k jinému dni než ostatní." className={`${stitekVynosu} cursor-help rounded bg-amber-50 px-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200`}>výnos k {bezRoku(r.vynosyK)}<span className="relative z-10 md:hidden"><InfoTip label={TEXT_VYNOS_K}>{null}</InfoTip></span></span>
                        : <span data-vynosy-k={r.vynosyK} title={`Výnosy tohoto fondu platí k ${r.vynosyK} – zdroj má jeho ceny o pár dní jinak než u ostatních.`} className={`${stitekVynosu} cursor-help rounded bg-slate-100 px-1 text-[11px] font-medium text-slate-600`}><span className="md:hidden">výnos </span>k {bezRoku(r.vynosyK)}<span className="relative z-10 md:hidden"><InfoTip label={TEXT_VYNOS_K}>{null}</InfoTip></span></span>)}
                      {r.druh && <span className="rounded bg-slate-100 px-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">{r.druh}</span>}
                      {/* Kolo 9 (art director): na mobilu prostý text v řádku s tickerem, ne další štítek (řádky 98–138 px). */}
                      {r.svycarsky && <span className="whitespace-nowrap md:rounded md:bg-slate-100 md:px-1 md:text-[11px] md:font-medium md:text-slate-700 md:ring-1 md:ring-slate-200" title="Fond se sídlem ve Švýcarsku (není UCITS) – část brokerů ho českým investorům nenabízí."><span className="md:hidden">· švýcarský fond<span className="relative z-10"><InfoTip label={TEXT_CH}>{null}</InfoTip></span></span><span className="hidden md:inline">sídlo CH – ověřte dostupnost u brokera</span></span>}
                    </span>
                  </span>
                </Link>
                {/* Mobil: hlavní číslo podle řazení + výnos za 1 rok (při řazení podle 1 roku velikost) */}
                <span className="md:hidden text-right">
                  <span className={`block text-base font-semibold tabular-nums whitespace-nowrap ${klic === 'r1' || klic === 'r3' ? barva(hlavni) : 'text-slate-900'}`}>
                    {klic === 'ter' && r.ter === 0
                      ? <span className="relative z-10 inline-flex items-center gap-0.5 text-[13px] font-medium">jiné náklady<InfoTip label={TER_NULA_TEXT}>{null}</InfoTip></span>
                      : jeVynos(klic) && hlavni == null && r.vynosSkryty
                        ? <span className="relative z-10 inline-flex items-center gap-0.5">—<InfoTip label={TEXT_SKRYTEHO}>{null}</InfoTip></span>
                        : (klic === 'div' || jeVynos(klic)) && hlavni == null
                          ? <span className="relative z-10 inline-flex items-center gap-0.5">—<InfoTip label={klic === 'div' ? TEXT_BEZ_DIVIDENDY : TEXT_BEZ_VYNOSU}>{null}</InfoTip></span>
                          : textHodnoty(klic, hlavni, r)}
                  </span>
                  <span className={`block text-[13px] tabular-nums whitespace-nowrap ${mobilVedlejsi === 'r1' ? barva(vedl) : 'text-slate-600'}`}>
                    {/* Kolo 3 (art director): druhé číslo má v řádku vlastní popisek – na různých žebříčcích je to různý údaj. */}
                    {/* Kolo 4: pod 400 px popisek nad číslem (pravý sloupec užší, víc místa pro název); popisek i u velikosti. */}
                    {/* Kolo 7 (art director): popisek i pod 400 px, vedle čísla; u velikosti ho není třeba („mld. €“ mluví samo). */}
                    {!(mobilVedlejsi === 'ter' && r.ter === 0) && <span className="mr-1 font-normal text-slate-500">{({ ter: 'poplatek', r1: '1 rok', r3: '3 roky', div: 'dividenda', size: 'velikost' } as Record<Klic, string>)[mobilVedlejsi]}</span>}
                    {/* Kolo 2: TER 0 % a skrytý výnos mají vysvětlivku přímo v řádku (nad vrstvou odkazu řádku). */}
                    {mobilVedlejsi === 'ter' && r.ter === 0
                      ? <span className="relative z-10 inline-flex items-center gap-0.5">jiné náklady<InfoTip label={TER_NULA_TEXT}>{null}</InfoTip></span>
                      : jeVynos(mobilVedlejsi) && vedl == null && r.vynosSkryty
                        ? <span className="relative z-10 inline-flex items-center gap-0.5">—<InfoTip label={TEXT_SKRYTEHO}>{null}</InfoTip></span>
                        : (mobilVedlejsi === 'div' || jeVynos(mobilVedlejsi)) && vedl == null
                          ? <span className="relative z-10 inline-flex items-center gap-0.5">—<InfoTip label={mobilVedlejsi === 'div' ? TEXT_BEZ_DIVIDENDY : TEXT_BEZ_VYNOSU}>{null}</InfoTip></span>
                          : textHodnoty(mobilVedlejsi, vedl, r)}
                  </span>
                </span>
                <span className={`hidden md:block text-right text-sm tabular-nums whitespace-nowrap ${klic === 'ter' ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{terUzel(r.ter)}</span>
                <span className={`hidden md:block text-right text-sm tabular-nums whitespace-nowrap ${klic === 'size' ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{vel(r.velikost)}</span>
                <span title={r1(r) == null && r.vynosSkryty ? TEXT_SKRYTEHO : undefined} className={`hidden md:block text-right text-sm tabular-nums whitespace-nowrap ${barva(r1(r))} ${klic === 'r1' ? 'font-semibold' : ''}`}>{pct(r1(r))}</span>
                <span title={r3(r) == null && r.vynosSkryty ? TEXT_SKRYTEHO : undefined} className={`hidden md:block text-right text-sm tabular-nums whitespace-nowrap ${barva(r3(r))} ${klic === 'r3' ? 'font-semibold' : ''}`}>{pct(r3(r))}</span>
                {sDividendou && <span title={r.div == null ? TEXT_BEZ_DIVIDENDY : undefined} className={`hidden md:block text-right text-sm tabular-nums whitespace-nowrap text-slate-700 ${klic === 'div' ? 'font-semibold text-slate-900' : ''}`}>{terF(r.div ?? null)}</span>}
                <span className="hidden md:flex justify-end"><CompareButton isin={r.isin} label={r.ticker ?? r.isin} variant="row" /></span>
              </li>
              </Fragment>
            );
          })}
          {zobrazene.length === 0 && (
            <li className="px-5 py-6 text-sm text-slate-500">Filtru neodpovídá žádný fond.</li>
          )}
        </ol>
      </div>

      {/* Poznámky k datům: na desktopu pod tabulkou jako dřív; na mobilu sbalené pod jedno tlačítko (revize 2. 12. 2026:
          až 600 px drobného textu pod seznamem se četlo jako „data tu nejsou spolehlivá“). Text zůstává v HTML. */}
      {(() => {
        const n = nPoznamek;
        if (!n) return null;
        return (
          <div data-poznamky className="order-6 md:order-5 rounded-b-xl border border-t-0 border-slate-200 bg-white px-3 md:rounded-none md:border-0 md:bg-transparent md:px-0">
            <button type="button" data-poznamky-tlacitko aria-expanded={poznamkyOtevrene} onClick={() => setPoznamkyOtevrene((v) => !v)}
              className="md:hidden inline-flex min-h-11 w-full items-center gap-1 text-sm font-medium text-slate-600">
              <ChevronDown className={`h-4 w-4 transition-transform ${poznamkyOtevrene ? 'rotate-180' : ''}`} /> Poznámky k datům ({n})
            </button>
            <div className={`${poznamkyOtevrene ? '' : 'hidden'} md:block`}>
              {terNula && (
                <p data-ter-nula-poznamka className="mt-2 text-xs leading-snug text-slate-500"><strong className="font-medium text-slate-600">Poplatek 0 % / „jiné náklady“:</strong> {TER_NULA_TEXT} V řazení podle poplatku jsou proto na konci.</p>
              )}
              {priklad && (
                <p data-poznamka-vynosy-k className="mt-1 text-xs leading-snug text-slate-500">„k {bezRoku(priklad)}“ u fondu = jeho výnosy platí k uvedenému dni, ne k {datum} jako u ostatních (zdroj má jeho ceny posunuté); při řazení podle výnosu je proto až na konci.</p>
              )}
              {poznamky}
            </div>
          </div>
        );
      })()}
      {/* Kolo 9 (art director: pod seznamem čtyři styly za sebou): na mobilu karta s počty a poznámkami, pod ní „Dál“ –
          srovnávač a související žebříčky stejným stylem, každý odkaz 44 px. */}
      <div data-dal className="order-7 mt-3 flex flex-col md:hidden">
        <Link href={srovnavac.href} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800">
          {srovnavac.text} <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
        {podTabulkou && <div data-pod-tabulkou>{podTabulkou}</div>}
      </div>
      <div className="order-4 md:order-6 mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {zbyva > 0 ? (
          <button type="button" onClick={() => { prvniNovy.current = zobrazene.length; setPocet((p) => p + 40); }} className="inline-flex w-full md:w-auto items-center justify-center gap-1 min-h-11 rounded-xl md:rounded-none border border-slate-200 md:border-0 bg-white md:bg-transparent text-sm font-semibold text-teal-700 hover:text-teal-800">
            <ChevronDown className="w-4 h-4" /> Zobrazit dalších {Math.min(40, zbyva) + (zbyva - 40 <= 5 && zbyva > 40 ? zbyva - 40 : 0)}<span className="hidden md:inline font-normal text-slate-500">{' '}· zobrazeno {n0(zobrazene.length)} z {n0(vyber.length)}</span>
          </button>
        ) : castecne ? (
          // 3.4: konec načtených řádků velkého žebříčku – zbytek kategorie je ve srovnávači (odkaz vpravo).
          <span className="text-xs text-slate-500">Tabulka nese {n0(radky.length)} z {n0(celkem)} fondů žebříčku, ostatní najdete ve srovnávači.</span>
        ) : <span />}
        <Link href={srovnavac.href} className="hidden md:inline-flex items-center gap-1 min-h-11 text-sm font-semibold text-teal-700 hover:text-teal-800">
          {srovnavac.text} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
