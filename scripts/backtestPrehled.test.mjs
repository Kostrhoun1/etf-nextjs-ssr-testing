/** Tabulka hotových portfolií na /backtest: složení = předvolby widgetu, stejné období, odkaz vede na tutéž předvolbu. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src', import.meta.url));
const jiti = createRequire(import.meta.url)('jiti')(fileURLToPath(import.meta.url), { alias: { '@': src }, interopDefault: true });
const { PREHLED_PORTFOLII, PREHLED_START, PREHLED_VKLAD } = jiti('../src/lib/backtest/predpocitaneScenare.ts');

const widget = readFileSync(new URL('../src/components/design-preview/BacktestWidget.tsx', import.meta.url), 'utf8');
const presety = widget.slice(widget.indexOf('const PRESET_PORTFOLIOS'), widget.indexOf('const PRESET_SHORT'));

test('složení řádků tabulky = předvolby widgetu', () => {
  for (const p of PREHLED_PORTFOLII) {
    const od = presety.indexOf(`id: '${p.id}'`);
    assert.ok(od > 0, `předvolba ${p.id} ve widgetu není`);
    const dalsi = presety.indexOf("id: '", od + 5);
    const blok = presety.slice(od, dalsi > 0 ? dalsi : undefined);
    const vahy = [...blok.matchAll(/indexCode: '([a-z0-9_]+)', weight: ([\d.]+)/g)].map((m) => `${m[1]}:${Number(m[2])}`);
    assert.deepEqual(p.telo.portfolio.map((x) => `${x.indexCode}:${Math.round(x.weight * 1e4) / 100}`), vahy, p.id);
  }
});

test('váhy dávají 100 %, stejný start a vklad, bez dalších vkladů, v Kč', () => {
  for (const p of PREHLED_PORTFOLII) {
    assert.ok(Math.abs(p.telo.portfolio.reduce((s, x) => s + x.weight, 0) - 1) < 1e-9);
    assert.equal(p.telo.startDate, PREHLED_START);
    assert.equal(p.telo.initialAmount, PREHLED_VKLAD);
    assert.equal(p.telo.currency, 'CZK');
    assert.equal(p.telo.contributions, undefined);
    const q = new URL(p.odkaz, 'https://x').searchParams;
    assert.deepEqual([q.get('portfolio'), q.get('start'), q.get('amount'), q.get('contrib')], [p.id, PREHLED_START, String(PREHLED_VKLAD), 'none']);
  }
});
