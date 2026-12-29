import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { htmlFiles, pageUrl, SEARCH } from './check-a11y.mjs';
import { BUDGET } from './check-site.mjs';
import { serve } from './serve-dist.mjs';

// The built site in Chromium, Firefox and WebKit (ADR-017): every page at phone to wide-desktop sizes, then
// search, theme, copy, keyboard, no JavaScript, forced colors, reduced motion, print and 200% text. Chromium also
// measures loading and interaction on a slowed CPU and network. Needs Playwright's browsers
// (PLAYWRIGHT_BROWSERS_PATH) and a free localhost port. --shots DIR saves full-page screenshots.
// Exit: 0 clean, 1 problems, 2 a browser could not start.

export const VIEWPORTS = [
  [320, 256], // a 1280x1024 window at 400% zoom (WCAG 1.4.10)
  [320, 640],
  [375, 667],
  [390, 844],
  [600, 960],
  [700, 900],
  [720, 900],
  [844, 390], // a phone on its side
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
export const LARGE_TEXT = [
  [320, 640],
  [390, 844],
  [1280, 900],
];
// "Good" Core Web Vitals, measured in the lab (ms, except cls).
export const LIMITS = { lcp: 2500, cls: 0.1, tbt: 200, inp: 200 };

export const overLimits = (path, m) =>
  Object.entries(LIMITS)
    .filter(([k, max]) => !(m[k] <= max))
    .map(([k, max]) => `${path} ${k.toUpperCase()} is ${m[k]}, over ${max}`);

const HOME = '/';
const PRODUCT = '/agent-panel/';
const INSTALL = '/agent-panel/install/';

async function checkEngine(name, browser, origin, paths, shots) {
  const problems = [];
  const bad = (m) => problems.push(`${name}: ${m}`);
  const notes = new Set();
  const watch = (page) => {
    page.on('console', (m) => {
      // Browsers warn about things of their own; those are printed, not failed.
      if (m.type() === 'warning') notes.add(m.text().slice(0, 200));
      if (m.type() === 'error') bad(`${new URL(page.url()).pathname} console ${m.type()}: ${m.text().slice(0, 200)}`);
    });
    page.on('pageerror', (e) => bad(`${new URL(page.url()).pathname} script error: ${e.message}`));
    page.on('response', (r) => {
      if (r.status() >= 400) bad(`${new URL(r.url()).pathname} answered ${r.status()}`);
    });
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(origin)) bad(`requests ${new URL(r.url()).host}`);
    });
    return page;
  };
  // The page does not scroll sideways, no header control overlaps another or the wordmark, and each control on the
  // screen answers at its own center: nothing lies over it.
  const fits = async (page, path, at) => {
    const { sideways, overlaps, covered } = await page.evaluate(() => {
      scrollTo(0, 0);
      const root = document.documentElement;
      const controls = [...document.querySelectorAll('.nav a, .nav button')]
        .map((el) => [el.getAttribute('aria-label') || el.textContent.trim() || 'wordmark', el.getBoundingClientRect(), el])
        .filter(([, r]) => r.width);
      const answers = ([, r, el]) => {
        const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
        return y >= innerHeight || document.elementFromPoint(x, y)?.closest('a, button') === el;
      };
      const over = ([, a], [, b]) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return {
        sideways: root.scrollWidth > root.clientWidth,
        covered: controls.filter((c) => !answers(c)).map(([name]) => name),
        overlaps: controls.flatMap((a, i) => controls.slice(i + 1).filter((b) => over(a, b)).map((b) => `${a[0]} and ${b[0]}`)),
      };
    });
    if (overlaps.length) bad(`${path} header controls overlap at ${at}: ${overlaps.join(', ')}`);
    if (covered.length) bad(`${path} header controls are covered at ${at}: ${covered.join(', ')}`);
    if (sideways) bad(`${path} scrolls sideways at ${at}`);
  };

  // Layout.
  const context = await browser.newContext();
  const page = watch(await context.newPage());
  for (const path of paths) {
    await page.goto(origin + path);
    await page.evaluate(() => document.fonts.ready.then(() => 0));
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await fits(page, path, `${width}x${height}`);
    }
    // Text at 200% (WCAG 1.4.4), on phones and at a desktop width.
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%'));
    for (const [width, height] of LARGE_TEXT) {
      await page.setViewportSize({ width, height });
      await fits(page, path, `${width}x${height} with 200% text`);
    }
  }
  if (shots) {
    // On a page of their own, not watched: in WebKit, Playwright adds a style
    // tag for each screenshot, and the CSP rightly refuses it with an error.
    const album = await browser.newContext();
    const shot = await album.newPage();
    for (const path of paths) {
      await shot.goto(origin + path);
      await shot.evaluate(() => document.fonts.ready.then(() => 0));
      for (const [width, height] of VIEWPORTS.filter(([w]) => [390, 1440].includes(w))) {
        await shot.setViewportSize({ width, height });
        const file = `${path.replace(/^\/|\/$|\.html$/g, '').replaceAll('/', '-') || 'home'}-${width}-${name}.png`;
        await shot.screenshot({ path: join(shots, file), fullPage: true });
      }
    }
    await album.close();
  }
  await page.goto(origin + HOME);
  // Each preloaded font loads and decodes. Not read from document.fonts: a late `optional` face counts as failed there.
  const broken = await page.evaluate(async () => {
    const urls = [...document.querySelectorAll('link[rel=preload][as=font]')].map((l) => l.href);
    const tried = await Promise.all(urls.map((u) => new FontFace('check', `url("${u}")`).load().then(() => '', () => new URL(u).pathname)));
    return urls.length ? tried.filter(Boolean) : ['no preloaded font'];
  });
  for (const f of broken) bad(`${f} did not load`);

  // Theme: switches, survives a reload.
  const toggle = page.locator('[data-theme-toggle]');
  const pageColor = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor + getComputedStyle(document.documentElement).backgroundColor);
  const before = await pageColor();
  await toggle.click();
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') bad('the theme switch does not report dark mode');
  if ((await pageColor()) === before) bad('the theme switch does not change the page color');
  await page.reload();
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') bad('the theme is lost on reload');

  // Header buttons answer to a 44 px square.
  const misses = await page.evaluate(() =>
    [...document.querySelectorAll('.ib')].filter((el) => {
      const r = el.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      return [[-21, 0], [21, 0], [0, -21], [0, 21]].some(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('.ib') !== el);
    }).length,
  );
  if (misses) bad(`${misses} header button(s) have a hit area under 44 px`);

  // Search.
  await page.goto(`${origin}/search/`);
  await page.locator(SEARCH.input).fill(SEARCH.query);
  const result = page.locator(SEARCH.result).first();
  if (await result.waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
    await result.click();
    const left = await page.waitForURL((u) => u.pathname !== '/search/', { timeout: 10_000 }).then(() => true, () => false);
    if (!left) bad('a search result does not open its page');
  } else bad('search shows no results');

  // Copy: says so, whether it worked or not.
  if (name === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await page.goto(origin + INSTALL);
  const copy = page.locator('[data-copy]').first();
  if (await copy.isVisible()) {
    await copy.click();
    const said = await page
      .waitForFunction(() => document.querySelector('[data-copy-status]')?.textContent, null, { timeout: 3000 })
      .then((h) => h.jsonValue(), () => '');
    if (!said) bad('the copy button announces nothing');
    if (name === 'chromium') {
      const [got, want] = await page.evaluate(async () => [await navigator.clipboard.readText(), document.querySelector('[data-copy]').parentNode.querySelector('pre code').textContent]);
      if (got !== want) bad('the copy button copies something else');
    }
  } else bad(`${INSTALL} shows no copy button`);

  // Keyboard. WebKit skips links on Tab by default, as Safari does.
  if (name !== 'webkit') {
    for (const path of paths) {
      await page.goto(origin + path);
      // Each control's look before focus, to compare with its look when focused.
      const total = await page.evaluate(() => {
        window.__look = (e) => ['', '::after'].map((p) => { const s = getComputedStyle(e, p || null); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow].join(); }).join();
        window.__before = new Map([...document.querySelectorAll('a[href], button, input, [tabindex="0"]')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e, window.__look(e)]));
        return window.__before.size;
      });
      const seen = [];
      for (let i = 0; i < total; i++) {
        await page.keyboard.press('Tab');
        const f = await page.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const r = e.getBoundingClientRect();
          const fresh = window.__before.has(e);
          const ring = window.__look(e) !== window.__before.get(e);
          window.__before.delete(e);
          return {
            what: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 40),
            fresh,
            ring,
            onScreen: r.bottom > 0 && r.top < innerHeight,
          };
        });
        if (!f || !f.fresh) break;
        seen.push(f);
        if (!f.ring) bad(`${path} "${f.what}" shows no focus ring`);
        if (!f.onScreen) bad(`${path} "${f.what}" takes focus off screen`);
      }
      if (seen[0]?.what !== 'Skip to content') bad(`${path} first Tab stop is "${seen[0]?.what}"`);
      if (seen.length < total) bad(`${path} Tab reaches ${seen.length} of ${total} controls`);
    }
    await page.goto(origin + HOME);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const skipped = await page.waitForFunction(() => location.hash === '#main', null, { timeout: 3000 }).then(() => true, () => false);
    if (!skipped) bad('the skip link does not go to #main');
  }

  // Reduced motion, forced colors, print.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of paths) {
    await page.goto(origin + path);
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => {
      const el = a.effect.target;
      return `${a.transitionProperty ?? a.animationName} on ${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} for ${a.effect.getComputedTiming().duration} ms`;
    }));
    // What would move only once pointed at or pressed.
    const timed = await page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => ['', '::before', '::after'].some((p) => {
      const s = getComputedStyle(el, p || null);
      return `${s.transitionDuration}, ${s.animationDuration}`.split(', ').some((t) => parseFloat(t) > 0);
    })).map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} has a timed change`));
    for (const m of [...moving, ...new Set(timed)]) bad(`${path} moves with reduced motion: ${m}`);
  }
  await page.goto(origin + HOME);
  if (name === 'chromium') {
    await page.emulateMedia({ reducedMotion: null, forcedColors: 'active' });
    const edge = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ib')).borderTopWidth));
    if (!edge) bad('header buttons lose their edge in forced colors');
    if (shots) await page.screenshot({ path: join(shots, 'home-forced-colors.png') });
  }
  await page.emulateMedia({ forcedColors: null, media: 'print' });
  if (await page.locator('.nav .links').isVisible()) bad('the menu prints');
  if (!(await page.locator('h1').isVisible())) bad('the title does not print');
  await context.close();

  // No JavaScript: every page reads, and no dead control shows.
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const off = watch(await plain.newPage());
  for (const path of paths) {
    await off.goto(origin + path);
    if (!(await off.locator('h1').isVisible())) bad(`${path} has no title without JavaScript`);
    for (const s of ['[data-theme-toggle]', '[data-copy]'])
      for (const el of await off.locator(s).all()) if (await el.isVisible()) bad(`${path} shows ${s} without JavaScript`);
  }
  await plain.close();
  for (const n of notes) console.log(`browsers: ${name} warns: ${n}`);
  return problems;
}

// Loading and interaction on a 4x slower CPU and a slow 4G line, in the lab.
async function checkSpeed(browser, origin) {
  const problems = [];
  for (const path of [HOME, PRODUCT, INSTALL, '/agent-panel/changelog/', '/search/']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    let fonts = 0;
    page.on('response', async (r) => {
      if (r.request().resourceType() === 'font') fonts += (await r.body().catch(() => '')).length;
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    // Shifts and long tasks are summed over the whole visit, which is never below the official CLS and TBT.
    await page.addInitScript(() => {
      const m = (window.__m = { lcp: 0, cls: 0, tbt: 0, inp: 0 });
      const on = (type, fn, more) => new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...more });
      on('largest-contentful-paint', (e) => (m.lcp = e.startTime));
      on('layout-shift', (e) => (m.cls += e.hadRecentInput ? 0 : e.value));
      on('longtask', (e) => (m.tbt += Math.max(0, e.duration - 50)));
      // Reported however fast it is; 'event' leaves out anything under 16 ms.
      on('first-input', (e) => (m.inp = Math.max(m.inp, e.duration, 1)));
      on('event', (e) => (m.inp = Math.max(m.inp, e.interactionId ? e.duration : 0)), { durationThreshold: 16 });
    });
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    const load = await page.evaluate(() => ({ ...window.__m }));
    if (path === '/search/') await page.locator(SEARCH.input).pressSequentially(SEARCH.query, { delay: 80 }).then(() => page.locator(SEARCH.result).first().waitFor({ timeout: 30_000 }));
    else for (let i = 0; i < 4; i++) await page.locator('[data-theme-toggle]').tap();
    await page.waitForTimeout(800);
    const inp = await page.evaluate(() => window.__m.inp);
    const m = { lcp: Math.round(load.lcp), cls: Math.round(load.cls * 1000) / 1000, tbt: Math.round(load.tbt), inp: Math.round(inp) };
    console.log(`browsers: speed ${path} LCP ${m.lcp} ms, CLS ${m.cls}, TBT ${m.tbt} ms, slowest interaction ${m.inp} ms`);
    if (!m.lcp) problems.push(`${path} measured no largest paint`);
    if (!m.inp) problems.push(`${path} measured no interaction`);
    if (!fonts || fonts > BUDGET.fonts) problems.push(`${path} loads ${fonts} bytes of fonts; the budget is ${BUDGET.fonts}`);
    problems.push(...overLimits(path, m));
    await context.close();
  }
  return problems;
}

export async function run(dist, { shots } = {}) {
  const playwright = createRequire(import.meta.url)('playwright-core');
  if (shots) await mkdir(shots, { recursive: true });
  const paths = (await htmlFiles(dist)).map(pageUrl);
  const site = await serve(dist);
  const problems = [];
  let missing = 0;
  // macOS 27 keeps terminals out of Firefox's shared data folder, and Firefox
  // then quits even with its own profile (Mozilla bug 2060476). One of these
  // two settings alone was not enough on Firefox 162.
  const appData = await mkdtemp(join(tmpdir(), 'gummy-firefox-'));
  const env = { ...process.env, MOZ_APP_DATA: appData, MOZ_LOCAL_APP_DATA: appData };
  try {
    for (const name of ['chromium', 'firefox', 'webkit']) {
      let browser;
      try {
        browser = await playwright[name].launch(name === 'firefox' ? { env } : {});
      } catch (err) {
        // The other browsers still run, so one report covers everything.
        console.error(`browsers: cannot start ${name}: ${err.message}`);
        missing++;
        continue;
      }
      try {
        const found = await checkEngine(name, browser, site.origin, paths, shots);
        if (name === 'chromium') found.push(...(await checkSpeed(browser, site.origin)));
        console.log(`browsers: ${name} ${browser.version()}: ${paths.length} pages, ${found.length} problem(s)`);
        for (const p of new Set(found)) console.error(`  ${p}`);
        problems.push(...found);
      } finally {
        await browser.close();
      }
    }
  } finally {
    site.close();
    await rm(appData, { recursive: true, force: true, maxRetries: 3 });
  }
  if (missing) return 2;
  return problems.length ? 1 : 0;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { shots: { type: 'string' } } });
  process.exitCode = await run(fileURLToPath(new URL('../dist/', import.meta.url)), values);
}
