// kolo14 – velká výplata (≥ 1 % ceny), kterou má burza a zdroj ne (16. 12. 2026; pravidlo č. 1, bod 4).
// kolo13 vidí jen dluhopisové třídy s poklesem za 1 měsíc (FVUI, SCOR z 10. 12. neviděl), kolo7 C jen 60 největších.
// Tady všechny distribuční třídy, u kterých web ukazuje výnos nebo dividendový výnos: ex-den, částka a propad ceny
// z Yahoo + řada justETF „s dividendami“ se proti ceně v okolí ex-dne nepohne. Výplaty pod 1 % hlásí kolo7 C
// jako varování (zdroj je obvykle doplní do 3 týdnů).
const UA = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' };
const BURZY = ['.DE', '.MI', '.L'];
const cekej = (ms) => new Promise((ok) => setTimeout(ok, ms));
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

async function json(url) {
  for (let pokus = 0; ; pokus++) {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 && pokus < 2) { await cekej(60000); continue; }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }
}

/** Ex-dny za 45 dní (starší než 5 dní) s částkou ≥ 1 % ceny, při kterých cena na burze opravdu spadla aspoň o polovinu
 *  částky (Yahoo mívá i chybné částky: NADQ 8. 12. 2026 „6,94 €“ bez pohybu ceny). */
async function vyplatyNaBurze(ticker) {
  for (const b of BURZY) {
    const j = await json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker + b)}?range=3mo&interval=1d&events=div`);
    const r = j?.chart?.result?.[0];
    const ev = Object.values(r?.events?.dividends ?? {});
    if (!ev.length) continue;
    const zavery = (r.timestamp ?? []).map((t, i) => [t, r.indicators.quote[0].close?.[i]]).filter((x) => x[1]);
    return ev.flatMap((e) => {
      const pred = zavery.filter((z) => z[0] < e.date).pop()?.[1], po = zavery.find((z) => z[0] >= e.date)?.[1];
      const den = iso(e.date * 1000), podil = pred ? e.amount / pred : 0;
      if (podil < 0.01 || podil >= 0.25 || !po || po / pred - 1 > -podil / 2) return [];
      return den >= iso(Date.now() - 45 * 864e5) && den <= iso(Date.now() - 5 * 864e5) ? [{ den, podil, burza: b }] : [];
    });
  }
  return [];
}

/** fondy = [{isin, primary_ticker, name, returns_as_of}] – vrací ty, u nichž zdroj výplatu nepřipsal. */
export async function chybejiciVyplaty(fondy) {
  const nalez = []; let selhalo = 0;
  const kandidati = [], fronta = [...fondy];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let f; (f = fronta.shift()) && selhalo < 40;) {
      try {
        const ex = (await vyplatyNaBurze(f.primary_ticker)).filter((e) => e.den <= String(f.returns_as_of).slice(0, 10));
        if (ex.length) kandidati.push({ f, ex });
      } catch { selhalo++; }
    }
  }));
  // Zdroj brzdí hromadné dotazy → jen kandidáti a po jednom.
  for (const { f, ex } of kandidati) {
    try {
      const rada = async (div) => {
        await cekej(800);
        const j = await json(`https://www.justetf.com/api/etfs/${f.isin}/performance-chart?locale=en&currency=EUR&valuesType=MARKET_VALUE&reduceData=false&includeDividends=${div}&features=DIVIDENDS&dateFrom=${iso(Date.now() - 60 * 864e5)}&dateTo=${iso(Date.now())}`);
        return new Map((j?.series ?? []).map((p) => [p.date, p.value.raw]));
      };
      const cena = await rada(false), celkem = await rada(true);
      for (const e of ex) {
        // Zdroj smí výplatu připsat i o pár dní jinak než burza → poměr 4 dny před a 4 dny po ex-dni.
        const od = iso(Date.parse(e.den) - 4 * 864e5);
        const po = iso(Math.min(Date.parse(e.den) + 4 * 864e5, Date.now() - 864e5));
        if (![cena.get(od), cena.get(po), celkem.get(od), celkem.get(po)].every(Boolean)) continue;
        const pripsano = (celkem.get(po) / cena.get(po)) / (celkem.get(od) / cena.get(od)) - 1;
        if (pripsano < e.podil * 0.3) { nalez.push({ ...f, ...e }); break; }
      }
    } catch { selhalo++; }
  }
  return { nalez, selhalo, kandidatu: kandidati.length };
}
