#!/usr/bin/env node
/**
 * TEST PRAVIDLA „CHYBĚJÍCÍ DIVIDENDA DISTRIBUČNÍ TŘÍDY“ – revize žebříčků 2. 12. 2026, pravidlo č. 1, bod 4.
 *
 * Testuje DVĚ nezávislé implementace nad stejnými případy:
 *   - web:      src/lib/tridyFondu.ts `vynosTridNesedi` (průchod chybějící výplaty) + `vynosTridText`
 *   - kontrola: scripts/kontrola-dividend.mjs `chybejiciDividendy`, `dividendaPoTerminu`
 * Výnosy v případech jsou SKUTEČNÉ hodnoty z databáze 2. 12. 2026 (výnosy k 30. 11. 2026); co je u nich pravda, je
 * ověřeno mimo vlastní kód: IQQY × EUNK emitent (ishares.com, celkový výnos za rok +15,41 / +15,43 %) a burza (Yahoo:
 * IQQY.DE výplata ex 19. 11. 2026 0,1474 EUR, s dividendami +14,91 %, EUNK.DE +14,99 %); seznam výplat IQQY je opsaný
 * z odpovědi zdroje (končí 20. 8. 2026). Očekávání nejsou počítaná kódem webu.
 * SPUŠTĚNÍ: node --test scripts/dividendaTridy.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chybejiciDividendy, dividendaPoTerminu, schod, PRAH } from './kontrola-dividend.mjs';

const require = createRequire(import.meta.url);
const src = fileURLToPath(new URL('../src', import.meta.url));
const jiti = require('jiti')(fileURLToPath(import.meta.url), { alias: { '@': src }, interopDefault: true });
const { vynosTridNesedi, vynosTridText, schodDividendy, PRAH_DIVIDENDY, klicTridy } = jiti('../src/lib/tridyFondu.ts');

const DEN = '2026-11-30';
const f = (isin, ticker, name, provider, vyplata, [m1, m3, m6, r1], extra = {}) => ({
  isin, primary_ticker: ticker, name, fund_provider: provider, distribution_policy: vyplata, returns_as_of: DEN,
  is_leveraged: false, index_name: null, fund_size_numeric: 1000,
  return_1m: m1, return_3m: m3, return_6m: m6, return_1y: r1, return_3y: null, return_5y: null, ...extra,
});
const A = 'Accumulating', D = 'Distributing';
// Skutečné hodnoty DB 2. 12. 2026.
const IQQY = f('IE00B1YZSC51', 'IQQY', 'iShares Core MSCI Europe UCITS ETF EUR (Dist)', 'iShares', D, [-0.5955, -1.5237, 3.5940, 14.5781]);
const EUNK = f('IE00B4K48X80', 'EUNK', 'iShares Core MSCI Europe UCITS ETF EUR (Acc)', 'iShares', A, [-0.2175, -1.1571, 3.9820, 15.0213]);
const EUNX = f('IE00B44CGS96', 'EUNX', 'iShares US Aggregate Bond UCITS ETF USD (Dist)', 'iShares', D, [-3.10, -4.55, -1.20, -5.90]);
const IS03 = f('IE00BYXYYM63', 'IS03', 'iShares US Aggregate Bond UCITS ETF USD (Acc)', 'iShares', A, [-0.98, -2.60, 0.82, -3.85]);
// Xtrackers MSCI Europe ESG 1D × 1C: rozdíl jen v 1 měsíci (šum bodu 30. 10. u zdroje: +0,76 % a druhý den zpět).
const XZEP = f('IE0004ZJGWT9', 'XZEP', 'Xtrackers MSCI Europe ESG UCITS ETF 1D', 'Xtrackers', D, [-1.04, -1.48, 2.43, 13.52]);
const XZEU = f('IE00BFMNHK08', 'XZEU', 'Xtrackers MSCI Europe ESG UCITS ETF 1C', 'Xtrackers', A, [-0.28, -1.50, 2.40, 13.50]);
// Xtrackers S&P 500 Swap II 1D: výplata ex 19. 8. 2026 u zdroje chybí dodnes (ruční seznam z 22. 10.) → schod až v 6 měsících.
const XISP = f('IE000FO05UG4', 'XISP', 'Xtrackers S&P 500 Swap II UCITS ETF 1D', 'Xtrackers', D, [1.20, 4.10, 9.40, 11.90]);
const X500 = f('IE000X500000', 'X500', 'Xtrackers S&P 500 Swap II UCITS ETF 1C', 'Xtrackers', A, [1.21, 4.11, 9.98, 12.48]);

const web = (fondy) => vynosTridNesedi(fondy);
const kontrola = (fondy) => new Set(chybejiciDividendy(fondy).vzor.map((x) => x.isin));

test('prahy webu a kontroly jsou stejné', () => {
  assert.equal(PRAH_DIVIDENDY, PRAH);
  assert.equal(PRAH, 0.25);
});

test('IQQY × EUNK: chybějící výplata 0,37 % → distribuční třída „—“, akumulační zůstává', () => {
  const m = web([IQQY, EUNK]);
  assert.deepEqual([...m.keys()], ['IE00B1YZSC51']);
  const z = m.get('IE00B1YZSC51');
  assert.equal(z.dividenda.od, 'return_1m', 'schod je už v 1 měsíci (ex-den 19. 11.)');
  assert.ok(Math.abs(z.dividenda.rozdil - -0.38) < 0.01, `zaostání ≈ −0,38 % (je ${z.dividenda.rozdil})`);
  assert.deepEqual(z.proti, ['IE00B4K48X80']);
  assert.deepEqual([...kontrola([IQQY, EUNK])], ['IE00B1YZSC51'], 'nezávislá kontrola vidí totéž');
  const text = vynosTridText(z, ['EUNK']);
  assert.match(text, /o 0,4\s% níž než akumulační třída téhož fondu \(EUNK\)/);
  assert.match(text, /nezapočítal poslední vyplacenou dividendu/);
});

test('pololetní dluhopisový fond: výplata 2,1 % chybí → „—“ jen u distribuční třídy (hrubé pravidlo by skrylo obě)', () => {
  const m = web([EUNX, IS03]);
  assert.ok(m.get('IE00B44CGS96'), 'EUNX skrytý');
  assert.ok(!m.has('IE00BYXYYM63'), 'IS03 (Acc) zůstává');
  assert.ok(kontrola([EUNX, IS03]).has('IE00B44CGS96'));
});

test('rozdíl jen v nejkratším období (šum jednoho dne u zdroje) vzor výplaty NENÍ', () => {
  assert.equal(web([XZEP, XZEU]).size, 0);
  assert.equal(kontrola([XZEP, XZEU]).size, 0);
  assert.equal(schodDividendy(XZEP, XZEU), null);
  assert.equal(schod(XZEP, XZEU), null);
});

test('výplata chybějící déle než 3 měsíce: schod až od 6 měsíců, potvrzený rokem', () => {
  const z = web([XISP, X500]).get('IE000FO05UG4');
  assert.equal(z?.dividenda.od, 'return_6m');
  assert.ok(kontrola([XISP, X500]).has('IE000FO05UG4'));
});

test('zaostání jen v 1 roce (nic kratšího ho nepotvrdí) se neskrývá', () => {
  const d = f('IE00000000D1', 'DDDD', 'Test Fund UCITS ETF (Dist)', 'Test', D, [0.50, 1.00, 2.00, 9.60]);
  const a = f('IE00000000A1', 'AAAA', 'Test Fund UCITS ETF (Acc)', 'Test', A, [0.50, 1.00, 2.00, 10.00]);
  assert.equal(web([d, a]).size, 0);
  assert.equal(kontrola([d, a]).size, 0);
});

test('rozdíl, který s délkou období roste (jiná chyba zdroje než jedna výplata), vzor nesplní', () => {
  // UBS SPI ESG dis × acc (2. 12. 2026): 1m +0,02, 3m −0,78, 6m −0,86, 1R −0,27 – nesedí spolu, příčina neznámá.
  const d = f('CH1416135346', 'SPISID', 'UBS SPI ESG ETF CHF dis', 'UBS', D, [-0.20, 0.215, 4.105, 9.70]);
  const a = f('CH1416135347', 'SPISI', 'UBS SPI ESG ETF CHF acc', 'UBS', A, [-0.22, 1.00, 5.00, 10.00]);
  assert.equal(web([d, a]).size, 0);
  assert.equal(kontrola([d, a]).size, 0);
});

test('distribuční třída PŘED akumulační (opačný směr) se pravidla netýká', () => {
  const d = { ...IQQY, return_1m: EUNK.return_1m, return_3m: EUNK.return_3m, return_6m: EUNK.return_6m, return_1y: EUNK.return_1y };
  const a = { ...EUNK, return_1m: IQQY.return_1m, return_3m: IQQY.return_3m, return_6m: IQQY.return_6m, return_1y: IQQY.return_1y };
  assert.equal(web([d, a]).size, 0);
  assert.equal(kontrola([d, a]).size, 0);
});

test('výnosy k různým dnům se neporovnávají', () => {
  assert.equal(web([IQQY, { ...EUNK, returns_as_of: '2026-11-27' }]).size, 0);
  assert.equal(kontrola([IQQY, { ...EUNK, returns_as_of: '2026-11-27' }]).size, 0);
});

test('zaostání pod prahem 0,25 % (běžný šum mezi třídami) se neskrývá', () => {
  const d = { ...EUNK, isin: 'IE00B1YZSC51', name: IQQY.name, distribution_policy: D, return_1m: -0.40, return_3m: -1.34, return_6m: 3.79, return_1y: 14.81 }; // −0,18 %
  assert.equal(web([d, EUNK]).size, 0);
  assert.equal(kontrola([d, EUNK]).size, 0);
});

test('ověřená distribuční třída (UBS CH: zdroj nadsazuje akumulační) → „—“ dostane akumulační', () => {
  // CHSRI (CH0368190739) je v OVERENY_VYNOS_TRIDY – ověřeno burzou 22. 10. 2026.
  const d = f('CH0368190739', 'CHSRI', 'UBS ETF (CH) MSCI Switzerland IMI Socially Responsible (CHF) A-dis', 'UBS', D, [0.10, 1.00, 2.00, 13.00]);
  const a = f('CH0492935355', 'CHSRIA', 'UBS ETF (CH) MSCI Switzerland IMI Socially Responsible (CHF) A-acc', 'UBS', A, [0.10, 2.03, 3.05, 14.20]);
  const m = web([d, a]);
  assert.deepEqual([...m.keys()], ['CH0492935355']);
  assert.equal(m.get('CH0492935355').dividenda, undefined);
  assert.match(vynosTridText(m.get('CH0492935355'), ['CHSRI']), /nesedí s jinou třídou téhož fondu \(CHSRI\)/);
});

test('měnově zajištěné třídy se porovnávají jen mezi sebou (stejná měna zajištění)', () => {
  const dh = f('IE00BDZVH859', 'ITPG', 'iShares USD TIPS UCITS ETF GBP Hedged (Dist)', 'iShares', D, [-1.60, -2.10, -0.60, 1.90]);
  const ah = f('IE00BDZVH966', 'ITPA', 'iShares USD TIPS UCITS ETF GBP Hedged (Acc)', 'iShares', A, [-0.50, -1.00, 0.50, 3.00]);
  const nezaj = f('IE00B1FZSC47', 'IUST', 'iShares USD TIPS UCITS ETF USD (Acc)', 'iShares', A, [-3.00, -6.00, -5.00, -4.00]);
  assert.deepEqual([...web([dh, ah, nezaj]).keys()], ['IE00BDZVH859']);
  assert.equal(web([dh, nezaj]).size, 0, 'zajištěná distribuční × nezajištěná akumulační není dvojice');
});

test('neviditelný znak v názvu u zdroje nerozbije dvojici (iShares USD Corporate Bond ESG SRI EUR Hedged)', () => {
  assert.equal(
    klicTridy('iShares USD Corporate Bond ESG SRI​ UCITS ETF EUR Hedged (Acc)', 'iShares'),
    klicTridy('iShares USD Corporate Bond ESG SRI UCITS ETF EUR Hedged (Dist)', 'iShares'),
  );
});

test('znak měny v názvu u zdroje („$“ × „USD“) nerozbije dvojici (iShares Treasury Bond 7-10yr EUR Hedged)', () => {
  assert.equal(
    klicTridy('iShares $ Treasury Bond 7-10yr UCITS ETF EUR Hedged (Dist)', 'iShares'),
    klicTridy('iShares USD Treasury Bond 7-10yr UCITS ETF EUR Hedged (Acc)', 'iShares'),
  );
  // Skutečné hodnoty DB 2. 12. 2026 (IBB1 × CEMF): burza má výplatu ex 19. 11. 2026 0,0866 € = 2,35 %, zdroj ne.
  const ibb1 = f('IE00BGPP6697', 'IBB1', 'iShares $ Treasury Bond 7-10yr UCITS ETF EUR Hedged (Dist)', 'iShares', D, [-2.1122, -2.8802, -4.3805, -6.2163]);
  const cemf = f('IE000K1VI152', 'CEMF', 'iShares USD Treasury Bond 7-10yr UCITS ETF EUR Hedged (Acc)', 'iShares', A, [0.2016, -0.6, -2.1557, -4.0448]);
  assert.deepEqual([...web([ibb1, cemf]).keys()], ['IE00BGPP6697']);
});

test('text u zaostání, které není jedna výplata (přes 4 %), o dividendě nemluví', () => {
  const text = vynosTridText({ obdobi: [], proti: ['X'], dividenda: { od: 'return_3m', rozdil: -6.08 } }, ['IEAU']);
  assert.doesNotMatch(text, /nezapočítal/);
  assert.match(text, /nesedí s jinou třídou téhož fondu \(IEAU\)/);
});

/* ── Kalendář výplat (pro třídy bez akumulačního dvojčete) ── */
// Seznam výplat IQQY u zdroje 2. 12. 2026 (opsáno z odpovědi zdroje): čtvrtletně, poslední 20. 8. 2026.
const IQQY_ZDROJ = ['2025-11-13', '2026-02-19', '2026-05-21', '2026-08-20'];

test('kalendář: čtvrtletní fond, poslední výplata u zdroje 20. 8. → k 30. 11. je další po termínu', () => {
  const k = dividendaPoTerminu(IQQY_ZDROJ, 'Quarterly', '2026-11-30');
  assert.ok(k, 'má hlásit');
  assert.equal(k.posledni, '2026-08-20');
  assert.equal(k.rozestup, 91);
  assert.equal(k.ocekavana, '2026-11-19', 'skutečný ex-den byl 19. 11. 2026 (burza, emitent)');
  assert.equal(k.poTerminu, 4, '11 dní po očekávaném dni − rezerva 7');
});

test('kalendář: před termínem a v rezervě mlčí', () => {
  assert.equal(dividendaPoTerminu(IQQY_ZDROJ, 'Quarterly', '2026-11-18'), null);
  assert.equal(dividendaPoTerminu(IQQY_ZDROJ, 'Quarterly', '2026-11-26'), null, '7 dní po očekávaném dni = ještě v rezervě');
  assert.ok(dividendaPoTerminu(IQQY_ZDROJ, 'Quarterly', '2026-11-27'), '8. den už hlásí');
  assert.equal(dividendaPoTerminu([...IQQY_ZDROJ, '2026-11-19'], 'Quarterly', '2026-11-30'), null, 'zdroj výplatu má');
});

test('kalendář: měsíční fond s výplatou naposledy 15. 10. → k 30. 11. po termínu', () => {
  const mesicni = ['2026-05-21', '2026-06-18', '2026-07-16', '2026-08-20', '2026-09-17', '2026-10-15'];
  const k = dividendaPoTerminu(mesicni, 'Monthly', '2026-11-30');
  assert.equal(k?.ocekavana, '2026-11-12');
  assert.equal(dividendaPoTerminu([...mesicni, '2026-11-19'], 'Monthly', '2026-11-30'), null);
});

test('kalendář: jedna známá výplata se řídí frekvencí z DB; po stropu 45 dní mlčí (fond výplatu nejspíš vynechal)', () => {
  // Měření 3. 12. 2026: roční výplaty se proti výročí posouvají do 7 dní → stejná rezerva jako ostatní (dřív 30 dní).
  assert.equal(dividendaPoTerminu(['2025-09-10'], 'Annually', '2026-09-17'), null, '7 dní po výročí – v rezervě');
  assert.equal(dividendaPoTerminu(['2025-09-10'], 'Annually', '2026-10-05')?.ocekavana, '2026-09-10');
  assert.ok(dividendaPoTerminu(['2025-09-10'], 'Annually', '2026-10-25'), '45 dní po výročí ještě hlásí');
  assert.equal(dividendaPoTerminu(['2025-09-10'], 'Annually', '2026-10-26'), null, '46 dní = po stropu');
  assert.equal(dividendaPoTerminu(['2026-08-20'], null, '2026-12-30'), null, 'bez frekvence a bez rozestupů se nehádá');
  assert.equal(dividendaPoTerminu([], 'Quarterly', '2026-11-30'), null);
});

test('kalendář: seznam, který neodpovídá uváděné frekvenci, se nepoužije', () => {
  // „Měsíční“ fond, u kterého zdroj vede jen pár výplat ročně – rozestup 180 dní není kalendář fondu.
  assert.equal(dividendaPoTerminu(['2025-11-13', '2026-05-21', '2026-11-19'], 'Monthly', '2026-12-30'), null);
});
