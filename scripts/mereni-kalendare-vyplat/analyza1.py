#!/usr/bin/env python3
"""Měření 1: jak seznam výplat zdroje sedí s burzou (Yahoo) – úplnost, posun data, zpoždění připsání (stav 2. 12. 2026)."""
import json, glob, os, statistics as st
from datetime import date, timedelta
from collections import Counter, defaultdict

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
DNES = date(2026, 12, 2)
fondy = {f['isin']: f for f in json.load(open(f'{D}/vyber.json'))}
iso = date.fromisoformat

def nacti(isin):
    try:
        z = json.load(open(f'{D}/zdroj/{isin}.json')); y = json.load(open(f'{D}/yahoo/{isin}.json'))
    except FileNotFoundError:
        return None
    S = sorted((iso(d), c) for d, c in z['dividendy'])
    Y = sorted((iso(d), c) for d, c in (y or {}).get('dividendy', []))
    cena = {iso(d): c for d, c, *_ in (y or {}).get('rada', [])}
    return S, Y, cena, (y or {}).get('sym')

def cena_k(cena, d):
    for i in range(0, 8):
        if d - timedelta(days=i) in cena: return cena[d - timedelta(days=i)]
    return None

vse = {i: nacti(i) for i in fondy}
vse = {i: v for i, v in vse.items() if v}
print(f'fondů s daty: {len(vse)}; se seznamem zdroje: {sum(1 for v in vse.values() if v[0])}; s výplatami na burze: {sum(1 for v in vse.values() if v[1])}')

# ── A) Historie 1. 9. 2023 – 30. 9. 2026: výplaty burzy × seznam zdroje (±10 dní) ──
OD, DO = date(2023, 9, 1), date(2026, 9, 30)
posuny = Counter(); nenalezeno = []; celkem = 0; fondy_s_dirou = set()
zdroj_navic = 0; zdroj_celkem = 0
for isin, (S, Y, cena, sym) in vse.items():
    if not Y or not S: continue
    for d, c in Y:
        if not (OD <= d <= DO): continue
        p = cena_k(cena, d)
        if not p or c / p < 0.001: continue
        celkem += 1
        nej = min(S, key=lambda s: abs((s[0] - d).days))
        if abs((nej[0] - d).days) <= 10: posuny[(nej[0] - d).days] += 1
        else:
            nenalezeno.append((isin, fondy[isin]['primary_ticker'], sym, d.isoformat(), round(100 * c / p, 2)))
            fondy_s_dirou.add(isin)
    for d, c in S:
        if not (OD <= d <= DO): continue
        zdroj_celkem += 1
        if not any(abs((y[0] - d).days) <= 10 for y in Y): zdroj_navic += 1
print(f'\nA) HISTORIE {OD} – {DO}: výplat na burze {celkem}, z toho zdroj má (±10 dní) {sum(posuny.values())} = {100*sum(posuny.values())/celkem:.1f} %, NEMÁ {len(nenalezeno)} ({len(fondy_s_dirou)} fondů)')
print('   posun data zdroj − burza (dny):', dict(sorted(posuny.items())))
print(f'   výplat ve zdroji {zdroj_celkem}, z toho burza (Yahoo) nemá {zdroj_navic}')
podle_f = Counter(x[0] for x in nenalezeno)
print('   fondy s výplatou, kterou zdroj trvale nemá (počet):', podle_f.most_common(12))
for x in nenalezeno[:25]: print('    ', x)

# ── B) Stav dnes: výplaty burzy za posledních 120 dní – má je zdroj? Podle stáří. ──
print('\nB) STAV 2. 12. 2026 – výplaty burzy podle stáří (dny od ex-dne): má zdroj / nemá')
koše = [(0, 3), (4, 7), (8, 14), (15, 21), (22, 30), (31, 45), (46, 60), (61, 90), (91, 120)]
tab = defaultdict(lambda: [0, 0]); chybi_ted = []
for isin, (S, Y, cena, sym) in vse.items():
    if not Y: continue
    for d, c in Y:
        st_ = (DNES - d).days
        if not (0 <= st_ <= 120): continue
        p = cena_k(cena, d)
        if not p or c / p < 0.001: continue
        ma = any(abs((s[0] - d).days) <= 10 for s in S)
        for a, b in koše:
            if a <= st_ <= b: tab[(a, b)][0 if ma else 1] += 1
        if not ma: chybi_ted.append((st_, isin, fondy[isin]['primary_ticker'], fondy[isin]['fund_provider'], fondy[isin]['distribution_frequency'], d.isoformat(), round(100 * c / p, 2), fondy[isin]['bezDvojcete']))
for k in koše:
    a, b = tab[k]
    print(f'   {k[0]:>3}–{k[1]:<3} dní: má {a:>3}, nemá {b:>3}' + (f'  → nemá {100*b/(a+b):.0f} %' if a + b else ''))
print(f'   dnes chybí u zdroje {len(chybi_ted)} výplat ({len(set(x[1] for x in chybi_ted))} fondů), z toho bez dvojčete {len(set(x[1] for x in chybi_ted if x[7]))} fondů')
print('   podle emitenta:', Counter(x[3] for x in chybi_ted).most_common(8))
print('   podle frekvence:', Counter(x[4] for x in chybi_ted).most_common(8))
print('   podle ex-dne:', Counter(x[5] for x in chybi_ted).most_common(12))
json.dump(chybi_ted, open(f'{D}/chybi_ted.json', 'w'))

# Emitent × ex-den: u výplat se stejným ex-dnem (iShares 19. 11.) – kolik jich zdroj už má?
print('\n   ex-dny posledních 45 dní s ≥ 4 fondy: má / nemá')
exd = defaultdict(lambda: [0, 0])
for isin, (S, Y, cena, sym) in vse.items():
    for d, c in Y:
        if 0 <= (DNES - d).days <= 45:
            p = cena_k(cena, d)
            if p and c / p >= 0.001:
                exd[(fondy[isin]['fund_provider'], d.isoformat())][0 if any(abs((s[0] - d).days) <= 10 for s in S) else 1] += 1
for k, (a, b) in sorted(exd.items(), key=lambda x: x[0][1]):
    if a + b >= 4: print(f'     {k[1]} {k[0]:<12} má {a:>3}, nemá {b:>3}')
