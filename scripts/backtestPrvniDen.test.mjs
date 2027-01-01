// Portfolio začíná dnem, kdy mají data VŠECHNY složky, a první bod = vklad (1. 1. 2027: k prvnímu dni se připisoval i růst
// starší složky za den předtím → totéž 60/40 mělo dvě různé hodnoty).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://localhost:1'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test'; process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test';
const { combinePortfolio } = createRequire(import.meta.url)('jiti')(import.meta.url, { alias: { '@': new URL('../src', import.meta.url).pathname } })('../src/lib/backtest/engine.ts');
const d = (x) => new Date(`2008-06-${x}T00:00:00Z`);
const akcie = [[26, 100], [27, 110]].map(([x, value]) => ({ date: d(x), value }));
const dluhopis = [[25, 100], [26, 105], [27, 105]].map(([x, value]) => ({ date: d(x), value }));
const beh = (dl, vklady) => combinePortfolio([{ weight: 0.6, evolution: akcie }, { weight: 0.4, evolution: dl }], 1000, 'none', vklady);
test('první bod = počáteční vklad, i když jedna složka má starší data', () => {
  const r = beh(dluhopis);
  assert.equal(r.evolution[0].date.toISOString().slice(0, 10), '2008-06-26');
  assert.equal(r.evolution[0].value, 1000);
  assert.equal(r.marketNav[0].value, 1000);
});
test('starší data složky nemění výsledek: 600 × 1,1 + 400 = 1 060', () => {
  assert.ok(Math.abs(beh(dluhopis).evolution.at(-1).value - 1060) < 1e-9);
  assert.ok(Math.abs(beh(dluhopis.slice(1)).evolution.at(-1).value - 1060) < 1e-9);
});
