#!/usr/bin/env node
/**
 * TEST VIDEÍ NA WEBU (src/lib/videa.ts, src/lib/prepis.ts) – 12. 2026, stránky /videa a /videa/<slug>.
 *
 * Hlídá: (1) díl se zveřejněním po čase buildu se nikde neukáže (stránka, rozcestník, sitemapa, odkazy);
 * (2) přepis na stránce je DOSLOVNĚ text titulků (nic se neztratí ani nepřibude – pravidlo č. 1) a kapitoly sedí;
 * (3) údaje pro Google (délka, kapitoly/klipy, datum s časovou zónou, náhled, délky titulků a popisků).
 * Očekávání nejsou počítaná kódem webu: data zveřejnění a délky jsou opsané z podkladů videí / YouTube.
 * SPUŠTĚNÍ: node --test scripts/videa.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const src = fileURLToPath(new URL('../src', import.meta.url));
const jiti = require('jiti')(fileURLToPath(import.meta.url), { alias: { '@': src }, interopDefault: true });
const { VSECHNA_VIDEA, zverejnenaVidea, videoSchema } = jiti('../src/lib/videa.ts');
const { prepisPoKapitolach, vety, isoDelka, casText } = jiti('../src/lib/prepis.ts');
const verejne = (cesta) => fileURLToPath(new URL(`../public${cesta}`, import.meta.url));
const prepis = (slug) => JSON.parse(readFileSync(fileURLToPath(new URL(`../src/data/videa/${slug}.json`, import.meta.url)), 'utf8'));

test('díl se zveřejněním po buildu se neukáže', () => {
  const slugy = (iso) => zverejnenaVidea(Date.parse(iso)).map((v) => v.slug);
  assert.deepEqual(slugy('2026-12-10T12:00:00Z'), ['jak-vybrat-etf-sp500', 'sp500-nebo-cely-svet']);
  // Díl 3 vychází 14. 12. 2026 v 7:00 SEČ = 6:00 UTC.
  assert.ok(!slugy('2026-12-14T05:59:59Z').includes('10-mytu-o-etf'));
  assert.ok(slugy('2026-12-14T06:00:00Z').includes('10-mytu-o-etf'));
  // Týdenní přestavba 19. 12. 2026 (sobota 03:00 UTC): všechny čtyři díly.
  assert.equal(slugy('2026-12-19T03:00:00Z').length, 4);
  // Díl 5 vychází 21. 12. 2026 v 7:00 SEČ = 6:00 UTC; objeví se sám (ISR), bez nasazení.
  assert.ok(!slugy('2026-12-21T05:59:59Z').includes('menove-riziko-zajisteni-do-korun'));
  assert.ok(slugy('2026-12-21T06:00:00Z').includes('menove-riziko-zajisteni-do-korun'));
  assert.equal(slugy('2026-12-21T06:00:00Z').length, 5);
});

test('okamžik zveřejnění: VIDEA_K_DATU přebíjí, jinak teď (ne čas buildu – díl se objeví bez nasazení)', () => {
  const { okamzikZverejneni } = jiti('../src/lib/videa.ts');
  const puvodni = process.env.VIDEA_K_DATU;
  try {
    process.env.VIDEA_K_DATU = '2026-12-21T06:00:00Z';
    assert.equal(okamzikZverejneni(), Date.parse('2026-12-21T06:00:00Z'));
    delete process.env.VIDEA_K_DATU;
    assert.ok(Math.abs(okamzikZverejneni() - Date.now()) < 5000);
  } finally {
    if (puvodni === undefined) delete process.env.VIDEA_K_DATU; else process.env.VIDEA_K_DATU = puvodni;
  }
});

test('ISR bez nasazení: stránky, na kterých se díl objeví po datu, mají revalidate ≤ 6 h', () => {
  const kod = (p) => readFileSync(fileURLToPath(new URL(`../src/app/${p}`, import.meta.url)), 'utf8');
  for (const p of ['videa/page.tsx', 'sitemap.ts', 'menove-riziko-etf/page.tsx', 'kurzovy-dopad/page.tsx']) {
    const m = kod(p).match(/export const revalidate = (\d+)/);
    assert.ok(m && Number(m[1]) <= 21600, `${p}: revalidate musí být ≤ 21600`);
  }
  const slug = kod('videa/[slug]/page.tsx');
  assert.match(slug, /export const revalidate = (\d+)/);
  assert.ok(Number(slug.match(/export const revalidate = (\d+)/)[1]) <= 21600, 'stránka dílu: revalidate ≤ 21600');
  assert.match(slug, /export const dynamicParams = false/, 'neznámé adresy bez renderu (žádné záznamy v ISR cache)');
  assert.match(slug, /VSECHNA_VIDEA\.map/, 'generateStaticParams musí obsahovat i díly zveřejněné po buildu');
});

test('údaje videí: délka, kapitoly, datum, náhled, SEO délky', () => {
  const ocekavane = { // délka v s (přehrávač YouTube = soubor zaokrouhlený dolů) a datum zveřejnění
    'jak-vybrat-etf-sp500': [420, 'PT7M', '7:00', '2026-12-07'],
    'sp500-nebo-cely-svet': [529, 'PT8M49S', '8:49', '2026-12-10'],
    '10-mytu-o-etf': [628, 'PT10M28S', '10:28', '2026-12-14'],
    'akcie-nebo-dluhopisy-v-duchodu': [803, 'PT13M23S', '13:23', '2026-12-17'],
    'menove-riziko-zajisteni-do-korun': [759, 'PT12M39S', '12:39', '2026-12-21'], // soubor 759,13 s
  };
  assert.deepEqual(VSECHNA_VIDEA.map((v) => v.slug), Object.keys(ocekavane));
  for (const v of VSECHNA_VIDEA) {
    const [s, iso, txt, den] = ocekavane[v.slug];
    assert.equal(v.delkaS, s, v.slug);
    assert.equal(v.delka, iso, v.slug);
    assert.equal(v.delkaText, txt, v.slug);
    assert.match(v.zverejneno, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/, `${v.slug}: datum bez časové zóny`);
    assert.ok(v.zverejneno.startsWith(den), v.slug);
    assert.ok(existsSync(verejne(v.nahled)), `${v.slug}: chybí náhled ${v.nahled}`);
    assert.ok(v.nahledClanek && existsSync(verejne(v.nahledClanek)), `${v.slug}: chybí čistý náhled pro obsahové stránky`);
    assert.equal(v.kapitoly[0].cas, 0, v.slug);
    v.kapitoly.forEach((k, i) => i && assert.ok(k.cas > v.kapitoly[i - 1].cas, `${v.slug}: kapitoly nejdou po sobě`));
    assert.ok(v.kapitoly.at(-1).cas < v.delkaS, v.slug);
    assert.ok(v.metaPopis.length >= 100 && v.metaPopis.length <= 160, `${v.slug}: meta popisek ${v.metaPopis.length} znaků`);
    assert.ok(v.nazev.length <= 65, `${v.slug}: titulek ${v.nazev.length} znaků`);
  }
  assert.equal(new Set(VSECHNA_VIDEA.map((v) => v.id)).size, 5);
  for (const v of VSECHNA_VIDEA) assert.match(v.id, /^[A-Za-z0-9_-]{11}$/, `${v.slug}: neplatné ID YouTube „${v.id}“ (zástupná hodnota?)`);
});

test('přepis = doslovně titulky, rozdělené podle kapitol', () => {
  for (const v of VSECHNA_VIDEA) {
    const t = prepis(v.slug);
    assert.ok(t.length > 100, v.slug);
    assert.ok(t.at(-1)[0] < v.delkaS, `${v.slug}: titulky delší než video`);
    const kap = prepisPoKapitolach(t, v.kapitoly);
    const puvodni = t.map((x) => x[1]).join(' ').replace(/\s+/g, ' ').trim();
    assert.equal(kap.flatMap((k) => k.odstavce).join(' '), puvodni, `${v.slug}: přepis se liší od titulků`);
    for (const k of kap) {
      assert.ok(k.odstavce.length > 0, `${v.slug}: prázdná kapitola ${k.nazev}`);
      assert.match(k.odstavce[0], /^[„"A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ0-9]/, `${v.slug}: kapitola ${k.nazev} začíná uprostřed věty`);
    }
  }
});

test('věty a časy', () => {
  // Za řadovou číslovkou („1. Poplatek“) se nedělí; před číslem taky ne (odstavec radši delší než rozseknutý).
  assert.deepEqual(vety('Kritéria jsou dvě. 1. Poplatek a 2. Velikost. Konec.'), ['Kritéria jsou dvě. 1. Poplatek a 2. Velikost.', 'Konec.']);
  assert.deepEqual(vety('Řekl: „Prodám.“ A prodal.'), ['Řekl: „Prodám.“', 'A prodal.']);
  assert.equal(isoDelka(420), 'PT7M');
  assert.equal(isoDelka(529), 'PT8M49S');
  assert.equal(isoDelka(42), 'PT42S');
  assert.equal(casText(74), '1:14');
  assert.equal(casText(803), '13:23');
});

test('VideoObject jen na stránce videa (každé video jediný)', () => {
  const kod = (p) => readFileSync(fileURLToPath(new URL(`../src/app/${p}`, import.meta.url)), 'utf8');
  for (const p of ['jaky-sp500-etf/page.tsx', 'sp500-nebo-cely-svet/page.tsx', 'pruvodce/page.tsx', 'pravidlo-4-procent/page.tsx']) {
    assert.ok(!kod(p).includes('videoSchema'), `${p}: VideoObject patří jen na /videa/<slug>`);
  }
  assert.ok(kod('videa/[slug]/page.tsx').includes('videoSchema(v, true)'));
});

test('JSON-LD VideoObject stránky videa', () => {
  const v = VSECHNA_VIDEA[0];
  const s = videoSchema(v, true);
  assert.equal(s['@type'], 'VideoObject');
  assert.equal(s.contentUrl, 'https://www.youtube.com/watch?v=5nuchgqEWZQ');
  assert.equal(s.embedUrl, 'https://www.youtube-nocookie.com/embed/5nuchgqEWZQ');
  assert.equal(s.url, 'https://etfpruvodce.cz/videa/jak-vybrat-etf-sp500');
  assert.equal(s.hasPart.length, v.kapitoly.length);
  assert.deepEqual(s.hasPart[1], { '@type': 'Clip', name: '1. Poplatek', startOffset: 39, endOffset: 74, url: 'https://etfpruvodce.cz/videa/jak-vybrat-etf-sp500?t=39' });
  assert.equal(s.hasPart.at(-1).endOffset, 420);
  // Bez kapitol (sKapitolami = false) žádné klipy ani url stránky videa.
  assert.equal(videoSchema(v).hasPart, undefined);
});
