#!/usr/bin/env node
/**
 * TEST ODKAZŮ (26. 12. 2026): `next/link` smí používat jen src/components/Odkaz.tsx.
 *
 * Přímý `next/link` si v produkci stáhne každou odkazovanou stránku, sotva se odkaz objeví na obrazovce → desítky čtení
 * ISR cache na jednu návštěvu bez kliknutí (limit free tieru Vercelu 1 mil. / 30 dní). Důvod a měření: src/components/Odkaz.tsx.
 * Totéž platí pro výslovné zapnutí přes `prefetch` / `prefetch={true}`.
 * SPUŠTĚNÍ: node --test scripts/odkazy.test.mjs   (nebo npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const soubory = readdirSync(SRC, { recursive: true }).map(String).filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f)).map((f) => f.replaceAll('\\', '/'));

test('next/link používá jen Odkaz.tsx', () => {
  assert.ok(soubory.length > 100, `podezřele málo souborů ve src: ${soubory.length}`);
  const primo = soubory.filter((f) => f !== 'components/Odkaz.tsx' && /['"]next\/link['"]/.test(readFileSync(SRC + f, 'utf8')));
  assert.deepEqual(primo, [], 'místo next/link použijte: import Link from \'@/components/Odkaz\'');
});

test('žádný odkaz si přednačítání nezapíná zpět', () => {
  const zapnute = soubory.filter((f) => f !== 'components/Odkaz.tsx' && /<Link\b[^>]*\sprefetch(?!=\{false\})/.test(readFileSync(SRC + f, 'utf8')));
  assert.deepEqual(zapnute, []);
});
