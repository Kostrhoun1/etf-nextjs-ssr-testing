/** NEOVĚŘENÝ TER (src/lib/terNeovereny.ts, 29. 12. 2026): fond ze seznamu nesmí nést poplatek ani v textu popisu; ostatní beze změny.
 *  SPUŠTĚNÍ: node --test scripts/terNeovereny.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const jiti = createRequire(import.meta.url)('jiti')(import.meta.url, { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) }, interopDefault: true });
const { opravIndex, opravIndexy } = jiti('../src/lib/opravyIndexu.ts');

const popis = "The CROBEX tracks the main Croatian companies. The ETF's TER (total expense ratio) amounts to 6.50% p.a.. The ETF was launched on 5 February 2018.";
test('fond ze seznamu: poplatek pryč z čísel i z popisu, zbytek zůstává', () => {
  const v = opravIndex({ isin: 'BGCROEX03189', index_name: 'CROBEX', ter: '6.50%', ter_numeric: 6.5, return_1y_czk: 16.5, description_en: popis });
  assert.equal(v.ter, null); assert.equal(v.ter_numeric, null); assert.equal(v.return_1y_czk, 16.5); assert.equal(v.index_name, 'CROBEX');
  assert.ok(!/6[.,]5|TER/.test(v.description_en)); assert.match(v.description_en, /main Croatian companies\..*launched on 5 February 2018/);
});
test('skrývá i jinou hodnotu a řádek bez indexu', () => assert.equal(opravIndexy([{ isin: 'BGCROEX03189', ter_numeric: 1.38 }])[0].ter_numeric, null));
test('jiný fond beze změny (tentýž objekt)', () => { const f = { isin: 'IE00B5BMR087', index_name: 'S&P 500®', ter_numeric: 0.07, description_en: popis }; assert.equal(opravIndex(f), f); });
