#!/usr/bin/env node
/**
 * TEST „POSUN KONCE ŘADY“ u fyzických drahých kovů (scripts/kontrola-cisty-index.mjs `posunKonceRady`) – revize žebříčků
 * 2. 12. 2026, pravidlo č. 1, bod 4.
 *
 * Data = skutečné výnosy z databáze 2. 12. 2026 (EUR, ke dni 30. 11. 2026). Co je pravda, je ověřeno mimo zdroj dat:
 * poměr závěrečných cen Invesco / iShares Physical Gold na Xetře (8PSG.DE / PPFB.DE) 30. 11. 2026 = 4,9602 (medián
 * 4,9597, odchylka +0,01 %) a v Londýně (SGLD.L / IGLN.L) 4,9595 – produkt se neodchýlil; u zdroje je poměr ten den
 * 4,9348 (−0,49 %). Očekávání nejsou počítaná testovaným kódem.
 * SPUŠTĚNÍ: node --test scripts/posunKonceRady.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posunKonceRady } from './kontrola-cisty-index.mjs';

const z = (isin, ticker, name, ter, [m1, m3, m6, r1, r3]) => ({ isin, primary_ticker: ticker, name, ter_numeric: ter, returns_as_of: '2026-11-30', return_1m: m1, return_3m: m3, return_6m: m6, return_1y: r1, return_3y: r3 });
// Všechny hodnoty jsou z databáze 2. 12. 2026 (1 m, 3 m, 6 m, 1 rok, 3 roky v EUR).
const ZLATO = [
  z('IE00B4ND3602', 'SGLN', 'iShares Physical Gold ETC', 0.12, [-4.2689, -14.4578, -14.1522, -7.5615, 79.4172]),
  z('JE00BN2CJ301', 'WGLD', 'WisdomTree Core Physical Gold', 0.12, [-4.2696, -14.4526, -14.1572, -7.5669, 79.4479]),
  z('FR0013416716', 'GOLD', 'Amundi Physical Gold ETC (C)', 0.12, [-4.2737, -15.1871, -14.161, -7.5726, 79.448]),
  z('DE000A2T0VU5', 'XGDU', 'Xtrackers IE Physical Gold ETC Securities', 0.11, [-4.2734, -14.4572, -14.1564, -7.5691, 79.449]),
  z('JE00B588CD74', 'SGBS', 'WisdomTree Physical Swiss Gold', 0.15, [-4.2726, -14.4619, -14.17, -7.5951, 79.2785]),
  z('JE00B1VS3770', 'PHAU', 'WisdomTree Physical Gold', 0.39, [-4.2951, -14.5163, -14.2765, -7.8199, 77.99]),
  z('GB00B00FHZ82', 'GBS', 'Gold Bullion Securities', 0.4, [-4.2936, -14.5163, -14.2796, -7.8272, 77.9396]),
  z('GB00B5840F36', 'XGLD', 'Xtrackers Physical Gold ETC', 0.25, [-4.2827, -14.757, -14.217, -7.691, 78.717]),
];
const SGLD = z('IE00B579F325', 'SGLD', 'Invesco Physical Gold ETC', 0.12, [-4.7488, -14.8779, -14.5836, -8.0246, 78.5489]);

test('SGLD 2. 12. 2026: konec řady o −0,49 % → hlášen, se správným odhadem výnosu', () => {
  const v = posunKonceRady([...ZLATO, SGLD]);
  assert.equal(v.length, 1);
  assert.match(v[0], /^IE00B579F325 SGLD/);
  assert.match(v[0], /o −0,49 %/);
  assert.match(v[0], /výnos za rok −8,02 % místo ≈ −7,57 %/, 'ostatní produkty se stejným poplatkem mají −7,56 až −7,57 %');
});

test('dražší produkt (TER 0,39–0,40 %) se po přičtení poplatku od jádra neliší – nehlásí se', () => {
  assert.deepEqual(posunKonceRady(ZLATO), []);
});

test('vadný bod ZAČÁTKU jednoho období (3 měsíce) posun konce není, ale ani ho nezakryje', () => {
  // Začátek 3 měsíců = 28.–31. 8. 2026 (britský svátek bez fixingu): v datech výš má Amundi 3 m −15,19 % a Xtrackers XGLD
  // −14,76 % proti −14,45 % u ostatních; ostatní období se shodují na setiny → posun konce to není.
  assert.deepEqual(posunKonceRady(ZLATO).filter((x) => /FR0013416716|GB00B5840F36/.test(x)), []);
  // A naopak: když má jiný začátek 3 měsíců většina skupiny, SGLD se v tom jednom období liší jinak – hlásí se i tak.
  const posunute = ZLATO.map((f, i) => (i < 5 ? { ...f, return_3m: ((1 + f.return_3m / 100) * 0.9968 - 1) * 100 } : f));
  const v = posunKonceRady([...posunute, SGLD]);
  assert.equal(v.length, 1);
  assert.match(v[0], /^IE00B579F325/);
  assert.match(v[0], /3m −0,17 %/);
});

test('produkt s jiným časem ocenění (odchylky se mezi obdobími liší o desetiny) se nehlásí', () => {
  // Xetra-Gold 2. 12. 2026: −0,15 / −0,31 / −0,76 / −0,53 / −0,74 % proti jádru; BNPP Gold ETC −0,26 / −0,63 / −0,51 / −0,51 / −0,61.
  const xetraGold = z('DE000A0S9GB0', '4GLD', 'Xetra-Gold', 0, [-4.4061, -14.9693, -14.7602, -7.9527, 78.7346]);
  const bnp = z('DE000PS7G0L8', 'BNQJ', 'BNPP Gold ETC', 0.99, [-4.5887, -15.4524, -14.97, -8.8381, 73.8093]);
  assert.deepEqual(posunKonceRady([...ZLATO, xetraGold, bnp]), []);
});

test('posun pod 0,25 % (rozdíl časování, zaokrouhlení) se nehlásí', () => {
  const o = 1 - 0.0015;
  const malo = z('XS0000000001', 'TEST', 'Test Physical Gold', 0.12, [-4.2689, -14.4578, -14.1522, -7.5615, 79.4172].map((r) => ((1 + r / 100) * o - 1) * 100));
  assert.deepEqual(posunKonceRady([...ZLATO, malo]), []);
});

test('málo produktů ke stejnému dni = medián nic neříká → nehlásí se', () => {
  assert.deepEqual(posunKonceRady([...ZLATO.slice(0, 3), SGLD]), []);
  assert.deepEqual(posunKonceRady([...ZLATO.map((f) => ({ ...f, returns_as_of: '2026-11-27' })).slice(0, 2), ...ZLATO.slice(2, 5), SGLD], { min: 6 }), []);
});
