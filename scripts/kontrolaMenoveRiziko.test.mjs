#!/usr/bin/env node
/**
 * TEST KONTROLY ČLÁNKU /menove-riziko-etf (10. 12. 2026, pravidlo č. 1, bod 4).
 * Ověřuje, že scripts/kontrola-menove-riziko.mjs chytí vyvrácené věty (stará verze článku do 12/2026), cenu zajištění
 * bez data a zastaralou cenu – a že současný zdroj stránky projde.
 * SPUŠTĚNÍ: node --test scripts/kontrolaMenoveRiziko.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kontrolaMenoveRiziko, kontrolaStranky } from './kontrola-menove-riziko.mjs';

const DNES = new Date('2026-12-10T12:00:00Z');

test('současný zdroj článku projde', () => {
  const zdroj = readFileSync(new URL('../src/app/menove-riziko-etf/page.tsx', import.meta.url), 'utf8');
  const r = kontrolaMenoveRiziko({ zdroj, dnes: DNES });
  assert.deepEqual(r.chyby, []);
  assert.deepEqual(r.upozorneni, []);
});

test('stará verze článku (věty do 12/2026) = chyby ve zdroji', () => {
  const zdroj = `a: 'Přesnou částku nikdy neznáte dopředu – proto se …'
    [Landmark, 'Do korun …', 'do CZK jen několik malých fondů (od roku 2026).']
    <strong>Stojí to peníze</strong> – cenu platíte každý rok ve výnosu.`;
  const r = kontrolaMenoveRiziko({ zdroj, dnes: DNES });
  assert.equal(r.chyby.length, 4); // 3 věty + chybějící data-cena-zajisteni-k
});

test('web: cena zajištění bez data = chyba, s datem v okolí projde', () => {
  const s = '<section data-cena-zajisteni-k="2026-12-10">';
  const bez = kontrolaMenoveRiziko({ html: `${s}<p>Zajištění dolaru stojí −0,65 % ročně.</p></section>`, dnes: DNES });
  assert.equal(bez.nasazeno, true);
  assert.equal(bez.chyby.length, 1);
  const s_datem = kontrolaMenoveRiziko({ html: `${s}<p>K 10. 12. 2026 vycházelo zajištění dolaru na −0,65 % ročně, eura na +0,90 % ročně.</p></section>`, dnes: DNES });
  assert.deepEqual(s_datem.chyby, []);
  // nezalomitelná mezera mezi číslem a jednotkou (web od 12/2026) se čte jako mezera
  assert.deepEqual(kontrolaMenoveRiziko({ html: `${s}<p>K 10.\u00a012.\u00a02026 vycházelo zajištění dolaru na −0,65\u00a0% ročně.</p></section>`, dnes: DNES }).chyby, []);
  assert.equal(kontrolaMenoveRiziko({ html: `${s}<p>Zajištění dolaru stojí −0,65\u00a0% ročně.</p></section>`, dnes: DNES }).chyby.length, 1);
  // „10,65 %“ není cena zajištění
  assert.deepEqual(kontrolaMenoveRiziko({ html: `${s}<p>Výnos 10,65 % ročně a 0,65 % k 10. 12. 2026.</p></section>`, dnes: DNES }).chyby, []);
});

test('web před nasazením opravy (bez značky) se nekontroluje', () => {
  const r = kontrolaMenoveRiziko({ html: '<p>Přesnou částku nikdy neznáte dopředu.</p>', dnes: DNES });
  assert.equal(r.nasazeno, false);
  assert.deepEqual(r.chyby, []);
});

test('cena zajištění starší než ~6 měsíců = upozornění', () => {
  const html = '<section data-cena-zajisteni-k="2026-12-10"><p>K 10. 12. 2026 −0,65 % ročně.</p></section>';
  assert.equal(kontrolaMenoveRiziko({ html, dnes: new Date('2027-07-01T12:00:00Z') }).upozorneni.length, 1);
  assert.equal(kontrolaMenoveRiziko({ html, dnes: new Date('2027-05-01T12:00:00Z') }).upozorneni.length, 0);
});

test('/kurzovy-dopad: současný zdroj projde, stará verze FAQ (KBC, „několik malých ETF“) ne', () => {
  const zdroj = readFileSync(new URL('../src/app/kurzovy-dopad/page.tsx', import.meta.url), 'utf8');
  const r = kontrolaStranky({ cesta: '/kurzovy-dopad', zdroj, dnes: DNES });
  assert.deepEqual(r.chyby, []);
  const stara = `<section data-cena-zajisteni-k="2026-12-10">Jen výjimečně. Od roku 2026 mají několik malých ETF (BlueSphere od KBC Asset Management)
    třídu zajištěnou do korun. Zajištění navíc něco stojí. Měnově zajištěné fondy proti koruně reálně neexistují.</section>`;
  const s = kontrolaStranky({ cesta: '/kurzovy-dopad', zdroj: stara, html: stara, dnes: DNES });
  assert.ok(s.chyby.length >= 8, s.chyby.join('\n')); // 4 věty ve zdroji + 4 na webu + chybějící cena 0,65 %
});
