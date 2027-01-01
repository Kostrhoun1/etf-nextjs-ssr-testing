// Daň z prodeje ETF (/dane-z-etf): zlaté případy spočítané ručně podle § 4/1 t), u) a § 10/4 ZDP (ověřeno 1. 1. 2027).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('../src', import.meta.url));
const jiti = createRequire(import.meta.url)('jiti')(fileURLToPath(import.meta.url), { alias: { '@': src }, interopDefault: true });
const { danZProdeje, PRIZNANI, HRANICE_23 } = jiti('../src/lib/danZProdeje.ts');
const { PARAMETRY_MZDY } = jiti('../src/lib/mzdaParametry.ts');
const v = (o) => danZProdeje({ nakup: 200_000, prodej: 260_000, poplatky: 0, ostatniProdeje: 0, pres3Roky: false, ...o });
const kc = (n) => Math.round(n * 100) / 100;

test('příklad ze stránky: 200 000 → 260 000 = základ 60 000, daň 9 000', () => {
  const r = v({}); assert.equal(kc(r.dan), 9000); assert.deepEqual(r.radky, { r207: 260_000, r208: 200_000, r209: 60_000 });
});
test('poplatky za prodej snižují základ: 500 Kč → základ 59 500, daň 8 925', () => {
  const r = v({ poplatky: 500 }); assert.equal(r.radky.r209, 59_500); assert.equal(kc(r.dan), 8925);
});
test('přes 3 roky = 0 a do přiznání nic', () => { const r = v({ pres3Roky: true }); assert.equal(r.dan, 0); assert.equal(r.radky, null); assert.equal(r.duvod, 'casovy'); });
test('hodnotový test: přesně 100 000 Kč ještě osvobozeno, 100 001 už ne (a daní se celý zisk)', () => {
  assert.equal(v({ nakup: 60_000, prodej: 100_000 }).duvod, 'hodnotovy');
  const r = v({ nakup: 60_001, prodej: 100_001 }); assert.equal(r.duvod, 'zdanit'); assert.equal(kc(r.dan), 6000);
});
test('do limitu se počítají i ostatní prodeje v roce', () => {
  assert.equal(v({ nakup: 40_000, prodej: 60_000, ostatniProdeje: 40_000 }).duvod, 'hodnotovy');
  const r = v({ nakup: 40_000, prodej: 60_000, ostatniProdeje: 40_001 }); assert.equal(kc(r.dan), 3000);
});
test('ztráta: daň 0, výdaje na ř. 208 nejvýš do výše příjmů, základ 0', () => {
  const r = v({ nakup: 300_000 }); assert.equal(r.duvod, 'ztrata'); assert.equal(r.zisk, -40_000); assert.equal(r.dan, 0);
  assert.deepEqual(r.radky, { r207: 260_000, r208: 260_000, r209: 0 });
});
test('fakta pro přiznání za rok 2026 (tiskopisy FS, kalendář MF, § 38g ve znění pro 2026)', () => {
  assert.equal(PRIZNANI.rok, 2026); assert.equal(PRIZNANI.limitZamestnanec, 20_000); assert.equal(PRIZNANI.limitZamestnanecDalsiRok, 40_000);
  assert.deepEqual({ ...PRIZNANI.terminy }, { papirove: '1. 4. 2027', elektronicky: '3. 5. 2027', poradce: '1. 7. 2027' });
});
test('zisk nad hranicí 23 %: 100 000 → 2 500 000 = nejméně 410 975,04 Kč, ne 360 000 (recenze 1. 1. 2027)', () => {
  const r = v({ nakup: 100_000, prodej: 2_500_000 }); assert.equal(kc(r.dan), 410_975.04); assert.equal(r.nejmene, true);
  assert.equal(HRANICE_23, 36 * PARAMETRY_MZDY[2026].prumernaMzda);
});
test('osvobozený prodej nad 5 mil. Kč upozorní na oznámení, přesně 5 mil. ne', () => {
  assert.equal(v({ prodej: 5_000_001, pres3Roky: true }).oznamit, true); assert.equal(v({ prodej: 5_000_000, pres3Roky: true }).oznamit, false);
});
