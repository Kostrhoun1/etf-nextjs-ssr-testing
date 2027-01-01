/**
 * NEOVĚŘENÝ VÝNOS VŠUDE STEJNĚ (kontrolní revize kola 6b, 21. 10. 2026; rozšířeno v kole 7, 22. 10. 2026).
 *
 * A) ODLEHLÝ VÝNOS (kolo 6b): fond, jehož výnos za 12 měsíců v Kč se liší o víc než 1,5 p. b. od mediánu fondů na
 * stejný trh (src/lib/trhy.ts, `odlehle`; seznam trhů src/data/trhyDvojcata.ts), má nejčastěji opožděnou poslední
 * cenu u zdroje dat. Detail fondu jeho výnosy za období neukazuje („—“) a /metodika to slibuje – dřív je ale
 * ukazovaly žebříčky, srovnávač i porovnání (XSXD +24,9 % v EUR, zdroj +20,05 %, 1. při řazení podle výnosu).
 *
 * B) VÝNOS V ROZPORU S BURZOU / S HOLÝMI DATY (kolo 7): `NEOVERENE_VYNOSY` níže – fondy mimo ruční seznamy trhů, u
 * kterých jsme NEZÁVISLE (burzovní ceny Yahoo, kurzy, vlastní přepočet z řady) ověřili, že výnosy za období od zdroje
 * dat nesedí. Tři druhy chyb zdroje:
 *   - 'skok'      – v denní řadě zdroje je skok, který burza nemá (HASH 22. 9. 2026 49,55 → 1,70 = −96,6 %; burza
 *                   od září bez obchodu na 49,61 €, bitcoin za rok −22 %) → web ukazoval 1R −97,8 %, 3R −92,2 %;
 *   - 'sum'       – řada zdroje je zašuměná cena, ne cena produktu (EUWAX Gold II: denní odchylka od vlastní burzy
 *                   sd 1,3–1,6 %, Xetra-Gold 0–0,4 %) → výnos k jednomu dni o 1–3 p. b. vedle (1R +1,01 % vs. burza −1,64 %);
 *   - 'dividenda' – zdroj nemá poslední vyplacenou dividendu distribuční třídy (I50D ex 15. 10. 2026 0,0398 USD,
 *                   XISP ex 19. 8. 2026 0,19 €: Yahoo ji má, cena v řadě zdroje v ex-den spadla, „s dividendami“
 *                   ne) → výnos s reinvesticí o 0,4–1,4 p. b. nižší, než byl (I50D 19,55 % vs. akumulační I500 20,23 %).
 *                   Od 2. 12. 2026 distribuční třídu, která má akumulační DVOJČE, skrývá web sám (src/lib/tridyFondu.ts,
 *                   vzor chybějící výplaty – ~55–70 tříd po každém ex-dni iShares/Vanguard). Ruční položka je potřeba
 *                   jen pro třídu BEZ dvojčete (dividendové a dluhopisové fondy) nebo pro výplatu pod prahem 0,25 %.
 *                   Kandidáty hledá denní kontrola: proti burze (kolo7 C) a od 3. 12. 2026 i podle kalendáře výplat
 *                   nad seznamem výplat zdroje (kolo10 c, sloupec etf_funds.dividend_history). Web sám podle kalendáře
 *                   NEskrývá (rozhodnutí majitele 3. 12. 2026, ZAMERNA-ROZHODNUTI.md „Kalendář výplat“).
 *   - 'burza'     – (kolo 8) výnos nesedí s cenou na burze a s jinou třídou téhož fondu / se stejným zbožím, a pravidlo
 *                   tříd (src/lib/tridyFondu.ts `vynosTridNesedi`) ho nechytí, protože třídy mají výnosy k různým dnům
 *                   (USAC 1R +5,4 % vs. burza +18,7 % a Dist LYYB +17,8 %).
 * Seznam je RUČNÍ a ověřený; denní kontrola (scripts/check-fund-data.mjs, blok „kolo7 podezrele“) hledá NOVÉ případy
 * (poplach / varování) a hlásí položky, které už neplatí (zdroj chybu opravil, scraper vrací null) – ty se smažou.
 * Scraper (etf-astro, vynosy_z_rady.py, větev oprava/btcw-vynosy) od nasazení sám vrací null u období přes skok/díru.
 *
 * JEDNO pravidlo pro celý web:
 *   - seznam ISINů: `odlehleIsiny()` v src/lib/trhy.ts (odlehlé) ∪ `NEOVERENE_ISINY` (tento soubor) – `sNeoverenymi()`,
 *   - výnosy za období → null: `bezVynosuObdobi` / `bezOdlehlychVynosu` / `bezOdlehlehoVynosu` (tento soubor – čistý, jde
 *     i do klienta; `NEOVERENE_VYNOSY` uplatní VŽDY, i když volající předá jen odlehlé z trhů),
 *   - vysvětlivka u „—“: `VYNOS_NEOVERENY_TEXT` (obecná), u konkrétního fondu `duvodNeovereni(isin)`.
 * Kalendářní roky (return_2021…2025) zůstávají – jsou uzavřené a opožděná dnešní cena je neovlivní (stejně jako detail).
 * Hlídá scripts/check-fund-data.mjs (bloky kolo6b detail a kolo7 podezrele).
 */

/** Výnosy za období, které opožděná poslední cena zkreslí (všechny měny a varianty sloupců v DB: _czk, _usd, _percent),
 *  i „výnos / riziko“ (počítá se z téhož výnosu). Kalendářní roky (return_2021…) a returns_as_of (datum) NE. */
export const VYNOS_OBDOBI = /^(?:return_(?:1m|3m|6m|ytd|1y|3y|5y|10y|inception)(?:_czk|_usd|_percent)?|ytd_return_percent|return_per_risk_(?:1y|3y|5y))$/;
/** Obecná vysvětlivka (srovnávač, porovnání – jeden text pro všechny důvody). */
export const VYNOS_NEOVERENY_TEXT =
  'Výnosy za období neukazujeme: nesedí s ostatními fondy na stejný trh, s jinou třídou téhož fondu nebo s cenou na burze – nejčastěji kvůli opožděné nebo chybné ceně u zdroje dat.';

/** Dividendový výnos za 12 měsíců – skrývá se jen u druhu 'dividenda' (zdroj nemá poslední výplatu). */
export const DIVIDENDOVY_VYNOS = /^current_dividend_yield(?:_numeric)?$/;

export type DruhNeovereni = 'skok' | 'sum' | 'dividenda' | 'burza';
export interface NeoverenyVynos {
  /** Ticker jen pro čtení seznamu (zdroj pravdy je ISIN). */
  ticker: string;
  druh: DruhNeovereni;
  /** Den chyby u zdroje: skok / ex-den chybějící dividendy (YYYY-MM-DD). U 'sum' neuveden. */
  den?: string;
  /** Kdy jsme nezávisle ověřili (YYYY-MM-DD). */
  overeno: string;
  /** Důkaz s čísly a zdrojem (pro lidi a pro kontrolu). */
  dukaz: string;
}

/**
 * Ověřené chyby zdroje (kolo 7, 22. 10. 2026). FORMÁT: jeden fond = jeden řádek (čte ho i scripts/check-fund-data.mjs).
 * Přidat jen po nezávislém ověření; smazat, když ho kontrola nahlásí jako neplatný.
 */
export const NEOVERENE_VYNOSY: Readonly<Record<string, NeoverenyVynos>> = {
  'DE000EWG2LD7': { ticker: 'EWG2', druh: 'sum', overeno: '2026-10-22', dukaz: 'zdroj vs. Stuttgart EWG2: sd denní odchylky 1,3–1,6 % (Xetra-Gold 0–0,4 %); 1R zdroj +1,01 %, burza 20. 10. 2025→2026 122,51 → 120,50 € −1,64 %, 4GLD −1,33 %; 1M zdroj −0,96 %, burza −3,12 %' },
  'DE000TMG0LD6': { ticker: 'TMGD', druh: 'sum', overeno: '2026-10-22', dukaz: 'vlastní šum řady proti skupině fyzického zlata 1,14 % (60 dní; medián skupiny 0,44 %); 1R +1,07 % a 1M −0,89 % vs. medián zlata −0,44 % / −3,08 % ke stejnému dni' },
  'GB00BQ991Q22': { ticker: '1VBT', druh: 'sum', overeno: '2026-12-09', dukaz: '1Valour Bitcoin Physical Carbon Neutral (velikost 0 mil. €): vlastní šum řady proti skupině bitcoinu 1,30 % (×3,9 mediánu, kontrola kolo7 B 9. 12. 2026); burzovní kotva není (Yahoo 1VBT.DE/.F nic); k 7. 12. zdroj 1M −35,71 % / 1R −43,86 % / 3R +2,77 % vs. BITC/BTCW −35,45 % / −44,30 % / +6,55 %; BTC-USD 8. 12. 2025 → 7. 12. 2026 −47,7 %' },
  'DE000A28M8D0': { ticker: 'VBTC', druh: 'sum', overeno: '2026-11-08', dukaz: 'vlastní šum řady proti skupině bitcoinu 1,26 % (×3,7 mediánu); k 4. 11. 2026 zdroj 1M −9,87 % / 1R −23,50 %, Xetra VBTC.DE 39,88 → 37,68 € −5,53 % / 47,37 → 37,68 € −20,46 %, Paris −5,55 / −20,50 %, BTC-EUR −6,85 / −19,08 %' },
  'LU1812092168': { ticker: 'SELD', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-09', dukaz: 'Amundi Stoxx Europe Select Dividend 30 Dist: Yahoo SELD.DE i SEL.PA ex 8. 12. 2026 1,57 € (≈ 6,3 %), cena 7. → 8. 12. 24,87 → 23,27 €; zdroj má jen výplatu 9. 12. 2025 1,33 € → dividendový výnos v DB 5,73 % (1,33 ÷ cena po ex-dni) a výnosy od 8. 12. bez výplaty; třída nemá akumulační dvojče' },
  'IE000DOZYQJ7': { ticker: 'TAEH', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo TAEH.DE i TAEH.MI ex 10. 12. 2026 0,2206 € (≈ 4,1 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE000XIITCN5': { ticker: 'TAGD', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo TAGD.L ex 10. 12. 2026 0,1512 GBP (≈ 2,0 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'LU1812090543': { ticker: 'LYQY', druh: 'dividenda', den: '2026-12-09', overeno: '2026-12-16', dukaz: 'Amundi roční výplata (loni ex 9. 12. 2025, propad ≈ 4 %); 9. 12. 2026 řada zdroje −4,16 % bez připsané výplaty, 15. 12. se vrátila přesně na hodnotu z 8. 12. (vadné body); burza na Yahoo není' },
  'IE00BFWXDX52': { ticker: 'FVUI', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo FVUI.DE ex 10. 12. 2026 0,5173 € (≈ 2 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE000H0TSO96': { ticker: 'SCOR', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo SCOR.MI ex 10. 12. 2026 0,4402 € (≈ 1,6 %), řada zdroje 10. 12. −1,57 %; zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE00B8CJW150': { ticker: 'SMLD', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo SMLD.DE ex 10. 12. 2026 1,0373 € (≈ 2,2 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE000979OT00': { ticker: 'EUAI', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo EUAI.DE ex 10. 12. 2026 2,0754 € (≈ 1,6 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE000IYBMW97': { ticker: 'ENCD', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo ENCD.L ex 10. 12. 2026 0,1606 (≈ 1,4 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE000U8A7X11': { ticker: 'EBGD', druh: 'dividenda', den: '2026-11-27', overeno: '2026-12-16', dukaz: 'Yahoo EBGD.L ex 27. 11. 2026 (≈ 1,5 %); zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'DE000ETFL649': { ticker: 'D6RJ', druh: 'dividenda', den: '2026-11-10', overeno: '2026-12-16', dukaz: 'Yahoo D6RJ.DE ex 10. 11. 2026 1,33 € (≈ 1,4 %); ani po 5 týdnech ji zdroj ji nemá (řada „s dividendami“ se v ex-den hýbe stejně jako cena, ověřeno 16. 12. 2026)' },
  'IE00BF2B0L69': { ticker: 'FLXD', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo FLXD.DE ex 10. 12. 2026 0,2663 € (≈ 0,7 %), řada zdroje ji nemá; třída DIVA zaostání ukazuje' },
  'IE00BK5LYT47': { ticker: '6PSE', druh: 'dividenda', den: '2026-12-10', overeno: '2026-12-16', dukaz: 'Yahoo 6PSE.DE ex 10. 12. 2026 0,2792 € (≈ 0,31 %), řada zdroje 10. 12. −3,0 % bez připsané výplaty; třída SC0H zaostání ukazuje' },
  'IE000KJPDY61': { ticker: 'WINC', druh: 'dividenda', den: '2026-11-19', overeno: '2026-12-11', dukaz: 'Yahoo WINC.AS ex 19. 11. 2026 0,0384 USD (≈ 0,71 %), WINC.L 0,0293 GBP; zdroj výplatu ani po 3 týdnech nemá; bez akumulačního dvojčete' },
  'LU1439943090': { ticker: 'GIL5', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −2,49 %; index IGL5 +0,15 %; Yahoo GIL5.L ex 8. 12. 0,47 GBP (17,81 → 17,33)' },
  'LU2082999306': { ticker: 'EGV2', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −2,56 %; Acc LYXW týž den +0,01 %' },
  'LU1617164998': { ticker: 'HYS', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,39 %; Acc SHYB 0,00 %; Yahoo HYS.MI ex 8. 12. 2026 3,33 € (97,50 → 94,09)' },
  'LU1407887162': { ticker: 'US13', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,71 %; Acc US1 +0,10 %' },
  'LU1650487926': { ticker: 'EGV3', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −1,70 %; Acc LYQ2 +0,07 %' },
  'LU1435356495': { ticker: 'LYXE', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −6,13 %; bez akumulačního dvojčete, dluhopisový fond' },
  'LU1435356149': { ticker: 'LYX8', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −5,99 %; Acc USHYC +0,28 %' },
  'LU1407888996': { ticker: 'LGQ6', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −4,06 %; Acc US37C +0,07 %' },
  'LU2977964027': { ticker: 'GTBG', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −2,48 %; bez akumulačního dvojčete, dluhopisový fond; Yahoo GTBG.L ex 8. 12. 0,28 GBP (10,14 → 9,88)' },
  'LU2977997209': { ticker: 'CBDG', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −2,49 %; bez akumulačního dvojčete, dluhopisový fond; Yahoo CBDG.L ex 8. 12. 0,29 GBP (10,44 → 10,16)' },
  'LU1407887675': { ticker: 'U13E', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,55 %; bez akumulačního dvojčete, dluhopisový fond' },
  'LU2090062352': { ticker: 'C101', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,71 %; Acc B8TC +0,19 %' },
  'LU1407889457': { ticker: 'U37H', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,98 %; bez akumulačního dvojčete, dluhopisový fond' },
  'LU2780871237': { ticker: 'GCBH', druh: 'dividenda', den: '2026-12-08', overeno: '2026-12-11', dukaz: 'Amundi roční výplata ex 8. 12. 2026, zdroj ji nemá – justETF 7.→8. 12. 2026: cena i řada „s dividendami“ stejně −3,20 %; bez akumulačního dvojčete, dluhopisový fond' },
  'IE000FO05UG4': { ticker: 'XISP', druh: 'dividenda', den: '2026-08-19', overeno: '2026-10-22', dukaz: 'Yahoo XISP.DE ex 19. 8. 2026 0,1905 € (≈ 0,51 %), zdroj ji nemá – v ex-den cena −0,52 %, řada s dividendami také −0,52 %; 1R 19,52 % vs. X500 20,19 %' },
  'IE00BD8PGZ49': { ticker: 'IUSV', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-21', dukaz: 'Yahoo IUSV.DE ex 17. 12. 2026 0,0698 € (≈ 2,6 %), řada zdroje ten den −3,73 % bez připsané výplaty (akumulační DTLA −1,2 %)' },
  'IE00BK5MT033': { ticker: 'IDTG', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-21', dukaz: 'Yahoo IDTG.L ex 17. 12. 2026 0,0717 £ (≈ 2,5 %), řada zdroje ten den −3,87 % bez připsané výplaty' },
  'IE00BDFK3736': { ticker: 'LQGH', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-23', dukaz: 'Yahoo LQGH.L ex 17. 12. 2026 0,0557 £ (≈ 1,39 %), zdroj ji nemá – cena 16.→17. 12. 4,0205 → 3,956 £ (−1,6 %); zajištěná GBP třída dluhopisového fondu' },
  'IE00B00FV011': { ticker: 'SLXX', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-24', dukaz: 'Yahoo SLXX.L ex 17. 12. 2026 1,567 GBP (≈ 1,32 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE00BJ5JP105': { ticker: 'WENS', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-24', dukaz: 'Yahoo WENS.AS ex 17. 12. 2026 0,1283 USD (≈ 1,32 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE000W8RYVC0': { ticker: 'EXCD', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-24', dukaz: 'Yahoo EXCD.AS ex 17. 12. 2026 0,0819 USD (≈ 1,11 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE0008BA4TY1': { ticker: 'ASWM', druh: 'dividenda', den: '2026-12-18', overeno: '2026-12-24', dukaz: 'Yahoo ASWM.DE ex 18. 12. 2026 0,3812 € (≈ 1,9 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE000HF69TA9': { ticker: 'ASWK', druh: 'dividenda', den: '2026-12-18', overeno: '2026-12-24', dukaz: 'Yahoo ASWK.DE ex 18. 12. 2026 0,3972 € (≈ 2,2 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE000MMRLY96': { ticker: 'YYYY', druh: 'dividenda', den: '2026-12-18', overeno: '2026-12-24', dukaz: 'Yahoo YYYY.DE ex 18. 12. 2026 0,6807 € (≈ 1,95 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE000Y187J49': { ticker: 'RNTG', druh: 'dividenda', den: '2026-12-18', overeno: '2026-12-24', dukaz: 'Yahoo RNTG.L ex 18. 12. 2026 19,49 GBp (≈ 1,33 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE00BSKRJX20': { ticker: 'IS05', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-24', dukaz: 'Yahoo IS05.DE ex 17. 12. 2026 0,0621 € (≈ 2,1 %); zdroj ji nemá (kontrola kolo7 C / kolo14 23. 12. 2026, ověřeno na Yahoo 24. 12. 2026)' },
  'IE00BD8PH067': { ticker: 'AYEL', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-21', dukaz: 'CHF zajištěná třída téhož fondu jako IUSV a IDTG (Yahoo ex 17. 12. 2026), vlastní listing Yahoo nemá; řada zdroje ten den −3,88 % bez připsané výplaty' },
  // 22. 12. 2026: iShares dluhopisové / HY / MBS distribuční třídy s ex-dnem 17. 12. (kolo14; zdroj výplatu připisuje se zpožděním).
  'IE0000VITHT2': { ticker: 'CBU4', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo CBU4.DE ex 17. 12. 2026 ≈ 1,15 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00014E9P24': { ticker: 'FRGP', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo FRGP.L ex 17. 12. 2026 ≈ 1,65 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE0003V00UC4': { ticker: 'ITEB', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo ITEB.L ex 17. 12. 2026 ≈ 1,47 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000C2BA1B7': { ticker: '32GH', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo 32GH.L ex 17. 12. 2026 ≈ 1,29 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000D352U62': { ticker: 'SNGB', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo SNGB.L ex 17. 12. 2026 ≈ 1,55 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000EEJLWG1': { ticker: 'CEBW', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo CEBW.DE ex 17. 12. 2026 ≈ 2,06 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000KJVA5F6': { ticker: 'HIGG', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo HIGG.L ex 17. 12. 2026 ≈ 1,29 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000LJ2O0V5': { ticker: 'EU03', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo EU03.DE ex 17. 12. 2026 ≈ 1,04 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000MFEI2J0': { ticker: 'IMGP', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IMGP.L ex 17. 12. 2026 ≈ 2,02 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000PECRUX8': { ticker: 'SDGH', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo SDGH.L ex 17. 12. 2026 ≈ 1,18 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000Q4EBLW2': { ticker: 'SPPB', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo SPPB.L ex 17. 12. 2026 ≈ 1,33 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000VNGJFV0': { ticker: 'CEB8', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo CEB8.DE ex 17. 12. 2026 ≈ 1,20 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000VVQWC23': { ticker: 'D28G', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo D28G.L ex 17. 12. 2026 ≈ 1,19 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE000WZJ38F1': { ticker: '30GB', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo 30GB.L ex 17. 12. 2026 ≈ 1,20 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE0032895942': { ticker: 'IBCD', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IBCD.DE ex 17. 12. 2026 ≈ 1,33 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B428Z604': { ticker: 'IS0P', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS0P.DE ex 17. 12. 2026 ≈ 1,37 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B5V94313': { ticker: 'IS0L', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS0L.DE ex 17. 12. 2026 ≈ 1,27 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B66F4759': { ticker: 'EUNW', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo EUNW.DE ex 17. 12. 2026 ≈ 1,34 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B6TLBW47': { ticker: 'IS0Q', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS0Q.DE ex 17. 12. 2026 ≈ 1,48 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B6X2VY59': { ticker: 'IS0Y', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS0Y.DE ex 17. 12. 2026 ≈ 1,34 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B74DQ490': { ticker: 'IBC9', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IBC9.DE ex 17. 12. 2026 ≈ 1,56 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00B7LW6Y90': { ticker: 'IS0M', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS0M.DE ex 17. 12. 2026 ≈ 1,51 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BCRY5Y77': { ticker: 'IS3J', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS3J.DE ex 17. 12. 2026 ≈ 1,14 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BCRY6003': { ticker: 'IS3K', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS3K.DE ex 17. 12. 2026 ≈ 1,68 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BCRY6227': { ticker: 'IS3L', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS3L.DE ex 17. 12. 2026 ≈ 1,05 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BCRY6441': { ticker: 'ERNS', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo ERNS.L ex 17. 12. 2026 ≈ 1,03 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BDFK1680': { ticker: 'WIGG', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo WIGG.L ex 17. 12. 2026 ≈ 1,58 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BF3N7219': { ticker: 'IBC7', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IBC7.DE ex 17. 12. 2026 ≈ 1,61 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BJ5JP329': { ticker: '3SUE', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo 3SUE.DE ex 17. 12. 2026 ≈ 1,13 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BJSFR200': { ticker: 'HYLE', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo HYLE.DE ex 17. 12. 2026 ≈ 1,61 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BJSFQX44': { ticker: 'GHYG', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo GHYG.L ex 17. 12. 2026 ≈ 1,59 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BMVB5L14': { ticker: 'V20D', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo V20D.DE ex 17. 12. 2026 ≈ 1,71 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BSKRJZ44': { ticker: 'IS04', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo IS04.DE ex 17. 12. 2026 ≈ 2,45 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BYM31M36': { ticker: 'QDVQ', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo QDVQ.DE ex 17. 12. 2026 ≈ 1,55 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE00BZ6V7883': { ticker: 'QDVP', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Yahoo QDVP.DE ex 17. 12. 2026 ≈ 1,94 % ceny (denní kontrola kolo14), zdroj výplatu zatím nepřipsal – výnos za období nižší o výplatu' },
  'IE0031442068': { ticker: 'IUSA', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo IUSA.AS ex 17. 12. 2026 0,17 € ≈ 0,27 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00B6YX5C33': { ticker: 'SPY5', druh: 'dividenda', den: '2026-12-21', overeno: '2026-12-31', dukaz: 'Yahoo SPY5.L ex 21. 12. 2026 1,94 $ ≈ 0,3 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE0005042456': { ticker: 'IUSZ', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo IUSZ.DE ex 17. 12. 2026 0,060 € ≈ 0,5 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00BHZPJ890': { ticker: 'OM3L', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo OM3L.DE ex 17. 12. 2026 0,054 € ≈ 0,45 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00B8GKDB10': { ticker: 'VHYL', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo VHYL.L ex 17. 12. 2026 0,416 £ ≈ 0,6 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00B810Q511': { ticker: 'VUKE', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo VUKE.L ex 17. 12. 2026 0,221 £ ≈ 0,47 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00BCRY6557': { ticker: 'IS3M', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo IS3M.DE ex 17. 12. 2026 0,671 € ≈ 0,67 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00B95PGT31': { ticker: 'VJPN', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo VJPN.L ex 17. 12. 2026 0,313 £ ≈ 0,84 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE000264WWY0': { ticker: 'IB28', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo IB28.DE ex 17. 12. 2026 0,0393 € ≈ 0,77 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00BJ5JNZ06': { ticker: 'CBUF', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-31', dukaz: 'Yahoo CBUF.DE ex 17. 12. 2026 0,0369 € ≈ 0,44 % ceny (denní kontrola kolo10), zdroj výplatu nepřipsal – výnos za období nižší o výplatu' },
  'IE00BZ163H91': { ticker: 'VETY', druh: 'dividenda', den: '2026-12-17', overeno: '2026-12-22', dukaz: 'Vanguard EUR Eurozone Government Bond Dist (1,4 mld. €): Yahoo VETY.L ex 17. 12. 2026 0,0446 £ (≈ 0,25 % ceny), zdroj ji nepřipsal – 1M −0,26 % proti akumulační třídě VGEA' },
  'IE00B9M6RS56': { ticker: 'IS3C', druh: 'dividenda', den: '2026-11-19', overeno: '2026-12-02', dukaz: 'Yahoo EMBE.MI ex 19. 11. 2026 0,3371 € (≈ 0,53 %), seznam výplat zdroje končí 15. 10. 2026 (výplatu z 15. 10. doplnil až po 22. 10.)' },
  // Revize žebříčků 2. 12. 2026: výplaty iShares s ex-dnem 19. 11. 2026, které zdroj 13 dní poté nemá. Jen třídy BEZ
  // akumulačního dvojčete ke stejnému dni (ty s dvojčetem skrývá pravidlo tříd samo, src/lib/tridyFondu.ts). Ověřeno
  // burzou (Yahoo, události výplat) proti seznamu výplat zdroje (features=DIVIDENDS); podíl = výplata / poslední cena.
  'CH0019852802': { ticker: 'CSSMIM', druh: 'dividenda', den: '2026-04-02', overeno: '2026-12-02', dukaz: 'iShares SMIM (CH) (1,4 mld. €): Yahoo CSSMIM.SW výplaty 2. 4. 2026 0,92 CHF a 13. 4. 2026 1,22 CHF (≈ 0,27 + 0,36 %) zdroj nevede – jeho seznam za rok 2026 má jen 21. 4., 27. 5. a 21. 7.' },
  // 3. 12. 2026: našla nová kontrola kalendáře výplat (kolo10 c, „po stropu“) – zdroj výplaty tohoto fondu trvale nevede.
  'DE000ETFL029': { ticker: 'EL4B', druh: 'dividenda', den: '2026-12-10', overeno: '2027-01-01', dukaz: 'Deka EURO STOXX 50 (1,5 mld. €): Yahoo EL4B.DE výplata 10. 12. 2026 0,16 € (≈ 0,25 % ceny 63,77 €); seznam zdroje končí 10. 9. 2026 (za 12 měsíců 1,28 €, správně 1,44 €)' },
  'IE00B6YX5F63': { ticker: 'SYB3', druh: 'dividenda', den: '2026-08-03', overeno: '2026-12-03', dukaz: 'State Street SPDR Bloomberg 1-3 Year Euro Government Bond (786 mil. €): Yahoo GOVS.MI výplaty 4. 8. 2025 0,6205 €, 2. 2. 2026 0,571 € a 3. 8. 2026 0,5726 € (≈ 1,09 % ceny); seznam zdroje má od 6/2023 jedinou – 2. 2. 2026; 1R k 30. 11. 2026 zdroj −0,48 %, burza s výplatami +0,65 %; 6M −0,77 % vs. +0,33 %' },
  // Kolo 8 (22. 10. 2026): výnos nesedí s cenou na burze a s jinou třídou téhož fondu, třídy mají výnosy k RŮZNÝM dnům
  // (pravidlo tříd v src/lib/tridyFondu.ts je proto nechytí) nebo fond nemá sourozence se stejným dnem.
  'IE0006IP4XZ8': { ticker: 'USAC', druh: 'burza', overeno: '2026-10-22', dukaz: 'Amundi MSCI USA ESG Broad Transition Acc 3,2 mld. €: zdroj 1R +5,35 % k 16. 10.; burza USAC.PA 16. 10. 2025→2026 +18,71 %; třída Dist LYYB +17,80 % (LUSA.MI +17,95 %); justETF totéž co zdroj' },
  // Revize 3. 12. 2026 (kontrola kolo10 před nasazením balíku žebříčků): ověřeno burzou přes Yahoo, výnosy k 30. 11. 2026.
  'CH0454664001': { ticker: 'ABTC', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M −22,9 %, 1R −44,1 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,0 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'XS2940466316': { ticker: 'BTCN', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +6,2 %, 1R −21,0 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,0 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'XS2376095068': { ticker: 'BTIC', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M −7,5 %, 1R −31,2 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,0 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'CH1199067674': { ticker: 'CBTC', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M −9,5 %, 1R −33,5 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,0 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'DE000NXTA018': { ticker: 'NXTC', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M −4,0 %, 1R −31,0 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,2 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'DE000A3GK2N1': { ticker: 'XBTI', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +12,8 %, 1R −17,1 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,2 %, 1R −39,6 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'GB00BJYDH287': { ticker: 'BTCW', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +13,5 %, 1R −15,7 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −16,0 %, 1R −39,7 %; bitcoin); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'JE00BN2CJ301': { ticker: 'WGLD', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +13,1 %, 1R −1,3 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M +4,0 %, 1R −8,3 %; zlato); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'IE00B579F325': { ticker: 'SGLD', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +12,8 %, 1R −1,6 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M +4,6 %, 1R −10,8 %; zlato); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'CH1135202088': { ticker: 'AVAX', druh: 'burza', overeno: '2026-12-29', dukaz: 'Zdroj k 24. 12. 2026 (1M +269 %, 1R +115 %) nesedí s burzou (Yahoo, k 24.–29. 12.: 1M −11,5 %, 1R −51,2 %; Avalanche); vadný koncový bod řady po scrapu 28. 12. Smazat, až dnešní/další scrape vrátí sedící hodnoty.' },
  'LU1109941689': { ticker: 'XRTM', druh: 'burza', overeno: '2026-12-03', dukaz: 'Xtrackers Rolling Target Maturity Sept 2027 EUR HY 1C: zdroj 1M = 3M = 6M = +1,5547 % (zamrzlá řada); burza XRTM.DE 1M +0,56 %, 3M +0,49 %, 6M +1,45 %; třída 1D XHY1 zdroj +0,48 / +0,35 / +1,67 %' },
  'IE000U7LIXH5': { ticker: 'CLOD', druh: 'burza', overeno: '2026-12-03', dukaz: 'Invesco EUR AAA CLO Dist: zdroj 1R +4,39 % vs třída Acc CLOA +3,57 %; burza CLOD.DE (s dividendami) 1R +3,63 % k 30. 11.' },
  'IE000PKN5N58': { ticker: 'UCLU', druh: 'burza', overeno: '2026-12-03', dukaz: 'Invesco USD AAA CLO Dist: zdroj 1R +12,85 % EUR vs třída Acc UCLA +11,48 %; burza ICLO.L (s dividendami) 1R +4,86 % USD ≈ +11,5 % EUR při kurzu, který dává UCLA' },
  'LU2090063327': { ticker: 'LYSM', druh: 'burza', overeno: '2026-10-22', dukaz: 'Amundi MSCI Semiconductors Dist: zdroj 3R +274,3 % k 16. 10. vs Acc LSMC +302,2 % (CHIP.MI +301,9 %) při 1R 56,6 vs 57,1 % – poměr 3R 7,5 %, 1R 0,3 %; burza Dist v EUR na Yahoo není' },
  'DE000A1E0HS6': { ticker: 'XAD6', druh: 'burza', overeno: '2026-10-22', dukaz: 'Xtrackers Physical Silver ETC (EUR): zdroj 5R +108,3 %, burza XAD6.MI 20. 10. 2021→2026 +142,0 %; medián stříbra (4 fondy) +144,6 %' },
  'FR0011122233': { ticker: '', druh: 'burza', overeno: '2026-11-12', dukaz: 'Amundi CAC 40 UCITS ETF J (třída bez tickeru, velikost 0): zdroj k 6. 11. 2026 1R +2,30 % / 3R +42,44 %; burza CAC.PA (třída Dist, Yahoo adjclose) k 6. 11. +5,48 % / +26,75 %; třídy LYY 3R +28,5 %, VOOP +26,6 %' },
  'IE000Y36NRJ2': { ticker: 'EBUD', druh: 'burza', overeno: '2026-11-19', dukaz: 'CO Eurizon SLJ EM Bond Strategic Income Dist: zdroj u této třídy nepočítá výplaty – seznam dividend prázdný, řada „s dividendami“ = bez nich, čtvrtletní schody proti Acc EBUA; od vzniku 11. 3. 2025 do 17. 11. 2026 Dist −2,99 % vs. Acc +5,64 %; 1R k 16. 11. zdroj +0,61 % vs. Acc +6,41 %; burza na Yahoo není' },
  'IE000UMV0L21': { ticker: 'XZMD', druh: 'burza', overeno: '2026-12-09', dukaz: 'Xtrackers MSCI USA ESG 1D (255 mil. €): zdroj 1M k 7. 12. 2026 −1,37 % (k 2. 12. +0,29 %) vs třída 1C XZMU −1,88 % (k 2. 12. −0,96 %); burza Xetra 6. 11. → 7. 12.: XZMU.DE 72,30 → 70,74 = −2,16 %, XZMD.DE 11,55 → 11,27 = −2,42 % + dividenda 0,0229 € (ex 18. 11.) ≈ −2,22 %. 3M/1R obou tříd se liší jen o 0,05 p. b. → vadný bod zdroje u XZMD na začátku 1M okna (začátek listopadu); smazat, až ho kontrola nahlásí jako neplatný' },
};
/** Chybí zdroji poslední výplata (druh 'dividenda')? Pak je špatně i dividendový výnos → „—“ (pro místa mimo bezVynosuObdobi). */
export const dividendaChybi = (isin: string | null | undefined) => !!isin && NEOVERENE_VYNOSY[isin]?.druh === 'dividenda';

export const NEOVERENE_ISINY: ReadonlySet<string> = new Set(Object.keys(NEOVERENE_VYNOSY));

/**
 * C) CHYBNÉ KALENDÁŘNÍ ROKY (8. 11. 2026) – pákové ETP, u kterých má zdroj v denní řadě neupravenou konsolidaci /
 * dělení jednotek, ceny na haléře nebo odskočený bod 31. 12. Kalendářní roky přicházejí z profilu zdroje (ne z denní
 * řady jako výnosy za období), takže je scraper nevynuloval a web ukazoval např. 3USL 2022 „+790 %“ (burza −54,7 %).
 * Skrývá se JEN uvedený rok (výnosy za období a riziko mohou být v pořádku – to řeší seznam B výše).
 * Ověřeno nezávisle: Yahoo adjclose všech likvidních listingů (skok > ×4 neutralizován) × kurzy ČNB, druhá kotva model
 * denní páky nad podkladem. Hlídá scripts/check-fund-data.mjs (blok „kolo9 kalendar“). Jeden fond = jeden řádek.
 */
export interface NeoverenyRok { ticker: string; roky: number[]; den?: string; overeno: string; dukaz: string }
export const NEOVERENE_ROKY: Readonly<Record<string, NeoverenyRok>> = {
  'FR0011122233': { ticker: '', roky: [2024, 2025], overeno: '2026-11-12', dukaz: 'Amundi CAC 40 UCITS ETF J: zdroj 2024 +25,25 % / 2025 +10,74 %; burza CAC.PA (Yahoo adjclose) +0,77 % / +13,81 %; třídy LYY a VOOP u zdroje +0,68 % / +13,97 %' },
  'IE00B7Y34M31': { ticker: '3USL', roky: [2022], den: '2022-12-19', overeno: '2026-11-08', dukaz: 'zdroj 16.→19. 12. 2022 1,99 → 38,69 € (×19,4, neupravená konsolidace) → 2022 +817,7 %; burza 3USL.L −54,7 %, 3LUS.L −54,8 %, 3USL.MI −55,6 %; model 3× S&P 500 TR −51 %' },
  'IE00B8K7KM88': { ticker: '3USS', roky: [2022], den: '2022-12-19', overeno: '2026-11-08', dukaz: 'zdroj 2022 −98,9 %; burza 3USS.L +44,1 %, 3USS.MI +48,2 %, 3ULS.L +43,0 % (skok 19. 12. 2022 neutralizován)' },
  'XS2819843900': { ticker: '3NGL', roky: [2024], overeno: '2026-11-08', dukaz: 'zdroj 2024 +6 879 % (konsolidace 22. 7. 2024 neupravená); burza 3NGL.L −85,0 %, 3LNG.L −84,9 %, 3NGL.MI −83,9 %' },
  'XS2656472193': { ticker: '3LTS', roky: [2022, 2023], overeno: '2026-11-08', dukaz: 'zdroj 2022 +22,6 % / 2023 −97,8 %; burza 3LTP.L −99,1 % / +220,4 %, 3LTE.L −99,1 % / +220,7 %, 3LTS.MI −99,1 % / +233,8 %' },
  'XS2757381400': { ticker: '3TSE', roky: [2023, 2024], overeno: '2026-11-08', dukaz: 'zdroj 2023 −98,7 % / 2024 −100 % (řada v řádu 1e8–1e11 €); burza 2024 3TSL.L +13,8 %, 3TSE.L +8,8 %; model 3× TSLA 2023 +228 %, 2024 +45 %' },
  'XS2820604770': { ticker: 'NVI3', roky: [2024], den: '2024-05-24', overeno: '2026-11-08', dukaz: 'zdroj 24. 5. 2024 788 → 47 (neupravené dělení) → 2024 −65,0 %; burza NVI3.DE +714 %, 3NVD.L +782 %, 3NVD.MI +700 %; model 3× NVDA +843 %' },
  'XS2734938835': { ticker: '3LNV', roky: [2024], den: '2024-06-10', overeno: '2026-11-08', dukaz: 'zdroj 10. 6. 2024 334 → 43 → 2024 −4,0 %; burza 3LNV.L +669 %, 3LVE.L +663 %, 3LNV.MI +721 %' },
  'XS3075487556': { ticker: '3STS', roky: [2023, 2025], overeno: '2026-11-08', dukaz: 'zdroj cena 0,05 → 19,66 → 2023 +788 % / 2025 +843 %; burza 3STS.MI −98,2 % / −94,4 %; model −98 % / −95 %' },
  'XS2399367254': { ticker: 'CON3', roky: [2023], overeno: '2026-11-08', dukaz: 'zdroj 2023 +754,6 %; burza 3CON.L +1 087 %; model 3× COIN +1 155 %' },
  'XS2617255760': { ticker: '3LMI', roky: [2023, 2024], overeno: '2026-11-08', dukaz: 'zdroj 2023 −100 % / 2024 −50,0 %; burza 2023 3LMI.MI +774 %, LMI3.L +2 130 %; 2024 LMI3.L +131 % (÷4 5. 8. 2024 neutralizováno); model +1 771 % / +184 %' },
  'XS2656469561': { ticker: '3LFB', roky: [2023], overeno: '2026-11-08', dukaz: 'zdroj 2023 −99,95 %; burza 3LFB.L +1 447 %, 3LFP.L +1 453 %, 3LFB.MI +1 364 %' },
  'XS2842095676': { ticker: '3SNV', roky: [2024], overeno: '2026-11-08', dukaz: 'zdroj 2024 −100 %; burza 3SNV.L −99,1 %, 3SVE.L −99,1 % (produkt dál obchodovaný)' },
  'XS2944874416': { ticker: 'NVIS', roky: [2024], overeno: '2026-11-08', dukaz: 'zdroj 2024 −100 %; burza NVIS.DE −98,9 %, SNV3.L −99,1 %' },
  'XS3135031279': { ticker: 'TS3S', roky: [2023, 2025], overeno: '2026-11-08', dukaz: 'zdroj 2023 −100 % / 2025 −100 %; burza 2025 TS3S.DE −94,3 %, TSLQ.MI −94,3 %; model 2023 −98,1 %, 2025 −95,4 %' },
  'XS3005160091': { ticker: '3MRN', roky: [2023, 2025], overeno: '2026-11-08', dukaz: 'zdroj 2023 −99,99 % / 2025 −100 %; burza 2025 3MRN.L −93,6 %; model 2023 −91,2 %' },
  'XS2842095320': { ticker: '3LAA', roky: [2024], overeno: '2026-11-08', dukaz: 'zdroj 2024 −100 %; burza 3LAA.MI −18,4 %, LAA3.L −20,2 %' },
  'XS2842095759': { ticker: '3SAA', roky: [2024], overeno: '2026-11-08', dukaz: 'zdroj 2024 −100 %; burza 3SAA.MI −65,8 %, SAA3.L −63,3 %; model −68 %' },
  'XS3037640110': { ticker: 'SBA3', roky: [2025], overeno: '2026-11-08', dukaz: 'zdroj 2025 −100 %; burza SBA3.MI −97,2 %, SBA3.L −97,0 %' },
  'XS2970736307': { ticker: 'MSTS', roky: [2025], overeno: '2026-11-08', dukaz: 'zdroj 2025 −100 %; burza MSTS.DE −70,2 %, SMST.L −68,2 %, MSTS.L −67,9 %' },
  'XS2836637525': { ticker: '3SMI', roky: [2025], overeno: '2026-11-08', dukaz: 'zdroj 2025 −100 % (32 dní cena 0,00); burza SMI3.L −85,6 %; model −85 %' },
  'XS2671672819': { ticker: '3SFB', roky: [2022, 2023], overeno: '2026-11-08', dukaz: 'zdroj 2022 −99,8 % / 2023 +1 423 %; burza 2022 3SFE.L +123 %; model 2023 −98,9 %' },
  'XS2663694680': { ticker: 'PLT3', roky: [2022], overeno: '2026-11-08', dukaz: 'zdroj 2022 −100 % (řada v řádu 3e14 €); burza PLT3.L −99,4 %' },
  'XS2427363895': { ticker: '2CAR', roky: [2025], den: '2025-12-31', overeno: '2026-11-08', dukaz: 'zdroj 31. 12. 2025 22,33 € (30. 12. 16,69, 2. 1. 2026 17,40) → 2025 +17,3 %; burza 2CAR.DE −12,0 %, 2CAR.MI −13,5 %' },
};

/** Extrémní kalendářní roky, které jsou SKUTEČNÉ (ověřeno burzou 8. 11. 2026, Yahoo × ČNB) – kontrola kolo9 je nehlásí.
 *  Rok ≤ −99,95 % web přesto skrývá pojistkou (CON3 2022, 3SMI 2023/24 – reálná téměř úplná ztráta). Jeden fond = jeden řádek. */
export const OVERENE_EXTREMNI_ROKY: Readonly<Record<string, { ticker: string; roky: number[]; dukaz: string }>> = {
  'CH1114873776': { ticker: 'ASOL', roky: [2023], dukaz: 'zdroj +995,1 % (Solana); burza ASOL.DE +1 009,5 % EUR, ASOL.PA +1 030 % USD; spot SOL-EUR +890 % (9. 11. 2026)' },
  'DE000A3GSUD3': { ticker: 'VSOL', roky: [2023], dukaz: 'zdroj +993,9 % (Solana); burza VSOL.AS +1 049,8 % EUR, VSOL.SW +890 % CHF (9. 11. 2026)' },
  'DE000A3GVKZ1': { ticker: 'ESOM', roky: [2023], dukaz: 'zdroj +884,0 % (Solana); burza ESOM.DE +1 002 % USD (≈ +964 % EUR), spot SOL-EUR +890 % – řád sedí, skok v řadě není (9. 11. 2026)' },
  'GB00BNGJ9G01': { ticker: 'WSOL', roky: [2023], dukaz: 'zdroj +1 018,9 % (Solana); vlastní listing na Yahoo není, ostatní Solana ETP 2023 +971 až +1 050 % EUR (ASOL.DE, VSOL.AS, ESOL.DE) (9. 11. 2026)' },
  'GB00BNRRFY34': { ticker: 'SLNC', roky: [2023], dukaz: 'zdroj +1 017,4 % (Solana); vlastní listing na Yahoo bez dat, ostatní Solana ETP 2023 +971 až +1 050 % EUR (9. 11. 2026)' },
  'IE00BK5BZT14': { ticker: 'CRM3', roky: [2023], dukaz: 'zdroj +410 %; burza 3CRM.L +455 %' },
  'IE00BK5C1B80': { ticker: 'FB3', roky: [2023], dukaz: 'zdroj +1 338 %; burza 3FB.MI +1 376 %, 3FB.AS +1 391 %' },
  'IE00BKT66K01': { ticker: 'MU2', roky: [2025], dukaz: 'zdroj +515,9 %; burza 2MUE.DE +515,4 %' },
  'IE00BLS09N40': { ticker: '3BAL', roky: [2025], dukaz: 'zdroj +417,5 %; burza 3BAL.L +406,6 %' },
  'JE00B2NFTS64': { ticker: 'LSIL', roky: [2025], dukaz: 'zdroj +308,7 % (2× stříbro); burza LSIL.MI k 30. 12. +377,6 % EUR, 31. 12. stříbro −9,4 % (SI=F) → ≈ +290 %; stříbro 2025 +142 % (9. 11. 2026)' },
  'JE00B2NFV803': { ticker: 'LCOC', roky: [2024], dukaz: 'zdroj +1 063 %; burza LCOC.MI +1 016 %' },
  'JE00B2QXZK10': { ticker: 'COCO', roky: [2024], dukaz: 'zdroj +363,9 % (kakao); burza COCO.MI +354,0 % EUR, COCO.L +326,7 % USD (9. 11. 2026)' },
  'XS2337090422': { ticker: 'AMD3', roky: [2023], dukaz: 'zdroj +422,2 %; burza AMD3.L +442,8 % USD (≈ +424 % EUR) (9. 11. 2026)' },
  'XS2337092550': { ticker: 'UBR3', roky: [2023], dukaz: 'zdroj +810,0 %; burza UBR3.L +805,4 % USD (9. 11. 2026)' },
  'XS2399364152': { ticker: 'QQQ5', roky: [2023], dukaz: 'zdroj +384,2 %; burza QQQ5.L +402,6 % USD (≈ +386 % EUR) (9. 11. 2026)' },
  'XS2399367254': { ticker: 'CON3', roky: [2022], dukaz: 'zdroj −100 %; burza 3CON.L −100,0 %; model 3× COIN −99,996 %' },
  'XS2435550947': { ticker: '3LCR', roky: [2023, 2025], dukaz: 'zdroj +339,9 % / +355,3 %; burza 3LCR.MI +330,9 % / +358,8 %' },
  'XS2663694680': { ticker: 'PLT3', roky: [2024], dukaz: 'zdroj +2 564 % (3× Palantir); burza PLT3.L +2 643 % USD; PLTR +340 % (9. 11. 2026)' },
  'XS2734938835': { ticker: '3LNV', roky: [2023], dukaz: 'zdroj +1 644 %; burza 3LNV.MI +1 581 %, 3LNV.L +1 723 %' },
  'XS2820604770': { ticker: 'NVI3', roky: [2023], dukaz: 'zdroj +1 682 %; burza 3NVD.AS +1 665 %, NVI3.DE +1 800 %' },
  'XS3069873134': { ticker: '3SMI', roky: [2023, 2024], dukaz: 'zdroj −99,98 % / −100 %; burza 3SMI.MI −100,0 % (oba roky)' },
  'XS3306516876': { ticker: '3SIL', roky: [2025], dukaz: 'zdroj +590,2 %; burza 3SIL.L +601,0 %' },
};

/** Pojistka bez seznamu: rok ≤ −99,95 % je u zdroje téměř vždy rozbitá řada (15 z 19 případů 8. 11. 2026); skutečná
 *  téměř úplná ztráta (CON3 2022) tím přijde jen o „−100,0 %“. Raději „—“ než nesmysl (pravidlo č. 1). */
export const ROK_PODEZRELY_POD = -99.95;

/** Má se kalendářní rok fondu skrýt? (seznam C nebo pojistka) */
export function rokNeovereny(isin: string | null | undefined, rok: number, hodnota?: number | null): boolean {
  if (hodnota != null && hodnota <= ROK_PODEZRELY_POD) return true;
  return !!isin && !!NEOVERENE_ROKY[isin]?.roky.includes(rok);
}

/** Vysvětlivka pod grafem ročních výnosů, když se některý rok skrývá. */
export const ROK_NEOVERENY_TEXT = 'Rok označený „—“ neukazujeme: v cenách u zdroje dat je skok (neupravená konsolidace nebo dělení jednotek), který cena na burze nemá – výnos za ten rok by byl nesmysl.';


const datumCz = (iso: string) => { const [r, m, d] = iso.split('-').map(Number); return `${d}. ${m}. ${r}`; };

/** Vysvětlivka pro konkrétní fond ze seznamu B (detail fondu), jinak null. */
export function duvodNeovereni(isin: string): string | null {
  const z = NEOVERENE_VYNOSY[isin];
  if (!z) return null;
  if (z.druh === 'skok') return `Výnosy za období neukazujeme: v denních cenách u zdroje dat je${z.den ? ` ${datumCz(z.den)}` : ''} skok, který cena na burze nemá – je to chyba dat, ne pohyb trhu.`;
  if (z.druh === 'sum') return 'Výnosy za období neukazujeme: denní ceny tohoto produktu u zdroje dat kolísají kolem ceny na burze o víc než procento denně, takže výnos k jednomu dni může být o 1–3 p. b. vedle.';
  if (z.druh === 'burza') return 'Výnosy za období neukazujeme: výnos od zdroje dat nesedí s cenou fondu na burze ani s jinou třídou téhož fondu (nebo s ostatními fondy na stejné zboží) – je to chyba dat, ne pohyb trhu.';
  return `Výnosy za období neukazujeme: zdroj dat nemá poslední vyplacenou dividendu (ex-den ${z.den ? datumCz(z.den) : '—'}), takže výnos s reinvesticí dividend vychází nižší, než ve skutečnosti byl.`;
}

/** Odlehlé z trhů ∪ ověřené chyby zdroje (seznam B) – jeden seznam pro detail, žebříčky, srovnávač, porovnání i hledání. */
export function sNeoverenymi(odlehle: ReadonlySet<string> | Iterable<string>): Set<string> {
  return new Set([...odlehle, ...NEOVERENE_ISINY]);
}

/** Kolo 8: skok v řadě zdroje zkreslí i kolísavost a max. pokles (HASH: kolísavost 105,8 %, pokles −98 % – burza nic
 *  takového nemá). U druhu 'skok' se proto skrývají i rizikové ukazatele (všechna období a pokles od vzniku). */
export const RIZIKO_ZE_SKOKU = /^(?:volatility_(?:1y|3y|5y)|max_drawdown_(?:1y|3y|5y|inception))$/;
export const rizikoSkokem = (isin: string | null | undefined) => !!isin && NEOVERENE_VYNOSY[isin]?.druh === 'skok';

/** Kopie řádku bez výnosů za období (jen pole, která řádek má) + značka `_vynosNeovereny`. U skoku v řadě i bez rizika. */
export function bezVynosuObdobi<T extends object>(radek: T): T & { _vynosNeovereny: true } {
  const out: Record<string, unknown> = { ...(radek as Record<string, unknown>), _vynosNeovereny: true };
  const skok = rizikoSkokem(out.isin as string | undefined);
  // 9. 12. 2026 (SELD ex 8. 12. 1,57 €, zdroj ji nemá): chybí-li zdroji poslední výplata, je špatně i dividendový výnos
  // (staré výplaty ÷ cena už po ex-dni: DB 5,73 %, správně ≈ 6,7 %) → „—“ stejně jako výnosy za období.
  const div = NEOVERENE_VYNOSY[out.isin as string]?.druh === 'dividenda';
  for (const k of Object.keys(out)) if (VYNOS_OBDOBI.test(k) || (skok && RIZIKO_ZE_SKOKU.test(k)) || (div && DIVIDENDOVY_VYNOS.test(k))) out[k] = null;
  return out as T & { _vynosNeovereny: true };
}

const neovereny = (isin: string, odlehle: ReadonlySet<string>) => odlehle.has(isin) || NEOVERENE_ISINY.has(isin);

/** Řádky fondů: odlehlým a ověřeně chybným (seznam B) výnosy za období vynulovat, ostatní beze změny (stejné pořadí). */
export function bezOdlehlychVynosu<T extends { isin: string }>(radky: T[], odlehle: ReadonlySet<string>): T[] {
  return radky.map((r) => (neovereny(r.isin, odlehle) ? bezVynosuObdobi(r) : r));
}

/** Jeden fond (nebo null). */
export function bezOdlehlehoVynosu<T extends { isin: string }>(radek: T | null | undefined, odlehle: ReadonlySet<string>): T | null {
  if (!radek) return null;
  return neovereny(radek.isin, odlehle) ? bezVynosuObdobi(radek) : radek;
}
