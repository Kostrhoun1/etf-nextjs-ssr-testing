/**
 * TŘÍDY TÉHOŽ FONDU – kontrola rizikových ukazatelů zdroje (revize kola 4, 18. 10. 2026, pravidlo č. 1).
 *
 * Zdroj (justETF) má u některých tříd téhož fondu kolísavost/pokles, které nesedí s jinou třídou – např.
 * SPDR MSCI ACWI IMI: SPYI (Acc) kolísavost 10,4 %, pokles −6,9 %; SPSA (Dist) 21,1 % a −13,0 %.
 * Vanguard FTSE All-World High Dividend: VHYL 8,1 % vs VGWE 10,8 % (3 roky 10,0 vs 17,0 %).
 * Třídy drží stejné portfolio, v eurech (v nich se riziko počítá) musí kolísat stejně – liší se jen měnově
 * ZAJIŠTĚNÉ třídy, ty se proto porovnávají jen mezi sebou.
 * Nezávislé ověření z denních cen Yahoo za rok (EUR, 18. 10. 2026): kolísavost SPYI.DE 10–11 %, SPSA.DE 12 %,
 * VHYL.AS 8–9 %, VGWE.DE 9–9,5 %; max. pokles SPYI.DE i SPSA.DE −6,4 % → chybné jsou údaje SPSA a VGWE.
 * Který z dvojice je špatně, ale ze zdroje samotného poznat nejde.
 *
 * Pravidlo: třída téhož fondu = stejný poskytovatel + stejný název před „UCITS ETF“ + stejný zbytek po
 * odečtení označení třídy (měna, Acc/Dist, 1C/1D…) + stejné měnové zajištění. Údaj „nesedí“, když se od
 * ostatních liší o víc než 30 % (relativně) A zároveň aspoň o 1 p. b. (u fondů peněžního trhu s kolísavostí
 * pod 1 % je relativní rozdíl šum). Dvě třídy, které nesedí → „—“ u obou (nevíme, která je správně).
 * Tři a víc → „—“ u těch, které se liší od mediánu. Pokles od založení se NEporovnává (třídy mají různé stáří);
 * pokles za 5 let ano (zdroj ho u třídy mladší 5 let neuvádí).
 * Kontrola: scripts/check-fund-data.mjs (VAROVÁNÍ „volatilita tříd téhož fondu se liší“).
 *
 * ZPŘESNĚNÍ (kolo 6b, 21. 10. 2026): „nevíme, která je správně“ přestává platit, když máme NEZÁVISLOU KOTVU – medián
 * téhož údaje u ostatních fondů na stejný široký index (jiní emitenti, src/lib/trhy.ts `kotvyRizika`). Třída, která
 * s kotvou sedí (stejné kritérium `nesedi`), se ze skupiny, která se rozchází, NEskrývá; skryje se jen ta, která
 * s kotvou nesedí. P500 (Invesco S&P 500 Acc): max. pokles 3 roky −22,61 % (ověřil Martin; kotva trhu S&P 500 ~−22 %)
 * vs. D500 (Dist) −31,41 % → dřív „—“ u obou, teď jen u D500. Bez kotvy (fond mimo ruční seznamy trhů) nebo když
 * s kotvou nesedí ani jedna třída → původní pravidlo (obě „—“).
 */
import { detectHedging } from '@/utils/hedgingDetection';
import { vyplataPoTerminu, type VyplataPoTerminu } from '@/lib/kalendarVyplat';

// max_drawdown_5y od kola 6 (20. 10. 2026): VGWE −19,6 % vs VHYL −14,8 % (tentýž fond) kvůli vadnému bodu zdroje
// 25. 12. 2024 (79,05 místo ~70,3; burzy zavřené). Nezávisle Yahoo Xetra: VGWE.DE −16,4 %, VHYL.AS −16,8 %.
export const RIZIKO_POLE = ['volatility_1y', 'volatility_3y', 'volatility_5y', 'max_drawdown_1y', 'max_drawdown_3y', 'max_drawdown_5y'] as const;
export type RizikoPole = (typeof RIZIKO_POLE)[number];

/** Slova, která označují jen třídu fondu (ne jiný fond). Po odečtení musí zbytek názvu sedět. */
const TRIDA = /^(eur|usd|gbp|chf|jpy|sek|sgd|aud|cad|nok|dkk|hkd|pln|czk|mxn|cnh|euro|hedged?|unhedged|hdg|pfhdg|daily|monthly|to|acc|accumulating|accumulation|capitalisation|capitalization|dist|dis|distributing|distribution|inc|income|[a-z]|\d[a-z]|dr|class|inst|institutional|uk|ukdis|ukacc|h(eur|usd|gbp|chf))$/;

/** Klíč „stejný fond, jiná třída“; null = název nejde spolehlivě rozdělit na fond a třídu. */
export function klicTridy(name: string | null | undefined, provider: string | null | undefined): string | null {
  // Zdroj má v části názvů neviditelné znaky (mezera nulové šířky za „SRI“ u iShares USD Corporate Bond ESG SRI EUR
  // Hedged Acc – třída Dist ji nemá → klíče se lišily a dvojice se neporovnala; 2. 12. 2026). Pevná mezera = mezera.
  // Tentýž fond má u zdroje v názvu jednou „USD“, jindy „$“ (iShares $ Treasury Bond 7-10yr EUR Hedged Dist × iShares USD
  // Treasury Bond 7-10yr EUR Hedged Acc) → znak měny na kód.
  const n = String(name ?? '').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\u00A0/g, ' ')
    .replace(/\$/g, 'USD').replace(/€/g, 'EUR').replace(/£/g, 'GBP');
  const m = n.match(/^(.*)\b(?:UCITS\s+)?(?:ETF|ETC|ETP|ETN)\b(.*)$/i);
  if (!m || !m[1].trim()) return null;
  const zbytek = m[2].toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !TRIDA.test(w)).join(' ');
  return `${provider ?? ''}|${detectHedging(n).hedgingType}|${m[1].toLowerCase().replace(/\s+/g, ' ').trim()}|${zbytek}`;
}

/**
 * OVĚŘENÁ TŘÍDA (kolo 8, 22. 10. 2026): třída, jejíž rizikové údaje jsme NEZÁVISLE ověřili, slouží jako kotva tam, kde
 * kotva trhu chybí (fond mimo ruční seznamy trhů). VHYL (IE00B8GKDB10, Vanguard FTSE All-World High Dividend Dist):
 * přepočet z denní řady zdroje i Yahoo VHYL.AS kolísavost 1R 8,72 %, 3R 10,72 % = údaj zdroje u VHYL; chybná je VGWE
 * (Acc, 10,8 / 17,0 %). Dřív „—“ u obou, teď jen u VGWE. Zapsáno v ZAMERNA-ROZHODNUTI.md (kolo 8).
 */
export const OVERENA_TRIDA: Readonly<Record<string, readonly RizikoPole[]>> = {
  IE00B8GKDB10: ['volatility_1y', 'volatility_3y', 'volatility_5y', 'max_drawdown_3y', 'max_drawdown_5y'],
};

const nesedi = (a: number, b: number) => Math.abs(a - b) >= 1 && Math.max(a, b) / Math.min(a, b) > 1.3;

type Fond = { isin: string; name: string | null; fund_provider: string | null } & Partial<Record<RizikoPole, number | null>>;

/** Kotva: ISIN → nezávislý medián údaje u ostatních fondů na stejný index (absolutní hodnota). */
export type KotvyRizika = ReadonlyMap<string, Partial<Record<RizikoPole, number>>>;

/** ISIN → ukazatele, které nesedí s jinou třídou téhož fondu. Jen fondy s problémem. */
export function rizikoNesedi(fondy: Fond[], pole: readonly RizikoPole[] = RIZIKO_POLE, kotvy?: KotvyRizika): Map<string, RizikoPole[]> {
  const skupiny = new Map<string, Fond[]>();
  for (const f of fondy) {
    const k = klicTridy(f.name, f.fund_provider);
    if (k) skupiny.set(k, [...(skupiny.get(k) ?? []), f]);
  }
  const out = new Map<string, RizikoPole[]>();
  const pridej = (isin: string, o: RizikoPole) => out.set(isin, [...(out.get(isin) ?? []), o]);
  for (const g of skupiny.values()) {
    if (g.length < 2) continue;
    for (const o of pole) {
      // Pokles je záporný – porovnává se velikost.
      const s = g.map((f) => ({ isin: f.isin, v: f[o] == null ? null : Math.abs(Number(f[o])) }))
        .filter((x): x is { isin: string; v: number } => x.v != null && x.v > 0);
      if (s.length < 2) continue;
      let podezrele: { isin: string; v: number }[];
      if (s.length === 2) {
        podezrele = nesedi(s[0].v, s[1].v) ? s : [];
      } else {
        const serazene = s.map((x) => x.v).sort((a, b) => a - b);
        const med = serazene.length % 2 ? serazene[(serazene.length - 1) / 2] : (serazene[serazene.length / 2 - 1] + serazene[serazene.length / 2]) / 2;
        podezrele = s.filter((x) => nesedi(x.v, med));
      }
      if (!podezrele.length) continue;
      // Kotva (stejná pro celou skupinu – stejný trh): třída, která s ní sedí, se neskrývá – pokud aspoň jedna sedí.
      const kotva = s.map((x) => kotvy?.get(x.isin)?.[o]).find((k): k is number => k != null && k > 0);
      const sKotvou = kotva == null ? [] : s.filter((x) => !nesedi(x.v, kotva));
      // Bez kotvy trhu rozhoduje ručně ověřená třída (OVERENA_TRIDA) – správná je ona a třídy, které s ní sedí.
      const overena = sKotvou.length ? [] : s.filter((x) => OVERENA_TRIDA[x.isin]?.includes(o));
      const spravne = sKotvou.length ? sKotvou : overena.length ? s.filter((x) => overena.some((v) => !nesedi(x.v, v.v))) : [];
      for (const x of podezrele) if (!spravne.some((k) => k.isin === x.isin)) pridej(x.isin, o);
      // Rozpor se vyřešil kotvou → skrýt i třídy, které s kotvou nesedí, když je pravidlo mediánu nechalo (3+ tříd).
      if (spravne.length) for (const x of s) if (!spravne.includes(x) && !podezrele.includes(x)) pridej(x.isin, o);
    }
  }
  return out;
}

export const RIZIKO_NESEDI_TEXT = 'Údaj zdroje nesedí s jinou třídou téhož fondu (stejné portfolio musí kolísat stejně), proto ho neuvádíme.';

/* ======================================================================================================
 * VÝNOSY TŘÍD TÉHOŽ FONDU (kolo 8, 22. 10. 2026; pravidlo č. 1).
 *
 * Výnosy webu jsou S REINVESTICÍ DIVIDEND (etf-astro vynosy_z_rady.py, řada zdroje includeDividends=true) – akumulační
 * a distribuční třída téhož nezajištěného fondu proto musí ke STEJNÉMU dni (returns_as_of) vynést prakticky totéž
 * (rozdíl = TER a časování, desetiny p. b.). Rozdíl „≈ vyplacená dividenda“ proto NENÍ legitimní – je to dividenda,
 * kterou zdroj v řadě distribuční třídy nemá (stejně jako I50D/XISP v kole 7, ZAMERNA-ROZHODNUTI.md).
 * Nezávisle ověřeno 22. 10. 2026 (Yahoo adjclose = s dividendami, přepočet měny kurzem k týmž dnům):
 *   PRAR (Amundi Prime Euro Gov Acc) DB 1R −0,94 %, burza PRAR.DE −3,36 %; Dist PR1R DB −3,42 % / burza −3,45 % → chybná Acc;
 *   UBS SMI/SPI/Swiss Dividend/CHSRI „acc“ (nové třídy 2024–25) DB o 2–5 p. b. výš než burza, „dis“ sedí;
 *   QDVV, EYED, 36B1, JGHD, LCVB, LHKG (distribuční) o 1,5–14 p. b. níž než burza (chybí dividendy); QYLU/QYLE 3R obě vedle.
 * Rozdíl, který má i burza (ve skutečnosti jiná třída – skryté zajištění CHF, jiný produkt), je v ROZDIL_TRID_SKUTECNY.
 *
 * Pravidlo `vynosTridNesedi`: skupina = klicTridy (bez měnově zajištěných a pákových) + stejný returns_as_of; období
 * 1R/3R/5R; rozdíl = poměr růstu (1+a)/(1+b) − 1 nad PRAH_VYNOSU_TRID (1,5 / 3 / 5 %; poměr, ne p. b. – u +300 % jsou p. b. šum).
 *   - 3+ tříd: chybná = ta, která se od mediánu liší nad práh;
 *   - 2 třídy: rozhodne OVERENY_VYNOS_TRIDY (ručně ověřená třída a období), jinak kotva indexu (medián ostatních fondů
 *     na stejný index_name ke stejnému dni, aspoň 3 jiné fondy) – sedí-li s kotvou právě jedna, chybná je druhá;
 *     jinak „—“ u obou (nevíme, která je správně).
 * Chybná třída = VŠECHNY výnosy za období „—“ (stejný mechanismus jako odlehlý výnos, src/lib/vynosNeovereny.ts):
 * řada, která je prokazatelně vadná v jednom období, není důvěryhodná ani v ostatních. Kalendářní roky zůstávají.
 * Kontrola: scripts/check-fund-data.mjs, blok „kolo8 zebricky“ (nezávislá implementace nad DB + /api/etf/screener).
 * ====================================================================================================== */
export const VYNOS_TRID_POLE = ['return_1y', 'return_3y', 'return_5y'] as const;
export type VynosTridPole = (typeof VYNOS_TRID_POLE)[number];
/** Práh v % poměru růstu (1+a)/(1+b) − 1. */
export const PRAH_VYNOSU_TRID: Record<VynosTridPole, number> = { return_1y: 1.5, return_3y: 3, return_5y: 5 };

/** Třída a období, které jsme NEZÁVISLE ověřili (burza Yahoo s dividendami, kurz k týmž dnům; 22. 10. 2026) – rozhoduje
 *  spor dvou tříd. Hodnota = období, ve kterých třída sedí s burzou (do 1,1 p. b.). */
export const OVERENY_VYNOS_TRIDY: Readonly<Record<string, readonly VynosTridPole[]>> = {
  LU1109939865: ['return_1y'], // XHY1 Xtrackers Rolling Target Maturity 2027 EUR HY 1D (3. 12. 2026): DB +0,48 / +0,35 / +1,67 / +2,78 %, XHY1.DE +0,60 / +0,65 / +1,47 / +2,42 %; vadná je třída 1C XRTM (zamrzlá řada, NEOVERENE_VYNOSY)
  LU1931975152: ['return_1y'], // PR1R Amundi Prime Euro Gov Dist: DB −3,42 %, ETFGOV.MI −3,45 % (PRAR Acc DB −0,94 %, PRAR.DE −3,36 %)
  LU1931974775: ['return_1y'], // PR1J Amundi Prime Japan Dist: DB 24,26 %, ETFJAP.MI 23,41 % (PRAJ Acc DB 27,33 %)
  CH0017142719: ['return_1y'], // SMICHA UBS SMI dis: DB 16,69 %, SMICHA.SW 16,31 % CHF = 16,09 % EUR (SMIA acc DB 18,86 %, burza 15,28 % EUR)
  CH0131872431: ['return_1y'], // SPICHA UBS SPI dis: DB 16,28 %, burza 15,75 % EUR (SPIA acc DB 18,38 %, burza 14,99 % EUR)
  CH1244681594: ['return_1y'], // CHDIV UBS MSCI Swiss Dividend dis: DB 14,48 %, burza 13,40 % EUR (CHDIVA acc DB 17,17 %, burza 11,97 %)
  CH0368190739: ['return_1y', 'return_3y'], // CHSRI UBS MSCI Switzerland IMI SR dis: 1R DB 13,71 %, burza 13,75 % EUR; 3R DB 44,80 %, CHSRI.SW 41,16 % CHF = 44,53 % EUR (CHSRIA acc 1R DB 15,30 / burza 12,86 %, 3R DB 49,64 / burza 43,5 %)
  IE00BF20LF40: ['return_1y'], // 2B72 iShares MSCI Europe Mid Cap Acc: DB 18,60 %, EUMD.L (EUR) 18,42 % (QDVV Dist DB 16,05 %, EMID.L 18,42 %)
  IE00BMW42637: ['return_1y'], // ESIE iShares MSCI Europe Energy Acc: DB 68,49 %, ESIE.L 62,50 % GBP = 68,14 % EUR (EYED Dist DB 65,01 %, burza 68,24 %)
  IE00BF553838: ['return_1y'], // SLME iShares JPM Adv. USD EM Bond Acc: DB 4,16 %, EMSA.MI 4,13 % (36B1 Dist DB 2,59 %, 36B1.DE 3,92 %)
  IE00BKKCKJ46: ['return_3y'], // JGHY JPM Global HY Acc: DB 22,61 %, JGHY.L 29,77 % USD = 22,4 % EUR (JGHD Dist DB 18,52 %, burza 22,6 % EUR)
  LU2300294316: ['return_5y'], // ECR1 Amundi Euro Corp 0-1Y ESG Acc: DB 11,07 %, ECR1.MI 11,13 % (LCVB Dist DB −0,14 %)
  LU1900068914: ['return_5y'], // LCHI Amundi MSCI China ESG Sel. Extra Acc: DB −22,37 %, CINA.MI −22,27 % (LHKG Dist DB −8,42 %)
  GB00B5840F36: ['return_5y'], // XGLD Xtrackers Physical Gold: DB 137,39 %, XAD5.MI (EUR) 137,23 % (XAD5 DB 104,23 %)
};

/** Skupiny, kde rozdíl mezi „třídami“ potvrdila i burza – ve skutečnosti nejde o stejné portfolio/měnu (22. 10. 2026). */
export const ROZDIL_TRID_SKUTECNY: readonly (readonly string[])[] = [
  ['LU1291109616', 'LU1547516291'], // BNP Easy Energy & Metals Enhanced Roll GSDE vs EMEH: GSCE.MI +39,33 %, EMEH.PA +31,14 % (DB 38,31 / 30,37)
  ['CH0109967858', 'CH0116015352'], // UBS CMCI Oil SF USD vs CHF (CHF třída zajištěná, název to neříká): poměr růstu burza 1,071 = DB 1,073
  ['IE00B86MWN23', 'IE00BG13YK79'], // iShares Edge MSCI Europe Min Vol EUN0 vs IS0H: MVEU.MI +12,52 %, MVED.L cena +9,23 % + div. 0,86 % (DB 12,37 / 10,08)
];

/* ------------------------------------------------------------------------------------------------------
 * CHYBĚJÍCÍ ČERSTVÁ DIVIDENDA DISTRIBUČNÍ TŘÍDY – automaticky (revize žebříčků 2. 12. 2026; pravidlo č. 1).
 *
 * Zdroj dat připisuje dividendy do řady „s dividendami“ se zpožděním (dny až týdny po ex-dni, někdy vůbec). Do té doby
 * je řada distribuční třídy od ex-dne níž o celou výplatu a s ní VŠECHNY výnosy za období. 2. 12. 2026: iShares Core
 * MSCI Europe Dist (IQQY, 10,8 mld. €) za rok +14,58 % EUR, akumulační EUNK +15,02 %; emitent +15,41 / +15,43 %; burza
 * (Yahoo, s dividendami) IQQY.DE +14,91 %, EUNK.DE +14,99 %. Výplatu s ex-dnem 19. 11. 2026 (0,1474 EUR = 0,37 %) burza
 * má, zdroj ne – poměr řad IQQY/EUNK u zdroje ten den spadl o 0,36 % a zůstal. Totéž ten den u desítek tříd iShares a
 * Vanguard (EUNX −2,1 %, SXRH −2,9 %, IS0R −1,7 %, VECP −0,35 %…): 68 z ~660 distribučních tříd s akumulačním dvojčetem.
 * Hrubé pravidlo výš (1,5 / 3 / 5 %) vidí jen ty největší (a skrývá pak obě třídy) a ruční seznam (vynosNeovereny.ts,
 * druh 'dividenda') nestíhá.
 *
 * Pravidlo `vynosTridNesedi`, první průchod (před hrubým pravidlem): distribuční × akumulační třída téhož fondu
 * (klicTridy, tedy i stejné měnové zajištění) ke STEJNÉMU dni. Zaostání = (1+Dist)/(1+Acc) − 1 v obdobích DIVIDENDA_POLE. Vzor chybějící výplaty
 * = jednorázový schod: nejkratší období se zaostáním ≥ PRAH_DIVIDENDY a VŠECHNA delší období zaostávají stejně
 * (± tolerance) – aspoň jedno delší musí existovat. Šum jednoho dne na začátku období (zaostání jen v 1 měsíci, v delších
 * ne) ani rozdíl rostoucí s délkou období (jiná chyba – řeší hrubé pravidlo) vzor nesplní.
 * Kdo je špatně: distribuční třída. Výjimky: ověřená distribuční třída (OVERENY_VYNOS_TRIDY – UBS (CH): zdroj tam
 * naopak nadsazuje akumulační) → „—“ dostane akumulační; kotva indexu (≥ 3 jiné fondy na stejný index ke stejnému dni),
 * se kterou sedí distribuční líp než akumulační → neskrývá se nic (nevíme, která je špatně; hlásí denní kontrola).
 * Chybná třída = všechny výnosy za období „—“ (stejně jako hrubé pravidlo). Zmizí samo, jakmile zdroj výplatu doplní.
 * Nezávislá kontrola: scripts/kontrola-dividend.mjs (volá ji denní kontrola), test scripts/dividendaTridy.test.mjs.
 *
 * TŘÍDA BEZ DVOJČETE (3. 12. 2026): ~1 030 z ~1 700 distribučních tříd akumulační dvojče ke stejnému dni nemá (dividendové
 * a dluhopisové fondy – nejvyšší výplaty). Chybějící výplatu u nich jde poznat z KALENDÁŘE VÝPLAT – ze seznamu, který
 * zdroj u fondu vede (etf_funds.dividend_history, scraper ho ukládá z téže odpovědi jako výnosy): další výplata je víc než
 * 7 dní po termínu a v seznamu není (src/lib/kalendarVyplat.ts – tam i naměřená spolehlivost).
 * ROZHODNUTÍ MAJITELE 3. 12. 2026: WEB PODLE KALENDÁŘE NIC NESKRÝVÁ ANI NEOZNAČUJE („moc velký detail pro většinu
 * lidí“) – přepínač KALENDAR_VYPLAT_SKRYVA je vypnutý a seznamy výplat se pak ani nenačítají. Případy hlásí jen denní
 * kontrola (blok „kolo10 dividendy“ část c); ověřené jdou do ručního seznamu NEOVERENE_VYNOSY jako dosud.
 * Kdyby se přepínač zapnul: třída, kterou jde porovnat s dvojčetem, se kalendářem NEřídí – přímé srovnání je silnější
 * důkaz (dvojče bez schodu = výplata v řadě je). Výjimka: spor, který kotva indexu nerozhodla (viz výše).
 * ------------------------------------------------------------------------------------------------------ */
export const DIVIDENDA_POLE = ['return_1m', 'return_3m', 'return_6m', 'return_1y'] as const;
export type DividendaPole = (typeof DIVIDENDA_POLE)[number];
/** Práh zaostání v % poměru růstu. Šum mezi třídami téhož fondu (2. 12. 2026, 673 dvojic, strana BEZ vlivu dividend –
 *  distribuční před akumulační): 95 % dvojic do 0,10 %, 99 % do 0,20 %. Nejmenší ověřené výplaty: 0,30–0,37 %. */
export const PRAH_DIVIDENDY = 0.25;
/** Delší období smí mít zaostání jiné nejvýš o tolik (v % poměru): max(pevná část, podíl ze zaostání). */
const TOLERANCE_SCHODU = { pevna: 0.2, podil: 0.4 };
/** Má kalendář výplat SKRÝVAT výnosy třídy bez dvojčete? Majitel 3. 12. 2026: NE – web se podle kalendáře nemění,
 *  případy hlásí jen denní kontrola (ZAMERNA-ROZHODNUTI.md „Kalendář výplat“). `true` = „—“ s vysvětlením na detailu,
 *  ve srovnávači a žebříčcích (pravidlo je napsané, změřené a otestované; zapnutí je rozhodnutí majitele). */
export const KALENDAR_VYPLAT_SKRYVA: boolean = false;

type FondVynosTridy = {
  isin: string; name: string | null; fund_provider: string | null; returns_as_of?: string | null;
  index_name?: string | null; is_leveraged?: boolean | null; distribution_policy?: string | null;
  /** Četnost výplat a seznam výplat zdroje (jsonb) – jen pro kalendář výplat; chybí/null = kalendář se nepoužije. */
  distribution_frequency?: string | null; dividend_history?: unknown;
} & Partial<Record<VynosTridPole | DividendaPole, number | string | null>>;

/** `dividenda` = distribuční třída zaostává za akumulační vzorem chybějící výplaty (od období `od` o `rozdil` %).
 *  `obdobi` je u jemného pravidla prázdné (netýká se jednoho období, ale konce řady).
 *  `kalendar` = třída bez dvojčete, podle kalendáře výplat má mít další výplatu, kterou zdroj v seznamu nevede. */
export interface VynosTridNesedi { obdobi: VynosTridPole[]; proti: string[]; dividenda?: { od: DividendaPole; rozdil: number }; kalendar?: VyplataPoTerminu }

const medianN = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rust = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) <= -100 ? null : 1 + Number(v) / 100);
const lisiSe = (a: number, b: number, o: VynosTridPole) => Math.abs(a / b - 1) * 100 > PRAH_VYNOSU_TRID[o];

/** ISIN → období, ve kterých výnos třídy nesedí s jinou třídou téhož fondu (a s kterými třídami). Jen fondy s problémem.
 *  `fondy` = celá nabídka (z ní i kotva indexu). `kalendar` = použít i kalendář výplat (výchozí: přepínač webu). */
export function vynosTridNesedi(fondy: FondVynosTridy[], { kalendar = KALENDAR_VYPLAT_SKRYVA }: { kalendar?: boolean } = {}): Map<string, VynosTridNesedi> {
  const out = new Map<string, VynosTridNesedi>();
  const den = (f: FondVynosTridy) => String(f.returns_as_of ?? '').slice(0, 10);
  const kandidati = fondy.filter((f) => f.returns_as_of && !f.is_leveraged && !detectHedging(f.name).isHedged);
  const klic = new Map(kandidati.map((f) => [f.isin, klicTridy(f.name, f.fund_provider)]));
  const skupiny = new Map<string, FondVynosTridy[]>();
  for (const f of kandidati) {
    const k = klic.get(f.isin);
    if (k) skupiny.set(`${k}|${den(f)}`, [...(skupiny.get(`${k}|${den(f)}`) ?? []), f]);
  }
  // Kotva indexu: index_name + den → fondy (sestaví se líně, jen pro spory dvou tříd bez ověřené třídy).
  let podleIndexu: Map<string, FondVynosTridy[]> | null = null;
  const kotvaIndexu = (f: FondVynosTridy, o: VynosTridPole): number | null => {
    if (!f.index_name) return null;
    if (!podleIndexu) {
      const m = new Map<string, FondVynosTridy[]>();
      for (const x of kandidati) if (x.index_name) { const k = `${x.index_name.trim().toLowerCase()}|${den(x)}`; m.set(k, [...(m.get(k) ?? []), x]); }
      podleIndexu = m;
    }
    const kf = klic.get(f.isin);
    const jine = new Map<string, number[]>();
    for (const x of podleIndexu.get(`${f.index_name.trim().toLowerCase()}|${den(f)}`) ?? []) {
      const kx = klic.get(x.isin) ?? x.isin, g = rust(x[o]);
      if (kx !== kf && g != null) jine.set(kx, [...(jine.get(kx) ?? []), g]);
    }
    return jine.size >= 3 ? medianN([...jine.values()].map(medianN)) : null;
  };
  const pridej = (isin: string, o: VynosTridPole, proti: string[]) => {
    const z = out.get(isin) ?? { obdobi: [], proti: [] };
    if (!z.obdobi.includes(o)) z.obdobi.push(o);
    for (const p of proti) if (p !== isin && !z.proti.includes(p)) z.proti.push(p);
    out.set(isin, z);
  };
  // ── Nejdřív: chybějící čerstvá dividenda distribuční třídy (jemný práh, popis nahoře u DIVIDENDA_POLE) ──
  // Běží PŘED hrubým pravidlem: u pololetních výplat nad 1,5 % (dluhopisové fondy, 2. 12. 2026 EUNX −2,1 %, SXRH −2,9 %)
  // by hrubé pravidlo u dvou tříd skrylo OBĚ („nevíme, která je správně“). Vzor schodu říká, která – skryje se jen ta.
  // Skupina = klicTridy + den jako výš, ale VČETNĚ měnově zajištěných tříd se známou měnou (zajištěná distribuční ×
  // zajištěná akumulační téhož fondu drží totéž; klíč zajištění obsahuje). Pákové ne.
  const skupinyD = new Map<string, FondVynosTridy[]>();
  for (const f of fondy) {
    if (!f.returns_as_of || f.is_leveraged || detectHedging(f.name).hedgingType === 'other_hedged') continue;
    const k = klicTridy(f.name, f.fund_provider);
    if (k) skupinyD.set(`${k}|${den(f)}`, [...(skupinyD.get(`${k}|${den(f)}`) ?? []), f]);
  }
  // Distribuční třídy, které JDE porovnat s akumulačním dvojčetem ke stejnému dni – o těch rozhoduje srovnání, ne kalendář.
  const sDvojcetem = new Set<string>();
  for (const g of skupinyD.values()) {
    if (g.length < 2 || ROZDIL_TRID_SKUTECNY.some((par) => g.some((f) => par.includes(f.isin)))) continue;
    const acc = g.filter((f) => /accum/i.test(String(f.distribution_policy ?? '')));
    const dist = g.filter((f) => /distrib/i.test(String(f.distribution_policy ?? '')));
    if (!acc.length) continue;
    for (const d of dist) {
      if (acc.some((a) => porovnatelne(d, a))) sDvojcetem.add(d.isin);
      const schody = acc.map((a) => ({ a, z: schodDividendy(d, a) })).filter((x): x is { a: FondVynosTridy; z: NonNullable<ReturnType<typeof schodDividendy>> } => x.z != null);
      if (!schody.length || schody.length * 2 < acc.length) continue; // s většinou akumulačních tříd sedí
      // Uvádí se nejmenší zaostání (proti třídě, se kterou sedí nejlíp) – odhad výplaty zdola.
      const { a, z } = schody.sort((x, y) => y.z.rozdil - x.z.rozdil)[0];
      const proti = schody.map((x) => x.a.isin);
      // Ověřená distribuční třída (UBS CH: zdroj nadsazuje akumulační) → „—“ dostane akumulační.
      if (OVERENY_VYNOS_TRIDY[d.isin]) { for (const x of schody) out.set(x.a.isin, { obdobi: [], proti: [d.isin] }); continue; }
      // Kotva indexu (≥ 3 jiné fondy na stejný index ke stejnému dni): sedí-li s ní distribuční třída líp než akumulační,
      // nevíme, která je špatně → neskrývat nic (hlásí denní kontrola). Kotva má sama rozptyl desetin p. b. (swapové fondy
      // na S&P 500 jsou trvale o 0,2–0,3 p. b. nad fyzickými), proto podle ní akumulační třídu NEskrýváme
      // (2. 12. 2026: Amundi S&P 500 Swap EUR Acc, 3,1 mld. €, by zmizel kvůli třídě Dist s 5 mil. €).
      if (!detectHedging(d.name).isHedged) {
        const kotva = kotvaIndexu(d, 'return_1y'), gd = rust(d.return_1y), ga = rust(a.return_1y);
        // Spor nerozhodnut → ať rozhodne kalendář výplat (seznam zdroje výplatu nemá = špatně je distribuční třída).
        if (kotva != null && gd != null && ga != null && (Math.abs(ga / kotva - 1) - Math.abs(gd / kotva - 1)) * 100 > PRAH_DIVIDENDY / 2) { sDvojcetem.delete(d.isin); continue; }
      }
      out.set(d.isin, { obdobi: [], proti, dividenda: { od: z.od, rozdil: z.rozdil } });
    }
  }

  // ── Kalendář výplat: distribuční třída BEZ porovnatelného dvojčete (popis nahoře a v src/lib/kalendarVyplat.ts) ──
  // Další výplata je po termínu a seznam výplat zdroje (ze stejné odpovědi jako výnosy) ji nemá → výnosy jsou nižší
  // o celou výplatu. Seznam `null` (scraper ho nedostal, sloupec v DB ještě není) = nevíme → nic se neskrývá.
  if (kalendar) for (const f of fondy) {
    if (out.has(f.isin) || sDvojcetem.has(f.isin) || !f.returns_as_of || f.dividend_history == null) continue;
    if (!/distrib/i.test(String(f.distribution_policy ?? ''))) continue;
    const k = vyplataPoTerminu(f.dividend_history, f.distribution_frequency, den(f));
    if (k) out.set(f.isin, { obdobi: [], proti: [], kalendar: k });
  }

  // ── Hrubé pravidlo (kolo 8). Třída, kterou už vyřadil vzor chybějící výplaty, se do sporu nepočítá. ──
  for (const g0 of skupiny.values()) {
    const g = g0.filter((f) => !out.has(f.isin));
    if (g.length < 2 || ROZDIL_TRID_SKUTECNY.some((par) => g.some((f) => par.includes(f.isin)))) continue;
    for (const o of VYNOS_TRID_POLE) {
      const s = g.map((f) => ({ f, g: rust(f[o]) })).filter((x): x is { f: FondVynosTridy; g: number } => x.g != null);
      if (s.length < 2) continue;
      const hodnoty = s.map((x) => x.g);
      if (!lisiSe(Math.max(...hodnoty), Math.min(...hodnoty), o)) continue;
      let chybne: typeof s;
      if (s.length >= 3) {
        const m = medianN(hodnoty);
        chybne = s.filter((x) => lisiSe(x.g, m, o));
      } else {
        const overena = s.filter((x) => OVERENY_VYNOS_TRIDY[x.f.isin]?.includes(o));
        const kotva = overena.length ? null : kotvaIndexu(s[0].f, o);
        const spravne = overena.length ? overena : kotva == null ? [] : s.filter((x) => !lisiSe(x.g, kotva, o));
        chybne = spravne.length === 1 ? s.filter((x) => x !== spravne[0]) : s;
      }
      const isiny = s.map((x) => x.f.isin);
      for (const x of chybne) pridej(x.f.isin, o, isiny);
    }
  }
  return out;
}

/** Zaostání distribuční třídy za akumulační vzorem „jednorázový schod“: nejkratší období se zaostáním ≥ PRAH_DIVIDENDY,
 *  po kterém všechna delší období (aspoň jedno) zaostávají stejně. Vrací období a zaostání v % (záporné), jinak null. */
export function schodDividendy(d: Partial<Record<DividendaPole, unknown>>, a: Partial<Record<DividendaPole, unknown>>): { od: DividendaPole; rozdil: number } | null {
  const z = DIVIDENDA_POLE.map((o) => { const x = rust(d[o]), y = rust(a[o]); return x == null || y == null ? null : (x / y - 1) * 100; });
  for (let i = 0; i < z.length; i++) {
    const l = z[i];
    if (l == null || l > -PRAH_DIVIDENDY) continue;
    const delsi = z.slice(i + 1).filter((x): x is number => x != null);
    const tol = Math.max(TOLERANCE_SCHODU.pevna, TOLERANCE_SCHODU.podil * Math.abs(l));
    if (delsi.length && delsi.every((x) => Math.abs(x - l) <= tol)) return { od: DIVIDENDA_POLE[i], rozdil: l };
  }
  return null;
}

/** Jde distribuční třídu s akumulační porovnat vzorem schodu? (aspoň dvě společná období – kratší a delší) */
function porovnatelne(d: Partial<Record<DividendaPole, unknown>>, a: Partial<Record<DividendaPole, unknown>>): boolean {
  return DIVIDENDA_POLE.filter((o) => rust(d[o]) != null && rust(a[o]) != null).length >= 2;
}

const datumCz = (iso: string) => { const [r, m, d] = iso.split('-').map(Number); return `${d}. ${m}. ${r}`; };
const cetnostCz = (rozestup: number) => (rozestup <= 45 ? 'každý měsíc' : rozestup <= 135 ? 'každé čtvrtletí' : rozestup <= 270 ? 'každého půl roku' : 'jednou ročně');

const MAX_DIVIDENDA_TEXT = 4;
const OBDOBI_TEXT: Record<VynosTridPole, string> = { return_1y: '1 rok', return_3y: '3 roky', return_5y: '5 let' };
/** Vysvětlivka u „—“ (detail fondu): `proti` = zobrazované tickery tříd, se kterými výnos nesedí. */
export function vynosTridText(z: VynosTridNesedi, proti: string[]): string {
  // Třída bez dvojčete: kalendář výplat (src/lib/kalendarVyplat.ts).
  if (z.kalendar) return `Výnosy za období neukazujeme: fond vyplácí dividendy zhruba ${cetnostCz(z.kalendar.rozestup)} a další výplata měla přijít kolem ${datumCz(z.kalendar.ocekavana)}, zdroj dat ji ale zatím nevede (poslední má z ${datumCz(z.kalendar.posledni)}). Výnos počítáme s reinvesticí dividend – bez započtené výplaty by vycházel nižší, než ve skutečnosti byl. Jakmile ji zdroj doplní, výnosy se vrátí samy.`;
  const tridy = proti.length ? ` (${proti.join(', ')})` : '';
  // Zaostání nad MAX_DIVIDENDA_TEXT % není jedna výplata (pololetní dluhopisové fondy do ~3,5 %) → obecný text.
  if (z.dividenda && Math.abs(z.dividenda.rozdil) <= MAX_DIVIDENDA_TEXT) return `Výnosy za období neukazujeme: distribuční třída vychází o ${Math.abs(z.dividenda.rozdil).toFixed(1).replace('.', ',')} % níž než akumulační třída téhož fondu${tridy} ke stejnému dni. Obě drží stejné portfolio a výnos počítáme s reinvesticí dividend, takže mají vycházet stejně – zdroj dat nejspíš ještě nezapočítal poslední vyplacenou dividendu. Jakmile ji doplní, výnosy se vrátí samy.`;
  if (!z.obdobi.length) return `Výnosy za období neukazujeme: výnos od zdroje dat nesedí s jinou třídou téhož fondu${tridy}. Třídy drží stejné portfolio a výnos počítáme s reinvesticí dividend, takže musí vycházet stejně – rozdíl je chyba dat.`;
  return `Výnosy za období neukazujeme: výnos za ${z.obdobi.map((o) => OBDOBI_TEXT[o]).join(' a ')} od zdroje dat nesedí s jinou třídou téhož fondu${proti.length ? ` (${proti.join(', ')})` : ''}. Třídy drží stejné portfolio a výnos počítáme s reinvesticí dividend, takže musí vycházet stejně – rozdíl je chyba dat.`;
}
