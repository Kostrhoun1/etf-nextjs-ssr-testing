// Částky s haléři v kalkulačce daně (1. 1. 2027): výpisy brokerů haléře mají, ale tečka po třech číslicích zůstává oddělovač tisíců.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { rozborCastky } = createRequire(import.meta.url)('jiti')(import.meta.url)('../src/lib/cislo.ts');
for (const [text, cekam] of [['200000,50', 200000.5], ['200000.50', 200000.5], ['200 000,50', 200000.5], ['260.000', 260000], ['260,000', 260000], ['1.234.567,89', 1234567.89], ['260000', 260000], ['', null], ['1,2,3', null]]) {
  test(`částka „${text}“ → ${cekam}`, () => assert.equal(rozborCastky(text).n, cekam));
}
