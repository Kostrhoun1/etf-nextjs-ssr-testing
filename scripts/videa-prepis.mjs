#!/usr/bin/env node
/**
 * PŘEPIS VIDEA Z TITULKŮ (12. 2026) – z finálních českých titulků (SRT, které jsou nahrané na YouTube) udělá data
 * pro stránku /videa/<slug>: src/data/videa/<slug>.json = pole [začátek v s, text titulku].
 * Do odstavců a kapitol je skládá až stránka (src/lib/prepis.ts) podle kapitol ze src/lib/videa.ts.
 *
 * Text se NEMĚNÍ (pravidlo č. 1 – čísla v přepisu jsou přesně ta, která zazní ve videu); jen se slijí řádky titulku
 * a zbytečné mezery. Při nové verzi videa / titulků skript pusťte znovu.
 *
 * Použití:
 *   node scripts/videa-prepis.mjs <cesta/k/03-titulky-cestina.srt> <slug>
 * Zdroj titulků: etf-video-vyroba/finalni_videa/<díl>/03-titulky-cestina.srt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [srt, slug] = process.argv.slice(2);
if (!srt || !slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('Použití: node scripts/videa-prepis.mjs <soubor.srt> <slug>');
  process.exit(1);
}

const cas = (s) => {
  const m = s.trim().match(/^(\d+):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!m) throw new Error(`neplatný čas v SRT: „${s}“`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
};

const bloky = readFileSync(srt, 'utf8').replace(/^﻿/, '').replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
const titulky = [];
let predchozi = -1;
for (const b of bloky) {
  const radky = b.split('\n');
  const i = radky.findIndex((r) => r.includes('-->'));
  if (i < 0) throw new Error(`blok bez času: „${b.slice(0, 60)}“`);
  const od = cas(radky[i].split('-->')[0]);
  const text = radky.slice(i + 1).join(' ').replace(/\s+/g, ' ').trim();
  if (!text) continue;
  if (od < predchozi) throw new Error(`titulky nejdou po sobě (${od} s po ${predchozi} s)`);
  predchozi = od;
  titulky.push([Math.round(od * 100) / 100, text]);
}
if (titulky.length < 50) throw new Error(`jen ${titulky.length} titulků – je to správný soubor?`);

const cil = fileURLToPath(new URL(`../src/data/videa/${slug}.json`, import.meta.url));
mkdirSync(fileURLToPath(new URL('../src/data/videa/', import.meta.url)), { recursive: true });
writeFileSync(cil, '[\n' + titulky.map((t) => '  ' + JSON.stringify(t)).join(',\n') + '\n]\n');
console.log(`${slug}: ${titulky.length} titulků, poslední v ${titulky.at(-1)[0]} s → src/data/videa/${slug}.json`);
