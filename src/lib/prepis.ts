/* Přepis videa pro stránku /videa/<slug>: titulky (src/data/videa/<slug>.json, ze SRT přes scripts/videa-prepis.mjs)
   se rozdělí podle kapitol videa a složí do odstavců. Text titulků se nemění – jen se spojí a rozdělí na odstavce
   mezi větami. Test: scripts/videa.test.mjs. */

/** [začátek titulku v sekundách, text] */
export type Titulek = [number, string];
export type Kapitola = { cas: number; nazev: string };
export type KapitolaPrepisu = Kapitola & { odstavce: string[] };

/** Kapitoly na YouTube jsou na celé sekundy, titulek může začít o chlup dřív než kapitola, ke které patří. */
const TOLERANCE_S = 0.6;
/** Odstavec se uzavře po větě, která ho dotáhne přes tuto délku. */
const ODSTAVEC_ZNAKU = 380;

/** Rozdělí souvislý text na věty. Nedělí za řadovou číslovkou („1. Poplatek“) – před tečkou nesmí být číslice. */
export function vety(text: string): string[] {
  const out: string[] = [];
  const re = /([.!?…]["“)]?)\s+(?=[„"(]?[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ])/g;
  let od = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (/\d/.test(text[m.index - 1] ?? '')) continue;
    out.push(text.slice(od, m.index + m[1].length).trim());
    od = m.index + m[0].length;
  }
  const zbytek = text.slice(od).trim();
  if (zbytek) out.push(zbytek);
  return out.filter(Boolean);
}

export function odstavce(text: string, maxZnaku = ODSTAVEC_ZNAKU): string[] {
  const out: string[] = [];
  let akt = '';
  for (const v of vety(text)) {
    akt = akt ? `${akt} ${v}` : v;
    if (akt.length >= maxZnaku) { out.push(akt); akt = ''; }
  }
  if (akt) out.push(akt);
  return out;
}

/** Titulky rozdělené do kapitol (podle času začátku) a v každé kapitole do odstavců. */
export function prepisPoKapitolach(titulky: Titulek[], kapitoly: Kapitola[]): KapitolaPrepisu[] {
  if (!kapitoly.length || kapitoly[0].cas !== 0) throw new Error('prepis: první kapitola musí začínat v 0:00');
  const texty: string[][] = kapitoly.map(() => []);
  for (const [od, text] of titulky) {
    let k = 0;
    for (let i = 0; i < kapitoly.length; i++) if (kapitoly[i].cas <= od + TOLERANCE_S) k = i;
    texty[k].push(text);
  }
  const spojene = texty.map((t) => t.join(' ').replace(/\s+/g, ' ').trim());
  // Titulek přes hranici kapitoly („…pětinu kupní | síly. Dluhopis…“): dokončení věty patří ještě předchozí kapitole.
  for (let i = 1; i < spojene.length; i++) {
    if (!/^[a-záčďéěíňóřšťúůýž]/.test(spojene[i])) continue;
    const m = spojene[i].match(/^[\s\S]*?[.!?…]["“)]?(\s+|$)/);
    if (!m) continue;
    spojene[i - 1] = `${spojene[i - 1]} ${m[0].trim()}`.trim();
    spojene[i] = spojene[i].slice(m[0].length).trim();
  }
  return kapitoly.map((kap, i) => ({ ...kap, odstavce: odstavce(spojene[i]) }));
}

/** „1:14“ / „1:02:03“ z počtu sekund. */
export function casText(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sek = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sek).padStart(2, '0')}`;
}

/** ISO 8601 délka (PT1M14S) z počtu sekund – pro JSON-LD. */
export function isoDelka(s: number): string {
  const m = Math.floor(s / 60), sek = Math.floor(s % 60);
  return `PT${m ? `${m}M` : ''}${sek || !m ? `${sek}S` : ''}`;
}
