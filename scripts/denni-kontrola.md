# Denní kontrola webu (naplánovaná úloha Claude)

Rozhodnutí majitele 7. 11. 2026: **majitel nechce dostávat e-maily s chybou a přeposílat je do chatu.** Automatické
kontroly (GitHub Actions) proto selhání nehlásí e-mailem (joby mají `continue-on-error: true`, běh skončí zeleně).
Každý den je vyhodnotí tahle úloha: sama najde problém, zjistí příčinu, opraví ji, ověří a majiteli pošle krátké
shrnutí. Majitele se ptá jen na to, co je jeho rozhodnutí (peníze, placený plán, nasazení mimo pravidla, obsah).

Pravidla: `CLAUDE.md` (PRAVIDLO Č. 1 – data musí být správně; nasazování; testy proti produkci jen na pevné sadě),
`ZAMERNA-ROZHODNUTI.md` (co vypadá jako chyba, ale je záměr – přečíst dřív, než se cokoli „opraví“).

## 1. Sběr (posledních 26 hodin)

```bash
# Běhy a joby (job-level continue-on-error: běh je zelený, neúspěch je vidět na jobu)
gh run list --repo Kostrhoun1/etf-nextjs-ssr-testing --limit 20 --json databaseId,name,createdAt,headSha
gh run view <id> --repo Kostrhoun1/etf-nextjs-ssr-testing --json jobs --jq '.jobs[] | .name+" "+.conclusion'
gh run view <id> --repo Kostrhoun1/etf-nextjs-ssr-testing --log | cut -f3 | sed -n '/POPLACH/,/Varování (/p'
gh run list --repo Kostrhoun1/etf-astro --workflow scrape.yml --limit 3     # scraper (pg_cron út–pá 05:00, po 05:00 UTC)
```

- **Kontrola dat fondů** (`check-fund-data.mjs`): sekce „🚨 POPLACH“ = řešit; „Varování“ = jen projít, jestli
  nepřibylo nic nového a vážného.
- **Zlaté případy** (`zlate-kalkulacky.mjs`): „SELHALO“ = řešit; XFAIL/VAROVÁNÍ ne.
- **Prod smoke test**, **Sync indexů**, **Ověření předpokladů** (pondělí), **IndexNow**: neúspěšný job = řešit.
- **Scraper** (etf-astro): neúspěšný job nebo méně než ~5 000 fondů se `scraping_date` dnes (v pracovní den po
  ~10:00 UTC) = řešit. Dotaz přes Supabase MCP (projekt `nbhwnatadyubiuadfakx`).
  Když ranní běh skončí `cancelled` (půlky narazily na limit 359 min – typicky výpadek zdroje, v logu „Network error
  scraping … Read timed out / 502“) a v DB dnes není nic: ověřit, že zdroj zase odpovídá, a pustit ho znovu
  (`gh workflow run scrape.yml --repo Kostrhoun1/etf-astro --ref main`) – naváže z checkpointů (platí 20 h, stejná verze
  kódu), zbytek trvá ~2 h. Plánovaná záloha by to udělala sama, ale GitHub ji spouští až ~17:40–18:40 UTC (18. 11. 2026).
- **Vercel free tier** (Claude v Chromu, jen čtení): `https://vercel.com/tomas-projects-43fd2658/~/usage` – ISR Writes
  a Fluid Active CPU za klouzavých 30 dní (limit 200 000 / 4 h; nad limit = pozastavení webu). Denní spotřebu CPU
  přečíst z grafu `…/usage/vercel-functions-fluid-cpu-duration?period=daily`. Rezerva CPU < 30 min = řešit (co ji
  bere: `…/~/usage/vercel-functions-fluid-cpu-duration?view=Type`, projekt → Observability → Functions).
- Web běží: `curl -s -o /dev/null -w "%{http_code}" https://etfpruvodce.cz/` (200), build-time v `<meta name="build-time">`
  není starší než 25 dní.

## 2. Ke každému nálezu: příčina, ne příznak

1. Ukazuje web něco špatně? Ověřit **nezávisle** (burza přes Yahoo, kurz ČNB, zdroj justETF, holá data v DB) –
   nikdy jen proti vlastnímu kódu. Na produkci jen pevná malá sada stránek (každý nový detail = ISR zápis).
2. Když web chybu nemá (časování ISR cache, předběžná data zdroje, nový fond…), je chyba v kontrole: upravit ji tak,
   aby celou TŘÍDU takových případů hlásila jako varování – ne jen dnešní případ. Projít i historii poplachů.
3. Když web chybu má: opravit kód/data + přidat automatickou kontrolu, která by ji chytila (pravidlo č. 1, bod 4).
   Extrémní, ale skutečná hodnota → zapsat do `ZAMERNA-ROZHODNUTI.md`.
4. Ověřit opravu: kontroly lokálně (`npx next build` + `npx next start -p 3005`, pak
   `WEB_URL=http://localhost:3005 node scripts/check-fund-data.mjs`), změnu kontroly proti produkci v produkčním
   režimu (`node scripts/check-fund-data.mjs` bez WEB_URL – pevná sada stránek).

## 3. Nasazení

- Commity na větev `vylepseni-stranek`; před commitem `git branch --show-current` (sdílený worktree).
- Změna jen `scripts/`, `.github/`, `*.md` → rovnou `git push origin vylepseni-stranek:main` (Vercel build přeskočí –
  `vercel.json` ignoreCommand). Push větve spustí zbytečný náhled → zrušit (Vercel MCP `cancel_deployment`).
- Změna webu (`src/` …) → nasadit podle `CLAUDE.md` (usage zkontrolovat, rezerva CPU ≥ 15 min a ISR ≥ 15 000,
  nejvýš 1–2× týdně) a ověřit na produkci (pevná sada stránek). Mimo pravidla → zeptat se majitele.
- Nikdy: placený plán, mazání dat, force push, zásah do pracovního adresáře `etf-astro` (jen worktree + PR).

### Pravidlo dávkování oprav dat (majitel 1. 1. 2027)

- **Drobné chyby zdroje pod ~1 p. b.** (typicky chybějící dividenda po ex-dnu) se NENASAZUJÍ hned: ověřit nezávisle (Yahoo),
  připravit položku v `src/lib/vynosNeovereny.ts` na větvi a nasadit s nejbližší sobotní přestavbou (03:00 UTC). Do té doby
  kontrola kolo14 hlásí poplach dál – je to známé, v denní zprávě jen jednou větou.
- **Velké chyby** (desítky p. b., bitcoin/zlato/skok v řadě) jdou ven hned jako dosud (výjimka „chyba v datech“ z CLAUDE.md).
- Trvalé řešení (seznam v DB bez nasazení): `NAVRH-NEOVERENE-DO-DB.md`.

## 3a. Jednou týdně (v pondělí): úklid kopií repa po agentech

- `bash scripts/uklid-worktree.sh --smazat` – odstraní jen čisté kopie, jejichž větev je celá v origin/main (přes
  `git worktree remove`, nikdy rm). Kopii „OBSAHUJE PRÁCI“ nemazat, jen uvést ve shrnutí majiteli (zavedeno 11. 11. 2026,
  disk Macu byl plný). Známá výjimka: `vibrant-carson-dccb3a` (necommitnutý úklid outlierů indexů z 19. 7.) – čeká na prověření.

## 3b. Jednou měsíčně (po 15. dni, kdy ČSÚ zveřejní inflaci)

- `python3 scripts/backtest/generuj-cpi-a-sazby.py` – doplní měsíční CPI (src/lib/backtest/inflation.ts) a bezrizikové
  sazby (src/lib/backtest/bezrizikovaSazba.ts). Kontrola dat hlásí varování, když jsou o víc než 3 měsíce pozadu.
  Ověřit: kontrola S18 (roční průměry CPI = míra inflace ČSÚ) projde. Změna je v src/ → nasadí se s týdenní přestavbou
  nebo commitem do main.

## 4. Shrnutí pro majitele

Krátce česky (vykat): co se našlo, co je opravené a ověřené, co čeká na jeho rozhodnutí. Když je vše v pořádku,
jedna věta. Žádné e-maily, žádné dlouhé výpisy.

## Návrat na free tier (Hobby) – hlavní cíl do 7. 12. 2026

Majitel 8. 11. 2026: Vercel web 7. 11. v noci pozastavil (vyčerpaný free tier), majitel musel koupit Pro a **chce ho od
příštího měsíce zrušit** (Pro období 7. 11.–7. 12. 2026). Po návratu na Hobby se limity počítají za klouzavých 30 dní,
takže spotřeba za 7. 11.–7. 12. musí být POD limity s rezervou. Denní cíle (= ~60 % limitu za 30 dní):

| Metrika (Vercel → Usage, Pro: „Consumption Breakdown“ Daily) | Limit Hobby / 30 dní | Cíl za den |
|---|---|---|
| Fluid Active CPU | 4 h | ≤ 5 min |
| Fast Origin Transfer | 10 GB | ≤ 200 MB |
| ISR Writes | 200 000 | ≤ 4 000 |
| **ISR Reads** (od 17. 11.; ~/usage/isr-reads) | 1 000 000 | ≤ 25 000 |
| Function Invocations | 1 000 000 | ≤ 20 000 |

**Kontrola všech limitů Hobby 17. 11. 2026** (Pro 7.–17. 11. = 10,5 dne → přepočet na 30 dní; limity z vercel.com/pricing
a /docs/plans/hobby): CDN Requests 140K → ~400K / 1 mil. ✓; Fast Data Transfer 3 GB → ~9 / 100 GB ✓; Provisioned Memory
15,5 → ~44 / 360 GB-h ✓; Active CPU 1 h → ~2 h 55 min / 4 h ✓; Invocations 14,6K → ~42K / 1 mil. ✓; ISR Writes 44K → ~127K /
200K ✓; obrázky 35 / 5K ✓; Web Analytics 100 / 50K ✓; **ISR Reads 379K → ~1,0 mil. / 1 mil. ✗ (klidný den 30–37K)** a
**Fast Origin Transfer ~3,5 GB → ~10 / 10 GB ✗**. Obě jsou TOTÉŽ: stránka, kterou CDN nemá v regionu v cache, se čte z ISR
úložiště (iad1) – čtení se počítá po 8 kB nekomprimované stránky (detail fondu ~190 kB = ~24 jednotek) a stejná data tečou
jako přenos z originu. Za 12 h: `/etf/[isin]` 48 MB (46 %), `/api/etf/screener` 11 MB (4 MB na jedno čtení), `/srovnani/[pair]`
11 MB, `/nejlepsi-etf/[slug]` 6 MB, `/` 4 MB. Roboti na CDN za 12 h: **meta-externalagent 232 (z cache 18 %)**, applebot 114,
bingbot 96, seznambot 27, oai-searchbot 33 (vyhledávače se neomezují). → Majitel 17. 11.: Meta AI bez detailů fondů a srovnání
(`src/app/robots.ts`, odhad −20–25 %). Hobby nemá vlastní limit buildů, které nás omezují (45 min/build, náš build ~14 min na
2 vCPU; 100 nasazení/den), repo je osobní účet GitHubu (Hobby nepodporuje repa organizací) – v pořádku. Nejasné: „Deployment
Storage 10 GB“ u Hobby (Pro ukazuje 8 GB-měsíců za 10 dní); před 7. 11. na Hobby pozastavení nezpůsobilo, mazání starých
nasazení dělá retenční politika.

**Kdyby po přechodu na Hobby web stejně stál** (HTTP 402/503 „DEPLOYMENT_PAUSED“ nebo e-mail Vercelu o limitu): majitel
v Settings → Billing → Upgrade to Pro (1 minuta, platba – jen on); po upgradu web hned běží (ověřeno 7.–8. 11.). Pak zjistit,
která metrika přetekla (Usage, klouzavých 30 dní), a Pro zrušit až po návratu pod limity.

- Každý den zapsat do tabulky níže včerejší hodnoty a podíl robotů (projekt → Observability → CDN Requests →
  Bot Name). Nad cílem 2 dny po sobě = najít příčinu (Observability → Functions / CDN Requests: Routes, Bot Name)
  a snížit ji – bez placeného plánu a bez ořezávání obsahu.
- **Do 1. 12. 2026 napsat majiteli verdikt**: součet za 7. 11.–dosud a odhad do 7. 12. pod limity → „Pro můžete zrušit“
  (v nastavení týmu → Billing → Downgrade to Hobby; majitel sám, je to platba). Jinak co ještě chybí.
- Opatření hotová: middleware zrušen (7. 11., −37 % CPU), detaily a dvojice předgenerované při buildu (1. 11.),
  robots.txt blokuje komerční SEO roboty a sběr dat pro AI (8. 11., SE Ranking + Ahrefs + Meta = ~70 % požadavků).
- Další možnosti, kdyby to nestačilo: `/srovnani/[pair]` `dynamicParams = false` (nepředgenerované dvojice = 404 místo
  funkce), `/srovnani/porovnani` cache na CDN, firewall pravidlo na roboty, kteří robots.txt nerespektují (jen ty –
  nikdy vyhledávače).

| Den | CPU | Fast Origin Transfer | ISR Writes | Pozn. |
|---|---|---|---|---|
| 7.–8. 11. (~14 h provozu) | 3 min 22 s | 276 MB | 1 190 | před blokací robotů; SE Ranking 529 / Ahrefs 101 / Meta 62 požadavků za 12 h |
| 7. 11. (Vercel, den UTC) | 3 min | 268 MB | 1 120 | 571 volání funkcí |
| 8. 11. (do 10:30 UTC) | 3 min | 144 MB | 6 100 | 5 produkčních nasazení ráno (Build CPU 5 h = 1,09 $ z kreditu Pro); ISR nad cílem kvůli nasazením – sledovat 9. 11. |
| 8. 11. (celý den UTC) | 11 min | 561 MB | 10 830 | 2 210 volání funkcí; nad cílem jen kvůli 6 nasazením (po každém se plní nová cache) – jednorázové |
| 9. 11. (do ~10 UTC) | 21 s | 28 MB | 187 | 167 volání; tempo hluboko pod cílem. Za období Pro (od 7. 11.) celkem 14 min / 857 MB / 12,1K ISR |
| 9. 11. 10 UTC → 10. 11. 11 UTC | ~6 min | ~150 MB | ~3,45K | CPU lehce nad cílem 5 min (1. den) – sledovat 11. 11. Za období Pro celkem 20 min / 1 GB / 15,55K ISR / 4,38K volání; kredit 1,99 / 20 $ |
| 10. 11. 11 UTC → 12. 11. 11 UTC (2 dny) | ~13 min (6,5/den) | ~0,9 GB (9. 11. ~285 MB, 10. 11. ~275 MB, 11. 11. ~470 MB) | ~10,3K (5,1K/den) | **nad cílem 2 dny po sobě** (CPU, přenos i ISR); 11. 11. tři nasazení. Za období Pro celkem **33 min / 1,89 GB / 25,84K ISR / 7,24K volání**; kredit 3,25 / 20 $. Odhad do 7. 12.: CPU ~3 h (limit 4 h), **přenos ~9–10,5 GB (limit 10 GB) – nejtěsnější**. Největší spotřebitel CPU za 3 dny: `/srovnani/porovnani` 646 volání, 4 min, P75 4,3 s (noindex, bez cache, 167 kB na odpověď); dál `/api/backtest/simulate` 1 min, `/api/ev` 38 s |
| 12. 11. (Vercel, den UTC) | 6 min 17 s | 405 MB | 4 701 | 1 419 volání funkcí; nad cílem CPU, přenos i ISR (3. den po sobě). 17:30 UTC nasazena CDN cache pro `/srovnani/porovnani` |
| 13. 11. (do ~08 UTC) | 2 min 52 s | 107 MB | 2 987 | 1 126 volání za 8 h. **CDN cache porovnání technicky funguje (curl: 1. MISS, 2. HIT), ale spotřebu nesnížila**: za 12 h po nasazení (12. 11. ~20 UTC → 13. 11. ~08 UTC) mělo `/srovnani/porovnani` 254 volání funkce, CPU 2 min, P75 3,89 s, z CDN jen 1,2 % (248 z 258 požadavků MISS) – tempo ~500/den proti ~215/den před tím. Příčina: 180 z ~256 požadavků dělá archivační robot Národní knihovny `heritrix/3.7.0 (webarchiv.cz)`, každý na jinou kombinaci ISIN → každá URL je v cache poprvé. V záložce Bot Name není (Vercel ho nezná), je vidět jen v rozpadu User Agent. Druhý spotřebitel: `/srovnani/[pair]` 1K volání, CPU 1 min, z CDN 3,7 % (kdo volá, neověřeno – Chrome ztrácel spojení). Za období Pro celkem **40 min 47 s / ~2,2–2,4 GB (dashboard ukazuje „2 GB“, přesný součet nepřečten) / 32,06K ISR / 9,42K volání**; kredit 3,70 / 20 $. Odhad do 7. 12. (tempo 6,35 dne × 30): CPU ~3 h 15 min (limit 4 h), **přenos ~9,5–11 GB (limit 10 GB) – na hraně až nad**, ISR ~150K (limit 200K), volání ~45K. Návrh dalšího kroku (čeká na majitele): `Disallow: /srovnani/porovnani` v robots.txt pro všechny roboty (stránka je noindex, vyhledávače o nic nepřijdou; heritrix robots.txt respektuje) a prověřit, kdo volá `/srovnani/[pair]` |
| 13. 11. ~08 UTC → 14. 11. ~12 UTC (28 h) | ~5 min (4,5/den) | ~0,3–0,4 GB (~300 MB/den, odhad z účtované částky 0,16 $ ÷ 0,06 $/GB = ~2,67 GB za období) | ~3,2K (2,7K/den) | 1,3K volání. CPU a ISR **v cíli**, přenos dál nad cílem 200 MB/den. Za období Pro celkem **46 min / ~2,7 GB (dashboard „3 GB“) / 35,25K ISR / 10,74K volání**; kredit 4,13 / 20 $. Odhad do 7. 12. (7,5 dne × 4): CPU ~3 h 05 min, ISR ~140K, volání ~43K, **přenos ~10,7 GB (limit 10 GB) – nad limitem**; návrh `Disallow: /srovnani/porovnani` dál čeká na majitele |
| 14. 11. ~12 UTC → 15. 11. ~12 UTC (24 h) | ~4 min | ~0,3 GB (odhad z účtované částky 0,18 $ ÷ 0,06 $/GB = ~3,0 GB za období) | ~1,7K | ~0,8K volání, žádné nasazení. CPU a ISR **v cíli**, přenos dál nad cílem 200 MB/den. Za období Pro celkem **50 min / ~3,0 GB / 36,96K ISR / 11,52K volání**; kredit 4,20 / 20 $. Odhad do 7. 12. (8,5 dne × 3,53): CPU ~2 h 55 min, ISR ~130K, volání ~41K, **přenos ~10,6 GB (limit 10 GB)**; samotné tempo posledních 3 dnů (~300 MB/den) by dalo ~9 GB – na hraně. Návrh `Disallow: /srovnani/porovnani` dál čeká na majitele |
| 15. 11. ~12 UTC → 16. 11. ~10:40 UTC (22,5 h) | ~5,7 min | ~0,2–0,3 GB (odhad z účtované částky 0,19 $ ÷ 0,06 $/GB = ~3,2 GB za období; krok 0,01 $ = 167 MB) | ~4,1K | ~1,2K volání; 1 nasazení 15. 11. 19:30 UTC (robots.txt heritrix) – CPU a ISR lehce nad cílem jen kvůli němu (graf: 15. 11. ~4,8 min a ~3,5K ISR za celý den). Za období Pro celkem **55 min 44 s / ~3,2 GB (dashboard „3 GB“) / 41,06K ISR / 12,69K volání**; kredit 4,72 / 20 $. Odhad do 7. 12. (9,44 dne × 3,18): CPU ~2 h 57 min, ISR ~131K, volání ~40K, **přenos ~10 GB (limit 10 GB) – na hraně**. Zákaz `/srovnani/porovnani` pro heritrix je venku teprve 15 h – účinek vyhodnotit 17.–18. 11. (Observability → `/srovnani/porovnani` volání/den, dřív ~500) |
| 16. 11. ~10:40 UTC → 17. 11. ~10:50 UTC (24 h) | ~5,3 min | ~0,3 GB (odhad z účtované částky 0,21 $ ÷ 0,06 $/GB = ~3,5 GB za období; dashboard „4 GB“) | ~3,2K | ~1,8K volání, žádné nasazení (graf: 16. 11. ~5,8 min CPU za celý den). CPU těsně nad cílem, ISR v cíli, přenos dál ~300 MB/den. Za období Pro celkem **1 h 1 min / ~3,5 GB / 44,3K ISR / 14,47K volání**; kredit 4,91 / 20 $. Odhad do 7. 12. (10,45 dne × 2,87): CPU ~2 h 55 min, ISR ~127K, volání ~42K, **přenos ~10 GB (limit 10 GB) – na hraně**. `/srovnani/porovnani` za 7 dní 1,5K požadavků (~215/den); pokles po zákazu pro heritrix v hodinovém grafu zatím není zřetelný – vyhodnotit 18. 11. (rozpad User Agent) |
| **17. 11. ~16:30 UTC – verdikt k zrušení Pro (klouzavých 30 dní, 18. 10.–17. 11., Usage → „Last 30 Days“)** | **4 h 5 min / 4 h (102 %) ✗** | 8,77 GB / 10 GB (88 %) | 160,3K / 200K (80 %) | **Dnes Pro NERUŠIT** – CPU za 30 dní je nad limitem (v okně jsou ještě dny před 7. 11. po 9–13 min). ISR Reads 846,4K / 1 mil. (85 %), volání funkcí 117,2K / 1 mil. (12 %). Denní hodnoty odečtené z grafů (výška sloupců × součet): ISR Reads 13.–16. 11. 33,1K / 37,0K / 31,4K / 31,1K (průměr 33,1K), přenos 331 / 320 / 295 / 285 MB (308 MB), CPU ~5,5 min, ISR Writes ~3,65K, volání ~1,4K. **Pozor: ISR Reads a přenos v okně do začátku prosince ROSTOU** – vypadávají říjnové dny (reads ~15–20K, přenos ~150–250 MB) a nahrazují je dny po ~33K / ~308 MB. Odhad okna ke dni 2. / 3. / 4. / 5. / 6. 12. při tempu 13.–16. 11. (bez účinku zákazu Meta AI): CPU 2 h 52 / 2 h 46 / 2 h 41 / 2 h 41 / 2 h 35 min ✓; ISR Writes 111K / 111K / 111K / 112K / 105K ✓; volání 47K–38K ✓; **ISR Reads 991K / 983K / 975K / 972K / 949K (95–99 % – pod limitem, ale nad hranicí 90 %)**; **přenos 9,23 / 9,15 / 9,10 / 9,10 / 8,82 GB (88–92 %)**. Se zákazem Meta AI −20 %: ISR Reads 885K / 870K / 855K / 846K / 816K, přenos 8,2 / 8,1 / 8,0 / 7,9 / 7,6 GB – vše pod 90 %. Aby 6. 12. vyšly ISR Reads pod 900K, musí denní čtení klesnout aspoň o ~7,5 % (pod ~30,7K/den); pro přenos pod 9 GB stačí i dnešní tempo. Zákaz Meta AI (`Disallow: /etf/`, `/srovnani/`) je na produkci ověřen (curl robots.txt 17. 11.), účinek zatím nejde změřit – první celý den je 18. 11. **Předběžný verdikt: zrušit 6. 12.** (nejnižší okno u všech metrik; 7. 12. se Pro obnoví), dřívější den jen když denní ISR Reads od 18. 11. klesnou pod ~27K (pak vychází už 2. 12.). Potvrdit 1.–2. 12. ze skutečných čísel. Když ISR Reads zůstanou ≥ 33K/den, vychází 6. 12. na 95 % limitu – bez rezervy; pak buď najít další čtení mimo cache (druhý největší robot, `/api/etf/screener` 4 MB na čtení), nebo nechat Pro ještě měsíc |
| 18. 11. | nepřečteno | nepřečteno | nepřečteno | **Usage dnes nepřečteno**: rozšíření Claude v Chromu nebylo připojené, vestavěný prohlížeč není u Vercelu přihlášený, konektor Vercel vrací 404 (billing „Plan not found“, observability „not found“). Účinek zákazů (heritrix na `/srovnani/porovnani`, Meta AI na detaily) proto vyhodnotit 19. 11. z grafů za 17.–18. 11. Pozor: `vercel api …` ve zdejším CLI 48.1.6 NENÍ příkaz – CLI ho vyloží jako `vercel deploy <cesta>` (skončilo chybou „Can't deploy more than one path“, nic se nenasadilo); nepoužívat |
| **19. 11. ~10 UTC (plán Pro; klouzavých 30 dní 20. 10.–19. 11., Usage → „Last 30 Days“)** | **4 h 1 min / 4 h (100 %) ✗** | **9,17 GB / 10 GB (92 %)** | 144,6K / 200K (72 %) | **ISR Reads 917,0K / 1 mil. (92 %)**; volání funkcí za období Pro 18,17K (hluboko pod limitem). Na Pro = jen záznam, web nic neohrožuje; **pod limity Hobby s rezervou 10 % dnes NEJSME** (CPU, čtení, přenos). Denní hodnoty z grafů (výška sloupců, součet sedí na ±1 %) 17. / 18. 11.: ISR Reads **40,6K / 59,4K**, přenos **375 / 513 MB**, CPU 6,0 / 6,7 min, ISR Writes 2,8K / 2,6K. Špička 18. 11. je první celý den po nasazení 17. 11. 16:03 UTC (85d919d) – po každém nasazení se plní cache CDN z ISR (stejně 8. 11. 56K, 11. 11. 47K) → účinek zákazu Meta AI z těchto dvou dnů změřit nejde. Průměr 13.–18. 11.: čtení 38,7K/den, přenos 353 MB/den, CPU 5,75 min/den, ISR Writes 3,3K/den. **Projekce okna na 26. 11.** (vypadne 20.–26. 10.: čtení 114K, přenos 1,6 GB, CPU 63 min, zápisy 53K): CPU ~3 h 42 min ✓, ISR Writes ~116K ✓, **ISR Reads ~1,05–1,10 mil. ✗ (přes 1 mil. kolem 23.–25. 11.)**, **přenos ~10,0–10,3 GB ✗ (přes 10 GB kolem 26. 11.)**. **Okno 6. 12.** (7.–18. 11. skutečnost = čtení 477K, přenos 4,44 GB, CPU 76 min + 18 dní): CPU ~3 h ✓, zápisy ~110K ✓, ISR Reads 1,07 mil. při 33K/den / 1,17 mil. při 38,7K/den ✗, přenos 9,8 GB při 300 MB/den / 10,8 GB při 353 MB/den ✗. **Oprava odhadu ze 17. 11.** (949K čtení k 6. 12. při 33,1K/den): nevychází – 30 dní po 33K je samo 990K, s dny po nasazení přes 1 mil. Aby 6. 12. vyšlo pod limit, musí průměr 19. 11.–6. 12. být **≤ 29K čtení a ≤ 309 MB/den** (pod 90 %: ≤ 23,5K a ≤ 253 MB/den) – tj. o 25–40 % méně než teď, a **bez dalšího nasazení** (každé stojí ~15–25K čtení a ~150–250 MB navíc; týdenní přestavba v sobotu také). Roboti za 12 h (Observability → Bot Name; čtvrtek, mimo týdenní plán – kvůli špičce): **meta-externalagent 25 (z cache 100 %) – z 232, zákaz funguje**; nově nahoře **amazonbot 325 (37 %), meta-webindexer 225 (3,6 %), claudebot 194 (38 %)**, dál facebookexternalhit 174 (100 %), bingbot 141, applebot 117, perplexitybot 84, oai-searchbot 57, exasearchbot 35. Návrh pro majitele (nic nezměněno): amazonbot a claudebot (sběr dat pro trénink, ne vyhledávání) a meta-webindexer zařadit do `AI_ROBOTI_BEZ_DETAILU` – ale až v balíku s jiným nasazením a nejpozději ~25. 11., ať špička po nasazení vypadne z úvah o 6. 12.; u meta-webindexer nejdřív rozhodnout, zda je to „AI vyhledávání“ (pak nechat). Bez poklesu čtení na ≤ 29K/den zrušení Pro 6. 12. nevychází |
| **20. 11. ~09 UTC (plán Pro, kredit 7,55 / 20 $; klouzavých 30 dní 21. 10.–20. 11., Usage → „Last 30 Days“)** | **3 h 58 min / 4 h (99 %) ✗** | **9,37 GB / 10 GB (94 %)** (odchozí 9,29 GB) | 137,8K / 200K (69 %) | **ISR Reads 949,9K / 1 mil. (95 %)**; volání funkcí 101,4K / 1 mil. (10 %). Na Pro = jen záznam, web nic neohrožuje; **pod limity Hobby s rezervou 10 % NEJSME** (CPU, čtení, přenos) a čtení i přenos proti 19. 11. dál rostou (917K → 950K, 9,17 → 9,37 GB). Denní hodnoty z grafů (výška sloupců × součet) 17. / 18. / 19. 11.: ISR Reads 40,7K / 59,4K / **52,1K**, přenos 376 / 513 / **484 MB**, CPU 6,0 / 6,7 / 6,7 min, ISR Writes 2,8K / 2,6K / 4,1K. 19. 11. zůstalo vysoko, protože se 19. 11. znovu nasazovalo (egress Supabase 1815076, build 8a9cd4f) – druhá špička po nasazení za tři dny; klidný den po zákazu Meta AI proto stále nezměřen (první možný 21.–22. 11.). **Projekce okna** (vypadávají dny 21.–31. 10. po ~15–19K čtení a ~140–290 MB): ISR Reads přes 1 mil. **~22.–23. 11.** (při 33K/den 23. 11. 998K, při 38,7K/den 1,02 mil.), za 7 dní (27. 11.) 1,06–1,10 mil. ✗; přenos přes 10 GB **~26.–28. 11.**, za 7 dní 9,9–10,3 GB ✗; CPU klesá: 27. 11. ~3 h 35–40 min ✓; ISR Writes ~115K ✓. **Zrušení Pro 6. 12.**: v okně 7. 11.–6. 12. je už 7.–19. 11. = 530K čtení a 4,93 GB → zbylých 17 dní smí mít průměr **≤ ~27K čtení a ≤ ~295 MB/den** (pod 90 %: ≤ ~21K a ≤ ~235 MB) – proti dnešním 33–39K / 300–350 MB v klidném dni a bez jediného dalšího nasazení. Sobotní týdenní přestavba 21. 11. se nespustí (poslední nasazení 19. 11. < 6 dní) ✓. Návrh pro majitele beze změny (nic nezměněno): amazonbot, claudebot (sběr pro trénink) a případně meta-webindexer do `AI_ROBOTI_BEZ_DETAILU` – jedním nasazením nejpozději ~25. 11.; jinak počítat s Pro i v prosinci. Roboty (Bot Name) číst v pondělí 23. 11. |
| **21. 11. ~09 UTC (plán Pro, kredit 7,73 / 20 $; klouzavých 30 dní 22. 10.–21. 11., Usage → „Last 30 Days“)** | **3 h 52 min / 4 h (97 %)** | **9,34 GB / 10 GB (93 %)** (odchozí 9,26 GB) | 128,2K / 200K (64 %) | **ISR Reads 961,9K / 1 mil. (96 %)**; volání funkcí 95,4K / 1 mil. (10 %). Na Pro = jen záznam, web nic neohrožuje; **pod limity Hobby s rezervou 10 % NEJSME** (CPU, čtení, přenos). Denní hodnoty z grafů (výška sloupců × součet) 18. / 19. / **20. 11.**: ISR Reads 59,4K / 52,1K / **32,6K**, přenos 512 / 483 / **291 MB**, CPU 6,7 / 6,7 / **3,1 min**, ISR Writes 2,6K / 4,1K / 3,0K. **20. 11. = první klidný den po zákazu Meta AI a bez nasazení**: CPU a zápisy v cíli, čtení a přenos stejné jako klidné dny před zákazem (16. 11. 31,1K / 284 MB) → zákaz Meta AI sám čtení pod cíl 25K nedostal. **Projekce okna** (vypadávají dny 22.–28. 10. po ~15–19K čtení, ~155–240 MB, 7–10 min CPU): ISR Reads přes 1 mil. **~23.–24. 11.** (při 32,6K/den 24. 11. 1,00 mil., za 7 dní 28. 11. 1,07 mil. ✗); přenos za 7 dní 9,86 GB při 291 MB/den (99 %), přes 10 GB až při ≥ ~310 MB/den ✗ na hraně; CPU klesá: 28. 11. ~3 h 15–35 min ✓; ISR Writes ~111–117K ✓. **Zrušení Pro 6. 12.**: okno 7. 11.–6. 12. má za 7.–20. 11. už 563K čtení a 5,21 GB → zbylých 16 dní smí mít průměr **≤ ~27K čtení a ≤ ~297 MB/den** (pod 90 %: ≤ ~21K a ≤ ~235 MB) a žádné nasazení; klidný den dnes dává 32,6K / 291 MB → přenos těsně vychází, **čtení ne (chybí ~17 %)**. Sobotní týdenní přestavba 21. 11. podle grafu neproběhla (21. 11. do ~09 UTC 7,9K čtení, bez špičky; v seznamu nasazení neověřeno). Návrh pro majitele beze změny (nic nezměněno): amazonbot, claudebot (sběr pro trénink) a případně meta-webindexer do `AI_ROBOTI_BEZ_DETAILU` – jedním nasazením nejpozději ~25. 11.; jinak počítat s Pro i v prosinci. Usage dnes překrývá výzva Vercelu „Secure Your Account with 2FA“ (neodkliknuta; čísla jdou číst pod ní přes text stránky a SVG). Roboty (Bot Name) číst v pondělí 23. 11. |
| **22. 11. ~08 UTC (plán Pro, kredit 8,20 / 20 $; klouzavých 30 dní 23. 10.–22. 11., Usage → „Last 30 Days“)** | **3 h 44 min / 4 h (93 %)** | **9,43 GB / 10 GB (94 %)** | 120,7K / 200K (60 %) | **ISR Reads 994,7K / 1 mil. (99,5 %)**; volání funkcí 90,4K / 1 mil. (9 %). Na Pro = jen záznam, web nic neohrožuje; **pod limity Hobby s rezervou 10 % NEJSME** (čtení, přenos, CPU). Denní hodnoty z grafů (výška sloupců × součet) 19. / 20. / **21. 11.**: ISR Reads 52,1K / 32,6K / **55,1K**, přenos 484 / 289 / **496 MB**, CPU 6,7 / 3,1 / **3,9 min**, ISR Writes 4,1K / 3,0K / 3,1K. 21. 11. = den nasazení balíku „návrat na free tier“ (2bcbc83, ~09–10 UTC) → špička po smazání cache CDN, cíle ≤ 20K čtení / ≤ 200 MB **nesplněny, ale den není měřítkem**; první klidný den po balíku je 22.–23. 11. (22. 11. do ~08 UTC 6,6K čtení / 55 MB – včera touhle dobou 7,9K). **Roboti za 24 h po balíku** (Observability → Bot Name, 1d): meta-webindexer **325 (z cache 2,8 %)** – před balíkem ~490 / 1,6 %; amazonbot **249 (47,8 %)** – před ~790 / 53 %; meta-externalagent 49 (63,8 %). Oba klesli (−34 % a −68 %), ale okno ještě obsahuje hodiny před nasazením; verdikt, zda pravidlo dodržují, až 24. 11. (3 dny). Nově v seznamu **amzn-searchbot 96 (z cache 0 %)** – vyhledávací robot Amazonu, neomezuje se; sledovat. Dál bingbot 1,2K (76 %), facebookexternalhit 333 (99 %), oai-searchbot 224 (84 %), applebot 159, seznambot 125, perplexitybot 69. **⚠ Ostrá nasazení za 7 dní (stav Ready): 4** – 15. 11. 78cc7ee (robots.txt heritrix), 17. 11. 85d919d (Meta AI bez detailů), 19. 11. 8a9cd4f (egress Supabase – oprava, která nepočkala; 3 další pokusy skončily Error), 21. 11. 2bcbc83 (balík free tier, rozhodnutí majitele). Každé = špička 50–59K čtení následující den. **⚠ Týdenní přestavba v sobotu 28. 11. 03:00 UTC se podle pravidla spustí** (poslední nasazení 21. 11. bude starší 6 dní, `scripts/vercel-ignore.sh`) a stejně 5. 12. → dvě další špičky (~+20K čtení a ~+200 MB každá) přímo v okně pro zrušení Pro; předgenerované detaily platí 30 dní (do ~21. 12.), takže obě jdou vynechat – rozhodnutí majitele, nic nezměněno. **Projekce okna za 7 dní (29. 11.; vypadnou 23.–29. 10. = 110K čtení, 1,24 GB, 55 min CPU, 31K zápisů)**: ISR Reads 1,02 mil. při 20K/den, 1,05 mil. při 25K, 1,09 mil. při 30K ✗ (přes 1 mil. 22.–23. 11. v každém scénáři – na Pro bez následků); přenos 9,5 GB při 200 MB/den, 9,9 při 250, 10,2 při 290 ✗ na hraně; CPU ~3 h 16 min ✓; ISR Writes ~111K ✓. **Zrušení Pro**: okno 7. 11.–6. 12. má za 7.–21. 11. už 618K čtení a 5,68 GB → zbylých 15 dní smí mít průměr ≤ 25,5K čtení a ≤ 288 MB/den (pod 90 %: **≤ 18,8K a ≤ 221 MB**). **Odhad dne, kdy vše vyjde < 90 %: ~8.–9. 12.** při 20K čtení/den (cíl balíku; bez sobotních přestaveb 8. 12., s nimi 9. 12.), **~12. 12.** při 25K/den, až ~20. 12. při 30K/den → 6. 12. (před obnovením Pro 7. 12.) pod 90 % nevyjde ani při splnění cíle, pod 100 % ano (918K při 20K/den). Usage dál překrývá výzva k 2FA (neodkliknuta) |
| **25. 11. ~17–20 UTC (plán Pro, kredit 8,97 / 20 $; klouzavých 30 dní 26. 10.–25. 11., Usage → „Last 30 Days“)** | **3 h 23 min / 4 h (85 %)** – rezerva 37 min | **nepřečteno** (Chrome se odpojoval; adresa podstránky je `…/usage/networking-fast-origin-transfer`, ne `fast-origin-transfer`) | za období Pro 67K (30 dní nepřečteno) | **ISR Reads 998,8K / 1 mil. (99,9 %)** – na Pro bez následků. **Balík free tier funguje:** denní čtení z grafu (výška sloupců, kalibrace 21. 11. = 55K ✓) 22. / 23. / 24. 11.: **~24,6K / ~13,8K / ~16,2K** (cíl ≤ 20K splněn 2 dny po sobě; před balíkem klidný den 33–39K), 25. 11. do ~13 UTC ~11K. CPU 22. / 23. / 24. 11.: ~3,2 / ~2,9 / ~3,0 min (cíl ≤ 5 ✓). Za období Pro (7.–25. 11.): čtení 671,4K, CPU 1 h 37 min, zápisy 67K, volání 26,8K. Žádné nasazení od 21. 11. (build-time 21. 11. 09:11). **Odhad okna 7. 11.–6. 12.** (7.–24. 11. ≈ 659K čtení + 12 dní po ~16K): ~851K (85 %) bez sobotních přestaveb, ~890K (89 %) se dvěma (28. 11., 5. 12., každá ~+20K) → čtení 6. 12. vychází **pod limit i kolem hranice 90 %**; CPU ~2 h 15 min ✓; zápisy ~110K ✓; přenos dnes nezměřen (do 21. 11. 5,68 GB; při ~170–200 MB/den odhad ~8,2–8,6 GB – OVĚŘIT z grafu). Bot Name a počet nasazení za 7 dní dnes nepřečteny (z GitHubu: od 21. 11. žádný push do src/, žádný deployment_status). Odkaz na 30 dní jde otevřít přímo: `?from=<ms>&range=last-30-days` za adresou podstránky |
| **26. 11. ~10 UTC (plán Pro; klouzavých 30 dní 27. 10.–26. 11., podstránky Usage s `?from=…&range=last-30-days`)** | **3 h 20 min / 4 h (83 %)** | **9,40 GB / 10 GB (94 %)** (odchozí 9,35 GB) | 107,0K / 200K (53 %) | **ISR Reads 1 000,6K / 1 mil. (100 %)** – na Pro bez následků, okno je na vrcholu a od ~30. 11. klesá; volání funkcí nepřečtena (25. 11. za období Pro 26,8K, hluboko pod limitem). **Pod limity Hobby s rezervou 10 % zatím NEJSME** (čtení, přenos). Denní hodnoty z grafů (výška sloupců × součet; kalibrace 21. 11. = 55,1K / 499 MB ✓) 22. / 23. / 24. / **25. 11.**: ISR Reads 24,9K / 13,8K / 16,1K / **19,0K** (cíl ≤ 20K ✓ 3 dny po sobě), přenos 227 / 138 / 150 / **192 MB** (cíl ≤ 200 MB ✓ 3 dny), CPU 3,2 / 2,9 / 3,1 / **3,5 min** ✓, ISR Writes 1,9K / 2,4K / 2,0K / **2,5K** ✓. **Roboti za 24 h** (Observability → Bot Name, 1d): meta-webindexer **62 (z cache 85 %)** – před balíkem ~490 / 1,6 %; amazonbot **mimo prvních 10 (< 46)** – před ~790; meta-externalagent 93 (90 %) → **pravidlo dodržují, není co hlásit**. Dál facebookexternalhit 331 (100 %), bingbot 234 (75 %), googleother 171 (52 %), googlebot 150 (62 %), oai-searchbot 122 (93 %), exasearchbot 88, applebot 78, claudebot 46. **Ostrá nasazení za 7 dní (od 19. 11. ~10 UTC): 2** – 19. 11. 8a9cd4f (egress Supabase, oprava, která nepočkala) a 21. 11. 2bcbc83 (balík free tier); od 21. 11. žádné (zdroj: GitHub deployments, v seznamu Vercelu neověřeno). **Projekce okna** (další dny po průměru 23.–25. 11.: 16,3K čtení / 160 MB / 3,2 min): za 7 dní (3. 12.) čtení 944K, přenos 8,78 GB, CPU 2 h 39 min, zápisy 100K – nic neroste přes limit. **Pod 90 % u všech metrik: 5. 12. bez sobotních přestaveb** (čtení 896K; 6. 12. 872K / 8,18 GB). Každá přestavba (28. 11., 5. 12.) přidá podle 21.–22. 11. ~+45K čtení a ~+370 MB (odhad 25. 11. „+20K“ byl nízký) → se dvěma 6. 12. ~960K čtení (96 %) / ~8,9 GB (89 %) a pod 90 % až **~8.–9. 12.**; s vynecháním přestavby 5. 12. vyjde 6. 12. ~917K (92 %). Rozhodnutí o vynechání je na majiteli (prerender platí do ~21. 12.). Chrome se dnes opakovaně odpojoval a `computer wait` se zasekával – číst jen navigate + javascript_tool bez čekání. |
| **27. 11. ~10 UTC (plán Pro, kredit 9,31 / 20 $; klouzavých 30 dní 29. 10.–27. 11., podstránky Usage s `?from=1793260800000&to=1795852800000`)** | **3 h 10 min / 4 h (79 %)** | **9,26 GB / 10 GB (93 %)** (odchozí 9,21 GB) | 103,2K / 200K (52 %) | **ISR Reads 988,3K / 1 mil. (99 %)** – okno začalo klesat (26. 11. 1 000,6K); volání funkcí za období Pro 29,9K (hluboko pod limitem). Na Pro = jen záznam; **pod limity Hobby s rezervou 10 % zatím NEJSME** (čtení, přenos). Denní hodnoty z grafů (výška sloupců × součet, součet sedí na ±0,01 %) 23. / 24. / 25. / **26. 11.**: ISR Reads 13,8K / 16,1K / 19,0K / **16,4K** (cíl ≤ 20K ✓ 4 dny po sobě), přenos 138 / 150 / 192 / **167 MB** ✓, CPU 2,9 / 3,1 / 3,5 / **3,5 min** ✓. **Roboti 1d**: meta-webindexer **32 (z cache 90 %)**, amazonbot **v seznamu vůbec není** (0–1), meta-externalagent 124 (86 %) → pravidlo dodržují. **Ostrá nasazení za 7 dní (Vercel, stav Ready): 1** – 21. 11. 2bcbc83 (balík); všechny commity od té doby jen `*.md`/`scripts/` → Canceled (ignoreCommand) ✓. **Projekce** (průměr 23.–26. 11.: 16,4K / 162 MB/den): za 7 dní (4. 12.) čtení 922K, přenos 8,62 GB, CPU ~2 h 35 min – nic neroste. **Pod 90 % u všech metrik: 5. 12. bez přestaveb** (897K / 8,40 GB), **jen s přestavbou 28. 11.: 7. 12.** (897K / 8,43 GB), **se dvěma (28. 11. + 5. 12.): 8. 12.** (902K – těsně nad, pod 90 % až 9. 12. 886K). 6. 12. vychází 872K / 917K / 962K (87 / 92 / 96 %). Přestavba 28. 11. 03:00 UTC se spustí (poslední nasazení 21. 11. > 6 dní); vynechání je rozhodnutí majitele (prerender platí do ~21. 12.). Chrome se dnes zprvu odpojoval, pak četl spolehlivě (navigate + javascript_tool). |
| **28. 11. ~10 UTC (plán Pro, kredit 9,71 / 20 $; klouzavých 30 dní 29. 10.–27. 11. PST, podstránky Usage s `?from=1793260800000&to=1795852800000`)** | **3 h 12 min / 4 h (80 %)** | **9,62 GB / 10 GB (96 %)** | 105,5K / 200K (53 %) | **ISR Reads 1 036,7K / 1 mil. (104 %) ✗ na Hobby by to byla pauza** – skok z 988K způsobilo **nasazení 27. 11. 10:33 UTC** (462d498: EBUD výnosy skryté – chyba v datech fbf1b3d + WOR2 na homepage e46f497; plánovaná náhrada sobotní přestavby, ta 28. 11. proto neběžela ✓). 27. 11.: **50,0K čtení / ~450 MB / 2,7 min** (špička po smazání cache CDN), 28. 11. do 08 UTC 6,7K. Na Pro = jen záznam; **pod limity Hobby s rezervou 10 % NEJSME** (čtení, přenos). **Roboti 1d**: meta-externalagent 145 (z cache 43 % – po nasazení), meta-webindexer a amazonbot mimo top 10 (< 44) → pravidlo dodržují. **Ostrá nasazení za 7 dní (Ready): 1** – 27. 11. (21. 11. právě vypadlo); ostatní commity Canceled ✓. **Projekce** (klid ~17K / 180 MB/den; vypadávají 29. 10.–8. 11. po 11–56K a 130–590 MB): čtení 1,04–1,05 mil. do 1. 12., pak klesá; přenos pod 9 GB 4. 12. **Pod 90 % u všech metrik: ~8. 12. bez přestavby 5. 12., ~9. 12. s ní** (přestavba 5. 12. se spustí – poslední nasazení 27. 11. > 6 dní); 7. 12. ~900K bez / ~945K s přestavbou (90 / 95 %). Odhad dnů před 8. 11. z výšky sloupců (±3K). |
| **29. 11. ~10 UTC (plán Pro, kredit 10,10 / 20 $; klouzavých 30 dní 30. 10.–28. 11. PST, podstránky Usage s `?from=1793347200000&to=1795939200000`)** | **3 h 9 min / 4 h (79 %)** | **9,79 GB / 10 GB (98 %)** (odchozí 9,74 GB) | 104,1K / 200K (52 %) | **ISR Reads 1 051,9K / 1 mil. (105 %) ✗ na Hobby by to byla pauza** – na Pro bez následků. Denní hodnoty z grafů (výška sloupců × součet; kalibrace 22. 11. = 24,9K ✓, 27. 11. = 50,0K ✓) 26. / 27. / **28. 11.**: ISR Reads 16,4K / 50,0K / **32,3K** (cíl ≤ 20K ✗ – druhý den po nasazení 27. 11. se cache CDN dál plní), přenos 168 / 418 / **286 MB** (cíl ≤ 200 MB ✗), CPU 3,5 / 2,7 / **3,3 min** ✓. **Roboti 1d**: meta-webindexer **34 (z cache 91 %)**, amazonbot mimo top 10 (< 31), meta-externalagent 127 (72 %) → pravidlo dodržují. Nově **seznambot 373 (z cache 65 %)** – nejvíc ze všech robotů (dřív ~27 / 12 h); vyhledávač, neomezovat, jen sledovat (pravděpodobně část čtení 28. 11.). **Ostrá nasazení za 7 dní (Vercel, Ready): 1** – 27. 11. 462d498 (EBUD); přestavba 28. 11. neběžela ✓. **Projekce** (vypadávají 30. 10.–8. 11. po 11–56K / 110–580 MB; další dny klid 17–20K / 180–200 MB): čtení vrchol ~1,06 mil. 30. 11., 3. 12. ~1,0 mil., 7. 12. ~910–935K (91–93 %), **pod 90 % ~8. 12. bez přestavby 5. 12., ~9. 12. s ní** (+~45K); přenos pod 9 GB 6. 12. bez / 8. 12. s přestavbou; CPU a zápisy daleko pod limitem. Pod 100 % (= bez pauzy) čtení vychází od ~4. 12. |
| 30. 11. | nepřečteno | nepřečteno | nepřečteno | **Usage dnes nepřečteno**: rozšíření Claude v Chromu nebylo připojené (2 pokusy). Z GitHub deployments: **ostrá nasazení za 7 dní: 1** – 27. 11. 462d498 (EBUD), od té doby jen `*.md`/`scripts/` ✓. Platí projekce z 29. 11.: vrchol čtení ~1,06 mil. kolem 30. 11., pod 90 % u všech metrik ~8. 12. bez přestavby 5. 12. / ~9. 12. s ní. Roboti Meta/Amazon naposledy (29. 11.) pravidlo dodržovali. Doplnit 1. 12. |
| 1. 12. | nepřečteno | nepřečteno | nepřečteno | **Usage dnes nepřečteno** (druhý den po sobě): rozšíření Claude v Chromu není připojené (žádný připojený prohlížeč). Z GitHub deployments: **ostrá nasazení za 7 dní: 1** – 27. 11. 462d498 (EBUD); od té doby v main žádná změna `src/` ✓. Platí projekce z 29. 11.: čtení po vrcholu ~1,06 mil. (30. 11.) klesá, pod 100 % od ~4. 12., **pod 90 % u všech metrik ~8. 12. bez přestavby 5. 12. / ~9. 12. s ní** → zrušit Pro nejdřív 8.–9. 12. (Pro trvá do 7. 12.). Roboti Meta/Amazon naposledy (29. 11.) pravidlo dodržovali. Doplnit, až bude Chrome připojen. |
| 2. 12. | nepřečteno | nepřečteno | nepřečteno | **Usage dnes nepřečteno** (třetí den po sobě): rozšíření Claude v Chromu není připojené (žádný připojený prohlížeč), Vercel MCP neodpověděl. Z GitHub deployments: **ostrá nasazení za 7 dní: 1** – 27. 11. 462d498 (EBUD) ✓. Platí projekce z 29. 11.: pod 90 % u všech metrik ~8. 12. bez přestavby 5. 12. / ~9. 12. s ní. **Pro končí 7. 12. – před zrušením je nutné usage přečíst; bez čerstvých čísel verdikt nedávat.** Roboti Meta/Amazon naposledy ověřeni 29. 11. |
| **3. 12. (plán Pro, kredit 11,51 / 20 $; klouzavých 30 dní 3. 11.–3. 12., metriky → „Last 30 Days“)** | 2 h 46 min / 4 h (69 %) ✓ | **9,77 GB / 10 GB (98 %) ✗** | 96,4K / 200K (48 %) ✓ | **ISR Reads 1 058 572 / 1 mil. (106 %) ✗**; volání funkcí 62,4K (6 %) ✓. Na Pro = jen záznam. Denní hodnoty z grafů (výška sloupců × součet, sedí na ±0,01 %) 30. 11. / 1. 12. / **2. 12.**: čtení 20,1K / 27,4K / **24,4K** (cíl ≤ 20K ✗), přenos 193 / 248 / **259 MB** (cíl ≤ 200 MB ✗), CPU 3,6 / 3,3 / 4,1 min ✓ – bez nasazení od 27. 11., přesto nad cílem (23.–26. 11. bylo 14–19K); příčinu neprověřeno (kandidáti: seznambot, růst Googlu). **Roboti (1d)**: meta-webindexer **6 (100 %)**, amazonbot **15 (93 %)** – pravidlo dodržují ✓; meta-externalagent 96 (82 %), amzn-searchbot 26 (19 %), facebookexternalhit 322 (100 %), bingbot 188, oai-searchbot 175, exasearchbot 163, seznambot 73. Ostrá nasazení za 7 dní: **1** (27. 11. 462d498) ✓. **⚠ Projekce okna**: 7. 12. čtení ~988K (99 %) / přenos 9,2 GB bez přestavby 5. 12., s ní ~1,03 mil. ✗ / 9,6 GB; pod 90 % u všeho **~12.–13. 12. bez sobotní přestavby 5. 12., ~16.–17. 12. s ní** (při 24K čtení a 240 MB/den; při 20K/200 MB ~13. 12. s přestavbou). **Zrušit Pro 7. 12. NEVYCHÁZÍ** – okno by bylo nad limitem čtení Hobby → riziko pozastavení. Pro tedy obnovit / nerušit do ~13. 12.; přestavbu 5. 12. jde vynechat (prerender z 27. 11. platí do ~27. 12.) – rozhodnutí majitele, nic nezměněno |
| **4. 12. (plán Pro, kredit 12,25 / 20 $; klouzavých 30 dní 4. 11. 1:00–4. 12. 1:00, metriky → „Last 30 Days“)** | 2 h 37 min / 4 h (65 %) ✓ | **9,53 GB / 10 GB (95 %) ✗** | 95,2K / 200K (48 %) ✓ | **ISR Reads 1 031 886 / 1 mil. (103 %) ✗**; volání funkcí ~62K (6 %, z 3. 12.) ✓. Na Pro = jen záznam. Denní hodnoty z výšek sloupců × součet za 3. 12.: čtení **24,1K** (cíl ≤ 20K ✗), přenos **235 MB** (cíl ≤ 200 MB ✗), CPU 3,4 min ✓, zápisy 2,9K ✓. **Roboti (1d)**: meta-webindexer 48 (80 % z cache), amazonbot 28 (93 %) – pravidlo dodržují ✓; meta-externalagent 125 (63 %), amzn-searchbot 16 (0 %), facebookexternalhit 319, **bingbot 1K (68 %) – 5× víc než včera (188)**, seznambot 212 (34 %), oai-searchbot 175 (vyhledávače se neomezují). **⚠ Ostrá nasazení za 7 dní: 2** – 27. 11. 462d498 a **3. 12. 10:47 UTC e76b612 (Ready, 6 min)**: commit měnil jen `scripts/` + `*.md`, ale `scripts/vercel-ignore.sh` staví vždy, když je produkce starší 6 dní (27. 11. 10:39 → 3. 12. 10:47 = 6 d 8 min) → denní kontrola tím fakticky spustila týdenní přestavbu o 2 dny dřív. Sobotní přestavba 5. 12. se proto přeskočí (produkce < 6 dní) – žádné další nasazení navíc; prerender platí do ~2. 1. 2027. Čtení 3. 12. po nasazení zatím bez skoku (24,1K). **Projekce (24K čtení a 240 MB/den, bez dalšího nasazení)**: 7. 12. čtení ~976K (98 %) ✗ / přenos ~9,1 GB (91 %); **pod 90 % u všeho ~12. 12.** (přenos už ~8. 12.). **Zrušit Pro 7. 12. NEVYCHÁZÍ** – po zrušení by okno bylo nad 90 % (čtení ~98 %) → riziko pozastavení; nejdřív ~12.–13. 12. (rozhodnutí majitele, nic nezměněno) |
| **5. 12. ~11 UTC (plán Pro, kredit 13,17 / 20 $; klouzavých 30 dní 5. 11.–5. 12., podstránky Usage s `?from=1793865600000&to=1796457600000`)** | 2 h 31 min / 4 h (63 %) ✓ | **9,50 GB / 10 GB (95 %) ✗** (odchozí 9,46 GB) | 94,3K / 200K (47 %) ✓ | **ISR Reads 1 028 249 / 1 mil. (103 %) ✗** – na Pro jen záznam. Ranní běh (09:49) usage nepřečetl (Chrome nepřipojen), v 11 UTC už ano. Denní hodnoty z grafů (výška sloupců × součet; kalibrace 3. 12. = 24,1K / 235 MB ✓) 2. / 3. / **4. 12.**: čtení 24,4K / 24,1K / **31,2K** (den nasazení PR #77 13:16 UTC – špička po smazání cache CDN; 5. 12. čekat podobně), přenos 257 / 234 / **290 MB**. **Ostrá nasazení za 7 dní: 2** (3. 12. e76b612 pravidlo 6 dní, 4. 12. ee16fc9 PR #77); sobotní přestavba 5. 12. se přeskočí (produkce < 6 dní). Roboti dnes nečteni (naposledy 4. 12. pravidlo dodržovali). **Projekce** (klid ~24K / 240 MB/den, 5. 12. ~30K): 7. 12. čtení ~1,0 mil. (100 %) ✗ / přenos ~9,3 GB; **pod 90 % u všech metrik ~13.–14. 12.** → **zrušit Pro 7. 12. NEVYCHÁZÍ** (rozhodnutí majitele; Pro se 7. 12. obnoví, zrušit nejdřív ~14. 12.) |
| **6. 12. ~10 UTC (plán Pro, kredit 13,24 / 20 $; klouzavých 30 dní 6. 11.–6. 12., podstránky Usage s `?from=1793952000000&to=1796544000000`)** | 2 h 24 min / 4 h (60 %) ✓ | **9,44 GB / 10 GB (94 %) ✗** (odchozí 9,4 GB) | 91,6K / 200K (46 %) ✓ | **ISR Reads 1 022 716 / 1 mil. (102 %) ✗** – na Pro jen záznam; volání funkcí za období Pro 46,5K (5 %) ✓. **Pod limity Hobby s rezervou 10 % NEJSME** (čtení, přenos). Denní hodnoty z grafů (výška sloupců × součet; kalibrace 22. 11. = 24,9K, 27. 11. = 50,0K, 3. 12. = 24,2K ✓) 3. / 4. / **5. 12.**: čtení 24,2K / 31,3K / **38,9K** (cíl ≤ 20K ✗ – 2. den po nasazení PR #77 4. 12., cache CDN se dál plní; 6. 12. do ~10 UTC 6,1K), přenos ~235 / ~290 / **~335 MB** (cíl ≤ 200 MB ✗), CPU ~3,5 / ~3,6 min ✓, zápisy 5. 12. ~1,3K ✓. **Roboti (1d)**: meta-webindexer **61 (z cache 87 %)**, amazonbot mimo top 10 (< 34) → pravidlo dodržují ✓; meta-externalagent 124 (77 %), facebookexternalhit 325 (99,7 %), seznambot 246 (50 %), **perplexitybot 204 (54 %) – nově v top 10** (AI vyhledávání, neomezovat), bingbot 187, oai-searchbot 130. **Ostrá nasazení za 7 dní (Vercel, Ready): 2** – 3. 12. e76b612 (pravidlo 6 dní v `vercel-ignore.sh`) a 4. 12. ee16fc9 (PR #77 žebříčky); 5. 12. jen `*.md`/`scripts/`, sobotní přestavba 5. 12. přeskočena ✓. **Projekce** (vypadávají 7.–19. 11. po 30–59K / 270–580 MB): čtení 7. 12. ~1,01 mil. (101 %), 9. 12. ~970K, **pod 90 % ~14. 12. při 24K/den, ~18. 12. při 28K/den**; přenos pod 9 GB ~12. 12. Pozor: **přestavba v sobotu 12. 12.** se spustí (produkce 4. 12. bude > 6 dní) → +~20–40K čtení, posune den o 1–2 dny (~16.–20. 12.); prerender z 4. 12. platí do ~3. 1. 2027, přestavbu 12. 12. jde vynechat (rozhodnutí majitele). **Zrušit Pro 7. 12. NEVYCHÁZÍ** (Pro se 7. 12. obnoví); nejdřív ~14.–18. 12. |
| 7.–9. 12. | nepřečteno | nepřečteno | nepřečteno | **Usage nepřečteno**: 7. a 8. 12. denní kontrola neproběhla, 9. 12. rozšíření Claude v Chromu nepřipojené (2 pokusy). Ostrá nasazení za 7 dní (GitHub deployments): **1** (4. 12. ee16fc9) → 9. 12. ~17:45 UTC nasazena oprava dat a0e211a (SELD/XZMD/1VBT) **místo sobotní přestavby 12. 12.** (ta se přeskočí – produkce < 6 dní), poslední známá rezerva (6. 12.) CPU 96 min a ISR zápisů ~108K ≫ 15 min / 15K. Pro se 7. 12. obnovil podle verdiktu 3.–6. 12. (zrušení nevycházelo; nejdřív ~14.–18. 12.) – **čísla 30 dní je nutné přečíst, než majitel Pro zruší** |
| **9. 12. ~18 UTC (plán Pro; klouzavých 30 dní 9. 11.–9. 12. 0:00, podstránky Usage s `?from=1794211200000&to=1796803200000`; Chrome připojen až večer)** | 2 h 10 min / 4 h (54 %) ✓ | 8,88 GB / 10 GB (89 %) – těsně pod 90 %, bez rezervy 10 % (odchozí 8,84 GB) | 80,3K / 200K (40 %) ✓ | **ISR Reads 966 638 / 1 mil. (97 %) ✗** – na Pro jen záznam; volání funkcí 53,2K (5 %) ✓. **Pod limity Hobby s rezervou 10 % NEJSME** (čtení, přenos). Denní čtení z grafu (odhad z výšky sloupců) 5.–8. 12.: ~39K / ~28K / ~25K / ~18K – klid po nasazení 4. 12. se vrací k cíli. **Roboti (1d)**: meta-webindexer 69 (z cache 81 %), meta-externalagent 80 (84 %), amazonbot mimo top 10 → pravidlo dodržují ✓; bingbot 396 (83 %), facebookexternalhit 326, seznambot 140, oai-searchbot 133, perplexitybot 73, applebot 50. **Ostrá nasazení za 7 dní (Vercel, Ready): 3** – 3. 12. e76b612 (pravidlo 6 dní), 4. 12. ee16fc9 (PR #77) a **9. 12. ~17:50 UTC 3f3766a** (obsahuje opravu dat a0e211a SELD/XZMD/1VBT – oprava dat, která nepočká; sobotní přestavba 12. 12. se tím přeskočí). Nasazení 9. 12. smaže cache CDN → 9.–11. 12. čekat ~30–40K čtení/den. **Projekce** (přibývá ~25–35K/den, vypadávají 10.–18. 11. po 30–60K): čtení ~970–980K do 10. 12., pak klesá; **pod 90 % ~17. 12., s rezervou ~18. 12.** Přenos pod 9 GB už teď. **Zrušit Pro dnes NE** (čtení 97 % + dozvuk nasazení by na Hobby hrozil pauzou); nejdřív ~17.–18. 12. po novém přečtení |
| 9. 12. ~19 UTC – **verdikt k připomínce „zrušení Pro“ (úloha z 8. 12., opakovaný běh)** | 2 h 10 min / 4 h (54 %) ✓ | 8,88 GB / 10 GB (89 %) | 80,3K / 200K (40 %) ✓ | **„Ne, dnes ještě ne.“** Čísla z řádku 9. 12. ~18 UTC (přečteno přes Chrome ~1 h předtím, všech 5 metrik): **ISR Reads 966 638 / 1 mil. (97 %) ✗**, přenos 89 %, volání funkcí 53,2K (5 %). Nasazení opravy dat 9. 12. ~17:50 UTC smazalo cache CDN → 9.–11. 12. ~30–40K čtení/den, okno do ~10. 12. kolem 970–980K; na Hobby by výkyv znamenal pozastavení webu. Pod 90 % u všeho ~17. 12., s rezervou ~18. 12. → Pro zrušit nejdřív 17.–18. 12. po novém přečtení. Web 200 ✓. Ostrá nasazení od 21. 11.: přestavba 28. 11. → 27. 11. 462d498, 3. 12. e76b612, 4. 12. ee16fc9, 9. 12. 3f3766a. Commit jen lokálně – do main nepushováno (viz Dočasný stav: push by nasadil cizí commity webu). |
| **10. 12. ~dopoledne (plán Pro, nový cyklus 7. 12.–7. 1.; klouzavých 30 dní 10. 11.–10. 12. 1:00, metriky → „Last 30 Days“)** | 2 h 9 min / 4 h (54 %) ✓ | 8,91 GB / 10 GB (89 %) ✓ těsně | 81,4K / 200K (41 %) ✓ | **ISR Reads 964 480 / 1 mil. (96 %) ✗**. Včera 9. 12.: 32 912 čtení / ~335 MB (2 nasazení opravy dat večer → cache CDN smazána); 8. 12. klidný den ~18K / ~165 MB = poprvé pod cílem. Roboti (1 den): meta-externalagent 97 pož. (63 % z cache), meta-webindexer a amazonbot v přehledu vůbec nejsou → pravidlo dodržují. **Ostrá nasazení za 7 dní: 3 (+ 3. 12. na hraně)** – 4. 12. ee16fc9 (PR #77), 9. 12. 3f3766a (nese opravu dat a0e211a) a 9. 12. c7388f8 (oprava dat SELD); obě 9. 12. = výjimka „chyba v datech“. f312590 9. 12. zrušen z dashboardu. Projekce: z okna odcházejí dny 10.–16. 11. (~35–40K čtení), přibývá ~20–25K/den → čtení < 90 % ~15.–16. 12.; nasazení balíku 12. 12. (+~20–40K) posune na ~16.–18. 12. Verdikt: **Pro zatím nerušit**, znovu přečíst ~16. 12. Commit jen lokálně (do main nepushovat do 12. 12. – rozhodnutí majitele 10. 12.). |
| **11. 12. ~dopoledne (plán Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 11. 11.–11. 12., „Last 30 Days“; Chrome připojen)** | 2 h 7 min / 4 h (53 %) ✓; dnes ~3–5 min/den | 8,75 GB / 10 GB (87,5 %) ✓ těsně; přenos 11. 12. ~170 MB (odhad z grafu), 10. 12. ~170 MB | 80,8K / 200K (40 %) ✓ | **ISR Reads 946,7K / 1 mil. (94,7 %) ✗ POPLACH** (10. 12. 964,5K). Denně 7.–11. 12.: 17K / 18K / 33K / 19K / ~8K (dnešek částečně). Odhad pod 90 % (900K): **~15.–16. 12.** při ~22K/den, ~17.–18. 12. při ~26K/den. Roboti 24 h: meta-webindexer 54 (86,5 % z cache), meta-externalagent 114 (70,6 %), amazonbot 20 (75 %); před balíkem 490 / 790 → pravidlo se dodržuje. **Nasazení 7 dní: 3 produkční** (4. 12. ee16fc9 PR #77; 9. 12. c7388f8 oprava dividend a 3f3766a merge) → cache CDN 2× 9. 12. Pro se obnovil 7. 12. ($20 za cyklus). **Zrušit Pro nejdřív ~15.–18. 12.**, teď ne |
| **12. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 12. 11.–12. 12., „Last 30 Days“; Chrome připojen)** | 2 h 3 min / 4 h (51 %) ✓ | **8,69 GB / 10 GB (87 %)** – pod 90 %, ale 30denní průměr ~290 MB/den nad cílem 200 MB (9. 12. ~340, 10. 12. ~175, 11. 12. ~330 MB) ✗ | 77 983 / 200 000 (39 %) ✓ | **ISR Reads 940 094 / 1 mil. (94 %) ✗ POPLACH** (11. 12. 946,7K). Denně 7.–11. 12.: 17K / 18K / 33K / 19K / 28K, 12. 12. ~13K (částečně; cíl ≤ 20K ✗). Volání funkcí 30 dní ~54,5K (5 %) ✓. **Roboti (24 h)**: amazonbot 9 požadavků (78 % z cache; před balíkem ~790) ✓, meta-webindexer 0 ✓, meta-externalagent 143 (78 %) – pravidlo dodržuje. **Ostrá nasazení za 7 dní: 4** – 9. 12. c7388f8 a 3f3766a (oprava dat), 11. 12. eb42c33 (commit jen `scripts/` + `*.md`, přesto produkční build → ověřit proč u `vercel-ignore.sh`), 12. 12. 2c126a3 (sobotní balík, merge se změnami `src`) – cache CDN smazána, čekat vyšší čtení 12.–14. 12. **Projekce**: z okna odcházejí 12.–15. 11. (~138K za 4 dny), přibývá ~20K/den → čtení pod 90 % ~16. 12. (balík posune o 1–2 dny); přenos pod 9 GB také. Pauza v příštích 7 dnech se nečeká, ale 94 % = poplach. **Zrušit Pro: NE** (rozhodnutí majitele, nic nezměněno). Odhad dne „vše < 90 %“: **~16.–17. 12.** |
| **13. 12. ~12 UTC (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 13. 11.–13. 12., „Last 30 Days“; Chrome připojen)** | 2 h 0 min 51 s / 4 h (50 %) ✓ | 8,56 GB / 10 GB (86 %) ✓ | 74 947 / 200 000 (37 %) ✓ | **ISR Reads 927 274 / 1 mil. (93 %) ✗ POPLACH** (12. 12. 940K) – klesá ~13K/den, **pod 90 % ~16.–17. 12.**; nasazení 12. 12. (balík) cache CDN smazalo. Zrušit Pro: NE, nejdřív ~17. 12. (rozhodnutí majitele). **Nálezy dne**: (1) poplach „SEO obsah kolo 6b“ = délka titulku/popisku nových stránek /dane-z-etf, /dip, /cisty-plat → kosmetika, ne chyba dat → třída přesunuta mezi varování; (2) zlaté případy 8× SELHALO (osobni-05, naklady-18/19/47 × 2 prohlížeče): osobni-05 = nezalomitelná mezera před % (balík 12. 12.) v regexu testu; naklady-* = produkce 12.–13. 12. ukazuje „kurz ČNB se nepodařilo načíst“ (ISR stránka vygenerovaná při výpadku ČNB, poctivé „—“, samo se obnoví do 24 h) a test při nedostupném kurzu nehlásil varování → opraveno v testech (kurzPozn, regexy s \s). Web čísla nemá špatně. |
| **15. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 15. 11.–15. 12., „Last 30 Days“; Chrome připojen)** | 1 h 59 min / 4 h (50 %) ✓; ~4 min/den | **8,49 GB / 10 GB (85 %)** ✓ (přenos ~280 MB/den, cíl 200 MB ✗) | 73 645 / 200 000 (37 %) ✓ | **ISR Reads 919 719 / 1 mil. (92 %) ✗ POPLACH** (13. 12. 927K). Denně: 13. 12. ~36K, 14. 12. ~25K, 15. 12. ~8,5K (částečně; cíl ≤ 20K ✗). Volání funkcí neměřeno (naposledy 5 %). **Roboti (24 h)**: meta-webindexer 32 (83,9 % z cache), amazonbot 12 (91,7 %) → pravidlo dodržují ✓ (před balíkem ~490 / ~790). **Ostrá nasazení za 7 dní: 4** – 9. 12. c7388f8 a 3f3766a, 11. 12. eb42c33 (commit `scripts/` + `*.md`, přesto produkční build → znovu ověřit `vercel-ignore.sh`), 12. 12. 2c126a3 (sobotní balík). **Projekce**: z okna odcházejí 15.–21. 11. (~290K), přibývá ~22–30K/den → čtení pod 900K (90 %) **~18.–20. 12.** (při ~22K/den dřív, při ~28K/den ~20. 12.); přenos pod 9 GB už teď. **Zrušit Pro: NE** (na Hobby by 92 % = riziko pauzy); nejdřív ~18.–20. 12. po novém přečtení. |
| **15. 12. ~11 UTC (druhé čtení, Pro; klouzavých 30 dní 15. 11.–15. 12.)** | nepřečteno (Chrome se odpojil) | nepřečteno | nepřečteno | **ISR Reads 940 809 / 1 mil. (94 %) ✗ POPLACH**; Pro zrušit NE. Poslední nasazení 12. 12. |
| **16. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 16. 11.–16. 12., „Last 30 Days“; Chrome připojen)** | 1 h 57 min / 4 h (49 %) ✓; ~4 min/den | **8,65 GB / 10 GB (86 %)** ✓ těsně; přenos 15. 12. ~420 MB (odhad z grafu), cíl 200 MB ✗ | 71 015 / 200 000 (36 %) ✓ | **ISR Reads 940 856 / 1 mil. (94 %) ✗ POPLACH** (15. 12. 919,7K). Denně: 15. 12. ~49K (cíl ≤ 20K ✗; čistý den 33–39K), 16. 12. ~7K (částečně). Volání funkcí 30 dní ~57,1K (6 %) ✓. **Roboti (24 h)**: meta-webindexer 48 (85 % z cache), meta-externalagent 106 (88 %) – pravidlo dodržuje; amazonbot nepřečteno (na 2. stránce tabulky). **Ostrá nasazení za 7 dní: 4** (9. 12. c7388f8 a 3f3766a, 11. 12. eb42c33, 12. 12. 2c126a3) – cache CDN smazána 4×. **Projekce**: z okna odcházejí 16.–22. 11. (~290K), přibývá ~25K/den → pod 900K (90 %) **~19.–20. 12.** Pro se obnovil 7. 12. ($20). **Zrušit Pro: NE** (rozhodnutí majitele). |
| **17. 12. ~09:30 UTC (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 17. 11.–17. 12., „Last 30 Days“; Chrome připojen)** | 1 h 55 min / 4 h (48 %) ✓; ~4 min/den | **8,82 GB / 10 GB (88 %)** ✗ těsně pod 90 %; ~270 MB/den, cíl 200 MB ✗ | 70 922 / 200 000 (35 %) ✓ | **ISR Reads 961 624 / 1 mil. (96 %) ✗ POPLACH** (16. 12. 940,9K). Denně: 15. 12. ~49K, **16. 12. ~55K** (den s opravou dat a dvěma nasazeními; cíl ≤ 20K ✗), 17. 12. ~8K (částečně). Volání funkcí: cyklus 18,8K (30 dní nezměřeno, hluboko pod 1 mil.). **Roboti (24 h, od dnes ráno)**: meta-webindexer 1 (100 % z cache) ✓, amazonbot 1 (100 %) ✓ → balík drží; **meta-externalagent 124 (56 % z cache; 16. 12. 106 / 88 %) – sledovat**, je v top tabulce. **Ostrá nasazení za 7 dní (10.–17. 12.): 3 Ready** (11. 12. eb42c33, 12. 12. 2c126a3, 16. 12. 103fe22) + 1 neúspěšné (16. 12. df51ba9 Error). **Projekce ISR Reads**: z okna odcházejí 17.–23. 11. (32K, 59K, 52K, 33K, 55K, 24K, 14K); při ~20K/den klesne pod 900K (90 %) **~22. 12.**; při ~35K/den (dnešní tempo) zůstává 950–1000K i na konci roku → na Hobby by hrozila pauza. **Zrušit Pro: NE** (rozhodnutí majitele). Odhad dne „vše < 90 %“: **~22. 12. při ≤ 20K/den, jinak později**. Doporučení: nenasazovat do ~22. 12. bez nutnosti; ověřit, proč 16. 12. čtení ~55K. |
| **20. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 20. 11.–20. 12., „Last 30 Days“; Chrome připojen)** | 1 h 48 min / 4 h (45 %) ✓ | **8,47 GB / 10 GB (85 %)** ✓ těsně; projekce ~9,2 GB (92 %) za 7 dní ✗ (přibývá ~100 MB/den netto); přenos ~290 MB/den, cíl 200 MB ✗ | 66 952 / 200 000 (33 %) ✓ | **ISR Reads 926 500 / 1 mil. (92,7 %) ✗ POPLACH**. Denně: 16.–19. 12. ~50–56K (z grafu), 20. 12. ~7K (částečně; cíl ≤ 20K ✗). Projekce: z okna odcházejí 20.–26. 11. (~170K), při ~30K/den → ~965K za 7 dní (≥ 90 %). Fluid CPU ✓. **Roboti (24 h)**: meta-webindexer 24 (87 % z cache) ✓ (před balíkem ~490); meta-externalagent 93 (85 %), facebookexternalhit 324 (100 %); amazonbot v prvních 10 nebyl – nepřečteno (tabulka má 3 stránky). **Ostrá nasazení za 7 dní (13.–20. 12.): 1 Ready** (16. 12. 103fe22) + 1 Error (16. 12. df51ba9). **Zrušit Pro: NE** (ISR Reads 92,7 %; na Hobby by hrozila pauza). Odhad dne „vše < 90 %“: **až ~polovina ledna 2027** při tempu ~25–30K/den; dřív jen při ≤ 22K/den. Doporučení: neodkládat nasazení zbytečně, ověřit, proč ISR čtení 16. 12. ~55K. |
| **22. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 22. 11.–22. 12., „Last 30 Days“; Chrome připojen)** | 1 h 49 min / 4 h (45 %) ✓ | **8,33 GB / 10 GB (83 %)** ✓ těsně (odchozí 8,28 GB + příchozí 0,05 GB); 21. 12. ~355 MB, cíl 200 MB ✗; projekce ~8,9 GB (89 %) za 7 dní | 66 529 / 200 000 (33 %) ✓ | **ISR Reads 908 678 / 1 mil. (91 %) ✗ nad 90 %** – projekce ~950K (95 %) za 7 dní (vypadne 22.–28. 11. ~167K, přibývá ~30K/den). Denně z grafu: 16. 12. ~56K, 17. 12. ~53K, 21. 12. ~35K, 22. 12. ~10K (dopočítávání). Roboti 24 h: meta-externalagent 134 (70 % z cache), meta-webindexer 33 (44 %), amazonbot v žebříčku nenalezen (≤ 3 req). Nasazení 7 dní: 3 Ready produkční (16. 12.; 21. 12. ×2: bad5bd0 merge ev-zeme, f119659 dividendy iShares), 1 Error (16. 12.). Zrušit Pro: NE. |
| **23. 12. ~dopoledne (plán Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 22. 11.–22. 12., „Last 30 Days“ / podstránky s `?from=1795392000000&to=1797984000000`; Chrome připojen)** | 1 h 49 min / 4 h (46 %) ✓ | 8,42 GB / 10 GB (84 %) ✓, ale projekce ~9,2 GB (92 %) za 7 dní při ~300 MB/den (cíl 200 MB ✗; 22. 12. ~400 MB) | 67 191 / 200 000 (34 %) ✓ | **ISR Reads 925 810 / 1 mil. (93 %) ✗ POPLACH** (nad 90 %). Denně z grafu: 16. 12. ~55K, 17. 12. ~53K, 18. 12. ~28K, 19. 12. ~39K, 20. 12. ~27K, 21. 12. ~35K, **22. 12. ~46K** (cíl ≤ 20K ✗; špička po nasazení `fbd8b89` na main ~21 h před kontrolou). Pod 90 % (900K) se okno dostane až při průměru ≤ ~20K/den, tj. nejdřív začátkem ledna; při 40K/den přejde 1 mil. kolem 30. 12. **Roboti (24 h)**: seznambot 840 (7 % z cache), bingbot 747 (67 %), google-inspectiontool 346 (92 %), meta-webindexer 56 (87 %); amazonbot a meta-externalagent mezi top 10 nejsou (≤ 45) → pravidlo robotů dodržují. **Nasazení za 7 dní**: 4× Ready produkce (16. 12.; 21. 12. ×2; 22. 12. `fbd8b89`), 1× Error (16. 12.). **Zrušit Pro: NE** – ISR Reads 93 % a denní čtení 40K; zrušení by při 1 mil. limitu znamenalo pozastavení webu. Odhad dne zrušení: nejdřív ~5. 1. 2027 při ≤ 20K/den, bez nasazení. Záznam: 23. 12. ráno, bez nasazení dnes. |
| **23. 12. ~11 UTC (druhé čtení, Pro; klouzavých 30 dní 23. 11.–23. 12.)** | 1 h 49 min / 4 h (45 %) ✓ | nepřečteno | nepřečteno | **ISR Reads 954 441 / 1 mil. (95 %) ✗ POPLACH** (22. 12. 925,8K; skok = nasazení 22. 12.). Pro nerušit; nasazení webu do ~5. 1. jen oprava dat. |
| **24. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 24. 11.–24. 12., „Last 30 Days“; Chrome připojen, výzva 2FA neodklikávána)** | 1 h 50 min / 4 h (46 %) ✓ | **8,76 GB / 10 GB (88 %)** ✗ těsně; ~300–480 MB/den, cíl 200 MB ✗ | 67 699 / 200 000 (34 %) ✓ | **ISR Reads 968 336 / 1 mil. (96,8 %) ✗ POPLACH**. Denně z grafu: 17. 12. ~53K, 18. ~28K, 19. ~39K, 20. ~27K, 21. ~35K, 22. ~46K, 23. ~57K (cíl ≤ 20K ✗), 24. ~7K (částečně). Projekce: z okna odcházejí 24.–30. 11. (~180K), přibývá ~285K za 7 dní → **přes 1 mil. kolem 28.–30. 12.** → na Hobby by hrozila pauza. Roboti (24 h): meta-externalagent 146 (74 % z cache), facebookexternalhit 318 (100 %); amazonbot a meta-webindexer v top 9 nejsou (nepřečteno). **Nasazení za 7 dní (17.–24. 12.): 3 Ready produkční** (21. 12. bad5bd0 + f119659; 22. 12. fbd8b89) – víc než 1 → zdroj: opravy dat/dividend v týdnu. Zrušit Pro: NE (rozhodnutí majitele). Odhad dne „vše < 90 %“: **nejdřív ~polovina ledna 2027**, jen bez nasazení a při ≤ 20K/den. Doporučení: nenasazovat do ~5. 1. kromě opravy dat; majitel rozhodne o případném Disallow pro meta-externalagent a o ponechání Pro. |
| **26. 12. ~10:30 UTC (Pro; klouzavých 30 dní 26. 11.–26. 12.)** | nepřečteno | nepřečteno | nepřečteno | **ISR Reads 1 008 217 / 1 mil. (100,8 %) ✗ POPLACH** – na Pro bez následků, na Hobby by to byla pauza. Zrušit Pro: NE. Poslední nasazení 22. 12.; sobotní přestavba 26. 12. jen poslala hook, build přeskočen (< 6 dní). |
| **29. 12. ~11 UTC (Pro; klouzavých 30 dní 29. 11.–29. 12.)** | 1 h 53 min / 4 h (47 %) ✓ | nepřečteno | nepřečteno | **ISR Reads 1 031 583 / 1 mil. (103 %) ✗ POPLACH** – na Pro bez následků, na Hobby pauza. Zrušit Pro: NE. Poslední nasazení 29. 12. 08:40 UTC (e6b1f04, oprava dat). |
| **30. 12. ~20 UTC (Pro)** | nepřečteno | nepřečteno | nepřečteno | **Usage nepřečteno** – Chrome se při načítání Usage odpojil (3 pokusy). Poslední známé: ISR Reads 103 % (29. 12.), Pro nerušit. Žádné nasazení od 29. 12. 08:40 UTC (e6b1f04). |
| **31. 12. ~11 UTC (Pro)** | nepřečteno | nepřečteno | nepřečteno | **Usage nepřečteno** – Chrome nepřipojen. Poslední známé: ISR Reads 103 % (29. 12.), Pro nerušit. Nasazení 31. 12. a15b3f9 (oprava dat, 10 dividend) smaže cache CDN → čekat vyšší čtení. |
| **1. 1. 2027 ~11 UTC (Pro)** | nepřečteno | nepřečteno | nepřečteno | **Doplněno později 1. 1.: ISR Reads 30 dní (2. 12.–1. 1.) 1 060 548 / 1 mil. (106 %) ✗ POPLACH** – na Pro bez následků, na Hobby by to byla pauza; cyklus Pro od 7. 12.: CPU ~1 h, ISR zápisy 62,1K, přenos 8 GB, volání 46,2K; kredit 10,04 / 20 $. Pro nerušit. Ostrá nasazení za 7 dní: 29. 12. e6b1f04 a 31. 12. a15b3f9 (obě oprava dat). Žádné nové nasazení 1. 1. |

## Dočasný stav (aktualizovat)

- 1. 1. 2027 ~11 UTC (denní kontrola, pátek, Nový rok): web 200, build 31. 12. 10:49 (a15b3f9 nasazen), scraper 1. 1. zelený. Kontrola dat 31. 12. 21:28 UTC: 3 poplachy, všechny známé (BGCROEX03189 TER 6,5 % – produkce dál ukazuje 6,50 %, fond 0 mil. €, čeká na rozhodnutí; EWGC šum řady; XTB tabulka poplatků z 30. 12. – ceník neprojit). Sitemap kosmetika už nehlásí. Ověřeno na produkci: detail iShares S&P 500 Dist (IE0031442068) bez výnosu „—“ ✓. Nic nenasazeno. Google e-mail odeslán. Usage Vercelu nepřečteno (Chrome nepřipojen).
- 31. 12. 2026 ~11 UTC (denní kontrola, čtvrtek): web 200, build 29. 12., scraper 31. 12. zelený. Kontrola dat (lokálně proti DB) 7 poplachů: zlato/bitcoin/AVAX už nehlásí ✓. **Skutečné: 10 distribučních tříd (IUSA, SPY5, IUSZ, OM3L, VHYL, VUKE, IS3M, VJPN, IB28, CBUF) – zdroj nepřipsal výplatu ex 17./21. 12. (Yahoo ji potvrdil u všech, 0,3–0,8 % ceny) → NEOVERENE_VYNOSY, main a15b3f9; nasazení ověřit.** Otevřené: BGCROEX03189 TER 6,5 %, EWGC šum, EXXY/ICOM, H4ZB/RMAU, nově IE000PFVZU60 TER 0 % (Scalable Xtrackers Overnight swap; web ukazuje „—“) a sitemap lastmod /co-rikaji-data (kosmetika, převést na varování), XTB nová tabulka poplatků 30. 12. (projít ceník). Google e-mail odeslán, usage Vercelu nepřečteno.
- 30. 12. 2026 ~20 UTC (denní kontrola, středa): web 200, build 29. 12. 08:40, scraper 30. 12. zelený (5 336 fondů, jen 124 = 2,3 % s výnosy starými > 7 dní). Kontrola dat 29. 12. 21:53 UTC: 12 poplachů, **nic nového skutečného**: zlato/bitcoin/AVAX – DB po dnešním scrapu už sedí s Yahoo (SGLD 1M +1,33 % vs Yahoo +1,35 %, BTCW −16,2 vs −16,4, XBTI −17,1 vs −18,1, AVAX −13,6 vs −12,8) → 10 ISINů v NEOVERENE_VYNOSY (main e6b1f04) lze smazat s příštím nasazením webu (NEnasazeno: ISR Reads 103 %, skrytí je bezpečné); „374 fondů s výnosy starými > 7 dní“ = stav před dnešním scrapem; BGCROEX03189 TER 6,5 % a EXX7/SXRZ, EXXY/ICOM, HMWO/H4ZY dál otevřené; portfolio-strategie 392 868 vs 391 307 Kč = časování cache (předpočet z buildu 29. 12.). Ověřit 31. 12. ráno, že večerní kontrola 30. 12. zlato/bitcoin už nehlásí. Usage Vercelu nepřečteno (Chrome se odpojil). Google e-mail odeslán.
- 29. 12. 2026 ~07–09 UTC (denní kontrola, úterý; běh z 28. 12. se neuskutečnil): web 200, build 27. 12., joby zelené. Kontrola dat 29. 12. 00:15 UTC: 9 poplachů po scrapu 28. 12. (výnosy k 24. 12.). **Skutečné:** zlato SGLD/WGLD (1M +13 % vs Yahoo +4 %), bitcoin ETP ABTC/BTCN/BTIC/CBTC/NXTC/XBTI/BTCW (1M +13 % vs burza −16 %), AVAX (+269 % vs −11,5 %) → 10 ISINů do NEOVERENE_VYNOSY, main e6b1f04, ověřeno na produkci (screener null, VUSA 19,7 %). Světové ETF (MWOE, H4ZY, SCWX) web skrývá sám. **Neprověřeno/otevřené:** EXX7×SXRZ, EXXY×ICOM (třídy), HMWO×H4ZY, BGCROEX03189 TER 6,5 %, EWGC/BTIC šum. Ranní scrape 29. 12. ještě běžel (SGLD stále ze 28. 12.) – **30. 12. ověřit, zda zdroj bod 24. 12. opravil, a vadné položky (10 ISINů dnešního data) smazat.** Usage 30 dní: ISR Reads 1 003 834 (100,4 %, Pro), CPU 1 h 50 min. Majitel chce Pro zrušit – analýzu čtení řeší jiná session.
- 27. 12. 2026 ~10:30–11:30 UTC (denní kontrola, neděle): web 200, scraper 25. 12. zelený (o víkendu neběží), joby zelené. Kontrola dat 26. 12. 19:32 UTC: 4 poplachy, všechny známé (8 dividend + LQGH, BGCROEX03189 TER 6,5 % čeká na rozhodnutí, EWGC šum). **Dividendy + LQGH nasazeny do main 347191d** (cherry-pick src/lib/vynosNeovereny.ts na čistý origin/main; větev vylepseni-stranek se s main rozešla). Usage 30 dní: ISR Reads 998 850 (99,9 %, Pro), CPU 1 h 50 min (46 %, rezerva 2 h 10 min ✓). Ověření na produkci po buildu viz níže.
- 26. 12. 2026 ~10:30 UTC (denní kontrola, sobota): web 200, build 22. 12., scraper 25. 12. zelený, sync/přestavba zelené. Kontrola dat 25. 12. 20:56 UTC: 4 poplachy, všechny už známé z 25. 12. (8 dividend + LQGH čeká na větvi `oprava/lqgh-neovereny`; BGCROEX03189 TER 6,5 % – DB dnes stále 6,50 %, fond 0 mil. €, čeká na rozhodnutí; EWGC šum řady). Nic nového, nic nenasazeno. ISR Reads 30 dní 1 008 217 (100,8 %) – Pro nerušit, nasazovat jen opravu dat.
- 25. 12. 2026 ~11–13 UTC (denní kontrola, pátek): web 200, build 22. 12. 10:58, scraper 25. 12. zelený (ruční spuštění 05:00), sync indexů zelený. Kontrola dat 24. 12. 20:46 UTC: **5 poplachů, nic nenasazeno** (ISR Reads 96,8 % – nasazení webu jen oprava dat). (1) 8 dividend ex 17.–18. 12. + LQGH – skutečné, známé z 24. 12., čeká na větvi `oprava/lqgh-neovereny` (75a2c13), nasadit s nasazením 27. 12. nebo později dle rezervy. (2) **Nové: BGCROEX03189 (Expat Croatia CROBEX, fond 0 mil. €) TER 6,50 %** – justETF to dnes opravdu uvádí (ověřeno v prohlížeči), produkce (stránka z 18. 12.) má stále 1,38 %; skutečné TER nezjištěno (web emitenta nedostupný) → při příští regeneraci stránky by web ukázal 6,5 %; rozhodnout: skrýt TER u tohoto fondu / ověřit u emitenta. (3) `/vyber-etf` předpočet končí 17. 12. × data do 23. 12. = předpočet z buildu 22. 12., zmizí s příštím nasazením. (4) EWGC (zlato) šum řady 1,87 % – k ručnímu prověření. Pozn.: `gh run view --log` se zasekává (obří log), použít `gh api …/jobs/<id>/logs` do souboru. Usage Vercelu dnes nepřečteno.

- 24. 12. 2026 ~dopoledne (denní kontrola, čtvrtek): web 200, build 22. 12. 10:58, scraper 24. 12. zelený, smoke/sync/IndexNow zelené. Kontrola dat 23. 12. 20:49 UTC: 4 poplachy. (1) „3 fondy EUR bez přepočtu“ (SMI CH, Swisscanto Gold, UBS CMCI) = přechodné, scraper 24. 12. je doplnil (v DB 0 fondů bez _czk/_usd); `return_3y_czk` = `return_3y` u 470 fondů NENÍ chyba – ČNB EUR 21. 12. 2023 i 2026 = 24,490 (ověřeno cnb.cz). (2) Duplicitní titulek /ai-bublina-etf × /videa/praskne-ai-bublina = kosmetika → třída duplicitních titulků/popisků přesunuta mezi varování (scripts). (3)+(4) **skutečné: 8 dividend ex 17.–18. 12. chybí ve zdroji** (SLXX, WENS, EXCD, ASWM, ASWK, YYYY, RNTG, IS05; Yahoo potvrzuje výplaty 1,1–2,2 %) → spolu s LQGH commit 75a2c13 na větvi `oprava/lqgh-neovereny`, **NENASAZENO** (ISR Reads 96,9 %); nasadit s nasazením 27. 12. (nebo dřív, rozhodne-li majitel). Usage Vercelu: ISR Reads 30 dní 969 468 (96,9 %); CPU/přenos dnes nepřečteny (cyklus Pro od 7. 12.: CPU ~1 h, ISR zápisy 43K).

- 23. 12. 2026 ~11 UTC (denní kontrola, středa): web 200, build 22. 12. 10:58, scraper 23. 12. zelený, smoke/sync/IndexNow zelené. Kontrola dat 22. 12. 20:56 UTC: **2 poplachy.** (1) SXR8/SXRV × Xetra +3 p. b. = falešný: Yahoo nemá závěr Xetry za 18. a 21. 12. (None), kontrola porovnávala s 17. 12. při růstu o ~3 % (justETF holé ceny sedí, vysA bez nálezu) → kontrola upravena: chybí-li Xetra den dat, jen varování (nejdeB). (2) **LQGH (IE00BDFK3736, GBP hedged, ex 17. 12. 0,0557 £ ≈ 1,39 %, Yahoo cena −1,6 %) – skutečný nedostatek**: přidáno do NEOVERENE_VYNOSY v `src/lib/vynosNeovereny.ts` na větvi (commit lokálně, **NENASAZENO** – ISR Reads 95 %, jde ven s příštím nasazením webu; do té doby kontrola kolo14 hlásí tento poplach dál). Usage: čtení 954 441 (95 %), CPU 1 h 49 min (45 %).

- 21. 12. 2026 ~15:30–18:40 UTC (denní kontrola, pondělí): web 200; scraper 21. 12. zelený (5 285 fondů, výnosy 4 640 k 17. 12.,
  0 bez Kč přepočtu), sync indexů a kontrola dat 20. 12. 19:26 UTC bez poplachu. Místní běh na dnešních datech: **1 poplach,
  skutečná chyba** – iShares Treasury 20+ zajištěné Dist třídy IUSV, IDTG, AYEL: výplata ex 17. 12. (Yahoo IUSV.DE, IDTG.L) ve
  zdroji chybí → NEOVERENE_VYNOSY, nasazeno (f119659, build 17:20 UTC) spolu s CPI 2026-11; ověřeno na produkci (detaily i
  srovnávač „—“, SXR8 sedí s DB), smoke test a IndexNow zelené. Nezajištěnou IS04 řeší pravidlo tříd samo.
  Varování kolo10 „produkce ještě nemá pravidlo (107 z 146)“ = srovnávač z CDN měl data ještě před ex-dny z 17. 12. **22. 12.
  ověřit**, že po obnově cache zmizelo a velké Dist třídy sedí. VDIV: zdroj dál nemá dividendu z 2. 12. (~0,7 %), ~23. 12.
  poplach. Bezrizikové sazby se neobnovily (zdroj 504 / timeout), zkusit příště. Usage Vercelu 30 dní: ISR Reads 908 628
  (91 %; včera 926 500) – CPU a zápisy dnes nepřečteny (Chrome se odpojil; 20. 12. 45 % a 33 %). Nasazení smazalo cache CDN →
  úloha nasazení PR 75 + 84 (27. 12.) si musí usage přečíst znovu. Kopie `agent-ac305f24cdf428104` (5 nesloučených commitů,
  `vylepseni/ai-special-clanek`) ponechána.
- 20. 12. 2026 ~11 UTC (denní kontrola, neděle): web 200, build 16. 12. 14:05. Kontrola dat 19. 12. 19:13 UTC bez poplachu (17 varování), smoke test a sync indexů zelené, scraper 18. 12. zelený (o víkendu neběží). Jediné selhání za 26 h: zlaté případy 19. 12. 10:14 UTC naklady-19 (už opraveno v 874dd39, v main; nový běh zatím neproběhl). Usage Vercelu zapsala souběžná úloha (řádek 20. 12.): ISR Reads 92,7 %, Pro nerušit.
- 19. 12. 2026 ~12 UTC (denní kontrola, sobota): web 200, build 16. 12. 14:05 (týdenní přestavba 09:00 UTC jen poslala deploy hook, Vercel build přeskočil – produkce < 6 dní). Scraper 18. 12. zelený, kontrola dat 18. 12. 19:55 UTC zelená, smoke test zelený. **Zlaté případy 1 poplach (naklady-19, DEGIRO „Nákup za 2 000 Kč“) = falešný**: ČNB 18. 12. EUR 24,500 → web 24,5 → 25 Kč, % se počítá ze zobrazených Kč (25 / 2 000 = 1,3 %); test při jiném kurzu než zlatém bral % napevno z 22. 10. (1,2 %). Kurz i částka z ČNB sedí. Test opraven: mimo zlatý kurz se očekávané % počítá z modelových Kč (třída všech recenzí brokerů). Usage Vercelu dnes nepřečteno (Chrome v automatickém běhu nezkoušen) – poslední známé: ISR Reads 96 % (17. 12.), Pro nerušit.
- 18. 12. 2026 ~11 UTC (denní kontrola, pátek): web 200, scraper dnes ráno v pořádku (zelený), joby zelené. Kontrola dat 17. 12. 19:52 UTC:
  1 poplach, falešný – H410 × HEMA (HSBC MSCI EM, 3,3 mld. €): stránka z ISR cache nesla vadný bod zdroje v 1M okně (−0,01 × −2,45 %),
  dnešní DB sedí (1M −2,42 × −2,45 %, 1R 18,49 × 18,46 %). Kontrola kolo10 upravena: když aktuální DB dvojice sedí do 0,5 p. b. (1M i 1R),
  je to stará cache = varování (třída `cacheStara10`). IndexNow 18. 12. 2× `startup_failure` = jen náhled větve `ev-zeme` (deployment_status
  mimo Production, ve větvi starý workflow soubor), produkce neovlivněna. Usage Vercelu dnes ráno zapsala souběžná úloha (a87d31c).
- 15. 12. 2026 ~11–12 UTC (denní kontrola): web 200, build 12. 12. Kontrola dat 15. 12. ručně: 6 poplachů, web chybu nemá – (1) opakované věty popisků/odpovědí žebříčků S&P 500 × americké (SPYL/SXR8 jsou v obou nejlevnější i největší) = kosmetika → varování; (2) homepage „Nejlevnější“ bez výnosu = ISR vykreslená uprostřed ranního scrapu (DB dnes SPYL 1R +13,15 % v Kč) → varování při časování; (3) XMCM×XMEM (Xetra s dividendami 17,32 × 17,15 %, zdroj 17,5 × 15,6 %) = časování NAV swapu → varování; (4) BSTC velikost 1,59 × emitent 2,97 mil. € (BlueSphere, ruční zápis 4. 12., job stále není) – otevřené; (5) **TAEH (Yahoo ex-div 10. 12. 0,2206 €) a LYQY (propad 9. 12.) – dluhopisové distribuční třídy, zdroj výplatu nepřipsal → web ukazuje výnos o ~4 p. b. nižší; do NEOVERENE_VYNOSY (druh 'dividenda') s příštím balíkem webu (src/), teď nenasazováno – čtení ISR 94 %**; LYQY dividendu přes Yahoo neověřeno. Úpravy kontroly pushnuty do main (scripts).
- **12. 12. 2026: ČNB od runneru GitHubu celý den neodpovídala (ConnectTimeout) → scraper (správně) neuložil `return_*_czk`
  u 4 484 fondů, web by ukazoval „—“ místo výnosů v Kč.** Doplněno ručně ~12:30 UTC skriptem `scraper/doplnit_czk.py`
  (etf-astro, PR #10 – stejný kód jako scraper; USD přepočet = DB u všech; ručně ČNB 9. 12. 2025 24,285 → 9. 12. 2026 24,450
  u BGCZPX003174 1R +2,477 % = DB) a od příště to dělá job `doplneni_czk` po scrapu. Ranní poplach „1000 fondů EUR bez
  přepočtu“ + „Trh … 0 fondů“ + „popisek DB null“ měl tuto jedinou příčinu. Dividendový žebříček (IQQD/IQQX): stránka z ISR
  ještě s výplatou z 11. 12. 2025 (vypadla z 12M okna; Yahoo potvrzuje DB) → kontrola to hlásí jen jako varování.
  Po pondělním scrapu ověřit, že job `doplneni_czk` proběhl a poplach „bez přepočtu do Kč“ nepřišel.

- **19. 11. 2026: Supabase free tier – překročen egress (5 GB / měsíc; e-mail Supabase, odklad do 19. 12. 2026, pak omezení
  databáze = web bez dat).** Příčina z edge logů (Supabase MCP `query_logs`, source `edge_logs`): dotaz tříd fondů
  (`select=isin,name,fund_provider,primary_ticker,returns_as_of,index_name,is_leveraged,return_1y,return_3y,return_5y`)
  ~5 300× / 24 h z funkcí Vercelu = ~4,6 mil. řádků. Oprava 1815076 (`vPametiNaCas`, 1 h v paměti instance) nasazena 19. 11.
  **Každý den do 19. 12. ověřit**: počet těchto dotazů za 24 h (`query_logs`: `count()` where `request.search` like
  `%is_leveraged%return_5y%` **and `request.method` = 'GET'** – bez toho se započítá ~1 040 zápisů scraperu
  `python-httpx` kolem 09:40 UTC, jejichž seznam sloupců vzoru také odpovídá) – cíl < 500 (dřív ~5 300); egress v Supabase dashboardu (Org → Usage → Egress) tempo
  < 150 MB/den. Když neklesne, najít další velký dotaz (`content_range` = počet řádků, viz dotaz v commitu).
- **21. 11. 2026: stav Supabase z dashboardu (Org → Usage, období 2. 11.–2. 12.) a údržba databáze.** Egress 6,09 / 5 GB
  (toto období už je přes limit a zůstane; nové začíná 2. 12.). Denní egress z grafu (výška sloupců × součet období):
  běžné dny před opravou 150–320 MB, 8. 11. ~1,07 GB a 11. 11. ~1,2 GB (dny s několika buildy), 19. 11. ~420 MB (3 buildy),
  **20. 11. ~55 MB** → cíl < 150 MB/den splněn. **Log Ingestion 2,55 / 1 GB (255 %)** – podle Supabase se začne počítat
  „po skončení přechodné lhůty začátkem 2027“. Dvě příčiny: (1) build = ~100 000 dotazů ≈ 0,6 GB logů (řeší balík
  `balik-free-tier`: build z jednoho snímku dat), (2) Postgres při každém připojení psal varování „database "postgres" has
  a collation version mismatch“ (~10 800×/den = přes polovinu klidového objemu; glibc 2.39 → 2.40 po aktualizaci Supabase).
  **Údržba 21. 11. ~08:43 UTC (souhlas majitele):** `REINDEX TABLE CONCURRENTLY` na `public.etf_funds`,
  `index_historical_data`, `web_events`, `app_admins`, `newsletter_subscribers`, `supabase_migrations.schema_migrations`
  (všechny indexy s výchozím řazením textu, bez zamykání), potom `ALTER DATABASE postgres REFRESH COLLATION VERSION`.
  Ověřeno: před i po 5 271 fondů / 5 271 různých ISIN, 220 243 řádků historie indexů, žádný neplatný index, web i hledání
  fondů odpovídají, varování pro „postgres“ v logu od 08:44 UTC 0. **Nešlo (jen Supabase má práva):** indexy ve schématech
  auth / storage / cron / vault / realtime (dohromady ~250 řádků, většinou migrace) a `template1` – jeho varování zůstává
  (~1/min, ~7 % původního objemu). Když se varování pro „postgres“ vrátí (další aktualizace Supabase), postup zopakovat –
  nejdřív REINDEX, až potom REFRESH; pořadí neobracet (REFRESH jen schová varování, případně rozbité indexy neopraví).
  **Pozor na kvótu Log Query** (45 / 100 GB za období): dotazy `query_logs` jen na úzká okna, ne opakovaně celé dny.
- **21. 11. 2026: BALÍK „NÁVRAT NA FREE TIER“ (majitel: žádné placené služby).** Co čtení ISR cache tvoří (Vercel
  Observability → ISR, 30 dní, 938K jednotek): `/etf/[isin]` 445K, `/api/etf/screener` 79K, `/srovnani/[pair]` 78K,
  `/nejlepsi-etf/[slug]` 54K, `/` 33K. Detaily: jen 23 % požadavků z cache CDN (roboti jdou na dlouhý ocas jednou → vždy
  čtení). Roboti za klidný den (CDN Requests → Bot Name): amazonbot ~790 (53 % z cache), meta-webindexer ~490 (1,6 %),
  bingbot ~280, applebot ~200, seznambot ~170; meta-externalagent po zákazu 17. 11. jen 63 (dodržuje). 8.–21. 11. bylo
  10 ostrých nasazení za 13 dní (každé maže cache CDN). Balík (jedno nasazení 21. 11.):
  roboti Meta/Amazon jen velké fondy · srovnávač sloupcově (458 → 186 jednotek) · detail 208,8 → 178,6 kB (26 → 22
  jednotek; průměr detailu v buildu 124,7 kB = 15,7 jednotky) · homepage 6 h · build ~29 000 → ~8 300 dotazů na Supabase.
  Ověřeno lokálním buildem větve (6 812 stránek, check-fund-data proti němu bez poplachu, metadata v <head>).
  **Po nasazení sledovat denně (cíl do zrušení Pro ~7.–9. 12.):**
  1. čtení ISR za den: cíl ≤ 20K (klidný den před balíkem 33–39K); přenos z originu ≤ 200 MB/den;
  2. Bot Name: meta-webindexer a amazonbot – požadavky na `/etf/` mají do pár dní klesnout na jednotky procent
     (smějí jen ~345 velkých fondů); když ne (robot pravidlo nedodržuje), nahlásit majiteli – další krok je jeho rozhodnutí;
  3. počet ostrých nasazení za posledních 7 dní (Vercel → Deployments, Production, Ready): víc než 1 = nahlásit a zapsat proč;
  4. Supabase: Log Ingestion za den ≤ 25 MB (dřív ~40), egress ≤ 150 MB/den; sobotní přestavba ≤ ~9 000 dotazů;
  5. CH0109967858 a CH0116015352 (UBS CMCI Oil SF): u poklesu za 3 roky má být „—“ + věta o třídách (oprava limitu kandidátů).
- **26. 11. 2026: Supabase po balíku (dashboard Org → Usage, období 2. 11.–2. 12.; denní hodnoty = výška sloupce × součet
  období / součet výšek).** Egress 6,525 / 5 GB (130 %, toto období zůstane přes limit; nové od 2. 12.). Egress za den
  21. / 22. / 23. / 24. / 25. 11.: ~141 (lokální + ostrý build) / 79 / 54 / 58 / 66 MB → cíl ≤ 150 MB/den ✓; při ~65 MB/den
  a sobotních přestavbách vyjde 2.–19. 12. ~1,5 GB z 5 GB. **Log Ingestion 2,746 / 1 GB (275 %)**: za den 20. / 21. / 22. /
  23. / 24. / 25. 11.: ~40 / 52 / 27 / 31 / 31 / 32 MB → po údržbě 21. 11. pokles jen o ~25 %, **cíl ≤ 25 MB/den NESPLNĚN**
  (~0,9–1,0 GB/měsíc = na hraně limitu 1 GB; počítá se až od začátku 2027). V logu za noc 25.→26. 11. (6 h): edge_logs
  513 řádků, postgres_logs 369 (z toho 359× varování kolace `template1`, ~1/min – jen Supabase má práva), postgrest_logs
  žádné. Další krok: zjistit, co dashboard počítá navíc proti délce záznamů (denní provoz se scraperem ~2 000 zápisů), a
  zda jde varování `template1` odstranit přes podporu Supabase. Log Query 53,4 / 100 GB.
  Pondělní jednorázová zpráva majiteli (23. 11.) NEPROBĚHLA – naplánovaný běh skončil na týdenním limitu účtu Claude
  (obnovil se 25. 11.); 23.–24. 11. proto chybí i řádky denní kontroly Vercelu. Majitel informován 26. 11.

- 25. 11. 2026 13–20 UTC (denní kontrola, středa; **23. a 24. 11. úloha neproběhla** – v souboru po 22. 11. nic není, proto
  projity běhy od 22. 11. večer): web běží (200, build 21. 11. 09:11 = balík free tier), scraper dnes 5 200 fondů (4 252 s výnosy
  k 23. 11., 802 k 20. 11., 0 bez názvu), sync indexů a ověření předpokladů (po 23. 11.) zelené. Kontrola dat 22. 11. 21:08 a
  24. 11. 23:59 UTC bez poplachu; **24. 11. 02:28 UTC 2 poplachy, oba falešné (web chybu neměl)** – stejná třída: stránka žebříčku
  z ISR cache nese velikost fondu z pátečního stažení, DB už pondělní, a mezi tím byl mimořádný pohyb trhu. (1) S&P 500 „největší
  fond 136,7 × DB 129,0 mld. €“ = −5,6 %, těsně nad prahem 5 %; (2) dividendové ETF „popisek 10,5 mld. × DB 10 352 mil. €“ (VDIV).
  Nezávisle (Yahoo): 20. 11. SPY −3,6 %, SXR8.DE −3,5 %, CSPX.L −3,4 %, EXV3.DE −5,5 %, IQQE.DE −4,9 %; 23. 11. zpět +3,5 až +7 %
  (SXR8 v DB dnes zase 135,8 mld. €). Kontrola upravena: velikost v popisku do 5 % od DB = varování (dřív pevných 51 mil. €);
  u „Klíčových čísel“ S&P 500, když stránka sama uvádí starší den než DB, varování do 15 % (při stejném dni dál 5 %). Nová varování
  prověřena: „třídy s výnosy k různým dnům“ (9 dvojic, rozdíl 5–6 p. b. mezi dnem 19. a 20. 11.) = týž propad 20. 11., ne chyba
  (kromě známého EBUD); „porovnání z CDN MISS → MISS“ jednorázové (curl 25. 11.: MISS → HIT → HIT) – kontrola teď zkouší až 4 načtení.
  Usage Vercelu viz tabulka: **čtení ISR po balíku 14–16K/den (cíl ≤ 20K ✓), CPU ~3 min/den ✓**, okno 30 dní 998,8K čtení (na Pro
  bez následků), CPU 3 h 23 min. Týdenní úklid kopií (náhradou za pondělí): smazáno 0, s prací dál `laughing-borg-11b67e` a
  `vibrant-carson-dccb3a`. **Dnes neověřeno:** přenos z originu a roboti (Chrome se odpojoval, Mac usínal), Supabase (dotaz tříd,
  egress – konektor Supabase v této relaci není; počet fondů přes REST). Místní běh `check-fund-data.mjs` se 3× zasekl na spojení
  s webem (uspávání Macu) → úprava ověřena ručním během workflow na GitHubu (viz commit / další záznam).
  **Čeká na majitele:** (1) oprava EBUD (IE000Y36NRJ2; web ukazuje 1R +0,2 % v Kč, akumulační třída +4,7 % v EUR; zdroj u Dist
  nepočítá výplaty) – **plán, pokud majitel neřekne jinak: poslat větev `oprava/ebud-neovereny` do main v pátek 27. 11.** (nahradí
  sobotní přestavbu 28. 11., ta se pak přeskočí → žádné nasazení navíc; rezerva CPU 37 min ≥ 15 ✓, poslední nasazení 21. 11.).
  (2) Sobotní přestavba 5. 12. – nechat, nebo vynechat (−20K čtení v okně pro zrušení Pro; detaily platí do ~21. 12.).
  (3) Verdikt k zrušení Pro do 1. 12.: podle dnešních čísel čtení i CPU 6. 12. vycházejí pod limit; chybí potvrdit přenos.
- 26. 11. 2026 11:30–14:30 UTC (denní kontrola, čtvrtek): web běží (200, build 21. 11. 09:11), scraper dnes 5 200 fondů (4 252 s výnosy
  k 24. 11., 820 k 23. 11., 0 bez názvu), sync indexů zelený. Usage Vercelu dnes přečetla souběžná úloha (řádek 26. 11. v tabulce:
  CPU 3 h 20 min, rezerva 40 min; denní cíle plněny 3 dny). Kontrola dat 25. 11. 21:19 a 23:43 UTC: **4 poplachy = 2 příčiny**.
  **(1) XMCM (LU2675291913, Xtrackers MSCI EM Swap, 199 mil. €) 1R +20,9 % Kč × medián trhu EM +15,1 %, žebříček EM ho ukázal
  s číslem – falešný poplach, číslo je skutečné.** Nezávisle (Yahoo, Xetra, s dividendami, EUR): XMCM.DE k 23. 11. +19,1 %,
  XMME.DE +18,6 %, EUNM.DE +19,0 %, IS3N.DE +17,3 %; Xetra EM po dnech 20. / 23. / 24. / 25. / 26. 11.: −5,1 / +6,8 / −3,6 / −3,4 / +4,4 %.
  Swapový fond zdroj oceňuje evropským závěrem, fyzické fondy NAV z asijských závěrů → v takovém týdnu se ke stejnému dni liší
  o 4–6 p. b. (totéž varování kotvy IS3N: zdroj 12,7 × Xetra 17,3 %). Dnes (k 24. 11.) je XMCM naopak 2,8 p. b. POD mediánem
  (zdroj 14,4 %, Xetra 13,3 %). Kontrola upravena (`overenoBurzou`): odlehlý výnos > 5 p. b., který sedí do 2,5 p. b. s cenami
  vlastního listingu fondu na Xetře, je varování; bez tickeru / listingu / odpovědi Yahoo nebo když nesedí, dál poplach (zkouška:
  XMCM skutečná čísla = ověřeno, vymyšlených 30 % = neověřeno, fyzický XMME proti Xetře = neověřeno).
  **(2) WOR2 (IE000XBYQE47, Amundi Core MSCI World 2 Acc, vznik 30. 9. 2026, TER 0,06 %, 784 mil. €) chybí v seznamu trhů na homepage
  – skutečný nedostatek webu**: fond 25. 11. přerostl 500 mil. €; v žebříčku MSCI World je, v tabulce trhů na homepage ne (při řazení
  podle TER by byl první). Oprava je připravená na větvi `oprava/ebud-neovereny` (e46f497, spolu s EBUD) – **jde ven zítra 27. 11.
  plánovaným nasazením** (místo sobotní přestavby); do té doby kontrola hlásí 2 poplachy (trhy × žebříček) – očekávané. TER 0,06 %
  před nasazením ověřit u emitenta (Amundi) – dnes neověřeno.
  **Dnes neověřeno:** Supabase (dotaz tříd, egress – konektor v této relaci není), místní běh `check-fund-data.mjs` se znovu zasekl
  (uspávání Macu) → úprava ověřena ručním během workflow na GitHubu.
  **Čeká na majitele (beze změny):** sobotní přestavba 5. 12. – nechat, nebo vynechat; verdikt k zrušení Pro do 1. 12.
- 28. 11. 2026 10:30–11:30 UTC (denní kontrola, sobota): web běží (200, build 27. 11. 10:33 = nasazení EBUD + WOR2; EBUD v main
  `fbf1b3d`, poplach WOR2 „trhy × žebříček“ z kontroly zmizel ✓). Smoke test, IndexNow, sync indexů a scraper 27. 11. zelené
  (o víkendu neběží). Usage Vercelu přečetla ráno souběžná úloha (řádek 28. 11. v tabulce). Kontrola dat 27. 11. 23:37 UTC –
  **1 poplach, falešný**: „4 ze 7 kotevních fondů (SXR8, VWCE, IS3N, SXRV) k 25. 11. o 3–4 p. b. nad závěrem Xetry“. Vrstva A
  (holá řada justETF) seděla. Nezávisle (Yahoo): Xetra 25. 11. zavřela na denním minimu (SXR8.DE 705,18 → 690,04, −2,1 %),
  USA se do večera vrátily (SPY 718,78 → 716,70, −0,3 %) → NAV SXR8 709,45 leží mezi Xetrou 25. 11. a 26. 11. (712,14);
  IS3N (NAV z asijského závěru 41,99) mezi Xetrou 24. 11. (42,10) a 25. 11. (40,72). Web chybu nemá. Kontrola upravena
  (`CAS_NAV`): rozdíl > 2,5 p. b., který u 2/3 období leží mezi Xetrou dne D a sousedního dne (po/před podle času NAV), je
  varování; když DB sedí do 0,3 p. b. na Xetru dne D−1 (data o den pozadu), dál poplach (zkouška: SXR8 19. 11. vydaný za 20. 11.
  = poplach; skutečná čísla 25. 11. = varování u všech 4). Ostatní varování beze změny proti 26. 11.
- 29. 11. 2026 ~11 UTC (denní kontrola, neděle): web běží (200, build 27. 11. 10:33). Za 26 h všechny joby zelené a **bez poplachu**:
  kontrola dat 28. 11. 22:11 UTC (17 varování), zlaté případy (0 selhalo / 0 XPASS), smoke test, sync indexů; týdenní přestavba
  28. 11. Vercel přeskočil (build-time beze změny ✓); scraper o víkendu neběží (pátek 27. 11.: 5 200 fondů ✓). Jediné nové varování
  (kolo8 B) EXX1 17,2 % k 25. 11. × EXI4 23,4 % k 24. 11. ověřeno burzou: EXX1.DE s dividendami 1R k 24. 11. +23,3 %, k 25. 11.
  +16,9 % (banky 25. 11. ~−5 %) → obě čísla správná pro svůj den, chyba to není. Supabase: dotaz tříd fondů (GET) 364 / 24 h ✓.
  Usage Vercelu přečetla ráno souběžná úloha (řádek 29. 11. v tabulce). **Čeká na majitele:** verdikt k zrušení Pro do 1. 12.
  (podle 29. 11. pod 90 % až ~8.–9. 12.; 7. 12. čtení ~91–93 %) a přestavba 5. 12. (nechat / vynechat).
- 30. 11. 2026 ~11–12 UTC (denní kontrola, pondělí): web běží (200, build 27. 11. 10:33). Kontrola dat 29. 11. 22:12 UTC **bez poplachu**
  (18 známých varování), sync indexů zelený. **Nález: ranní scraper stáhl jen půlku** – „Scrape half 1“ spadl po 1 min na kroku
  dělení ISIN.csv: `tail -n +2 ISIN.csv | head -n "$HALF"` se `set -o pipefail` → head zavřel rouru, tail dostal SIGPIPE („Broken
  pipe“, exit 1; závodní podmínka, proto dřív náhodně procházelo). Kontrola „nahrály se fondy do DB?“ selhání správně chytila.
  V DB 2 600 fondů k 30. 11. (výnosy k 26. 11.) a 2 600 s daty z pátku 27. 11. – web ukazuje jejich datum, chyba čísel to není.
  Oprava: půlka 1 puštěna znovu (`gh run rerun 46356703830 --failed`, pokus 2, ~11:20 UTC) a dělení přepsáno na `sed -n`
  (etf-astro PR #8, sloučen; ověřeno na 5 200 ISIN: 2 600 + 2 600 = celý seznam, půlka 1 shodná se starým výstupem).
  **1. 12. ověřit:** pokus 2 doběhl a v DB je ~5 200 fondů se `scraping_date` 30. 11. nebo 1. 12.; ranní běh 1. 12. obě půlky zelené.
  Dnes neověřeno: usage Vercelu (Chrome – volání nepovoleno), Supabase `query_logs` (dotaz tříd, timeout). Úklid kopií: smazáno 0,
  s prací `ebud-deploy` (1 necommitnutý soubor, větev EBUD už v main) – nechat na majiteli. „Ověření předpokladů“ (pondělí) zatím neběželo.
- 1. 12. 2026 ~11:30–13 UTC (denní kontrola, úterý): web běží (200, build 27. 11. 10:33). **Scraper opraven a ověřen**: pokus 2
  půlky 1 z 30. 11. doběhl (12:15–16:47 UTC, kontrola nahrání zelená), ranní běh 1. 12. obě půlky zelené, v DB ~5 209 fondů se
  `scraping_date` 1. 12. ✓. Sync indexů a ověření předpokladů (30. 11.) zelené. Supabase: dotaz tříd fondů (GET) 322 / 24 h ✓.
  Kontrola dat (běh 1. 12. 05:58 UTC – GitHub ho spustil se zpožděním) – **3 poplachy, web chybu neměl, 1 krátkodobá chyba dat**:
  (1) rozcestník × žebříček S&P 500 59 × 58 a Japonsko 92 × 91 při stejném „Data k 26. 11.“: opakovaná půlka scraperu nahrála
  fondy 30. 11. v 16:47 UTC – mezi renderem žebříčku (15:24) a rozcestníku (19:34); S&P se mezitím obnovil (59 = 59). Kontrola
  upravena: čas renderu z hlavičky `age`; když se od staršího renderu DB změnila (fond stažen – další stažení stopu přepíše –, nebo překročil hranici 14 dní), je to
  varování, jinak dál poplach. (2) /sp500-nebo-cely-svet: složení k 30. 9., DB už 30. 10. (měsíční obnova složení) – článek
  z cache, stejná třída jako varování u detailu SXR8 → starší datum = varování, novější/nesmysl dál poplach.
  (3) **Osiřelý detail IE000JHYO4T6** (UBS MSCI Japan Climate PAB ir-hEUR, u zdroje i dnes v DB 30 mil. €; druhá třída 161 mil. €):
  sitemapa vykreslená 30. 11. ~15:50 UTC ho měla v hlavě (≥ 2 000 mil. €) → po stažení 30. 11. měl v DB **chybnou velikost přes
  2 mld. €** (detail z 28. 11. ukazuje správně 30 mil. €; dnešní stažení hodnotu opravilo). Jiný fond z té sitemapy pod prahem není
  (porovnáno všech 343). Původní hodnotu už zjistit nejde (DB historii velikostí nemá, scraper ji neloguje). Kontrola teď u poplachu
  vypíše velikost v DB a vyzve k ověření u zdroje. **Návrh pro majitele (etf-astro, nic nezměněno):** scraper by neměl zapsat
  velikost, která proti předchozí hodnotě v DB skočí víc než 10× (ponechat starou + zapsat do logu).
  Usage Vercelu dnes **nepřečteno** (Claude v Chromu nepřipojen, 3. den) → verdikt k zrušení Pro podle projekce z 29. 11.
- 2. 12. 2026 ~11–12 UTC (denní kontrola, středa): web běží (200, build 27. 11. 10:33). Scraper dnes v pořádku (~5 209 fondů
  se `scraping_date` 2. 12., 4 255 s výnosy k 30. 11.; záložní běh 05:54 správně nic nedělal), sync indexů zelený, Supabase dotaz
  tříd fondů (GET) 327 / 24 h ✓. **Plánovaná kontrola dat 1. 12. (cron 15:30 UTC) do 11 UTC 2. 12. vůbec neběžela** (GitHub
  zpožďuje / vynechává naplánované běhy) → puštěna ručně. **1 poplach – skutečná vada dat zdroje, web chybu nemá:** Amundi
  Nasdaq-100 Swap EUR Acc (LU1681038243, 6AQQ, 1,76 mld. €) 1R +19,9 % Kč × medián Nasdaq +14,5 %. Nezávisle: split 60:1
  16. 11. 2026; Xetra 6AQQ.DE po splitu 28. 11. 2025 → 30. 11. 2026 +14,05 % EUR (SXRV.DE +13,86 %, XNAS.DE +13,97 %), zdroj
  +18,7 % EUR – historii před splitem vydělil ~62,2 místo 60 (holá řada 13. 11. 4,65 × Xetra 288,75/60 = 4,81; skok 22.→23. 11.
  +12,2 % × SXRV +7,4 %). Zasaženy všechny výnosy přes 23. 11. (1M, YTD, 1R, 3R, 5R), ne kalendářní roky do 2025. Zajištěná
  třída HNDX split neměla, sedí. Web fond skrývá sám (pravidlo trhů: detail „Výnosy za období neukazujeme“, žebříček a srovnávač
  „—“ – srovnávač ověřen na produkci, výnosy null); detail na produkci je zatím z buildu 27. 11. s daty k 19. 11. (před vadou).
  Kontrola upravena: (1) `overenoBurzou` zohlední split, který Yahoo v adjclose neupravil (6AQQ.DE: událost 23. 11., skok cen
  16. 11.) – jinak by správné číslo po splitu nikdy neprošlo (zkouška: zdroj 18,7 % = neověřeno, 14,0 % = ověřeno, SXRV a XMCM
  beze změny); (2) `OVERENE_VADNY_ZDROJ` – ověřeně vadná data zdroje u fondu, který web skrývá, 30 dní varování (zobrazení dál
  hlídá Kolo 6b). **Do 1. 1. 2027 znovu ověřit**, zda zdroj řadu opravil. Místní běh proti produkci pak ukázal 2 další falešné
  poplachy: (3) Kolo 6b „žebříček Nasdaq: LU1681038243 má v tabulce číslo výnosu“ – v datech tabulky má r1/r3 null (ověřeno curl),
  kontrola řezala řádek do pole `"zajisteni"`, které nezajištěný fond nemá, a chytila čísla dalšího fondu (N1UD) → řádek končí
  u dalšího `"isin"` (zkouška: 6AQQ bez čísla, N1UD s číslem); (4) 5 modelových portfolií „konečnou hodnotu nešlo ověřit“ –
  jednorázový výpadek spojení z Macu (API hned poté 200 za 0,6 s; GitHub běh ho neměl) → volání backtestu až 3 pokusy.
  Usage Vercelu nepřečteno (Chrome nepřipojen, 3. den).
- 3. 12. 2026 ~10:30–11:30 UTC (denní kontrola, čtvrtek): web běží (200, build 27. 11. 10:33). Scraper dnes v pořádku (5 209 fondů
  se `scraping_date` 3. 12., výnosy k 1. 12., 0 bez názvu; ranní běh 05:00 ruční záloha 4 h 47 min, plánovaný 10:21 nic nedělal),
  sync indexů zelený. Usage Vercelu viz tabulka (zapsáno ráno). Plánovaná kontrola dat po opravě 4f3d89a (2. 12. 18:45 UTC) zatím
  neběžela – běh 2. 12. 13:11 UTC (2 poplachy 6AQQ) byl ještě na starém kódu a oba poplachy už opravila 4f3d89a. Puštěno místně
  proti produkci (pevná sada; `SUPABASE_KEY` = `NEXT_PUBLIC_SUPABASE_ANON_KEY` z `.env.local`): **bez poplachu**. Nové varování
  kolo8 B – WGES × XAMB (1R 19,6 × 17,6 %) a OM3F × SUA0 (−1,8 × −0,2 %), třídy téhož fondu ke stejnému dni, „srovnávač ukazuje
  obě“: web chybu nemá, srovnávač je z cache (~23 h) a sám ukazuje 17,4 × 17,3 % a −1,6 × −0,2 % = pod prahem 1,5 %; nad práh se
  rozešla až dnešní data DB, pravidlo tříd je při příští obnově skryje. Burza (Xetra, 1. 12. 2025 → 1. 12. 2026, s dividendami):
  XAMB +18,97 %, WGES +19,1–19,3 %, SUA0 −0,13 %, OM3F −0,24 % → OM3F u zdroje bez dividendy z 19. 11. (kolo7 C ji hlásí, známá
  třída, zdroj doplní). Kontrola upravena: (1) poplach jen když se nad práh liší i čísla, která srovnávač sám ukazuje, jinak
  varování „srovnávač z cache“; (2) zrušena zastaralá značka nasazení (PRAR `_vynX`) – pravidlo tříd je v produkci od kola 8
  (9ec4303 je předkem 462d498), takže skutečný rozdíl na webu je zase poplach, ne varování. Jednorázově (1. místní běh) „kolo7 –
  neplatná odpověď DB“, v opakovaném běhu ne (dotaz přes curl hned odpověděl) – výpadek spojení.
- 4. 12. 2026 ~10:30 UTC (denní kontrola, pátek): web běží (200, build 3. 12. 10:40 – viz řádek 4. 12. v tabulce). Scraper dnes
  v pořádku (~5 209 fondů se `scraping_date` 4. 12., 4 256 s výnosy k 2. 12.), sync indexů zelený, Supabase dotaz tříd fondů (GET)
  399 / 24 h ✓. Kontrola dat 3. 12. 17:24 UTC (už na kódu e76b612) **bez poplachu**, 15 varování. Nové varování „9 chyb z prohlížečů“
  („Cannot access 'radky' / 'mobilVedlejsi' before initialization“ na žebříčcích) = **chyby z místního `next dev`** (zásobník
  `webpack-internal://`, prohlížeč aplikace Claude, 3. 12. 06:46–07:53 UTC – rozpracovaný kód souběžné relace); produkce obě stránky
  vykresluje bez chyby (curl 200). Kontrola upravena: chyby se zásobníkem `webpack-internal://` / `resolveErrorDev` vynechá
  (za 30 dní 7 vývojových, 4 skutečné – removeChild, typicky překladač prohlížeče).
- 5. 12. 2026 ~10:30–11:30 UTC (denní kontrola, sobota): web běží (200, build 4. 12. 13:09 = PR #77). Za 26 h joby zelené (smoke test a IndexNow po
  nasazení 4. 12., sync indexů; scraper 4. 12. v pořádku, o víkendu neběží) kromě kontroly dat 4. 12. 22:40 UTC – **1 poplach, falešný**: „2 fondy
  s výnosy z předběžného bodu“ = BSUC (IE000AZ0ORF1) a BEEC (IE000K5XQD29), korunově zajištěné BlueSphere, které 4. 12. 13:21 UTC poprvé nahrál
  `scraper/doplnkove_fondy.py` (zatím jen větev `data/czk-zajistene-fondy` v etf-astro, puštěno ručně) z **oficiální historie NAV emitenta** – NAV dne D
  je konečný hned po zveřejnění, mez „D + 2 prac. dny“ platí jen pro předběžné body justETF. Nezávislá kotva k 3. 12. (Yahoo): BEEC 1M +2,08 % /
  3M +1,36 % × STOXX Europe 600 (EXSA.DE) +2,00 / +1,38 %; BSUC 1M −2,00 % / 3M −4,94 % × S&P 500 TR −1,74 / −3,18 % (rozdíl 3M ~1,8 p. b. –
  jiný index než S&P 500 + náklad zajištění; v mezích). Burzovní ceny BSUC.AS / BEEC.AS jako kotva nepoužitelné (objem 0 týdny, cena stojí).
  Kontrola upravena: doplňkové fondy jsou z pravidla meze konečnosti vyňaty, místo něj poplach, když je den NAV ≥ den stažení. Běh proti produkci
  po úpravě **bez poplachu**, 17 varování – stejná jako včera (BSWC/BSTC zatím bez výnosů, `returns_as_of` null). Usage viz tabulka (5. 12.).
  Otevřené: job `doplnkove_fondy` ve scrape.yml je jen návrh na větvi etf-astro (PR zatím není) – kontrola od 7. 12. hlásí poplach, když data
  BlueSphere zestárnou nad 5 dní; NEOVERENE_VYNOSY má 8 neplatných položek (dividendy 19. 11. zdroj už doplnil) k úklidu při příštím balíku webu.
- 6. 12. 2026 ~11 UTC (denní kontrola, neděle; usage Vercelu ráno – řádek 6. 12. v tabulce): web běží (200, build 4. 12. 13:09). Za 26 h joby
  zelené (kontrola dat 5. 12. 22:25 bez poplachu, zlaté případy, smoke, sync indexů; přestavba 5. 12. přeskočena), Supabase dotaz tříd fondů
  (GET) 424 / 24 h ✓. **Varování kolo10 „XZMD vs XZMU“ (od 4. 12.) = skutečná chyba zdroje:** XZMD (IE000UMV0L21, 1D, 255 mil. €) 1M k 2. 12.
  +0,29 % EUR (web „1 měsíc +0,3 %“), XZMU 1C −0,96 %; burza Xetra 2. 11. → 2. 12.: XZMU.DE −1,23 %, XZMD.DE cena −1,37 % + dividenda
  0,0229 € (ex 18. 11.) ≈ −1,2 %. 3M/6M/1R obou tříd se liší jen o 0,07 p. b. → vadný je bod zdroje u XZMD na začátku 1M okna (~2. 11.).
  Pravidlo tříd na webu rozdíl jen v 1M záměrně bere jako šum, proto „—“ nedostal. **Nenasazováno** (3. nasazení za 7 dní, okno čtení ISR
  102 %): s pondělním/úterním stažením (výnosy k 3.–4. 12.) bod z 1M okna vypadne sám. **Kontrola zpřísněna:** kolo10 bez vzoru dividendy
  s rozdílem ≥ 1 % u fondu ≥ 100 mil. € = POPLACH (0,5–1 % dál varování); ověřeno proti produkci (poplach 1 = XZMD). **7.–8. 12. ověřit**,
  že XZMD po stažení sedí s XZMU (1M rozdíl < 0,5 %); když ne, přidat XZMD do NEOVERENE_VYNOSY (druh 'burza') a nasadit.
- 9. 12. 2026 ~17–18 UTC (denní kontrola, středa; **7. a 8. 12. úloha neproběhla**, projity běhy od 6. 12.): web běží (200, build
  4. 12. 13:09). Joby za 7.–9. 12. zelené (kontrola dat 8. 12. a 9. 12. 01:23 UTC bez poplachu, sync indexů, ověření předpokladů 7. 12.),
  scraper 9. 12. 5 220 fondů (výnosy k 7. 12., 0 bez názvu). Místní běh proti produkci s dnešními daty: **3 poplachy, 2 skutečné chyby:**
  (1) **SELD** (LU1812092168) vyplatil 8. 12. 1,57 € (Yahoo SELD.DE i SEL.PA; cena 24,87 → 23,27 €), zdroj výplatu nemá → DB
  dividendový výnos 5,73 % (stará výplata ÷ cena po ex-dni) a od 8. 12. výnosy o ~6 p. b. nižší. Do NEOVERENE_VYNOSY ('dividenda')
  + **nové pravidlo: u druhu 'dividenda' web skrývá i dividendový výnos** (bezVynosuObdobi). (2) **XZMD** 1M k 7. 12. −1,37 % vs XZMU
  −1,88 %, burza Xetra 6. 11.→7. 12. XZMU −2,16 %, XZMD s dividendou ≈ −2,22 % → vadný bod zdroje trvá i po posunu okna → 'burza'.
  (3) **1VBT** (GB00BQ991Q22, velikost 0) šum řady ×3,9 skupiny bitcoinu, burzovní kotva není → 'sum' (precedent VBTC).
  Falešné: dividendový žebříček z ISR cache vs dnešní DB (43 fondů, rozdíl 0,01–0,02 p. b.) → kontrola: do 5 % relativně varování.
  Smazáno 8 neplatných položek NEOVERENE_VYNOSY (dividendy 19. 11. zdroj doplnil). Ověřeno: tsc, test pravidla na vzorových řádcích,
  kontrola proti produkci (zbývá jen SELD – stránka z cache 5,35 % vs DB 5,73 %, zmizí po nasazení). **Nasazeno 9. 12.** (oprava dat;
  nahrazuje sobotní přestavbu 12. 12.; build 17:33 UTC). **Ověřeno na produkci:** SELD a XZMD detail „Výnosy za období neukazujeme“,
  žebříček dividend SELD `div: null`, kontrola proti produkci **bez poplachu**. Detail SELD ale dál ukazoval dividendový výnos 5,73 %
  (bere ho mimo bezVynosuObdobi) → oprava `dividendaChybi()` v detailu + kontrola (žebříček nesmí ukázat výnos fondu 'dividenda')
  a **druhé nasazení 9. 12.** (oprava dat; obě dnešní = 2 za 7 dní spolu s 4. 12. → 3).
  ⚠ Druhý push do main přibral i commit souběžné relace **3cff1ee „Homepage mobil: srovnané popisky“** (jen třídy CSS / rozložení
  na mobilu, žádná čísla), který mezitím vznikl ve sdíleném worktree → je na produkci (build 17:45 UTC). Nevraceno – vrácení by bylo
  3. nasazení za den. Poučení: před pushem do main `git log origin/main..HEAD` a pushnout jen vlastní commity.
  Po nasazení vracel Vercel této IP 403 „Security Checkpoint“ (4 místní běhy kontroly za hodinu) – smoke test z GitHubu 22× OK,
  detail SELD přes Vercel „—“ ✓. Kontrola teď výzvu pozná předem (exit 2, žádné falešné poplachy); plná kontrola puštěna z GitHubu.
  **BlueSphere** (BSUC/BSWC/BEEC/BSTC): data z ručního zápisu 4. 12., job `doplnkove_fondy` v main scrape.yml NENÍ (jen lokální větev
  etf-astro `data/czk-zajistene-fondy`, nepushnutá, 3 commity před starým mainem). Zkušební běh skriptu dnes: velikosti k 8. 12. ano,
  ale **výnosy None** – zápis by smazal výnosy, které web teď ukazuje (k 3. 12.) → nezapisováno. Kontrola stárnutí: dokud job
  v main není, varování (web ukazuje den dat); po 21 dnech (25. 12.) poplach. **Čeká na majitele / souběžnou relaci: dokončit
  a zapnout job, nebo fondy stáhnout.**
- 7. 11. 2026: Fluid CPU 4 h 4 min / 4 h → Vercel ohlásil pozastavení účtu (majitel zvolil čekat, ne platit). Middleware
  zrušen (37 % CPU). **Vypnuté workflow** `zlate-pripady.yml` a `prod-smoke.yml` (šetří CPU) – znovu zapnout
  (`gh workflow enable … --repo Kostrhoun1/etf-nextjs-ssr-testing`), až bude rezerva CPU ≥ 30 min. Je-li web
  pozastavený (HTTP 503 DEPLOYMENT_PAUSED) a CPU za 30 dní < 3 h 50 min, obnovit (Vercel MCP `unpause_project`,
  projekt `prj_W5TD9N7mjshpeusA4WOrgAeQtAFl`, tým `team_TNG9C04p1rIA9ArFY7oOKnU1`) a majiteli to napsat.
- etf-astro PR #5 (scraper bez e-mailů) – sloučen 7. 11. 2026.
- 7. 11. 2026 13:30 (denní kontrola): web běží (200, build 7. 11. 07:31 – bez middleware). Za 30 dní: CPU **4 h 5 min / 4 h**
  (denně ~9–12 min, první dny okna ~3–6 min → nad limitem ještě několik dní; efekt zrušení middleware vidět od 8. 11.),
  ISR 171K / 200K, **Fast Origin Transfer 6,9 / 10 GB** (další limit – sledovat). Workflow zlaté případy a smoke test
  dál vypnuté. Commity 900ff8c a 0ad3240 (ráno nepushnuté) poslány do main.
- 8. 11. 2026: majitel koupil Pro (web byl v noci pozastaven) – viz „Návrat na free tier“. robots.txt blokuje SEO roboty
  (34adb54). etf-astro PR #5 sloučen (scraper bez e-mailů).
- 8. 11. 2026 10:30 UTC (denní kontrola): web běží (200, build 8. 11. 10:14). Workflow zlaté případy a smoke test jsou zase
  zapnuté (1× týdně). Poplachy kontroly dat 7. 11. večer (20×) = web pozastavený (HTTP 402), ne chyba dat. Dnes 2 poplachy:
  (1) přesměrování 308 místo 301 – správně, kontrola přijímá 301/308 (ZAMERNA); (2) VBTC – zašuměná řada zdroje, ověřeno
  Xetra/Paris/BTC-EUR → přidán do NEOVERENE_VYNOSY (commit na `vylepseni-stranek`, **NEnasazeno** – dnes už 5 nasazení;
  jede s příštím nasazením, do té doby kontrola hlásí „VBTC: srovnávač ukazuje výnos za období“). Otevřené (varování):
  16 položek NEOVERENE_VYNOSY už neplatí – před smazáním ověřit každou burzou.
- 9. 11. 2026 10:30 UTC (denní kontrola): web běží (200, build 8. 11. 15:48), scraper dnes 5 154 fondů, všechny joby zelené,
  kontrola dat bez poplachu. Varování kolo9 (11 extrémních kalendářních roků: Solana ETP 2023, LSIL, COCO, AMD3, UBR3,
  QQQ5, PLT3 2024) ověřeno burzou (Yahoo) – všechny skutečné → přidány do OVERENE_EXTREMNI_ROKY (`src/lib/vynosNeovereny.ts`,
  commit na `vylepseni-stranek`, **NEnasazeno** – je to v src/, jede s příštím nasazením; do té doby kontrola dál hlásí
  varování kolo9). Dál otevřené (varování): 17 položek NEOVERENE_VYNOSY už neplatí – před smazáním ověřit burzou.
- 10. 11. 2026 11 UTC (denní kontrola): web běží (200, build 8. 11. 15:48), scraper dnes 5 159 fondů, joby zelené kromě
  kontroly dat: **POPLACH** – /faktorove-etf/minimalni-volatilita, momentum a quality ukazují „Údaje o fondech se teď
  nepodařilo načíst“ (přechodný výpadek načtení z DB ~23:36 UTC 9. 11. se uložil do ISR cache na 24 h; ověřeno curl,
  value v pořádku). Oprava: při výpadku stránka vyhodí výjimku → ISR ponechá poslední dobrou verzi + statická kontrola
  (commit na `vylepseni-stranek`, **NEnasazeno** – src/, jede s příštím nasazením). Produkce se sama obnoví při přegenerování
  po ~23:36 UTC 10. 11.; noční kontrola 10. 11. ještě může hlásit totéž (dostane starou verzi) – 11. 11. ověřit, že zmizelo.
- 11. 11. 2026 11:30 UTC (denní kontrola): web běží (200, build 8. 11. 15:48), scraper dnes 5 158 fondů, joby zelené kromě
  kontroly dat 10. 11. 21:22 UTC – POPLACH faktorové ETF (minimalni-volatilita, momentum, quality) = očekávaná stará ISR verze
  z 9. 11.; ověřeno curl 11. 11.: všechny tři stránky už mají blok fondů a hlášku o výpadku ne (přegenerováno ~04:15 UTC).
  Oprava (výjimka při výpadku) dál čeká na nasazení. **Usage Vercelu dnes nepřečteno**: v Chromu se po přihlášení zobrazuje
  celostránková výzva „Secure Your Account with 2FA“ a automatické kliknutí na „Skip Setup“ nebylo schváleno – majitel ji
  musí jednou odkliknout (nebo 2FA nastavit). Řádek tabulky za 10.–11. 11. chybí.
- 12. 11. 2026 11–13 UTC (denní kontrola): web běží (200, build 11. 11. 20:00 = main 233670a, vše dřív „NEnasazené“ je venku),
  scraper dnes v pořádku, joby zelené kromě kontroly dat 11. 11. 22:05 UTC – **2 poplachy, jedna příčina**:
  `/nejlepsi-etf/nejlepsi-vladni-dluhopisy-etf` se po nasazení (20:23 UTC) vykreslil bez dne dat (`getDataDatum()` vrátil null –
  přechodná chyba dotazu) → chybí „Data k“, odpověď nahoře a popisek je obecný; v ISR cache do ~20:23 UTC 12. 11., pak se sám
  obnoví (ostatní žebříčky v pořádku, ověřeno curl). Oprava: při chybějícím dni dat stránka vyhodí výjimku (ISR ponechá dobrou
  verzi) + 1 opakovaný pokus dotazu + statická kontrola. **Commit jen lokálně na `vylepseni-stranek`, NEpushnuto** (je v src/ →
  push do main = nasazení; 11. 11. už byla tři). ~~Poslat do main v pátek 13. 11. večer~~ → **posláno už 12. 11. odpoledne spolu s CDN cache porovnání (majitel 12. 11.)** (nahradí sobotní týdenní přestavbu –
  ta se pak přeskočí, takže žádné nasazení navíc) a ověřit na produkci. Ve stejném commitu: `FR0011122233` Amundi CAC 40 J
  (zdroj 3R +42,4 %, 2024 +25,3 %; burza CAC.PA +26,8 % / +0,8 %) do NEOVERENE_VYNOSY a NEOVERENE_ROKY – do nasazení web
  u této třídy (bez tickeru, velikost 0) ukazuje chybná čísla.
  Do main posláno hned: kontrola stroje času měla vklad natvrdo „1 010 000 Kč“ (říjen) → od 1. 11. číslo neověřovala, jen varovala;
  teď vklad počítá z měsíce „Data k“ (ověřeno proti produkci: web 2,9 mil. Kč, backtest 2,904 mil. Kč).
  Usage Vercelu dnes přečteno (výzva k 2FA je už jen banner) – viz tabulka; **otevřené: spotřeba 2 dny nad cílem**, zítra zjistit,
  kdo volá `/srovnani/porovnani` (Observability → CDN Requests → Bot Name / Routes) a co dělá přenos v dny nasazení;
  návrh k rozhodnutí majitele: stránku porovnání dát na CDN cache nebo ji robotům zakázat v robots.txt (je noindex).
  → **Rozhodnuto 12. 11.: CDN cache** (next.config.ts `Vercel-CDN-Cache-Control: max-age=43200, swr=43200` na
  /srovnani/porovnani; kontrola check-fund-data blok „porovnání z CDN“). Od 13. 11. v tabulce sledovat, jestli CPU a přenos
  klesly; když ne, zjistit (Observability → Bot Name), kdo stránku volá, a zvážit zákaz v robots.txt.
- 13. 11. 2026 11 UTC (denní kontrola): web běží (200, build 12. 11. 17:30 = main 11724d9), scraper dnes 5 167 fondů, všechny joby
  zelené, kontrola dat 12. 11. 21:53 UTC **bez poplachu**. Opravy z 12. 11. ověřeny na produkci: žebříček vládních dluhopisů má
  „Data k 10. 11. 2026“, detail `FR0011122233` výnosy za období neukazuje, `/srovnani/porovnani` 2. požadavek HIT z CDN.
  Varování „roční výnos přes ±150 %“ (WisdomTree European Natural Gas, hlášeno denně od 8. 11.) ověřeno burzou – skutečnost
  (ZAMERNA-ROZHODNUTI.md), kontrola ho 30 dní po ověření nehlásí (`OVERENE_EXTREMNI_1R`). Usage Vercelu přečteno ráno (~08 UTC,
  řádek v tabulce) – podruhé už ne. **Čeká na majitele:** `Disallow: /srovnani/porovnani` v robots.txt (robot webarchiv.cz dělá
  ~70 % volání té stránky, CDN cache na unikátní URL nepomáhá; přenos míří na 9,5–11 GB z limitu 10 GB).
  Polední běh kontroly proti produkci ukázal 2 falešné poplachy (noční běh je neměl): (1) modelová portfolia „nešlo spočítat“ u 2 z 6 –
  jednorázové selhání volání `/api/backtest/simulate`, opakované volání vrátilo přesně číslo stránky → kontrola volá až 3×;
  (2) žebříček S&P 500 „největší fond 136,9 × DB 139,9 mld. €“ – stránka z ISR cache před ranním stažením → rozdíl do 5 % je
  varování, větší poplach. Po úpravě běh proti produkci bez poplachu.
- 14. 11. 2026 12 UTC (denní kontrola, sobota): web běží (200, build 12. 11. 17:30 = main 11724d9). Za 26 h všechny joby zelené
  a **bez poplachu**: kontrola dat 13. 11. 21:28 UTC (13 známých varování), zlaté případy (258 OK, 0 selhalo), smoke test, sync
  indexů (37 indexů OK), scraper 13. 11. (5 167 fondů; v sobotu neběží). Týdenní přestavba se spustila 10:02 UTC a Vercel ji
  podle `vercel-ignore.sh` přeskočil (poslední nasazení 12. 11., mladší 6 dní) – build-time se nezměnil. Usage viz tabulka:
  CPU a ISR v cíli, **přenos (Fast Origin Transfer) míří na ~10,7 GB z limitu 10 GB** → rozhodnutí majitele o
  `Disallow: /srovnani/porovnani` v robots.txt je potřeba dřív, než se rozhodne o zrušení Pro (verdikt do 1. 12.).
  Otevřené drobnosti (jen úklid kontrol, ne chyba webu): zlaté případy hlásí 4× XPASS (opravené vady „za 1 let“, „NaN % z hrubé“,
  „splatnosti 1 let“, nevyprázdnitelné pole) – smazat ze ZNAME_TEXTY / ZNAME_VADY v `zlate-kalkulacky.mjs` a pustit běh;
  17 položek NEOVERENE_VYNOSY už neplatí – před smazáním ověřit každou burzou.
  Dnes nefungovalo: `gh run list/view` se zasekává (použít `gh api repos/…/actions/runs` a `…/actions/jobs/<id>/logs`),
  konektory Vercel a Supabase MCP neodpovídaly (nasazení ověřeno přes build-time, počet fondů přes REST API).
- 15. 11. 2026 12 UTC (denní kontrola, neděle): web běží (200, build 12. 11. 17:30 = main 11724d9). Za 26 h všechny joby zelené
  a **bez poplachu**: kontrola dat 14. 11. 20:00 UTC (13 známých varování, stejná jako 13. 11.), sync indexů 14. 11.; scraper
  o víkendu neběží (poslední 13. 11., v pořádku). Usage viz tabulka: CPU a ISR v cíli, přenos dál ~300 MB/den → odhad do 7. 12.
  ~9–10,6 GB z limitu 10 GB. **Čeká na majitele:** `Disallow: /srovnani/porovnani` v robots.txt. Otevřené drobnosti beze změny
  (4× XPASS ve zlatých případech, 17 položek NEOVERENE_VYNOSY k ověření burzou). V Chromu čtení textu stránky Vercelu ztrácí
  spojení (`get_page_text`) – čísla přečtena ze snímků obrazovky, ty fungují.
- 16. 11. 2026 10:40 UTC (denní kontrola, pondělí): web běží (200, build 15. 11. 19:30 = main 78cc7ee). Za 26 h všechny joby zelené
  a **bez poplachu**: kontrola dat 15. 11. 20:27 UTC (13 známých varování), smoke test a IndexNow po nasazení, sync indexů,
  scraper 16. 11. (5 157 fondů s dnešním `scraping_date`). Rozhodnutí majitele z 15. 11. ověřeno na produkci: robots.txt má pro
  `heritrix` `Disallow: /srovnani/porovnani`, ostatní roboti beze změny. Usage viz tabulka: CPU a ISR v cíli (mimo nasazení),
  přenos odhadem ~10 GB z 10 GB do 7. 12. – **17.–18. 11. vyhodnotit, jestli zákaz pro heritrix snížil volání
  `/srovnani/porovnani`** (robots.txt si robot načítá s odstupem). Usage: úvodní stránka zase ukázala celostránkovou výzvu
  k 2FA, po otevření podstránky (`…/usage/vercel-functions-fluid-cpu-duration`) zmizela a přehled šel přečíst.
  Týdenní úklid kopií: smazáno 0; s necommitnutou prací zůstávají `vibrant-carson-dccb3a` (známá výjimka) a **nově
  `laughing-borg-11b67e`** (571 MB, 5 souborů ve `scripts/` z 11. 11. večer – splice-kotvy.json, sync-indexes, kontrola integrity
  indexů, check-fund-data; nemazat, čeká na majitele: dokončit, nebo zahodit). Měsíční CPI: hotovo 11. 11. (data do 2026-10).
  Otevřené drobnosti beze změny (4× XPASS ve zlatých případech, 17 položek NEOVERENE_VYNOSY k ověření burzou).
- 17. 11. 2026 11 UTC (denní kontrola, úterý): web běží (200, build 15. 11. 19:30 = main 78cc7ee), scraper dnes 5 179 fondů. Joby zelené
  kromě kontroly dat 16. 11. 23:47 UTC – **1 poplach: „poslední běh scraperu neuložil 10 fondů“** (XZMD, V3RP, VRVA, 2B7Q, 2B7R,
  BJLD, BJLF, HYDUS…). Příčina (log scraperu 16. 11.): zdroj u nich mezi 08:35 a 09:07 UTC vrátil profil bez názvu a bez tabulek
  („Performance tabulka nenalezena“) a scraper je záměrně nezapsal („Nezapisuji N fondů bez názvu“) – žádné přetečení ani pád dávky.
  Web chybu neměl: fondy den ukazovaly data ze 13. 11. se svým datem; dnešní běh je všechny uložil (ověřeno v DB, výnosy k 13. 11.).
  Kontrola upravena (kolo7 D): jednorázové vynechání je varování, poplach až od 10 fondů neuložených 2+ pracovní dny po sobě nebo
  50 najednou; hláška jmenuje obě příčiny. Možné zlepšení scraperu (nedělal jsem, web to nekazí): na konci běhu zopakovat fondy bez názvu.
  Usage viz tabulka: přenos dál na hraně (~10 GB z 10 GB do 7. 12.); účinek zákazu `/srovnani/porovnani` pro heritrix vyhodnotit 18. 11.
  Otevřené beze změny: 4× XPASS ve zlatých případech, 17 položek NEOVERENE_VYNOSY k ověření burzou, kopie `laughing-borg-11b67e`
  a `vibrant-carson-dccb3a` s necommitnutou prací (čeká na majitele).
- 18. 11. 2026 11–14 UTC (denní kontrola, středa): web běží (200, build 17. 11. 16:03 = main 85d919d – nasazení robots.txt pro Meta AI).
  Noční joby zelené, kontrola dat 17. 11. 23:03 UTC **bez poplachu**. **Nález: ranní scraper neuložil nic** – běh 05:00 UTC skončil
  `cancelled`, obě půlky narazily na limit 359 min při 67 % (v DB v 11:18 UTC 0 fondů s dnešním `scraping_date`). Příčina (log):
  výpadek zdroje 05:47–08:55 UTC („Read timed out“, „502 Bad Gateway“, ~250 chyb na půlku; každý fond 4 pokusy po 30 s) – za 3 hodiny
  jen ~20 fondů; scraper nahrává do DB až na konci půlky, takže limit zahodil i hotových 1 700 + 1 750 fondů. Web chybu neměl (ukazoval
  data ze 17. 11. se svým dnem „k 13. 11.“). Oprava: zdroj ověřen (profil 200 za 0,3 s), scraper spuštěn znovu 11:36 UTC
  (`workflow_dispatch`), navázal z checkpointů a 13:36 UTC skončil úspěšně včetně kontroly nahrání: **5 171 fondů s dnešním datem**,
  4 223 s výnosy k 16. 11., 804 k 13. 11. (podíl ~15 % stejný ve všech hodinách stažení – opožděná řada zdroje, ne výpadek), 0 bez názvu.
  Nezávislé ověření dne: S&P 500 TR (Yahoo ^SP500TR) 14. 11. 2025 → 16. 11. 2026 +11,42 % v USD × kurz ECB 1,1648 → 1,1014 = +17,83 %
  v EUR před poplatky; SXR8 v DB +17,56 % EUR / +18,63 % Kč (přepočet kurzem ECB 24,198 → 24,428: +18,68 %). Pokles proti včerejším
  +19,1 % je skutečný (USA 16. 11. −1,9 %). Kontrola dat po stažení (ruční běh 13:39 UTC): **bez poplachu**, 22 varování; nová prověřena:
  (1) 10 fondů dnes neuloženo (zdroj vrátil profil bez názvu) – jednorázové, mají data ze 17. 11.; (2) COPA WisdomTree Copper
  (1,5 mld. €) a dalších 16 fondů má dnes výnosy za období „—“ – chart API zdroje při výpadku nevrátilo řadu, zítra se doplní;
  (3) Brazílie 4BRZ +8,2 % k 13. 11. × IQQB +3,1 % k 16. 11. – skutečnost: IQQB.DE (Xetra, s dividendami) k 13. 11. +7,2 %, k 16. 11.
  +3,8 % (Brazílie 16. 11. −3,3 %) a fondy se liší trvale (2025 u zdroje 31,5 × 28,8 %); (4) 36B1 Dist +3,7 % × SLME Acc +5,4 %
  ke stejnému dni – známá chybějící dividenda zdroje u 36B1 (burza 36B1.DE s dividendami +4,8 až +5,0 %; SLME je v `OVERENY_VYNOS_TRIDY`).
  Srovnávač ještě ukazuje obě (cache z 12:26 UTC s daty k 13. 11., rozdíl 1,45 % těsně pod prahem 1,5 %); po obnovení cache
  (do ~12:30 UTC 19. 11.) pravidlo tříd u 36B1 ukáže „—“ – **19. 11. ověřit** (`/api/etf/screener`, IE00BDDRDW15 `_vynX`).
  (5) EBUA × EBUD (Eurizon EM Bond, +6,4 × 0,0 %, hlášeno 2. den): burzou neověřitelné (Yahoo listing nemá, velikost u zdroje chybí) – otevřené.
  Možné zlepšení scraperu (nedělal jsem; etf-astro, přes PR): nahrávat do DB po dávkách, ne až na konci půlky, a při výpadku zdroje
  zkrátit čekání (4 × 30 s na fond) – jinak výpadek zdroje ≥ 1,5 h znamená den bez dat až do opakování.
  Usage Vercelu dnes **nepřečteno** (viz tabulka). Otevřené beze změny: 4× XPASS ve zlatých případech, 17 položek NEOVERENE_VYNOSY
  k ověření burzou, kopie `laughing-borg-11b67e` a `vibrant-carson-dccb3a` s necommitnutou prací (čeká na majitele).
- 19. 11. 2026 10:30–12 UTC (denní kontrola, čtvrtek): web běží (200, build 17. 11. 16:03 = main 85d919d), scraper dnes v pořádku
  (5 185 fondů s dnešním datem, 4 238 s výnosy k 17. 11., 0 bez názvu), sync indexů zelený. Kontrola dat 18. 11. 22:39 UTC –
  **2 poplachy, oba falešné (web chybu neměl)**: (1) „počet fondů nesedí – llms.txt undefined“: `/llms.txt` se 18. 11. ~17:53 UTC
  obnovil ve chvíli, kdy se nenačetl počet fondů z DB, a vypsal větu bez čísla (záměr „raději žádné než špatné“); verze je den
  v ISR cache, sama se obnoví. Kontrola: llms.txt bez čísla = varování, jiné číslo dál poplach. (2) „osiřelé detaily ze sitemapy“
  4UBQ a AMEI: fondy klesly těsně pod práh hlavy 2 000 mil. € (DB dnes 1 967 a 1 951), sitemapa z cache je ještě měla, žebříčky
  už ne; dnes v sitemapě nejsou. Kontrola: fond do 5 % od prahu = varování, větší dál poplach. Varování „zlato“ (5×): EWG2 a TMGD
  jsou známý šum řady zdroje a web je skrývá („—“, NEOVERENE_VYNOSY) → kontrola je ze skupiny vynechává; BNQJ 3R +87 × +92 %
  ověřeno burzou – skutečnost (ZAMERNA-ROZHODNUTI.md, `OVERENE_ZLATO`). Po úpravách běh proti produkci bez poplachu (16 varování).
  Včerejší body: 36B1 ve srovnávači má výnosy „—“ (`_vynX`) ✓; COPA má v DB výnosy k 17. 11. ✓ (srovnávač z cache je ukáže po obnově).
  **Nález – web ukazuje špatné číslo, čeká na nasazení:** EBUD (IE000Y36NRJ2, Eurizon SLJ EM Bond Dist, velikost u zdroje chybí)
  má 1R +0,6 %, akumulační třída EBUA +5,9 %. Holá řada zdroje: seznam dividend prázdný, řada „s dividendami“ = bez nich, čtvrtletní
  schody proti EBUA; od vzniku 11. 3. 2025 Dist −2,99 % × Acc +5,64 % → zdroj u Dist nepočítá výplaty. Pravidlo tříd ho nechytí
  (výnosy k 16. × 17. 11.). Oprava (položka v NEOVERENE_VYNOSY → „—“) je připravená na místní větvi `oprava/ebud-neovereny`
  (jen `src/lib/vynosNeovereny.ts`), **NEnasazeno**: pravidlo rezervy CPU ≥ 15 min dnes neplatí (4 h 1 min / 4 h) a každé nasazení
  stojí ~15–25K ISR čtení → rozhodnutí majitele (hned, nebo s balíkem do ~25. 11. spolu s roboty). Do nasazení kontrola dál hlásí
  varování kolo8 B. Návrh do téhož balíku: `/llms.txt` při nenačteném počtu vyhodit výjimku (ISR ponechá poslední dobrou verzi).
  Usage Vercelu přečteno ráno (řádek 19. 11. v tabulce). Otevřené beze změny: 4× XPASS ve zlatých případech, 17 položek
  NEOVERENE_VYNOSY k ověření burzou, kopie `laughing-borg-11b67e` a `vibrant-carson-dccb3a` s necommitnutou prací (čeká na majitele).
- 20. 11. 2026 10:30–11 UTC (denní kontrola, pátek): web běží (200, build 19. 11. 18:10 = main 8a9cd4f). Za 26 h všechny joby zelené
  a **bez poplachu**: kontrola dat 19. 11. 22:43 UTC (12 známých varování), 2× smoke test a IndexNow po nasazeních 19. 11., sync
  indexů, scraper 20. 11. (5 184 fondů s dnešním `scraping_date`, 4 237 s výnosy k 18. 11., 832 k 17. 11., 0 bez názvu).
  **Egress Supabase – oprava z 19. 11. funguje**: dotaz tříd fondů z webu (GET, klient `node`) 209× za 15,5 h od nasazení
  = ~325 / 24 h (cíl < 500, dřív ~5 300; před nasazením 84–434 za hodinu, po něm 6–24). Špička 1 050 v 09:00–10:00 UTC nebyl web:
  1 038 z toho jsou zápisy scraperu (POST, `python-httpx`, dávky po 5 fondech) – postup výše upřesněn o `request.method`.
  Dashboard Supabase (Org → Usage → Egress) **nepřečten** – Chrome u Supabase není přihlášený (heslo zadává jen majitel).
  Drobnost k egressu (nedělal jsem; etf-astro, přes PR, malý přínos): scraper zapisuje s `Prefer: return=representation`, takže
  databáze každý den pošle zpět všech 5 184 celých řádků (38,5 MB JSON před kompresí) a `final_scraper.py` `_upsert` návrat
  nepoužívá → `returning='minimal'`. Usage Vercelu přečteno ráno (~09 UTC, řádek 20. 11. v tabulce) – podruhé už ne.
  **Čeká na majitele (beze změny):** nasazení opravy EBUD (větev `oprava/ebud-neovereny`; web dál ukazuje 1R +0,6 % místo „—“,
  kontrola hlásí varování kolo8 B) – nejlépe jedním balíkem do ~25. 11. s roboty (amazonbot, claudebot, příp. meta-webindexer
  do `AI_ROBOTI_BEZ_DETAILU`) a `/llms.txt` s výjimkou; jinak počítat s Pro i v prosinci (ISR Reads 950K / 1 mil., přenos 9,37 / 10 GB).
  Otevřené beze změny: 4× XPASS ve zlatých případech, 17 položek NEOVERENE_VYNOSY k ověření burzou, kopie `laughing-borg-11b67e`
  a `vibrant-carson-dccb3a` s necommitnutou prací.
- 22. 11. 2026 10:30–11 UTC (denní kontrola, neděle): web běží (200, build 21. 11. 09:11 = balík free tier). Za 26 h joby zelené
  (zlaté případy 0 selhalo / 0 XPASS, smoke test, sync indexů; týdenní přestavba 21. 11. přeskočena – nasazení mladší 6 dní; scraper
  o víkendu neběží, pátek v pořádku) kromě kontroly dat 21. 11. 20:58 UTC – **1 poplach, falešný**: „/sp500-nebo-cely-svet: S&P 500
  od 2008 14,2 % ≠ backtest 13,95 %“. Obě čísla správně: článek z ISR cache je k 19. 11., backtest měl data k 20. 11. a S&P 500
  20. 11. spadl o 3,6 % (Yahoo: SPY 715,87 → 689,81; ČNB USD 22,219 → 22,262 → v Kč −3,46 %; web 1 143 367 → 1 103 842 Kč = −3,46 %).
  Nezávislý přepočet čísla článku: SPY s dividendami 92,125 (1. 7. 2008) → 715,87 (19. 11. 2026) × kurz ČNB 15,102 → 22,219
  = 1 143 240 Kč ze 100 000 Kč = 14,17 % ročně (web 1 143 367 Kč, 14,2 %). Kontrola dřív tolerovala jen rozdíl > 1,5 dne → teď
  backtest volá s koncem v den článku („Klíčová čísla k …“), takže porovnává stejný den vždy (ověřeno: backtest k 19. 11. vrací
  přesně 1 143 367 Kč); jiný konec dat = varování. Běh proti produkci po úpravě: bez poplachu, 14 známých varování.
  Balík, bod 5: CH0109967858 má u poklesu za 3 roky „—“ + větu o třídách ✓. Supabase: dotaz tříd fondů (GET) 371 / 24 h ✓ (cíl < 500).
  Usage Vercelu přečteno ráno (~08 UTC, řádek 22. 11. v tabulce) – podruhé už ne.
  **Čeká na majitele:** (1) oprava EBUD (IE000Y36NRJ2) v balíku 21. 11. NEBYLA – větev `oprava/ebud-neovereny` není v main, web dál
  ukazuje 1R +1,0 % v Kč (akumulační třída EBUA +6,1 %; zdroj u Dist nepočítá výplaty) místo „—“. Návrh: poslat do main v pátek
  27. 11. večer místo sobotní přestavby 28. 11. (jedno nasazení, žádné navíc), nebo hned – rozhodnutí majitele (4 nasazení za 7 dní,
  čtení ISR 99,5 %). (2) Sobotní přestavby 28. 11. a 5. 12. – nechat, nebo vynechat (viz řádek 22. 11. v tabulce).
  Otevřené beze změny: 18 položek NEOVERENE_VYNOSY k ověření burzou, kopie `laughing-borg-11b67e` a `vibrant-carson-dccb3a`.
- 11. 12. 2026 ~17–19 UTC (denní kontrola, pátek; 10. 12. jen řádky usage): web běží (200, build 11. 12. 08:13), scraper, sync indexů
  a IndexNow zelené. **Nález – web ukazoval špatná čísla:** Amundi 8. 12. vyplatilo roční dividendy, zdroj justETF je nemá → u 14
  distribučních tříd výnosy nižší o 2–6 p. b. (8 z nich web ukazoval: HYS, GIL5, LYXE, GTBG, CBDG, U13E, U37H, GCBH; 6 už skrývalo
  pravidlo tříd). Ověřeno: Yahoo ex 8. 12. (HYS.MI, GIL5.L, CBDG.L, GTBG.L), akumulační třídy týž den bez propadu, u zdroje cena
  i řada „s dividendami“ stejně. Všech 14 + WINC (ex 19. 11.) do NEOVERENE_VYNOSY. Nová kontrola **kolo13** (propad ≥ 1 % bez
  výplaty u dluhopisových distribučních tříd), kolo8 B (cache srovnávače), mez konečnosti (30 min rezerva), `npm ci` ve workflow.
  **Commit jen na větvi, vyjde sobotním balíkem 12. 12.**; do té doby kontrola hlásí 3 očekávané poplachy (Nejlevnější = PR 78,
  8× Amundi, FLXD/FLXX). **13.–14. 12. ověřit:** poplachy zmizely; FLXD, FLXX (ex 10. 12., dividendový výnos v DB 2,87 / 1,59 %
  chybí nová výplata), GBHG, TFGD, TAGD (ex 10. 12., Yahoo) – zda zdroj výplaty doplnil, jinak NEOVERENE_VYNOSY (kolo13 je po
  pondělním stažení nahlásí). Hromadné dotazy na justETF z jednoho počítače končí 429 po ~500 požadavcích.
  **⚠ Nasazení 11. 12. 08:13 UTC:** push řádku kontroly Vercelu (eb42c33) do main nasadil 3 čekající mobilní commity o den dřív
  (4. produkční nasazení za 7 dní) – úloha `vercel-limit-kontrola` má `git push origin HEAD:main` přímo v zadání. Bod o 3
  nenasazených commitech výše tím už neplatí; zákaz pushe do main platí dál do sobotního balíku.
  Supabase 11. 12.: dotaz tříd fondů (GET) 532 / 24 h – těsně nad cílem 500 (dřív ~325–424; dnes 2 nasazení buildu), sledovat.
- 14. 12. 2026 (denní kontrola, pondělí): web 200, scraper (14. 12. 05:00 UTC) a sync indexů zelené. Jediný poplach kontroly dat
  = délka titulků/popisků nových stránek (/dane-z-etf 72 zn., /cisty-plat 66, /dip popisek 165) – SEO kosmetika, ne chyba dat;
  oprava (jen varování) z 13. 12. byla jen lokálně → sloučeno s origin/main a poslána do main (diff proti nasazenému 2c126a3
  jen `scripts/` + `*.md` → Vercel build přeskočí). Usage Vercelu dnes nepřečteno (viz řádek v tabulce, pokud doplněn).
  14. 12.: Usage Vercelu nepřečteno (Chrome se při přechodu na podstránku odpojil; hlavní stránka ukázala, že plán je dál Pro,
  cyklus 7. 12.–7. 1., 3,07 / 20 $). Naposledy 9. 12.: čtení 97 %, pod 90 % ~17. 12. → Pro zatím nerušit.
- 16. 12. 2026 ~11:20–15:30 UTC (denní kontrola, středa): web 200. Ranní kontrola dat 2 poplachy: kolo13 TAEH + LYQY (čekaly
  od 15. 12. – **skutečná chyba na webu, nasazeno hned**) a SPQH („Quarterly Tail Hedge“ v žebříčku S&P 500). Prověřením dávky
  výplat z 10. 12. celkem **12 distribučních tříd** se zdrojem bez výplaty → NEOVERENE_VYNOSY (TAEH, TAGD, LYQY, FVUI, SCOR,
  SMLD, EUAI, ENCD, EBGD, D6RJ, FLXD, 6PSE). Opční strategie pryč z žebříčků S&P 500 a stříbra (YSLV). Nová kontrola **kolo14**
  (burza Yahoo × zdroj, výplaty ≥ 1 % ceny, všechny distribuční třídy; ~8 min). Budoucí ceník XTB = varování, poplach až od dne
  účinnosti (**30. 12.: projít nový ceník a aktualizovat brokerData.ts**). Nasazení: 1. pokus (df51ba9) spadl – databáze ve
  13:40 UTC po stažení dat vrátila 6× chybu 500; 2. pokus (103fe22, víc opakovaných pokusů u dne dat a dvojic) READY, build
  14:05 UTC, ověřeno na produkci. Sobotní přestavba 19. 12. se tím přeskočí (produkce < 6 dní). Lokální build si chybu dotazu
  u dvojice uložil jako 404 (8 populárních dvojic) – proto opakování v getComparisonETFData; po nasazení všech 8 = 200.
  **Sledovat:** VDIV (10,7 mld. €, ex 2. 12. 0,65 %), TRET, FLXX, XY7D, SY7D – výplaty pod 1 % zdroj zatím nemá (kolo7 C je
  drží jako varování, po 3 týdnech ~23. 12. poplach). BSTC velikost 1,59 × emitent 2,97 mil. € (job doplnkove_fondy není v main).
- 17. 12. 2026 ~11–12 UTC (denní kontrola, čtvrtek; usage Vercelu ráno – řádek 17. 12. v tabulce): web 200, build 16. 12. 14:05.
  Scraper 17. 12. všechny joby zelené (5 252 fondů, 0 bez Kč přepočtu), job `doplnkove_fondy` (BlueSphere) už je v main a běží ✓
  (1M ověřeno burzou: SPY −5,9 %, BSUC −6,1 %). Kontrola dat na dnešních datech: 2 poplachy. (1) Dividendový žebříček EXXW 2,89 ×
  DB 4,79 % – DB správně (Yahoo 1,48 € / 31,0 €), stránka z cache ~21 h z doby, kdy stará výplata z 12M okna vypadla a novou zdroj
  ještě neměl → kontrola: starší vykreslení + DB potvrzená burzou = varování. (2) **HEMA (IE000KCS7J59) 6M −13,0 % je asi o 1,2 p. b.
  níž** – vadný bod zdroje 15. 6. 2026 (HEMA +3,8 % × H410/IS3N/XMME +2,3–2,5 %; na LSE obě třídy HSBC shodně). Zítřejším stažením
  začne 6M okno 16. 6. a bod vypadne → nenasazováno; **18. 12. ověřit**, že poplach kolo10 H410 zmizel.
  **Do příštího balíku webu:** z NEOVERENE_VYNOSY smazat 15 položek „dividenda“, které zdroj doplnil (web u nich zbytečně ukazuje
  „—“; ověřit burzou); XTB nový ceník od 30. 12.; CPI 2026-11 (`generuj-cpi-a-sazby.py`). VDIV: zdroj dál nemá dividendu z 2. 12.
  (~0,7 %), kolem 23. 12. se z varování stane poplach.
- 18. 12. 2026 (Vercel usage, Chrome připojen, plán stále **Pro**, cyklus od 7. 12.; 30 dní = 18. 11.–18. 12.): **POPLACH**.
  ISR Reads 970 469 (97 % ✗, limit Hobby 1 mil.; denně 15.–17. 12. ~50K/56K/53K → při Hobby by přetekl za 1–2 dny), přenos
  Fast Origin 8,88 GB (89 %; projekce za 7 dní ~9,4 GB = 94 % ✗; denně 15.–17. 12. ~435/485/470 MB), CPU 1 h 55 min (48 % ✓),
  zápisy 70 670 (35 % ✓). Roboti 24 h: meta-webindexer 48 (68 % z cache), meta-externalagent 86 (84 %), amazonbot nebyl v top 10
  (nepřečteno). Produkční nasazení za 7 dní: 3× Ready (11., 12., 16. 12.) + 1× Error (16. 12., df51ba9). **Zrušit Pro: NE.**
  Odhad pod 90 % u všech metrik: ne dříve než ~25.–27. 12. při denním čtení ≤ 25K a přenosu ≤ 200 MB. Návrh (majitel): nenasazovat;
  zvážit kroky z výčtu výše (dynamicParams na /srovnani/[pair], cache /srovnani/porovnani), bez blokování vyhledávačů a bez ořezu obsahu.
- 19. 12. 2026 (Vercel usage, Chrome připojen, plán stále **Pro**, cyklus od 7. 12.; 30 dní = 19. 11.–19. 12.): **POPLACH**.
  ISR Reads 947 430 (95 % ✗; limit Hobby 1 mil.), přenos Fast Origin ~9 GB (zobrazeno zaokrouhleně, ≈ 90 % ✗ na hraně), CPU 1 h
  (zobrazeno zaokrouhleně, < 2 h ✓), zápisy 69 980 (35 % ✓), volání 56,8K (6 % ✓). ISR Reads 18. 12. ≈ 28K (odečteno z grafu
  ~11 UTC, zdroj Usage/isr-reads). Projekce na 26. 12.: při 25K/den ~870K (87 % ✓), při 28K ~890K (89 %), při 33K ~925K (92 % ✗).
  Roboti 24 h (Observability → Bot Name, top 10): seznambot 673 (15 % z cache), facebookexternalhit 326 (100 %), bingbot 245,
  meta-webindexer 30 (86 % z cache), meta-externalagent 76 (82 %); amazonbot mimo top 10 (< 13 požadavků). Produkční nasazení
  za 7 dní: 3× Ready (11., 12., 16. 12.) + 1× Error (16. 12., df51ba9). **Zrušit Pro: NE.** Verdikt se posune na den, kdy průměr
  čtení za 30 dní klesne pod ~27K/den (odhad ~26.–28. 12., pokud nebude další nasazení). Stav: nic nenasazeno, nic neměněno.
| **25. 12. ~dopoledne (Pro, cyklus 7. 12.–7. 1.; Chrome připojen, výzva 2FA neodklikávána)** | 1 h 50 min / 4 h (46 %) ✓ (cyklus 1 h 9 min) | **≈ 8,8–9,0 GB / 10 GB (≈ 89 %)** ✗ těsně; cyklus 5,80 GB za 19 dní (~305 MB/den), cíl 200 MB ✗; projekce ~9 GB (≈ 90 %) za 7 dní | 67 000 / 200 000 (≈ 34 %) ✓ (cyklus 45 069) | **ISR Reads: cyklus 640 101 za 19 dní; klouzavých 30 dní ≈ 930–960K (≈ 93–96 %) ✗ POPLACH** (odhad, z denních grafů; 24. 12. 968K). Dny odcházející z okna (26. 11.–6. 12.) ≈ 26K/den; přidání 25.–30. 12. při ~30K/den okno nesníží → pod 900K až při ≤ ~20K/den, tj. nejdřív **~1.–5. 1. 2027**, při ~30K/den vůbec. **Roboti (24 h)**: seznambot 815 (13 % z cache), facebookexternalhit 316 (100 %), bingbot 222, meta-externalagent 100 (90 %), meta-webindexer 48 (83 %, pravidlo drží); amazonbot mezi top 10 není. **Nasazení za 7 dní (18.–25. 12.): 3 Ready produkční** (21. 12. bad5bd0 + f119659; 22. 12. fbd8b89) – víc než 1. Zrušit Pro: NE. Nic nenasazovat do ~5. 1. kromě opravy dat. Záznam: větev vylepseni-stranek. |
| **27. 12. ~09:40 UTC (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 27. 11.–27. 12., „Last 30 Days“; Chrome připojen)** | 1 h (zaokrouhleně, cyklus) ✓ (< 25 %) | **9 GB / 10 GB (≈ 90 %, zaokrouhleně)** ✗ na hraně; cyklus 6 GB za 20 dní; cíl ≤ 200 MB/den ✗ | 66,95K / 200K (≈ 33 %) ✓ | **ISR Reads 1,01 mil. (≈ 101 %, zobrazeno „1.01M“) ✗ POPLACH** – nad limitem Hobby. Cyklus 702,9K za 20 dní (7.–27. 12.); denní čtení z grafu: 26. 12. ~30K, 27. 12. ~6K (částečně). Okno 27. 11.–6. 12. ≈ 286K (27. 11. ~50K, 4. 12. ~31K, 5. 12. ~39K, ostatní ~20–27K, 6. 12. odhad). **Roboti 24 h** (Observability → Bot Name, top 10): claudebot 807 (50 % z cache), google-inspectiontool 398 (93 %), facebookexternalhit 328 (100 %), seznambot 262 (21 %), bingbot 239 (78 %), meta-externalagent 111 (85 %); **meta-webindexer a amazonbot mimo top 10 (< 40) ✓**. **Produkční nasazení za 7 dní: 3× Ready** (21. 12. bad5bd0 + f119659 – opravy dat/dividend; 22. 12. fbd8b89) → víc než 1; nic nového od 22. 12. **Projekce ISR:** z okna odcházejí 27. 11.–5. 12. (~29K/den). Při 20K/den klesne pod 900K (90 %) **~8. 1. 2027**; při 25K/den ~20. 1.; při 30K/den nikdy. Na Hobby by to dnes znamenalo pauzu webu. **Zrušit Pro: NE** (rozhodnutí majitele). **Návrhy pro majitele (nic nezměněno):** claudebot (nejvyšší počet požadavků, dnes nerestriktovaný, není vyhledávač) – zvážit Disallow jako u meta/amazon; ověřit, co stojí za čtením 16. 12. (~55K) a 23. 12. (~57K). Záznam: větev vylepseni-stranek; do main nepushováno (23 souborů v `src` se liší od main, čekají na balík). |
| **29. 12. ~08:30 UTC (Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 29. 11.–28. 12. „Last 30 Days“; Chrome připojen)** | 1 h 53 min / 4 h (47 %) ✓ | **9,27 GB výstup + 0,05 GB vstup ≈ 9,3 GB / 10 GB (≈ 93 %)** ✗ POPLACH; denně z grafu 27. 12. ~0,6 GB, 28. 12. ~0,3 GB; cíl ≤ 200 MB/den ✗ | 67,2K / 200K (≈ 34 %) ✓ | **ISR Reads 1 029 377 / 1 mil. (≈ 103 %) ✗ POPLACH** – nad limitem Hobby už teď. Cyklus 800,7K za 22 dní (7.–29. 12.; 29. 12. jen částečně ~10K). Denně z grafu: 27. 12. ~65K (max), 28. 12. ~28K (včerejšek; cíl ≤ 20K ✗ mírně, klidný den před balíkem 33–39K ✓). Okno 29. 11.–6. 12. ≈ 190K (~25K/den). **Projekce (opraveno odpoledne):** průměr 22.–28. 12. je ~41K/den, ne 28K → beze změny okno pod limit NEKLESNE; viz „Rozbor 29. 12.“ pod tabulkou. Function Invocations cyklus 40,8K ✓. **Roboti 24 h** (Observability → Bot Name, top 9): exasearchbot 547 (10 % z cache – nový velký zdroj, bez cache), facebookexternalhit 326 (100 %), bingbot 258 (64 %), seznambot 191 (22 %), meta-externalagent 111 (72 % z cache; před balíkem ~490), claudebot 55 (62 %); **meta-webindexer a amazonbot mimo top 9 ✓** (částečně – druhá stránka nečtena). **Produkční nasazení za 7 dní: 2× Ready** (22. 12. fbd8b89, 27. 12. 347191d) → víc než 1 ✓ (nebyla třeba další akce). **Zrušit Pro: NE** – dnes by Hobby pozastavil web (ISR i přenos nad limity). Záznam: větev vylepseni-stranek; do main nepushováno. Pozor: rozdíl 23 souborů v `src` NENÍ čekající balík – ty změny už v main (a na webu) jsou, větev je pozadu. |
| **29. 12. ~09:35 CET (ranní úloha vercel-limit-kontrola; Pro, cyklus 7. 12.–7. 1.; klouzavých 30 dní 29. 11.–29. 12., „Last 30 Days“; Chrome připojen, 2FA neodklikávána)** | 1 h 53 min / 4 h (47 %) ✓ | 9,33 GB / 10 GB (93 %) ✗ (příchozí 48 MB, odchozí 9,28 GB; denní ~300 MB) | 67 208 / 200 000 (34 %) ✓ | **ISR Reads 1 029 936 / 1 mil. (103 %) ✗ POPLACH**; funkce 60 047 volání (6 %) ✓. Plán stále **Pro** – zrušení se nestalo, verdikt k zrušení dnes NEVYCHÁZÍ. Nasazení za 7 dní: 2 Ready produkce (22. 12. fbd8b89…, 27. 12. 347191d dividendy) + 4 CANCELED (22.–26. 12.). Roboti 24 h (Bot Name, 1. ze 3 stran): meta-externalagent 120 (73,5 % z cache), exasearchbot 547, facebookexternalhit 391 (98,9 %); amazonbot a meta-webindexer nebyly na 1. straně – nezkontrolováno. Projekce: ISR Reads zůstane nad 100 % dokud denní čtení neklesnou pod ~30 K; přenos ~9,3–9,8 GB. Majitel: rozhodnout o Hobby / zkušebním pravidle firewallu (viz 29. 12. výše). |

**Rozbor 29. 12. 2026 – kdo čte ISR** (Observability → CDN Requests → query, `cacheResult:PRERENDER`):
- 30 dní: HTML 25K požadavků, `text/x-component` (přednačítání + kliknutí) 24K. 7 dní: HTML 9K, x-component 4,9K; čtení 286K jednotek.
- 7 dní podle robota: bez označení 9,4K, seznambot 3,4K, exasearchbot 780, claudebot 252. Meta 93 – pravidlo dodržuje.
- Špičky = maskované stahovače ze serveroven: Contabo 27. 12. 1,3K stránek za ~2 h (Chrome 157/Mac), Google Cloud ~17. 12. 1,4K
  (Chrome 131/Windows), Webglobe ~23. 12. 585. Tencent po blokaci SG/CN (20. 12.) chodí v malém z jiných zemí. Seznam má nárazy ~500/h.
- Naše skripty (`node`, síť O2) 723 čtení za 30 dní.
- Firewall: 1 vlastní pravidlo z 3 (Hobby); omezení počtu požadavků Hobby = 1 pravidlo, okno max. 10 min.
- **Firewall 29. 12. (majitel „ano“): pravidlo „Limit stahovacu (ZKUSEBNE jen zapis)“, akce Log – nikoho neomezuje, nemazat ani nezapínat
  naostro bez souhlasu majitele.** Cesty /etf/… a /srovnani/…, bez přednačítání; vyhledávače a AI roboti vyjmuti podle jména. Limit
  40 stránek / 10 min v něm zatím není: na Pro stojí 0,50 $ / mil. požadavků (na Hobby 1 mil. v ceně). Vyhodnocení 31. 12.
- Model okna: beze změny nikdy pod 1 mil.; jen přednačítání = na hraně; přednačítání + omezení stahovačů (~22K/den) = pod 1 mil.
  ~13.–20. 1., pod 90 % ~18.–28. 1. 2027. Do obnovení Pro 7. 1. to nevyjde. Nejistota: úspora obou zásahů je odhad.
- **Vyhodnocení zkušebního pravidla 31. 12. 2026 (nic nezapnuto, čeká na „ano“ majitele):** za poslední den zapsalo ~580 požadavků (Tencent po
  1–4 z mnoha adres, náš `node`, jednotlivci). Přes 40 stránek / 10 min z jedné adresy za 24.–31. 12. šly jen: Contabo 27. 12. (4 adresy,
  2 okna: 431+291 a 182+146+138+68) a **naše denní kontrola dat na GitHubu** (`node`, síť Microsoft, 117 stránek v jednom okně, každý den);
  dřív i `node` z Macu (O2). Limit by tedy rozbil kontrolu dat → před zapnutím výjimka `^node$` (nebo vlastní User-Agent
  „etfpruvodce…“ ve skriptech, ten už výjimku má). Vyhledávače a velcí AI roboti v zápisech nejsou; chybí jen `AzureAI-SearchBot` (4 zápisy) → doplnit.
  Český návštěvník: celá síť O2 37 stránek za 7 dní, T-Mobile a Vodafone v žebříčku sítí níž.
  Úspora: Contabo ~1 016 z ~1 400 stránek ≈ 20K čtení (7 % týdne); Google Cloud 17. 12. (1 adresa, 1,4K) odhadem ~1,1K stránek → dohromady
  ~40K čtení za 30 dní ≈ 4 % limitu. Webglobe 23. 12. (nejvýš 5 na adresu) ani Tencent limit nezachytí. Samo na Hobby nevrátí.
