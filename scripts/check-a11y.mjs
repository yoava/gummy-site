import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Two browser contexts over the same Chrome, with gummy.page requests answered from dist/ and every other
// request aborted:
//  - axe: CSP bypassed and no CSP header (axe is injected as an inline script, which the site's policy blocks).
//    Runs axe-core (WCAG 2.0/2.1/2.2 A and AA, with target-size, which axe leaves off) on every built page, in
//    light and dark mode, at 320 and 1280 px, and on /search/ after a search has rendered results. A file missing
//    from dist/ fails. A violation, or horizontal overflow at 320 px, fails (ADR-014). Axe "incomplete" results are printed as warnings and do not fail.
//  - csp: the headers of dist/_headers applied, nothing injected. Loads every page once and runs one search
//    (Pagefind must run it in its worker); any securitypolicyviolation event or CSP console error fails (ADR-015).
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

// Cloudflare `_headers` text -> [{ pattern, headers: [[name, value]], detach: [name] }]. A line at column 0
// starts a rule; indented `Name: value` lines add a header and `! Name` lines remove one set by an earlier rule.
export function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      cur = { pattern: line, headers: [], detach: [] };
      rules.push(cur);
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('!')) {
      cur.detach.push(line.slice(1).trim());
      continue;
    }
    const i = line.indexOf(':');
    if (i <= 0) continue;
    cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
  }
  return rules;
}

// Rules this check cannot reproduce: anything but an exact path or a path ending in one `*`. run() fails on
// these, so dist/_headers never behaves differently in production than here.
export function unsupportedPatterns(rules) {
  return rules.map((r) => r.pattern).filter((p) => !/^\/[^*:]*\*?$/.test(p));
}

// Response headers for one path; a name given twice is joined with ", " as Cloudflare does.
export function headersFor(rules, path) {
  const out = {};
  for (const r of rules) {
    const hit = r.pattern.endsWith('*') ? path.startsWith(r.pattern.slice(0, -1)) : path === r.pattern;
    if (!hit) continue;
    for (const name of r.detach) delete out[name.toLowerCase()];
    for (const [name, value] of r.headers) {
      const key = name.toLowerCase();
      out[key] = key in out ? `${out[key]}, ${value}` : value;
    }
  }
  return out;
}

export function cspRow(page, mode, width, detail) {
  return { page, mode, width, rule: 'csp-violation', impact: 'n/a', target: String(detail).replace(/\s+/g, ' ').slice(0, 160) };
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

// Axe `incomplete` results (needs review) are rows too; identical rows collapse.
export function incompleteRows(page, mode, width, incomplete) {
  return violationRows(page, mode, width, incomplete);
}

export function formatWarnings(rows) {
  const seen = new Set();
  const lines = [];
  for (const r of rows) {
    const line = `  ${r.page} [${r.mode}, ${r.width}px] ${r.rule} (${r.impact}) ${r.target}`;
    if (!seen.has(line)) {
      seen.add(line);
      lines.push(line);
    }
  }
  if (lines.length === 0) return '';
  return [`a11y warnings: ${lines.length} axe incomplete result${lines.length === 1 ? '' : 's'} to review`, ...lines].join('\n');
}

// Console messages Chrome prints for a policy violation.
export function isCspConsole(text) {
  return /content security policy|refused to (?:load|apply|execute|connect|create)/i.test(text);
}

// Pagefind's search box and result links, and the query used by the search checks.
export const SEARCH = { input: 'pagefind-input input', result: 'pagefind-results a', query: 'gummy' };

export async function htmlFiles(dir, rel = '') {
  const out = [];
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await htmlFiles(dir, r)));
    else if (e.name.endsWith('.html')) out.push(r);
  }
  return out.sort();
}

export function requestRow(path, detail) {
  return { page: path, mode: 'any', width: 0, rule: 'request-failed', impact: 'n/a', target: detail };
}

// Answers gummy.page from dist/ (with the `rules` of _headers, or none), aborts everything else. A file the site asks for and
// dist/ lacks is reported; /favicon.ico is the browser's own request.
export async function serveDist(context, dist, rules, onProblem, edit = (rel, body) => body) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'gummy.page') return route.abort();
    const rel = mapPath(url.pathname);
    if (rel === null) {
      onProblem(requestRow(url.pathname, 'not a path in dist'));
      return route.fulfill({ status: 404, body: 'not found' });
    }
    let body;
    try {
      body = edit(rel, await readFile(join(dist, rel)));
    } catch (err) {
      if (url.pathname !== '/favicon.ico') onProblem(requestRow(url.pathname, err.code ?? 'read error'));
      return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' });
    }
    return route.fulfill({ status: 200, body, headers: { ...headersFor(rules, url.pathname), 'content-type': contentType(rel) } });
  });
}

// Fills the search box and waits for a result; false when none appears.
export async function search(page) {
  await page.goto('https://gummy.page/search/', { waitUntil: 'load' });
  await page.locator(SEARCH.input).fill(SEARCH.query);
  try {
    await page.locator(SEARCH.result).first().waitFor({ timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

const noResults = (mode) => ({ page: '/search/', mode, width: 0, rule: 'search-no-results', impact: 'n/a', target: 'pagefind-results' });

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
    let headerText;
    try {
      headerText = await readFile(join(dist, '_headers'), 'utf8');
    } catch {
      console.error('a11y: dist/_headers is missing; the CSP is not applied');
      return 1;
    }
    const rules = parseHeaders(headerText);
    const unsupported = unsupportedPatterns(rules);
    if (unsupported.length) {
      console.error(`a11y: dist/_headers uses what this check cannot apply: ${unsupported.join('; ')}`);
      return 1;
    }
    if (!headersFor(rules, '/')['content-security-policy']) {
      console.error('a11y: dist/_headers has no Content-Security-Policy for /*');
      return 1;
    }

    const rows = [];
    const warnings = [];
    let views = 0;

    // (a) axe: CSP bypassed, no headers.
    const axeContext = await browser.newContext({ bypassCSP: true });
    const onProblem = (row) => rows.push(row);
    await serveDist(axeContext, dist, [], onProblem);
    const axePage = await axeContext.newPage();
    const scan = async (path, mode, width) => {
      await axePage.addScriptTag({ content: axeSource });
      const result = await axePage.evaluate(
        // debug: a rule that throws rejects the run instead of passing as an incomplete result.
        (tags) => window.axe.run(document, { debug: true, runOnly: { type: 'tag', values: tags }, rules: { 'target-size': { enabled: true } }, resultTypes: ['violations', 'incomplete'] }),
        TAGS,
      );
      rows.push(...violationRows(path, mode, width, result.violations));
      warnings.push(...incompleteRows(path, mode, width, result.incomplete ?? []));
      if (width === 320) {
        const overflow = await axePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        if (overflow) rows.push(overflowRow(path, mode, width));
      }
      views++;
    };
    for (const file of files) {
      const path = pageUrl(file);
      for (const mode of MODES) {
        await axePage.emulateMedia({ colorScheme: mode });
        for (const vp of VIEWPORTS) {
          await axePage.setViewportSize(vp);
          await axePage.goto(`https://gummy.page${path}`, { waitUntil: 'load' });
          await scan(path, mode, vp.width);
        }
      }
    }
    // /search/ with results rendered.
    for (const mode of MODES) {
      await axePage.emulateMedia({ colorScheme: mode });
      for (const vp of VIEWPORTS) {
        await axePage.setViewportSize(vp);
        if (await search(axePage)) await scan('/search/', mode, vp.width);
        else rows.push(noResults(mode));
      }
    }
    await axeContext.close();

    // (b) csp: the site's headers, nothing injected.
    const cspContext = await browser.newContext();
    await cspContext.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
      });
    });
    await serveDist(cspContext, dist, rules, onProblem);
    const cspPage = await cspContext.newPage();
    await cspPage.setViewportSize(VIEWPORTS[1]);
    let consoleCsp = [];
    cspPage.on('console', (m) => {
      if (isCspConsole(m.text())) consoleCsp.push(m.text());
    });
    const cspFound = async (path) => {
      const events = await cspPage.evaluate(() => window.__csp);
      if (!Array.isArray(events)) throw new Error(`the CSP listener is missing on ${path}`);
      for (const d of [...events, ...consoleCsp]) rows.push(cspRow(path, 'light', VIEWPORTS[1].width, d));
      consoleCsp = [];
    };
    for (const file of files) {
      const path = pageUrl(file);
      await cspPage.goto(`https://gummy.page${path}`, { waitUntil: 'load' });
      await cspFound(path);
    }
    // Search needs the worker and WebAssembly. Pagefind falls back to the main thread without a word when the
    // worker fails, so ask it where the query ran.
    if (!(await search(cspPage))) rows.push(noResults('light'));
    const where = await cspPage.evaluate(async (q) => {
      const pagefind = await import('/pagefind/pagefind.js');
      return (await pagefind.search(q, { verbose: true })).search_environment;
    }, SEARCH.query);
    if (where !== 'webworker') rows.push({ ...noResults('light'), rule: 'search-worker', target: `search ran in ${where}` });
    await cspFound('/search/');
    await cspContext.close();

    console.log(formatReport(rows, views));
    const w = formatWarnings(warnings);
    if (w) console.log(w);
    return rows.length ? 1 : 0;
  } finally {
    await browser.close();
  }
}

if (import.meta.main) {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  process.exitCode = await run(dist);
}
