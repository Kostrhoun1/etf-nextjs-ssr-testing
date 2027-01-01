#!/usr/bin/env node
/**
 * Produkční smoke-test (browser).
 *
 * Proč browser a ne jen fetch: bug v backtestu (onClick předal event jako měnu →
 * JSON.stringify „cyclic structures") NEšel chytit přes API – server vracel 200,
 * chyba byla čistě v prohlížeči. Tenhle test reálně klikne na tlačítka a ověří,
 * že se nástroj spustí a vykreslí výsledek, ne chybu.
 *
 * Spuštění:
 *   node scripts/prod-smoke.mjs                 # proti produkci (etfpruvodce.cz)
 *   BASE_URL=http://localhost:3000 node scripts/prod-smoke.mjs
 *
 * Předpoklad: nainstalovaný Playwright + chromium (jednorázově):
 *   npm i -D playwright && npx playwright install chromium
 *
 * Exit kód 0 = vše OK, 1 = aspoň jeden problém (vhodné pro cron/alert).
 *
 * ISR (rozhodnutí majitele 23. 10. 2026, scripts/lib/cil.mjs): smoke navštěvuje jen statické stránky. Next.js ale
 * v produkci sám přednačítá (prefetch) viditelné odkazy – /srovnani tak bez kliknutí sáhlo na ~11 detailů fondů,
 * každý nový = ISR zápis. V produkčním režimu se prefetch detailů/dvojic mimo pevnou sadu blokuje v každém kontextu.
 */
import { chromium, webkit } from 'playwright';
import { vytvorRezim } from './lib/cil.mjs';

const BASE = (process.env.BASE_URL || 'https://etfpruvodce.cz').replace(/\/$/, '');
const R = vytvorRezim(BASE, 'prod-smoke');
R.hlidejFetch();
const ERROR_TEXT = /nepodařilo|cyclic|circular structure|Application error|Something went wrong/i;

// Smoke test nesmí kazit měření návštěvnosti: každý kontext Playwrightu by byl v GA nový uživatel (22. 10. 2026).
const BEZ_MERENI = /googletagmanager\.com|google-analytics\.com|\/api\/ev(\?|$)/;

/** Lokálně bez staženého Chromia: PW_CHANNEL=chrome použije nainstalovaný Chrome. */
const SPUSTENI = process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {};

const results = [];
const ok = (name) => results.push({ name, ok: true });
const fail = (name, detail) => results.push({ name, ok: false, detail });

async function checkPage(page, path) {
  const errors = [];
  const onErr = (e) => errors.push(String(e));
  page.on('pageerror', onErr);
  const resp = await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  const status = resp ? resp.status() : 0;
  const body = await page.evaluate(() => document.body.innerText).catch(() => '');
  page.off('pageerror', onErr);
  if (status >= 400) return fail(`GET ${path}`, `HTTP ${status}`);
  if (ERROR_TEXT.test(body)) return fail(`GET ${path}`, 'chybový text na stránce');
  if (errors.length) return fail(`GET ${path}`, 'JS chyba: ' + errors[0].slice(0, 120));
  ok(`GET ${path}`);
}

// Reálná interakce: spustit backtest a ověřit výsledek (chytí klientské bugy).
async function checkBacktest(page) {
  const name = 'BACKTEST interakce';
  try {
    await page.goto(BASE + '/backtest', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    // klikni první hotové portfolio (preset), pak hlavní tlačítko
    // Od /backtest „config-first“ (PR #67) se počítá hned po volbě předvolby – tlačítko spuštění už není.
    const preset = page.getByRole('button', { name: /^(60\/40|S&P 500|All Weather|Celý svět)$/i }).first();
    if (!(await preset.count())) return fail(name, 'na stránce není žádná předvolba portfolia');
    await preset.click();
    await page.waitForTimeout(1000);
    const run = page.getByRole('button', { name: /Otestovat na historii|Spustit backtest/i }).first();
    if (await run.count()) await run.click();
    // počkej na výsledek NEBO chybu
    await page.waitForTimeout(6000);
    const body = await page.evaluate(() => document.body.innerText);
    if (ERROR_TEXT.test(body)) return fail(name, 'zobrazila se chyba místo výsledku');
    const hasResult = /Max\. pokles|Kolísavost|VÝVOJ HODNOTY|Zhodnocení|CAGR\s*[-+0-9]/i.test(body)
      && /[-+]?\d+[,.]\d+\s*%/.test(body);
    if (!hasResult) return fail(name, 'výsledek se nevykreslil');
    ok(name);
  } catch (e) {
    fail(name, String(e).slice(0, 140));
  }
}

// Mobilní hledání v hlavičce (kolo 7, 22. 10. 2026): na mobilu lupa otevřela pole, ale našeptávač se neukázal
// a Enter/„Hledat“ nikam nevedly („Form submission canceled because the form is not connected“). Desktop fungoval,
// takže to nikdo neviděl. Test: telefon 390×844 s dotykem → lupa → „VWCE“ → návrh s ISIN → Enter → /srovnani?q=VWCE.
async function checkMobilniHledani(browserType, engine) {
  const name = `MOBIL hledání (${engine})`;
  let b;
  try {
    b = await browserType.launch(engine === 'chromium' ? SPUSTENI : {});
  } catch (e) {
    if (engine === 'webkit') return ok(`${name} – přeskočeno, WebKit není nainstalovaný`);
    return fail(name, String(e).slice(0, 140));
  }
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: engine === 'chromium' });
    await ctx.route(BEZ_MERENI, (r) => r.abort());
    await R.hlidejKontext(ctx); // ISR: na produkci žádný prefetch/navigace na detail mimo pevnou sadu
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Hledat ETF' }).tap();
    const input = page.getByPlaceholder('Název, ISIN nebo ticker…');
    await input.fill('VWCE');
    const navrh = page.locator('[data-testid="mobil-naseptavac"]').getByText('IE00BK5BQT80');
    try { await navrh.first().waitFor({ timeout: 10000 }); } catch { await ctx.close(); return fail(name, 'našeptávač neukázal VWCE (IE00BK5BQT80)'); }
    await input.press('Enter');
    try { await page.waitForURL(/\/srovnani\?q=VWCE/, { timeout: 30000 }); } catch { await ctx.close(); return fail(name, 'Enter nevede na /srovnani?q=VWCE'); }
    await ctx.close();
    ok(name);
  } catch (e) {
    fail(name, String(e).slice(0, 140));
  } finally {
    await b.close();
  }
}

// Video fasáda (12. 12. 2026, src/components/VideoFasada.tsx): stránky s naším videem NESMÍ při načtení kontaktovat
// YouTube ani Google (web je bez cookie lišty – přehrávač YouTube by bez souhlasu ukládal data). Přehrávač
// z youtube-nocookie.com se smí vložit až po kliknutí na ▶. Požadavky na YouTube se tu ruší (CI nestahuje přehrávač),
// zaznamenají se ale – ověřuje se, KDY se objevily.
const YOUTUBE = /(^|\.)(youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|ggpht\.com)$/i;
const STRANKY_S_VIDEEM = ['/jaky-sp500-etf', '/sp500-nebo-cely-svet'];

async function checkVideoFasada(browser) {
  for (const path of STRANKY_S_VIDEEM) {
    const name = `VIDEO fasáda ${path}`;
    const ctx = await browser.newContext();
    try {
      await ctx.route(BEZ_MERENI, (r) => r.abort());
      await R.hlidejKontext(ctx);
      const yt = [];
      await ctx.route((url) => YOUTUBE.test(url.hostname), (r) => { yt.push(r.request().url()); return r.abort(); });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto(BASE + path, { waitUntil: 'load', timeout: 30000 });
      // Doscrollovat k sekci videa: i náhled pod ohybem (lazy) se načte – ani pak nesmí jít nic na YouTube.
      const sekce = page.locator('[data-sekce="video"]').first();
      if (await sekce.count()) await sekce.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      if (yt.length) { fail(name, `požadavek na YouTube PŘED kliknutím: ${yt[0].slice(0, 100)}`); continue; }
      const tlacitko = page.locator('button[data-video]').first();
      if (!(await tlacitko.count())) { fail(name, 'na stránce chybí tlačítko videa (button[data-video])'); continue; }
      const nahled = await tlacitko.locator('img').evaluate((img) => ({ src: img.currentSrc || img.src, ok: img.complete && img.naturalWidth > 0 }));
      if (!nahled.ok || !new URL(nahled.src).pathname.startsWith('/videa/')) { fail(name, `lokální náhled se nenačetl (${nahled.src})`); continue; }
      await tlacitko.click();
      const iframe = page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]');
      try { await iframe.waitFor({ timeout: 10000 }); } catch { fail(name, 'po kliknutí se nevložil přehrávač youtube-nocookie.com'); continue; }
      await page.waitForTimeout(1000);
      if (!yt.some((u) => u.startsWith('https://www.youtube-nocookie.com/embed/'))) { fail(name, 'po kliknutí žádný požadavek na youtube-nocookie.com'); continue; }
      ok(name);
    } catch (e) {
      fail(name, String(e).slice(0, 140));
    } finally {
      await ctx.close();
    }
  }
}

// Stránka videa (19. 12. 2026, src/app/videa/[slug]/page.tsx): Google ukáže video ve výsledcích jen ze stránky, kde je
// video hlavním obsahem – hlídá se, že stránka žije, má platný VideoObject s kapitolami (klíčové momenty), přepis,
// do kliknutí nekontaktuje YouTube a kapitola spustí přehrávač od svého času. Jedna pevná stránka (statická, bez ISR).
const STRANKA_VIDEA = { cesta: '/videa/jak-vybrat-etf-sp500', id: '5nuchgqEWZQ' };

async function checkVideoStranka(browser) {
  const name = `VIDEO stránka ${STRANKA_VIDEA.cesta}`;
  const ctx = await browser.newContext();
  try {
    await ctx.route(BEZ_MERENI, (r) => r.abort());
    await R.hlidejKontext(ctx);
    const yt = [];
    await ctx.route((url) => YOUTUBE.test(url.hostname), (r) => { yt.push(r.request().url()); return r.abort(); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    const resp = await page.goto(BASE + STRANKA_VIDEA.cesta, { waitUntil: 'load', timeout: 30000 });
    if (!resp || resp.status() !== 200) return fail(name, `HTTP ${resp ? resp.status() : 0}`);
    const ld = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent));
    const vo = ld.map((t) => { try { return JSON.parse(t); } catch { return null; } }).find((x) => x?.['@type'] === 'VideoObject');
    if (!vo) return fail(name, 'chybí JSON-LD VideoObject');
    const chybi = ['name', 'description', 'thumbnailUrl', 'uploadDate', 'duration', 'embedUrl', 'contentUrl'].filter((k) => !vo[k] || (Array.isArray(vo[k]) && !vo[k].length));
    if (chybi.length) return fail(name, `VideoObject bez ${chybi.join(', ')}`);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d$/.test(vo.uploadDate)) return fail(name, `uploadDate bez časové zóny: ${vo.uploadDate}`);
    if (!/^PT(\d+M)?(\d+S)?$/.test(vo.duration)) return fail(name, `neplatná duration: ${vo.duration}`);
    if (!String(vo.contentUrl).includes(STRANKA_VIDEA.id)) return fail(name, `contentUrl jiného videa: ${vo.contentUrl}`);
    const klipy = Array.isArray(vo.hasPart) ? vo.hasPart.filter((c) => c['@type'] === 'Clip' && Number.isFinite(c.startOffset) && c.url) : [];
    if (klipy.length < 3) return fail(name, `málo kapitol (Clip) v VideoObject: ${klipy.length}`);
    const nahled = await fetch(vo.thumbnailUrl[0].replace('https://etfpruvodce.cz', BASE)).then((r) => r.status).catch(() => 0);
    if (nahled !== 200) return fail(name, `náhled z JSON-LD vrací HTTP ${nahled}`);
    const h1 = (await page.locator('h1').first().innerText()).trim();
    if (h1 !== vo.name) return fail(name, `H1 „${h1.slice(0, 60)}“ ≠ název videa`);
    const odstavce = await page.locator('[data-sekce="prepis"] p').count();
    if (odstavce < 10) return fail(name, `přepis videa chybí nebo je krátký (${odstavce} odstavců)`);
    await page.waitForTimeout(1500);
    if (yt.length) return fail(name, `požadavek na YouTube PŘED kliknutím: ${yt[0].slice(0, 100)}`);
    // Druhá kapitola → přehrávač youtube-nocookie od jejího času.
    await page.locator('[data-kapitoly] a').nth(1).click();
    const iframe = page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]');
    try { await iframe.waitFor({ timeout: 10000 }); } catch { return fail(name, 'kapitola nevložila přehrávač youtube-nocookie.com'); }
    const src = await iframe.getAttribute('src');
    if (!src?.includes(`start=${klipy[1].startOffset}`)) return fail(name, `kapitola nespustila video od ${klipy[1].startOffset} s (src ${src})`);
    ok(name);
  } catch (e) {
    fail(name, String(e).slice(0, 140));
  } finally {
    await ctx.close();
  }
}

// Přednačítání odkazů (26. 12. 2026, src/components/Odkaz.tsx): prorolování stránky se seznamem fondů NESMÍ stáhnout žádnou
// další stránku. Dřív `next/link` na žebříčku S&P 500 bez kliknutí stáhl 26 stránek (až 280 jednotek čtení ISR z limitu
// 1 mil. / 30 dní). Najetí myší na odkaz stáhnout smí – to se tu nezkouší.
// Počítají se i požadavky, které pojistka hlidejKontext() zruší (událost „request“ nastane před zrušením).
const STRANKY_S_FONDY = ['/nejlepsi-etf/nejlepsi-sp500-etf', '/srovnani'];

async function checkPrednacitani(browser) {
  for (const path of STRANKY_S_FONDY) {
    const name = `PŘEDNAČÍTÁNÍ ${path}`;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      await ctx.route(BEZ_MERENI, (r) => r.abort());
      await R.hlidejKontext(ctx);
      const rsc = [];
      ctx.on('request', (r) => { if (r.headers().rsc === '1' || /[?&]_rsc=/.test(r.url())) rsc.push(new URL(r.url()).pathname); });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto(BASE + path, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(1500);
      const odkazu = await page.locator('a[href^="/etf/"]').count();
      if (odkazu < 5) { fail(name, `na stránce je jen ${odkazu} odkazů na fondy – test nic neověřuje`); continue; }
      for (let i = 0; i < 6; i++) { await page.evaluate(() => window.scrollBy(0, 800)); await page.waitForTimeout(300); }
      await page.waitForTimeout(1000);
      if (rsc.length) { fail(name, `bez kliknutí se stáhlo ${rsc.length} stránek (${[...new Set(rsc)].slice(0, 3).join(', ')}…) – odkaz přes next/link místo @/components/Odkaz?`); continue; }
      ok(name);
    } catch (e) {
      fail(name, String(e).slice(0, 140));
    } finally {
      await ctx.close();
    }
  }
}

(async () => {
  const browser = await chromium.launch(SPUSTENI);
  const kontext = await browser.newContext();
  await kontext.route(BEZ_MERENI, (r) => r.abort());
  await R.hlidejKontext(kontext); // ISR: na produkci žádný prefetch/navigace na detail mimo pevnou sadu
  const page = await kontext.newPage();
  page.setDefaultTimeout(30000);
  for (const p of ['/', '/backtest', '/srovnani', '/fire', '/dane-z-etf', '/zebricky']) {
    await checkPage(page, p);
  }
  await checkBacktest(page);
  await checkVideoFasada(browser);
  await checkVideoStranka(browser);
  await checkPrednacitani(browser);
  await browser.close();
  await checkMobilniHledani(chromium, 'chromium');
  await checkMobilniHledani(webkit, 'webkit');

  if (R.poruseni.length) fail('ISR pojistka', `kontrola by zapisovala do ISR: ${[...new Set(R.poruseni)].slice(0, 5).join(', ')}`);
  const failed = results.filter((r) => !r.ok);
  const stamp = new Date().toISOString();
  console.log(`\n[prod-smoke ${stamp}] ${BASE}`);
  for (const r of results) console.log(`  ${r.ok ? 'OK  ' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
  for (const r of R.souhrn()) console.log(`  ${r}`);
  console.log(`\n${failed.length ? '❌ ' + failed.length + ' problém(ů)' : '✅ vše v pořádku'} (${results.length} kontrol)`);
  process.exit(failed.length ? 1 : 0);
})();
