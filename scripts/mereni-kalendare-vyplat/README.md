# Měření spolehlivosti kalendáře výplat (3. 12. 2026)

Podklad pro pravidlo `src/lib/kalendarVyplat.ts` a zápis „Kalendář výplat“ v `ZAMERNA-ROZHODNUTI.md`. Jednorázové
skripty mimo kód webu (pravidlo č. 1: ověřovat z holých dat, ne vlastním nástrojem). Data se stahují do `data/`
(není v gitu): ~272 volání chart API zdroje a ~300 volání Yahoo – nepouštět opakovaně bez důvodu.

    node stahni.mjs        # DB + seznam výplat zdroje od 6/2023 + Yahoo (události výplat) pro 272 největších distribučních tříd
    node vzor.mjs          # třídy se schodem proti akumulačnímu dvojčeti (nezávislá pravda) → data/vzor.json
    python3 analyza1.py    # seznam zdroje × burza: úplnost, posun data, co dnes chybí (→ data/chybi_ted.json)
    python3 analyza2.py    # chyba předpovědi kalendáře podle četnosti a rezervy
    python3 analyza3.py    # navržené pravidlo den po dni: zbytečné skrytí, zachycení, snímek proti burze
    node overeni-ts.mjs    # pravidlo webu (TypeScript) nad snímkem DB – musí vyjít stejně jako analyza3

Pravidlo v `analyza3.py` (varianta „posledni3“) je samostatný přepis v Pythonu; `overeni-ts.mjs` ověřuje, že kód webu
dává na skutečném snímku tytéž třídy. Datum snímku (2. 12. 2026) je ve skriptech napevno.
