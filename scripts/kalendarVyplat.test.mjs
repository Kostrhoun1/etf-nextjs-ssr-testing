#!/usr/bin/env node
/**
 * TEST PRAVIDLA „KALENDÁŘ VÝPLAT“ – distribuční třída BEZ akumulačního dvojčete (3. 12. 2026; pravidlo č. 1, bod 4).
 *
 * Testuje pravidlo webu (src/lib/kalendarVyplat.ts `vyplataPoTerminu`, zapojení v src/lib/tridyFondu.ts `vynosTridNesedi`,
 * vysvětlivku `vynosTridText`) a shodu s nezávislou implementací kontroly (scripts/kontrola-dividend.mjs
 * `dividendaPoTerminu`).
 * ROZHODNUTÍ MAJITELE 3. 12. 2026: web podle kalendáře NIC neskrývá (přepínač KALENDAR_VYPLAT_SKRYVA = false) – test
 * hlídá, že je vypnutý a že se web bez výslovného zapnutí nezmění; zapojení se zkouší s parametrem `{ kalendar: true }`.
 *
 * DATA NEJSOU Z KÓDU WEBU: seznamy výplat jsou opsané z odpovědí zdroje (justETF chart API, features.DIVIDENDS,
 * staženo 2.–3. 12. 2026) a pravda „výplata proběhla / neproběhla“ je z burzy (Yahoo, události výplat):
 *   IUSM  iShares USD Treasury Bond 7-10yr Dist  – IBTM.MI ex 19. 11. 2026 3,3662 € (2,26 % ceny), zdroj ji 2. 12. neměl
 *   IS3C  iShares JPM USD EM Bond EUR Hedged     – EMBE.MI ex 19. 11. 2026 0,3371 € (0,53 %), zdroj ji neměl
 *   WINC  iShares World Equity High Income       – WINC.AS ex 19. 11. 2026 (0,70 %), zdroj ji neměl; fond v 9/2026 přešel
 *                                                  ze čtvrtletní výplaty na měsíční
 *   IS0R  iShares USD High Yield Corp Bond Dist  – IHYU.MI ex 19. 11. 2026 (1,6 %), zdroj ji neměl; v 2/2026 z pololetní
 *                                                  na čtvrtletní
 *   VHYL, EXSA, SPYD – poslední výplata 9/2026, další až v 12/2026 → k 30. 11. nic nechybí (burza také nic nemá)
 *   VDIV  VanEck Developed Markets Dividend Leaders – TDIV.MI ex 2. 12. 2026, tj. PO dni výnosů 30. 11. → nechybí
 *   CSSMI iShares SMI (CH) – několik výplat každé jaro, nepravidelně → kalendář se nehádá
 *   EL4F  Deka DAX (ausschüttend) – v 3/2026 výplatu vynechal (zdroj ani burza ji nemají) → strop 45 dní
 * Očekávané dny výplat jsou spočítané ručně z kalendáře (poslední výplata + rozestup), ne funkcí webu.
 * SPUŠTĚNÍ: node --test scripts/kalendarVyplat.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dividendaPoTerminu, REZERVA, STROP } from './kontrola-dividend.mjs';

const require = createRequire(import.meta.url);
const src = fileURLToPath(new URL('../src', import.meta.url));
const jiti = require('jiti')(fileURLToPath(import.meta.url), { alias: { '@': src }, interopDefault: true });
const { vyplataPoTerminu, rozestupVyplat, dnyVyplat, REZERVA_DNI, STROP_DNI } = jiti('../src/lib/kalendarVyplat.ts');
const { vynosTridNesedi, vynosTridText, KALENDAR_VYPLAT_SKRYVA } = jiti('../src/lib/tridyFondu.ts');

// Seznamy výplat zdroje (dny), jak je vracel 2.–3. 12. 2026.
const IUSM = ['2024-11-14', '2025-05-15', '2025-11-13', '2026-05-21'];
const IS3C = ['2025-10-16', '2025-11-13', '2025-12-11', '2026-01-15', '2026-02-19', '2026-03-19', '2026-04-16', '2026-05-21', '2026-06-18', '2026-07-16', '2026-08-20', '2026-09-17', '2026-10-15'];
const WINC = ['2024-10-17', '2025-01-16', '2025-04-17', '2025-07-17', '2025-10-16', '2026-01-15', '2026-04-16', '2026-07-16', '2026-09-17', '2026-10-15'];
const IS0R = ['2024-11-14', '2025-05-15', '2025-11-13', '2026-02-19', '2026-05-21', '2026-08-20'];
const IQQY = ['2024-11-14', '2025-02-13', '2025-05-15', '2025-08-14', '2025-11-13', '2026-02-19', '2026-05-21', '2026-08-20'];
const VHYL = ['2024-12-12', '2025-03-20', '2025-06-19', '2025-09-18', '2025-12-18', '2026-03-19', '2026-06-18', '2026-09-17'];
const EXSA = ['2024-12-16', '2025-03-17', '2025-06-16', '2025-09-15', '2025-12-15', '2026-03-16', '2026-06-15', '2026-09-15'];
const SPYD = ['2024-12-20', '2025-03-24', '2025-06-23', '2025-09-22', '2025-12-22', '2026-03-23', '2026-06-22', '2026-09-21'];
const VDIV = ['2024-12-04', '2025-03-05', '2025-06-04', '2025-09-03', '2025-12-03', '2026-03-04', '2026-06-03', '2026-09-02'];
const CSSMI = ['2025-03-11', '2025-03-27', '2025-04-11', '2025-07-15', '2026-03-10', '2026-03-12', '2026-04-20', '2026-07-21'];
const EL4F = ['2025-06-10', '2025-09-10', '2025-12-10', '2026-06-10', '2026-09-10'];
const E960 = ['2025-08-05', '2026-08-04']; // Amundi STOXX Europe 600 ESG II, roční; burza CB1EU6.SW ex 4. 8. 2026
const K = '2026-11-30'; // den výnosů (returns_as_of) většiny fondů 2. 12. 2026
/** Tvar sloupce etf_funds.dividend_history. */
const jsonb = (dny) => dny.map((date) => ({ date, amount: 0.1 }));

test('konstanty: rezerva 7 dní, strop 45 dní – web a kontrola stejně', () => {
  assert.equal(REZERVA_DNI, 7);
  assert.equal(STROP_DNI, 45);
  assert.equal(REZERVA, REZERVA_DNI);
  assert.equal(STROP, STROP_DNI);
});

test('pololetní fond (IUSM): výplatu ex 19. 11. 2026 zdroj nemá → k 30. 11. hlásí', () => {
  const k = vyplataPoTerminu(jsonb(IUSM), 'Semi annually', K);
  assert.ok(k, 'má hlásit');
  assert.equal(k.posledni, '2026-05-21');
  assert.equal(k.rozestup, 182, 'rozestupy 182, 182, 189 dní');
  assert.equal(k.ocekavana, '2026-11-19', '21. 5. + 182 dní; skutečný ex-den na burze 19. 11. 2026');
  assert.equal(k.poTerminu, 11);
});

test('měsíční fond (IS3C): poslední výplata u zdroje 15. 10. → k 30. 11. hlásí', () => {
  const k = vyplataPoTerminu(jsonb(IS3C), 'Monthly', K);
  assert.equal(k?.rozestup, 28);
  assert.equal(k?.ocekavana, '2026-11-12', '15. 10. + 28 dní; skutečný ex-den 19. 11. (o týden později)');
  assert.equal(vyplataPoTerminu(jsonb([...IS3C, '2026-11-19']), 'Monthly', K), null, 'jakmile zdroj výplatu doplní, mlčí');
});

test('čtvrtletní fond (IQQY): rezerva – 7 dní po očekávaném dni mlčí, 8. den hlásí', () => {
  assert.equal(vyplataPoTerminu(jsonb(IQQY), 'Quarterly', '2026-11-18'), null, 'před termínem');
  assert.equal(vyplataPoTerminu(jsonb(IQQY), 'Quarterly', '2026-11-26'), null, '19. 11. + 7 dní');
  const k = vyplataPoTerminu(jsonb(IQQY), 'Quarterly', '2026-11-27');
  assert.equal(k?.ocekavana, '2026-11-19');
  assert.equal(k?.poTerminu, 8);
});

test('strop: 45 dní po očekávané výplatě ještě hlásí, 46. den už ne', () => {
  assert.ok(vyplataPoTerminu(jsonb(IQQY), 'Quarterly', '2027-01-03'), '19. 11. + 45 dní = 3. 1. 2027');
  assert.equal(vyplataPoTerminu(jsonb(IQQY), 'Quarterly', '2027-01-04'), null);
});

test('fond po změně četnosti: WINC (čtvrtletně → měsíčně) a IS0R (pololetně → čtvrtletně) se zachytí', () => {
  const w = vyplataPoTerminu(jsonb(WINC), 'Monthly', K);
  assert.equal(w?.rozestup, 31, 'poslední rozestupy 91, 63, 28 dní jsou nepravidelné, poslední odpovídá měsíční výplatě');
  assert.equal(w?.ocekavana, '2026-11-15');
  const r = vyplataPoTerminu(jsonb(IS0R), 'Quarterly', K);
  assert.equal(r?.rozestup, 91, 'poslední tři rozestupy 98, 91, 91 (starší pololetní 182 se nepočítají)');
  assert.equal(r?.ocekavana, '2026-11-19');
});

test('nic nechybí: další výplata teprve přijde (VHYL, EXSA, SPYD) nebo je až po dni výnosů (VDIV ex 2. 12.)', () => {
  for (const [jm, dny] of Object.entries({ VHYL, EXSA, SPYD, VDIV })) assert.equal(vyplataPoTerminu(jsonb(dny), 'Quarterly', K), null, jm);
  assert.equal(vyplataPoTerminu(jsonb(E960), 'Annually', K), null, 'roční fond vyplatil 4. 8. 2026');
});

test('roční fond: jediná známá výplata → výročí; rozestup z jediného rozestupu, když odpovídá četnosti', () => {
  // Kdyby zdroj výplatu ex 4. 8. 2026 neměl: seznam končí 5. 8. 2025 → čekána 5. 8. 2026.
  assert.equal(vyplataPoTerminu(jsonb(['2025-08-05']), 'Annually', '2026-08-12'), null, '7 dní po výročí');
  assert.equal(vyplataPoTerminu(jsonb(['2025-08-05']), 'Annually', '2026-08-14')?.ocekavana, '2026-08-05');
  assert.equal(rozestupVyplat(E960, 'Annually'), 364);
  assert.equal(rozestupVyplat(['2025-02-19', '2025-08-20'], 'Annually'), null, 'půlroční rozestup u „roční“ výplaty se nehádá');
});

test('nepravidelný kalendář se nehádá (CSSMI: několik výplat každé jaro)', () => {
  assert.equal(rozestupVyplat(CSSMI, 'At least annually'), null);
  for (const den of ['2026-08-31', '2026-11-27', '2027-03-20']) assert.equal(vyplataPoTerminu(jsonb(CSSMI), 'At least annually', den), null, den);
});

test('vynechaná výplata (EL4F 3/2026): pravidlo hlásí zbytečně, ale jen do stropu', () => {
  const doBrezna = EL4F.filter((d) => d <= '2026-03-31'); // seznam, jak vypadal v březnu 2026
  assert.equal(vyplataPoTerminu(jsonb(doBrezna), 'Quarterly', '2026-03-25')?.ocekavana, '2026-03-12', '10. 12. + 92 dní');
  assert.ok(vyplataPoTerminu(jsonb(doBrezna), 'Quarterly', '2026-04-26'), '45. den');
  assert.equal(vyplataPoTerminu(jsonb(doBrezna), 'Quarterly', '2026-04-27'), null, 'po stropu mlčí');
  assert.equal(vyplataPoTerminu(jsonb(EL4F), 'Quarterly', K), null, 'po další výplatě běží kalendář dál (čekána 11. 12.)');
});

test('neznámý, prázdný nebo rozbitý seznam = nevíme → nic se netvrdí', () => {
  for (const h of [null, undefined, '', 'x', 5, {}, [{ amount: 1 }], [{ date: '19. 11. 2026' }], [{ date: '2026-08-20' }, null]]) assert.equal(vyplataPoTerminu(h, 'Quarterly', K), null, JSON.stringify(h));
  assert.equal(vyplataPoTerminu([], 'Quarterly', K), null, 'zdroj žádnou výplatu nevede (zlato vedené jako „Distributing“)');
  assert.equal(vyplataPoTerminu(jsonb(IQQY), 'Quarterly', null), null, 'fond bez dne výnosů');
  assert.equal(vyplataPoTerminu(jsonb(['2026-08-20']), null, '2026-12-30'), null, 'jedna výplata a neznámá četnost');
  assert.equal(dnyVyplat(null), null);
  assert.deepEqual(dnyVyplat([{ date: '2026-08-20', amount: null }, { date: '2026-05-21' }, { date: '2026-08-20' }]), ['2026-05-21', '2026-08-20']);
});

test('okno: výplaty starší 26 měsíců a výplaty po dni výnosů se do kalendáře neberou', () => {
  // Stará pololetní historie (2022–2023) nesmí přebít dnešní čtvrtletní rozestup; výplata po dni K nesmí kalendář posunout.
  const stare = ['2022-05-12', '2022-11-17', '2023-05-11', '2023-11-16'];
  assert.equal(vyplataPoTerminu(jsonb([...stare, ...IQQY]), 'Quarterly', K)?.ocekavana, '2026-11-19');
  assert.equal(vyplataPoTerminu(jsonb([...IQQY, '2026-12-03']), 'Quarterly', K)?.ocekavana, '2026-11-19');
});

test('shoda s nezávislou kontrolou: co hlásí kontrola (přísnější), hlásí i web', () => {
  const pripady = [[IUSM, 'Semi annually'], [IS3C, 'Monthly'], [IQQY, 'Quarterly'], [VHYL, 'Quarterly'], [EXSA, 'Quarterly'], [VDIV, 'Quarterly'], [CSSMI, 'At least annually'], [E960, 'Annually'], [WINC, 'Monthly'], [IS0R, 'Quarterly'], [EL4F, 'Quarterly']];
  for (const [dny, fr] of pripady) for (const den of ['2026-11-20', '2026-11-27', K, '2026-12-20', '2027-01-10']) {
    const kontrola = dividendaPoTerminu(dny, fr, den), web = vyplataPoTerminu(jsonb(dny), fr, den);
    if (kontrola) {
      assert.ok(web, `${dny.at(-1)} ${fr} k ${den}: kontrola hlásí, web ne`);
      assert.equal(web.ocekavana, kontrola.ocekavana);
    }
  }
  // Na pravidelných seznamech se shodnou úplně; fond po změně četnosti umí jen web.
  assert.ok(dividendaPoTerminu(IUSM, 'Semi annually', K) && dividendaPoTerminu(IS3C, 'Monthly', K) && dividendaPoTerminu(IQQY, 'Quarterly', K));
  assert.equal(dividendaPoTerminu(WINC, 'Monthly', K), null);
  assert.equal(dividendaPoTerminu(jsonb(IUSM), 'Semi annually', K)?.ocekavana, '2026-11-19', 'kontrola čte i tvar sloupce z DB');
});

// ── Zapojení do pravidla tříd (vynosTridNesedi) ──
const D = 'Distributing', A = 'Accumulating';
const fond = (isin, ticker, name, provider, vyplata, [m1, m3, m6, r1], extra = {}) => ({
  isin, primary_ticker: ticker, name, fund_provider: provider, distribution_policy: vyplata, returns_as_of: K, is_leveraged: false,
  index_name: null, return_1m: m1, return_3m: m3, return_6m: m6, return_1y: r1, return_3y: null, return_5y: null, ...extra,
});
// Výnosy z DB 2. 12. 2026 (k 30. 11.): IUSM nemá akumulační třídu se stejným dnem výnosů.
const fIUSM = fond('IE00B1FZS798', 'IUSM', 'iShares USD Treasury Bond 7-10yr UCITS ETF (Dist)', 'iShares', D, [0.5309, 4.2572, 3.3838, 1.7179], { distribution_frequency: 'Semi annually', dividend_history: jsonb(IUSM) });
const fIQQY = fond('IE00B1YZSC51', 'IQQY', 'iShares Core MSCI Europe UCITS ETF EUR (Dist)', 'iShares', D, [-0.5955, -1.5237, 3.5940, 14.5781], { distribution_frequency: 'Quarterly', dividend_history: jsonb(IQQY) });
const fEUNK = fond('IE00B4K48X80', 'EUNK', 'iShares Core MSCI Europe UCITS ETF EUR (Acc)', 'iShares', A, [-0.2175, -1.1571, 3.9820, 15.0213]);

const ZAP = { kalendar: true };

test('web: rozhodnutí majitele 3. 12. 2026 – podle kalendáře se NIC neskrývá (přepínač vypnutý)', () => {
  assert.equal(KALENDAR_VYPLAT_SKRYVA, false, 'zapnutí je rozhodnutí majitele – ZAMERNA-ROZHODNUTI.md „Kalendář výplat“');
  // S vypnutým přepínačem web třídu bez dvojčete neskrývá, i když má seznam výplat a výplata je po termínu.
  assert.equal(vynosTridNesedi([fIUSM, fEUNK]).size, 0);
  // Pravidlo dvojčat (schod proti akumulační třídě) běží dál beze změny.
  assert.ok(vynosTridNesedi([fIQQY, fEUNK]).get(fIQQY.isin)?.dividenda);
});

test('zapnutý kalendář: třída bez dvojčete s výplatou po termínu → „—“ s důvodem kalendář', () => {
  const m = vynosTridNesedi([fIUSM, fEUNK], ZAP);
  const z = m.get(fIUSM.isin);
  assert.ok(z?.kalendar, 'IUSM má být skrytý kalendářem');
  assert.equal(z.kalendar.ocekavana, '2026-11-19');
  assert.deepEqual(z.proti, []);
  assert.equal(m.has(fEUNK.isin), false);
  const text = vynosTridText(z, []);
  assert.match(text, /každého půl roku/);
  assert.match(text, /19\. 11\. 2026/);
  assert.match(text, /21\. 5\. 2026/);
  assert.match(text, /vrátí samy/);
});

test('zapnutý kalendář: seznam neznámý (null / chybí) nebo zdroj výplatu už má → výnosy zůstávají', () => {
  assert.equal(vynosTridNesedi([{ ...fIUSM, dividend_history: null }], ZAP).size, 0);
  const bezSloupce = { ...fIUSM };
  delete bezSloupce.dividend_history;
  assert.equal(vynosTridNesedi([bezSloupce], ZAP).size, 0, 'sloupec v DB ještě není');
  assert.equal(vynosTridNesedi([{ ...fIUSM, dividend_history: jsonb([...IUSM, '2026-11-19']) }], ZAP).size, 0);
  assert.equal(vynosTridNesedi([{ ...fIUSM, returns_as_of: null }], ZAP).size, 0);
  assert.equal(vynosTridNesedi([{ ...fIUSM, distribution_policy: A }], ZAP).size, 0, 'akumulační třídy se kalendář netýká');
});

test('zapnutý kalendář: třída s porovnatelným dvojčetem se řídí srovnáním, ne kalendářem', () => {
  // Schod proti akumulační třídě → důvod „dividenda“ (silnější důkaz), ne kalendář.
  const z = vynosTridNesedi([fIQQY, fEUNK], ZAP).get(fIQQY.isin);
  assert.ok(z?.dividenda && !z.kalendar);
  // Dvojče bez schodu (výplata v řadě JE nebo je pod prahem) → kalendář mlčí, i když by podle seznamu hlásil.
  const beze = { ...fIQQY, return_1m: -0.23, return_3m: -1.17, return_6m: 3.97, return_1y: 15.0 };
  assert.equal(vynosTridNesedi([beze, fEUNK], ZAP).size, 0);
  // Dvojče k JINÉMU dni výnosů není dvojče → rozhoduje kalendář.
  const jinyDen = vynosTridNesedi([fIQQY, { ...fEUNK, returns_as_of: '2026-11-27' }], ZAP).get(fIQQY.isin);
  assert.ok(jinyDen?.kalendar);
});
