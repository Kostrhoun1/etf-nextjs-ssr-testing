/** PŘELOM ROKU (src/lib/rokDat.ts, 1. 1. 2027): výnos „od začátku roku“ patří k roku DAT, ne k dnešku, a v titulcích
 *  nesmí zůstat loňský letopočet natvrdo. SPUŠTĚNÍ: node --test scripts/rokDat.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync } from 'node:fs';
const koren = fileURLToPath(new URL('../src', import.meta.url));
const jiti = createRequire(import.meta.url)('jiti')(import.meta.url, { alias: { '@': koren }, interopDefault: true });
const { rokDatVynosu, rokVPraze } = jiti('../src/lib/rokDat.ts');
const { datumVynosu } = jiti('../src/lib/datumVynosu.ts');
const { uzavreneRoky } = jiti('../src/lib/kalendarniRoky.ts');

const den = (s) => datumVynosu({ returns_as_of: s, return_ytd: 1 });
test('data z prosince prohlížená v lednu = rok 2026', () => {
  const dnes = new Date('2027-01-02T00:20:00+01:00');
  assert.equal(rokDatVynosu(den('2026-12-29'), dnes), 2026);
});
test('data z ledna = rok 2027', () => {
  const dnes = new Date('2027-01-06T06:00:00Z');
  assert.equal(rokDatVynosu(den('2027-01-04'), dnes), 2027);
});
test('Silvestr 23:30 UTC je v Praze už nový rok', () => assert.equal(rokVPraze(new Date('2026-12-31T23:30:00Z')), 2027));
test('uzavřené roky podle roku dat: 2026 se neukáže dvakrát', () => {
  const k = (r) => uzavreneRoky(new Date(Date.UTC(r, 6, 1))).at(-1);
  assert.equal(k(2026), 2025); assert.equal(k(2027), 2026);
});
test('v titulcích, odkazech a otázkách není letopočet natvrdo', () => {
  const soubory = readdirSync(koren, { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/videa|redakce/.test(f));
  const vzor = /(?:[‚„'"`>][^'"`\n<]*(?:ETF|Čistá mzda|začátečníky|žebříčky pro rok|fondy roku) 202\d\b)|"q": "[^"\n]*\b202[6-9]\b/;
  // Otázky o minulosti („Proč ETF v roce 2022 spadly“) jsou fakta – hlídá se až od roku 2026.
  const nalezy = soubory.flatMap((f) => readFileSync(`${koren}/${f}`, 'utf8').split('\n')
    .map((r, i) => [r, `${f}:${i + 1}`]).filter(([r]) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(r) && vzor.test(r)).map(([r, k]) => `${k} ${r.trim().slice(0, 120)}`));
  assert.deepEqual(nalezy, []);
});

test('výnosy nikde nenesou slovo „letos“ – vždy konkrétní rok (majitel 1. 1. 2027)', () => {
  const soubory = readdirSync(koren, { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/videa/.test(f));
  const nalezy = soubory.flatMap((f) => readFileSync(`${koren}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (k) => k.replace(/[^\n]/g, '')).split('\n')
    .map((r, i) => [r.replace(/(^|\s)\/\/.*$/, ''), `${f}:${i + 1}`]).filter(([r]) => /(?:^|[^\p{L}])(?:letos(?!\p{L})|letošní|letošek)/iu.test(r)).map(([r, k]) => `${k} ${r.trim().slice(0, 120)}`));
  assert.deepEqual(nalezy, []);
});
