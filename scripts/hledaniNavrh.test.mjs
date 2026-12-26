/* Hledání: oprava překlepů a americké fondy (src/lib/hledaniNavrh.ts). Skutečné dotazy z měření 11–12/2026. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opravDotaz, prohozeneTickery, americkyTicker, vzdalenost, AMERICKE_FONDY } from '../src/lib/hledaniNavrh.ts';

test('překlepy z měření se opraví', () => {
  for (const [z, na] of [['rusell 2000', 'russell 2000'], ['stoxx50', 'stoxx 50'], ['world equity ucitis', 'world equity ucits'],
    ['vhyg.', 'vhyg'], ['vangaurd', 'vanguard'], ['Emergin markets', 'emerging markets'], ['semiconducter', 'semiconductor']]) assert.equal(opravDotaz(z), na, z);
});
test('správný nebo neznámý dotaz se nemění', () => {
  for (const q of ['russell 2000', 'vwce', 'patria', 'ouster', 'schd', 'IE00BJ5JMP33', 's&p 500', 'wood', 'zlato', 'world']) assert.equal(opravDotaz(q), null, q);
});
test('prohozená písmena v tickeru', () => {
  assert.ok(prohozeneTickery('vyhl').includes('VHYL'));
  assert.ok(prohozeneTickery('enul').includes('EUNL'));
  assert.deepEqual(prohozeneTickery('sp500'), []);
  assert.deepEqual(prohozeneTickery('voo'), []);
});
test('americké tickery', () => {
  assert.equal(americkyTicker('schd'), 'SCHD');
  assert.equal(americkyTicker('hdv dgrw dgro nobl'), 'HDV');
  assert.equal(americkyTicker('vwce'), null);
  assert.equal(americkyTicker('spy vwce'), null);
  assert.equal(americkyTicker('constructor'), null);
  for (const [t, a] of Object.entries(AMERICKE_FONDY)) assert.match(a.isin, /^IE[A-Z0-9]{9}\d$/, t);
});
test('vzdálenost', () => { assert.equal(vzdalenost('abcd', 'abdc'), 1); assert.equal(vzdalenost('abc', 'abc'), 0); });
