import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Runs axe-core (WCAG 2.0/2.1/2.2 A and AA) on every built page, in light and dark mode, at 320 and 1280 px,
// and fails on any violation or on horizontal overflow at 320 px (ADR-014). Chrome is driven through
// playwright-core; gummy.page requests are answered from dist/, every other request is aborted.
// Exit: 0 clean, 1 violations, 2 Chrome could not start.

export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
export const VIEWPORTS = [
  { width: 320, height: 800 },
  { width: 1280, height: 900 },
];
export const MODES = ['light', 'dark'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
};

export function contentType(file) {
  return TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
}

// URL pathname -> file path relative to dist, or null when it cannot name a file in dist.
export function mapPath(pathname) {
  let p;
  try {
    p = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!p.startsWith('/') || p.includes('\0') || p.includes('\\')) return null;
  if (p.split('/').some((s) => s === '..')) return null;
  if (p.endsWith('/')) p += 'index.html';
  return p.slice(1);
}

// dist-relative HTML file -> page URL path.
export function pageUrl(file) {
  const f = file.split('\\').join('/');
  if (f === 'index.html') return '/';
  if (f.endsWith('/index.html')) return '/' + f.slice(0, -'index.html'.length);
  return '/' + f;
}

export function violationRows(page, mode, width, violations) {
  return violations.map((v) => ({
    page,
    mode,
    width,
    rule: v.id,
    impact: v.impact ?? 'n/a',
    target: v.nodes?.[0]?.target?.join(' ') ?? '',
  }));
}

export function overflowRow(page, mode, width) {
  return { page, mode, width, rule: 'horizontal-overflow', impact: 'n/a', target: 'document.documentElement' };
}

export function formatReport(rows, views) {
  if (rows.length === 0) return `a11y: ${views} page views clean`;
  const lines = [`a11y: ${rows.length} violation${rows.length === 1 ? '' : 's'} in ${views} page views`];
  for (const r of rows) {
    lines.push(`  ${r.page} [${r.mode}, ${r.width}px] ${r.rule} (${r.impact}) ${r.target}`);
  }
  return lines.join('\n');
}

async function htmlFiles(dir, rel = '') {
  const out = [];
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await htmlFiles(dir, r)));
    else if (e.name.endsWith('.html')) out.push(r);
  }
  return out.sort();
}

export async function run(dist) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright-core');
  const axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');

  let browser;
  try {
    const opts = process.env.A11Y_CHROME_PATH
      ? { executablePath: process.env.A11Y_CHROME_PATH }
      : { channel: 'chrome' };
    browser = await chromium.launch(opts);
  } catch (err) {
    const what = process.env.A11Y_CHROME_PATH ? `Chrome at A11Y_CHROME_PATH (${process.env.A11Y_CHROME_PATH})` : "Google Chrome (channel 'chrome')";
    console.error(`a11y: cannot start ${what}: ${String(err.message).split('\n')[0]}`);
    return 2;
  }

  try {
    const files = await htmlFiles(dist);
    if (files.length === 0) {
      console.error(`a11y: no HTML pages in ${dist}; run the build first`);
      return 1;
    }
    const context = await browser.newContext();
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'gummy.page') return route.abort();
      const rel = mapPath(url.pathname);
      if (rel === null) return route.fulfill({ status: 404, body: 'not found' });
      try {
        const body = await readFile(join(dist, rel));
        return await route.fulfill({ status: 200, body, contentType: contentType(rel) });
      } catch {
        return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' });
      }
    });

    const rows = [];
    let views = 0;
    const page = await context.newPage();
    for (const file of files) {
      const path = pageUrl(file);
      for (const mode of MODES) {
        await page.emulateMedia({ colorScheme: mode });
        for (const vp of VIEWPORTS) {
          await page.setViewportSize(vp);
          await page.goto(`https://gummy.page${path}`, { waitUntil: 'load' });
          await page.addScriptTag({ content: axeSource });
          const result = await page.evaluate(
            (tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags } }),
            TAGS,
          );
          rows.push(...violationRows(path, mode, vp.width, result.violations));
          if (vp.width === 320) {
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
            if (overflow) rows.push(overflowRow(path, mode, vp.width));
          }
          views++;
        }
      }
    }
    console.log(formatReport(rows, views));
    return rows.length ? 1 : 0;
  } finally {
    await browser.close();
  }
}

if (import.meta.main) {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  process.exitCode = await run(dist);
}
