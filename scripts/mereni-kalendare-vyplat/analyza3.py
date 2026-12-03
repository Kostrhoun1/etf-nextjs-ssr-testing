#!/usr/bin/env python3
"""Měření 3: navržené pravidlo den po dni.
 (i)   zbytečné skrytí: zdroj připisuje hned (seznam k dni t = všechny výplaty ≤ t) → každé hlášení je zbytečné;
 (ii)  zachycení: výplata e u zdroje chybí → kolikátý den po ex-dni pravidlo začne hlásit;
 (iii) stav 2. 12. 2026 proti burze (Yahoo): třídy bez dvojčete – trefy / zbytečná / nezachycená;
 (iv)  třídy S dvojčetem: kalendář × vzor „schod“ proti akumulační třídě (nezávislá pravda z DB).
"""
import json, os, calendar, statistics as st
from datetime import date, timedelta
from collections import Counter, defaultdict

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
fondy = {f['isin']: f for f in json.load(open(f'{D}/vyber.json'))}
vz = json.load(open(f'{D}/vzor.json')); VZOR = {x['isin']: x for x in vz['vzor']}
iso = date.fromisoformat
OBV = [('month', 31), ('quarter', 92), ('semi', 183), ('half', 183), ('annual', 365), ('year', 365)]
def obvykle(fr):
    fr = (fr or '').lower()
    return next((v for k, v in OBV if k in fr), None)
def mes_zpet(d, m):
    t = d.year * 12 + d.month - 1 - m; r, mm = divmod(t, 12)
    return date(r, mm + 1, min(d.day, calendar.monthrange(r, mm + 1)[1]))

def ocekavana(sez, fr, k, okno=26, varianta='pravidelny'):
    """(očekávaný den, rozestup) nebo None. sez = vzestupné dny výplat (jakékoli), k = den, ke kterému se ptáme."""
    od = mes_zpet(k, okno)
    d = [x for x in sez if od <= x <= k]
    if not d: return None
    gaps = [(b - a).days for a, b in zip(d, d[1:])]
    ob = obvykle(fr)
    if varianta == 'posledni3':
        v_rozsahu = lambda x: ob and 0.6 * ob <= x <= 1.6 * ob
        if len(gaps) >= 2:
            posl = gaps[-3:]
            g = sorted(posl)[len(posl) // 2]
            if sum(1 for x in posl if abs(x - g) <= max(10, 0.25 * g)) < 2 or (ob and not v_rozsahu(g)):
                if v_rozsahu(gaps[-1]): g = ob
                else: return None
        elif len(gaps) == 1:
            if not v_rozsahu(gaps[0]): return None
            g = gaps[0]
        elif ob: g = ob
        else: return None
        return d[-1] + timedelta(days=g), g
    if len(gaps) >= 2:
        g = sorted(gaps)[len(gaps) // 2]
        if varianta == 'stitek':
            if ob and (g > ob * 1.6 or g < ob * 0.6): return None
        else:
            blizko = sum(1 for x in gaps if abs(x - g) <= max(10, 0.25 * g))
            if blizko < 0.75 * len(gaps): return None
    elif ob:
        g = ob
        if gaps and not (0.6 * ob <= gaps[0] <= 1.6 * ob): return None
    else:
        return None
    return d[-1] + timedelta(days=g), g

def hlasi(sez, fr, k, R, CAP, **kw):
    o = ocekavana(sez, fr, k, **kw)
    if not o: return False
    po = (k - o[0]).days
    return R < po <= CAP

S = {i: sorted({iso(d) for d, c in json.load(open(f'{D}/zdroj/{i}.json'))['dividendy']}) for i in fondy}
BEZ = [i for i, f in fondy.items() if f['bezDvojcete']]
T0, T1 = date(2025, 1, 1), date(2026, 10, 31)
dny = [T0 + timedelta(days=n) for n in range((T1 - T0).days + 1)]

print(f'tříd bez dvojčete ve vzorku: {len(BEZ)}; z toho se seznamem výplat: {sum(1 for i in BEZ if S[i])}')
for varianta in ('stitek', 'posledni3'):
    # kolik tříd má k 30. 11. 2026 vůbec předpověď
    ma = sum(1 for i in BEZ if ocekavana(S[i], fondy[i]['distribution_frequency'], date(2026, 11, 30), varianta=varianta))
    print(f'\n=== varianta „{varianta}“: předpověď k 30. 11. 2026 má {ma} z {len(BEZ)} tříd bez dvojčete ===')
    for R, CAP in ((7, 45), (10, 45), (14, 45)):
        # (i) zbytečné skrytí – okamžité připisování
        fd = 0; flag = 0; epiz = Counter()
        for i in BEZ:
            fr = fondy[i]['distribution_frequency']; s = S[i]
            if not s: continue
            run = 0
            for t in dny:
                if t < s[0]: continue
                fd += 1
                h = hlasi([x for x in s if x <= t], fr, t, R, CAP, varianta=varianta)
                if h: flag += 1; run += 1
                elif run: epiz['krátká (≤ 10 dní)' if run <= 10 else 'dlouhá'] += 1; run = 0
        # (ii) zachycení
        zp = []; nikdy = 0
        for i in BEZ:
            fr = fondy[i]['distribution_frequency']; s = S[i]
            for j, e in enumerate(s):
                if not (T0 <= e <= T1) or j == 0: continue
                drive = s[:j]; den = None
                for n in range(0, CAP + 40):
                    t = e + timedelta(days=n)
                    if hlasi(drive, fr, t, R, CAP, varianta=varianta): den = n; break
                if den is None: nikdy += 1
                else: zp.append(den)
        zps = sorted(zp)
        print(f'  R={R:>2} strop={CAP}: zbytečně skryto {100*flag/fd:.2f} % fond-dní = ∅ {flag/len(dny):.1f} třídy z {len(BEZ)} denně (→ ~{1030*flag/fd:.0f} z 1 030); epizody {dict(epiz)} | zachycení: {len(zp)} výplat, medián {st.median(zp):.0f}. den, 90 % do {zps[int(.9*len(zps))]}. dne, nezachyceno {nikdy} ({100*nikdy/(nikdy+len(zp)):.1f} %)')

# (iii) stav 2. 12. proti burze
chybi = json.load(open(f'{D}/chybi_ted.json'))
chybi_isin = {x[1]: x for x in chybi if x[0] > 3}   # ex-den starší 3 dnů (2. 12. je dnešek)
print('\n(iii) STAV 2. 12. 2026 – třídy bez dvojčete, pravda = burza (Yahoo) má výplatu, zdroj ne')
for varianta in ('stitek', 'posledni3'):
    for R in (7, 10, 14):
        tp = fp = fn = 0; fps = []; fns = []
        for i in BEZ:
            f = fondy[i]
            if not f['returns_as_of']: continue
            k = iso(f['returns_as_of'][:10])
            h = hlasi(S[i], f['distribution_frequency'], k, R, 45, varianta=varianta)
            pravda = i in chybi_isin and iso(chybi_isin[i][5]) <= k
            if h and pravda: tp += 1
            elif h: fp += 1; fps.append(i)
            elif pravda: fn += 1; fns.append(i)
        print(f'  {varianta:<10} R={R:>2}: správně skryto {tp}, zbytečně {fp}, nezachyceno {fn}')
        if R == 7:
            for i in fps: o = ocekavana(S[i], fondy[i]['distribution_frequency'], iso(fondy[i]['returns_as_of'][:10]), varianta=varianta); print(f'      zbytečně: {i} {fondy[i]["primary_ticker"]} {fondy[i]["name"][:44]} | {fondy[i]["distribution_frequency"]} | poslední {S[i][-1]} čekána {o[0]} (rozestup {o[1]})')
            for i in fns: o = ocekavana(S[i], fondy[i]['distribution_frequency'], iso(fondy[i]['returns_as_of'][:10]), varianta=varianta); print(f'      nezachyceno: {i} {fondy[i]["primary_ticker"]} {fondy[i]["name"][:40]} | {fondy[i]["distribution_frequency"]} | ex {chybi_isin[i][5]} {chybi_isin[i][6]} % | poslední {S[i][-1]} čekána {o and o[0]} k {fondy[i]["returns_as_of"][:10]}')

# (iv) třídy s dvojčetem: kalendář × schod
print('\n(iv) TŘÍDY S DVOJČETEM (pravda = vzor „schod“ proti akumulační třídě ke stejnému dni)')
SD = [i for i, f in fondy.items() if not f['bezDvojcete'] and f['returns_as_of']]
for R in (7, 10, 14):
    c = Counter()
    for i in SD:
        f = fondy[i]; k = iso(f['returns_as_of'][:10])
        h = hlasi(S[i], f['distribution_frequency'], k, R, 45, varianta='posledni3')
        c[('kalendář hlásí' if h else 'kalendář mlčí', 'schod' if i in VZOR else 'bez schodu')] += 1
        if R == 7 and h != (i in VZOR): print(f'      rozdíl: {i} {f["primary_ticker"]} {f["name"][:40]} | kalendář {"hlásí" if h else "mlčí"}, schod {VZOR.get(i, {}).get("rozdil")} | poslední {S[i][-1] if S[i] else None} | burza chybí: {chybi_isin.get(i, [None]*7)[5:7]}')
    print(f'  R={R:>2}: {dict(c)}')
