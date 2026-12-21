#!/usr/bin/env python3
"""Měření 2: jak přesně jde ze seznamu výplat zdroje předpovědět další výplatu.

Pro každou skutečnou výplatu e (ze seznamu zdroje, = ex-den) vezmu seznam, jak by vypadal BEZ ní (jen starší výplaty,
okno W měsíců), a spočítám očekávaný den podle dvou předpovědí:
  M = poslední výplata + medián rozestupů (jako dividendaPoTerminu),
  V = výročí: loňská výplata ve stejné části roku + 365 dní (nejbližší výročí po poslední výplatě).
chyba = skutečný − očekávaný den (kladná = výplata přišla později, než kalendář čekal).
Pro rezervu R dní: pravidlo začne hlásit v den očekávaný + R + 1.
  chyba > R  → pravidlo by hlásilo (chyba − R) dní PŘED výplatou = zbytečné skrytí,
  chyba ≤ R  → pravidlo zachytí chybějící výplatu (R − chyba + 1) dní po ex-dni.
"""
import json, os, statistics as st, sys
from datetime import date, timedelta
from collections import Counter, defaultdict

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
fondy = {f['isin']: f for f in json.load(open(f'{D}/vyber.json'))}
iso = date.fromisoformat
OBVYKLE = [('month', 31), ('quarter', 92), ('semi', 183), ('half', 183), ('annual', 365), ('year', 365)]
def obvykle(fr):
    fr = (fr or '').lower()
    for k, v in OBVYKLE:
        if k in fr: return v
    return None

def mes_zpet(d, m):
    t = d.year * 12 + d.month - 1 - m
    r, mm = divmod(t, 12)
    import calendar
    return date(r, mm + 1, min(d.day, calendar.monthrange(r, mm + 1)[1]))

def pred_median(sez, fr, okno_od):
    s = [d for d in sez if d >= okno_od]
    if not s: return None
    gaps = sorted((b - a).days for a, b in zip(s, s[1:]))
    ob = obvykle(fr)
    g = gaps[len(gaps) // 2] if len(gaps) >= 2 else ob
    if not g: return None
    if ob and (g > ob * 1.6 or g < ob * 0.6): return None
    return s[-1] + timedelta(days=g)

def pred_vyroci(sez, fr, okno_od):
    """Nejbližší výročí (p + 365) některé výplaty v okně, které leží aspoň půl obvyklého rozestupu po poslední výplatě."""
    s = [d for d in sez if d >= okno_od]
    if not s: return None
    ob = obvykle(fr)
    if not ob: return None
    posl = s[-1]
    kand = sorted(p + timedelta(days=365) for p in s if p + timedelta(days=365) > posl + timedelta(days=ob * 0.5))
    return kand[0] if kand else None

T0, T1 = date(2025, 1, 1), date(2026, 10, 31)
vysl = defaultdict(list)   # (predpoved, okno, frekvence) -> [chyba]
bez = Counter(); celkem = Counter()
radky = []
for isin, f in fondy.items():
    S = sorted({iso(d) for d, c in json.load(open(f'{D}/zdroj/{isin}.json'))['dividendy']})
    fr = f['distribution_frequency']; ob = obvykle(fr)
    kat = {31: 'měsíčně', 92: 'čtvrtletně', 183: 'pololetně', 365: 'ročně'}.get(ob, 'neznámá')
    for i, e in enumerate(S):
        if not (T0 <= e <= T1) or i == 0: continue
        drive = S[:i]
        for okno in (14, 26):
            od = mes_zpet(e, okno)
            for jm, fn in (('M', pred_median), ('V', pred_vyroci)):
                celkem[(jm, okno, kat)] += 1
                p = fn(drive, fr, od)
                if p is None: bez[(jm, okno, kat)] += 1; continue
                vysl[(jm, okno, kat)].append((e - p).days)
                if okno == 26: radky.append((jm, kat, isin, e.isoformat(), (e - p).days, bool(f['bezDvojcete'])))
            # K = kombinace: výročí, když je, jinak medián
            celkem[('K', okno, kat)] += 1
            p = pred_vyroci(drive, fr, od) or pred_median(drive, fr, od)
            if p is None: bez[('K', okno, kat)] += 1
            else: vysl[('K', okno, kat)].append((e - p).days)
json.dump(radky, open(f'{D}/chyby_predpovedi.json', 'w'))

def pct(xs, q):
    xs = sorted(xs); return xs[min(len(xs) - 1, int(q * len(xs)))]
print(f'Výplaty {T0} – {T1}, {len(fondy)} tříd. chyba = skutečný − očekávaný den.\n')
print(f'{"předp.":<7}{"okno":<5}{"frekvence":<11}{"výplat":>7}{"bez př.":>8}  {"p5":>5}{"p25":>5}{"med":>5}{"p75":>5}{"p90":>5}{"p95":>5}{"p99":>5}  |chyba|≤3 ≤7 ≤10 ≤14 (podíl %)')
for jm in ('M', 'V', 'K'):
    for okno in (14, 26):
        for kat in ('měsíčně', 'čtvrtletně', 'pololetně', 'ročně', 'neznámá'):
            x = vysl.get((jm, okno, kat), [])
            if not x: continue
            sh = [100 * sum(1 for v in x if abs(v) <= k) / len(x) for k in (3, 7, 10, 14)]
            print(f'{jm:<7}{okno:<5}{kat:<11}{celkem[(jm, okno, kat)]:>7}{bez[(jm, okno, kat)]:>8}  ' + ''.join(f'{pct(x, q):>5}' for q in (.05, .25, .5, .75, .9, .95, .99)) + '  ' + ' '.join(f'{s:.0f}' for s in sh))
    print()

# Rezerva R: podíl výplat, kde by pravidlo hlásilo předčasně (zbytečné skrytí), průměr dní; a zpoždění zachycení.
print('REZERVA (okno 26 měsíců) – na jednu výplatu: zbytečně skryto = hlásí před ex-dnem; zachycení = dní po ex-dni, kdy začne hlásit')
for jm in ('M', 'V', 'K'):
    for kat in ('měsíčně', 'čtvrtletně', 'pololetně', 'ročně'):
        x = vysl.get((jm, 26, kat), [])
        if not x: continue
        print(f'  {jm} {kat} (n={len(x)})')
        for R in (0, 3, 5, 7, 10, 14, 21):
            pred = [v - R for v in x if v > R]
            po = [R - v + 1 for v in x if v <= R]
            print(f'     R={R:>2}: předčasně u {100*len(pred)/len(x):>4.1f} % výplat (∅ {sum(pred)/max(1,len(pred)):.0f} dní, celkem {sum(pred)/len(x):.2f} dne/výplatu); zachycení medián {st.median(po) if po else 0:.0f}, p90 {pct(po, .9) if po else 0} dní po ex-dni')
