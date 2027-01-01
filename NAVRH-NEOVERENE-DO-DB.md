# Návrh: neověřené výnosy z kódu do databáze (oprava dat bez nasazení)

Stav: NÁVRH, nic neimplementováno (1. 1. 2027). Vyvolal ho majitel: „ty opravy dat se nemůžou spouštět každý den“.
Vychází z `CLAUDE.md` (pravidlo č. 1 – správnost dat; omezení nasazování kvůli ISR čtení).

## 1. Problém

- Seznam `NEOVERENE_VYNOSY` (~70 ISINů, `src/lib/vynosNeovereny.ts`) je v kódu. Každá nová položka = commit do `src/`
  = produkční nasazení = smazání cache CDN = špička 30–55K čtení ISR (27. 11. 50K, 9. 12. 33K, 16. 12. 55K).
- Za 30 dní jsme na 106 % limitu čtení (1 060 548 / 1 mil., 1. 1. 2027); Pro zatím drží web, na Hobby by byla pauza.
- Většina položek (~45 z 70) je jedno opakující se téma: distribuční třída, které zdroj nepřipsal výplatu po ex-dnu.
  Vzniká po každém ex-dni iShares / Amundi / Vanguard (prosinec: 8., 10., 17., 18., 21. 12.), tedy skoro týdně.
- Pravidlo tříd (`src/lib/tridyFondu.ts`) chytá jen třídu s akumulačním dvojčetem; zbytek se píše ručně.

## 2. Cíl

1. Oprava dat (skrýt výnos) = zápis řádku do databáze, **bez nasazení**.
2. Po zápisu se obnoví jen dotčené stránky (desítky ISR zápisů), ne celá cache CDN.
3. Pravidlo č. 1 zůstává: každá položka má důkaz a datum; kontrola dat hlídá neplatné položky.

## 3. Návrh

### 3.1 Tabulka `vynosy_neovereny` (Supabase, projekt nbhwnatadyubiuadfakx)

| sloupec | význam |
|---|---|
| `isin` (PK) | fond |
| `druh` | `skok` / `sum` / `dividenda` / `burza` (jako dnes) |
| `den` | den chyby (ex-den, skok), nepovinné |
| `overeno` | datum nezávislého ověření |
| `dukaz` | text s čísly a zdrojem (dnes `dukaz`) |
| `ticker` | jen pro čtení člověkem |
| `platnost_do` | volitelné; po datu položka sama vyprší a kontrola ji nahlásí |

Bezpečnost (viz paměť „Supabase GRANT u nových tabulek“): RLS zapnuté, politika jen `select` pro `anon`, explicitní
`GRANT select`. Zápis jen service klíčem (skripty kontroly, nikdy z prohlížeče).
Roky (`NEOVERENE_ROKY`, `OVERENE_EXTREMNI_ROKY`) zůstávají v kódu – mění se řídce (uzavřené roky), nejsou problém.

### 3.2 Čtení na webu

- Nový `nactiNeovereny()` v `src/lib/vynosNeovereny.ts`: jeden dotaz (~70 řádků, pár kB), výsledek `Map<isin, …>`.
  Vzor už existuje: `vPametiNaCas` (1 h v paměti instance) + `jednouZaBuild` (při buildu jen jednou) v `src/lib/buildMemo.ts`,
  použité v `src/lib/trhy.ts` a `tridyFondu.ts`.
- Čisté pomocné funkce (`bezVynosuObdobi`, `dividendaChybi`, `duvodNeovereni`, `rizikoSkokem`, `sNeoverenymi`) dostanou
  mapu parametrem místo čtení konstanty. Dotčeno ~12 souborů (etf-data, trhy, detail fondu, nejlepsi-etf, infografiky,
  api/etf/search, srovnaniRocni, PorovnaniTable). Klientské komponenty (`ScreenerUI`) berou jen textové konstanty a řádky
  už bez výnosů ze serveru (`/api/etf/screener`) → do klienta seznam nejde.
- **Nouzový záložní stav:** dotaz selže → použije se poslední úspěšná kopie v paměti; když žádná není, výnosy se skryjí
  („—“), ne ukážou (pravidlo č. 1: raději žádné číslo než špatné).
- Důležité omezení: stránky předgenerované při buildu (platí 30 dní) nesou stav ze svého generování → bez kroku 3.3
  by nová položka vešla v platnost až po jejich vypršení. Proto krok 3.3 není volitelný.

### 3.3 Obnova jen dotčených stránek

- Existující `POST /api/revalidate` (`src/app/api/revalidate/route.ts`) umí typ `etf` (až 200 ISINů → `/etf/<isin>`).
  Je ale VYPNUTÝ: na Vercelu není `REVALIDATE_SECRET`. Potřeba: nastavit proměnnou (majitel nebo já po schválení;
  změna proměnné platí až pro další nasazení → stačí jedno, v sobotní přestavbě, kdy se nasazuje tak či tak).
- Přidat typ `neovereny`: pro dané ISINy obnoví `/etf/<isin>`, kategorie žebříčků, ve kterých fond je (mapa
  `categoryConfigs` už v routě je), `/srovnani`, `/zebricky`, `/`. Strop ~60 cest na volání.
- Jeden denní běh (po kontrole dat, ne po každé položce) zapíše všechny nové položky naráz a zavolá obnovu jednou.
- Odhad nákladu: ~60 ISR zápisů + ~1–2K čtení (CDN si stránky znovu natáhne) místo 30–55K čtení po nasazení.

### 3.4 Kontrola dat a zápis

- `scripts/check-fund-data.mjs` (bloky kolo7 podezřelé, kolo14, kolo6b) dnes čte seznam ze `src/lib/vynosNeovereny.ts`
  (regex / import). Přepnout na dotaz do tabulky; test „položka už neplatí“ zůstává (mazání = `delete` v DB).
- Nový skript `scripts/neovereny-zapis.mjs`: po NEZÁVISLÉM ověření (Yahoo události výplat, cena v ex-den) zapíše řádek
  s důkazem. Vždy se ověřuje proti Yahoo, ne proti vlastnímu kódu (pravidlo č. 1, bod 3). Zápis zatím spouští denní
  kontrola ručně po ověření; plná automatika až po několika týdnech bez falešných zápisů.
- Rozhodnutí majitele: plná automatika (kontrola sama zapíše položku druhu `dividenda`, když Yahoo potvrdí výplatu
  ≥ 0,25 % ceny a zdroj ji nemá) – viz otevřené otázky.

### 3.5 Oprava u zdroje (mimo tento návrh, repo `etf-astro`)

Největší část položek vzniká proto, že scraper bere výnos z řady „s dividendami“, která výplatu po ex-dni nemá.
Scraper by mohl u distribuční třídy s propadem ceny v ex-den bez připsané výplaty vracet výnos `null` (jako už dělá
u skoků a děr). To odstraní příčinu, ne příznak; řeší se jako PR v `etf-astro` (worktree, nesahat do pracovního adresáře).

## 4. Postup zavedení

1. **Teď (bez kódu):** drobné chyby zdroje pod ~1 p. b. (chybějící dividenda) dávkovat do sobotní přestavby; nasazovat
   mimo ni jen velké chyby (bitcoin/zlato o desítky p. b.). Potřebuje potvrzení majitele – zpožďuje opravu o pár dní.
2. Tabulka + migrace + import 70 současných řádků z kódu (ověřit: počet i obsah shodný, kontrola dat proti místnímu buildu).
3. Refaktor čtení (3.2) a obnova (3.3) na větvi `vylepseni/neovereny-db`, lokální build (`npx next build`) + kontrola dat
   proti lokálnímu buildu + kontrola, že se položka přidaná do DB projeví po `revalidate` bez buildu.
4. Nasazení s týdenní přestavbou (sobota), ověření na pevné sadě produkčních stránek (IUSA, SPY5, VUKE, SXR8, EWGC).
5. Od té chvíle `src/lib/vynosNeovereny.ts` jen načítá; ruční přidávání do kódu zrušit (zapsat do `denni-kontrola.md`).

## 5. Rizika

- Výpadek databáze při buildu/regeneraci → záložní stav (3.2) musí být otestován, jinak web ukáže neověřené číslo.
- Rozsah refaktoru (~12 souborů, sdílená logika pro celý web): chyba by skryla nebo ukázala špatné výnosy napříč webem.
  Mitigace: test, že mapa z DB dává stejný výsledek jako dnešní konstanta (diff celého screeneru před/po).
- Další čtení z databáze: 1 dotaz / hodinu / instanci – zanedbatelné proti egress limitu Supabase (5 GB), ale je třeba
  ověřit v `query_logs`, že se neopakuje jako dotaz tříd fondů 19. 11.
- `REVALIDATE_SECRET` je citlivý (zabezpečení před spálením ISR zápisů, incident 17. 10. 2026): jen v proměnných Vercelu,
  nikdy v repu; strop 200 ISINů a 60 cest na volání zůstává.

## 6. Otevřené otázky pro majitele

1. ~~Dávkování drobných chyb do soboty (bod 4.1)~~ – SCHVÁLENO majitelem 1. 1. 2027, platí od teď.
2. Plná automatika zápisu dividendových položek (3.4), nebo vždy ruční potvrzení přes denní kontrolu?
3. Schvalujete nastavení `REVALIDATE_SECRET` na Vercelu (3.3)?
