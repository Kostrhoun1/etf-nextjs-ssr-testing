/**
 * KALENDÁŘ VÝPLAT – chybějící čerstvá dividenda distribuční třídy BEZ akumulačního dvojčete (3. 12. 2026; pravidlo č. 1).
 *
 * Výnosy webu jsou s reinvesticí dividend. Zdroj dat ale výplatu do řady distribuční třídy připisuje se zpožděním – do té
 * doby jsou VŠECHNY výnosy za období nižší o celou výplatu (medián výplaty u tříd bez dvojčete ≈ 1 % ceny; pololetní
 * dluhopisové fondy 1,3–3,1 %). Třídu, která má akumulační dvojče ke stejnému dni, pozná web sám podle „schodu“ proti
 * dvojčeti (src/lib/tridyFondu.ts). ~1 030 z ~1 700 distribučních tříd ale dvojče nemá (dividendové a dluhopisové fondy –
 * nejvyšší výplaty). Pro ně: scraper od 12/2026 ukládá seznam výplat, který zdroj u fondu vede (etf_funds.dividend_history,
 * z TÉŽE odpovědi jako výnosy – „seznam výplatu nemá“ = „výnosy ji nemají“). Ze seznamu plyne obvyklý rozestup; když je
 * další výplata po termínu a v seznamu není, zdroj ji ještě nezapočítal.
 *
 * STAV (rozhodnutí majitele 3. 12. 2026): WEB TOHLE PRAVIDLO NEPOUŽÍVÁ – podle kalendáře nic neskrývá ani neoznačuje
 * („moc velký detail pro většinu lidí“). Přepínač KALENDAR_VYPLAT_SKRYVA v src/lib/tridyFondu.ts je vypnutý a seznamy
 * výplat se pak ani nenačítají. Případy hlásí denní kontrola (vlastní implementace ve scripts/kontrola-dividend.mjs);
 * ověřené chyby jdou do ručního seznamu NEOVERENE_VYNOSY. Funkce tu zůstává změřená a otestovaná pro případ, že se
 * rozhodnutí změní (zapnutí = „—“ s vysvětlením na detailu, ve srovnávači a žebříčcích).
 *
 * MĚŘENÍ (3. 12. 2026; 272 největších distribučních tříd, z toho 200 bez dvojčete; seznamy výplat zdroje 6/2023–12/2026
 * proti burze – Yahoo, události výplat; skripty a čísla v ZAMERNA-ROZHODNUTI.md):
 *  - Datum v seznamu zdroje = ex-den burzy (2 238 z 2 337 výplat tentýž den) a zdroj má nakonec 99,6 % výplat.
 *  - Chyba předpovědi „poslední výplata + rozestup“ je buď 0, nebo přesně +7 dní (ex-den o týden později): do 7 dní 94–98 %
 *    výplat. Rezerva kratší než 7 dní by zbytečně skrývala 10–35 % výplat, rezerva 8–13 dní nic nepřidá, jen zpozdí.
 *  - REZERVA 7 dní: stav 2. 12. 2026 (výnosy k 30. 11.) – 24 z 24 tříd bez dvojčete, kterým u zdroje výplata chyběla
 *    (burza ji má; 22× iShares ex 19. 11.), pravidlo skrylo, žádnou zbytečně. U 72 tříd S dvojčetem (nezávislá pravda =
 *    schod proti akumulační třídě): 8 z 8 se schodem hlásí, 64 z 64 bez schodu mlčí. Rezerva 14 dní by zachytila 3 z 24.
 *  - Zbytečné skrytí (kdyby zdroj připisoval hned; 1/2025–10/2026): 0,25 % fond-dní ≈ 3 třídy z 1 030 v běžný den –
 *    12 krátkých epizod (do 10 dní, ex-den posunutý o 2 týdny) a 8 dlouhých (fond výplatu vynechal; končí STROPEM).
 *  - Kalendář jde sestavit u 86 % výplat; zbytek (švýcarské fondy s několika výplatami na jaře, Deka „aspoň ročně“, fond
 *    těsně po změně četnosti) pravidlo nehádá → `null` (zůstává ruční seznam a denní kontrola proti burze).
 *
 * PRAVIDLO `vyplataPoTerminu(historie, frekvence, kDni)`:
 *  - dny výplat ze seznamu zdroje do `kDni` (returns_as_of fondu), okno OKNO_MESICU;
 *  - rozestup = medián posledních 3 rozestupů, když aspoň 2 z nich sedí s mediánem (± max(10 dní, 25 %)) a medián odpovídá
 *    uváděné četnosti (0,6–1,6× obvyklého rozestupu; neznámá četnost = bez této podmínky). Fond, který četnost právě změnil
 *    (poslední rozestup odpovídá uváděné četnosti, starší ne), dostane obvyklý rozestup četnosti. Jediný rozestup platí, jen
 *    když odpovídá četnosti; jediná výplata = obvyklý rozestup četnosti. Jinak `null` (nepravidelný kalendář se nehádá);
 *  - očekávaná výplata = poslední + rozestup; hlásí se, když je `kDni` víc než REZERVA_DNI a nejvýš STROP_DNI po ní.
 *    Po stropu pravidlo mlčí: výplata starší 15 dní zdroji nechyběla žádná ze 182 (2. 12. 2026) – po 6 týdnech je
 *    pravděpodobnější, že fond výplatu vynechal. Denní kontrola takový fond hlásí k ručnímu ověření burzou.
 * `null` v seznamu (scraper odpověď nedostal, sloupec ještě není) = nevíme → nic se neskrývá ani netvrdí.
 *
 * Nezávislá kontrola: scripts/kontrola-dividend.mjs `dividendaPoTerminu` (vlastní, přísnější implementace) + denní
 * kontrola blok „kolo10 dividendy“; test scripts/kalendarVyplat.test.mjs (data opsaná ze zdroje, pravda z burzy).
 */

/** Kolik dní po očekávaném dni výplaty ještě čekáme (ex-den se proti kalendáři posouvá nejčastěji o týden). */
export const REZERVA_DNI = 7;
/** Po kolika dnech od očekávané výplaty pravidlo přestane hlásit (fond výplatu nejspíš vynechal). */
export const STROP_DNI = 45;
/** Jak staré výplaty se berou do rozestupu (scraper ukládá 26 měsíců – roční výplata má 2–3 položky). */
export const OKNO_MESICU = 26;

export interface VyplataPoTerminu {
  /** Poslední výplata, kterou zdroj vede (YYYY-MM-DD). */
  posledni: string;
  /** Kdy měla přijít další (YYYY-MM-DD). */
  ocekavana: string;
  /** Obvyklý rozestup výplat ve dnech. */
  rozestup: number;
  /** Kolik dní je `kDni` po očekávané výplatě. */
  poTerminu: number;
}

const OBVYKLY_ROZESTUP: readonly (readonly [RegExp, number])[] = [[/month/i, 31], [/quarter/i, 92], [/semi|half/i, 183], [/annual|year/i, 365]];
const DEN = /^\d{4}-\d{2}-\d{2}$/;
const cas = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const dnuMezi = (a: string, b: string) => Math.round((cas(b) - cas(a)) / 864e5);
const posun = (d: string, dni: number) => new Date(cas(d) + dni * 864e5).toISOString().slice(0, 10);
const mesiceZpet = (d: string, mesicu: number) => {
  const t = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 - mesicu;
  const rok = Math.floor(t / 12), mes = t - rok * 12;
  const den = Math.min(Number(d.slice(8, 10)), new Date(Date.UTC(rok, mes + 1, 0)).getUTCDate());
  return `${rok}-${String(mes + 1).padStart(2, '0')}-${String(den).padStart(2, '0')}`;
};

/** Obvyklý rozestup podle četnosti z DB („Monthly“, „Quarterly“, „Semi annually“, „Annually“, „At least annually“). */
export function obvyklyRozestup(frekvence: string | null | undefined): number | null {
  return OBVYKLY_ROZESTUP.find(([re]) => re.test(String(frekvence ?? '')))?.[1] ?? null;
}

/**
 * Dny výplat ze sloupce etf_funds.dividend_history (jsonb: [{ date: 'YYYY-MM-DD', amount }]), vzestupně a bez opakování.
 * `null` = seznam neznámý nebo rozbitý (není pole, položka bez platného data) – pak se podle něj nic netvrdí.
 */
export function dnyVyplat(historie: unknown): string[] | null {
  if (!Array.isArray(historie)) return null;
  const dny = new Set<string>();
  for (const p of historie) {
    const d = typeof p === 'string' ? p : p && typeof p === 'object' ? (p as { date?: unknown }).date : null;
    if (typeof d !== 'string' || !DEN.test(d.slice(0, 10)) || Number.isNaN(cas(d))) return null;
    dny.add(d.slice(0, 10));
  }
  return [...dny].sort();
}

/** Rozestup výplat (dny) ze vzestupných dnů výplat a četnosti z DB; `null` = kalendář nejde sestavit. */
export function rozestupVyplat(dny: readonly string[], frekvence: string | null | undefined): number | null {
  const obvykly = obvyklyRozestup(frekvence);
  const odpovida = (r: number) => obvykly != null && r >= 0.6 * obvykly && r <= 1.6 * obvykly;
  if (!dny.length) return null;
  const rozestupy = dny.slice(1).map((d, i) => dnuMezi(dny[i], d));
  if (!rozestupy.length) return obvykly;
  if (rozestupy.length === 1) return odpovida(rozestupy[0]) ? rozestupy[0] : null;
  const posledni = rozestupy.slice(-3);
  const median = [...posledni].sort((a, b) => a - b)[posledni.length >> 1];
  const sedi = posledni.filter((r) => Math.abs(r - median) <= Math.max(10, 0.25 * median)).length;
  if (sedi >= 2 && (obvykly == null || odpovida(median))) return median;
  // Nepravidelné poslední rozestupy: fond právě změnil četnost (poslední rozestup už odpovídá té uváděné), jinak nehádat.
  return odpovida(rozestupy[rozestupy.length - 1]) ? obvykly : null;
}

/**
 * Má fond podle svého kalendáře výplat mít ke dni `kDni` další výplatu, kterou zdroj v seznamu nevede?
 *   historie  – etf_funds.dividend_history (nebo už pole dnů)
 *   frekvence – etf_funds.distribution_frequency
 *   kDni      – den, ke kterému platí výnosy fondu (returns_as_of, YYYY-MM-DD)
 * Vrací popis (poslední a očekávaná výplata), nebo `null`: seznam neznámý / prázdný, kalendář nejde sestavit, výplata
 * ještě není po termínu (včetně REZERVA_DNI), nebo je po termínu víc než STROP_DNI.
 */
export function vyplataPoTerminu(historie: unknown, frekvence: string | null | undefined, kDni: string | null | undefined): VyplataPoTerminu | null {
  const k = String(kDni ?? '').slice(0, 10);
  if (!DEN.test(k)) return null;
  const vse = dnyVyplat(historie);
  if (!vse) return null;
  const od = mesiceZpet(k, OKNO_MESICU);
  const dny = vse.filter((d) => d >= od && d <= k);
  const rozestup = rozestupVyplat(dny, frekvence);
  if (rozestup == null || rozestup <= 0) return null;
  const posledni = dny[dny.length - 1];
  const ocekavana = posun(posledni, rozestup);
  const poTerminu = dnuMezi(ocekavana, k);
  return poTerminu > REZERVA_DNI && poTerminu <= STROP_DNI ? { posledni, ocekavana, rozestup, poTerminu } : null;
}
