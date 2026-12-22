import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { contentType, cspRow, formatReport, formatWarnings, incompleteRows, isCspConsole, headersFor, mapPath, overflowRow, pageUrl, parseHeaders, unsupportedPatterns, violationRows } from './check-a11y.mjs';

test('mapPath maps directories to index.html and files to themselves', () => {
  assert.equal(mapPath('/'), 'index.html');
  assert.equal(mapPath('/about/'), 'about/index.html');
  assert.equal(mapPath('/_astro/a.css'), '_astro/a.css');
  assert.equal(mapPath('/a%20b/'), 'a b/index.html');
});

test('mapPath rejects traversal and malformed paths', () => {
  assert.equal(mapPath('/../x'), null);
  assert.equal(mapPath('/a/%2e%2e/x'), null);
  assert.equal(mapPath('/%E0%A4%A'), null);
  assert.equal(mapPath('/a\\b'), null);
  assert.equal(mapPath('x'), null);
});

test('pageUrl turns dist files into page URLs', () => {
  assert.equal(pageUrl('index.html'), '/');
  assert.equal(pageUrl('about/index.html'), '/about/');
  assert.equal(pageUrl('404.html'), '/404.html');
  assert.equal(pageUrl('a\\b\\index.html'), '/a/b/');
});

test('contentType goes by extension', () => {
  assert.match(contentType('a.html'), /^text\/html/);
  assert.match(contentType('a.CSS'), /^text\/css/);
  assert.equal(contentType('a.woff2'), 'font/woff2');
  assert.equal(contentType('a.unknown'), 'application/octet-stream');
});

test('violationRows keeps rule, impact and first target', () => {
  const rows = violationRows('/', 'dark', 320, [
    { id: 'color-contrast', impact: 'serious', nodes: [{ target: ['main', 'p.lede'] }, { target: ['x'] }] },
    { id: 'region', impact: null, nodes: [] },
  ]);
  assert.deepEqual(rows[0], { page: '/', mode: 'dark', width: 320, rule: 'color-contrast', impact: 'serious', target: 'main p.lede' });
  assert.equal(rows[1].impact, 'n/a');
  assert.equal(rows[1].target, '');
});

test('formatReport lists violations and counts views', () => {
  assert.equal(formatReport([], 28), 'a11y: 28 page views clean');
  const out = formatReport([violationRows('/', 'light', 1280, [{ id: 'label', impact: 'critical', nodes: [{ target: ['input'] }] }])[0], overflowRow('/about/', 'dark', 320)], 28);
  assert.match(out, /^a11y: 2 violations in 28 page views/);
  assert.match(out, /\/ \[light, 1280px\] label \(critical\) input/);
  assert.match(out, /\/about\/ \[dark, 320px\] horizontal-overflow/);
  assert.match(formatReport([overflowRow('/', 'light', 320)], 1), /1 violation in/);
});

test('parseHeaders reads rules, indented headers, comments and detach lines', () => {
  const rules = parseHeaders('# c\n/*\n  A: 1\n  B: x: y\n  ! C\n\n/a/*\n\tD: 2\r\n');
  assert.deepEqual(rules, [
    { pattern: '/*', headers: [['A', '1'], ['B', 'x: y']], detach: ['C'] },
    { pattern: '/a/*', headers: [['D', '2']], detach: [] },
  ]);
});

test('parseHeaders ignores indented lines before any rule and lines without a colon', () => {
  assert.deepEqual(parseHeaders('  A: 1\n/*\n  nocolon\n'), [{ pattern: '/*', headers: [], detach: [] }]);
});

test('headersFor applies every matching rule in order, joins repeats and removes detached headers', () => {
  const rules = parseHeaders('/*\n  X-A: 1\n  x-a: 2\n/b/*\n  ! X-A\n  X-B: 3\n/exact\n  X-C: 4\n');
  assert.deepEqual(headersFor(rules, '/'), { 'x-a': '1, 2' });
  assert.deepEqual(headersFor(rules, '/b/c'), { 'x-b': '3' });
  assert.deepEqual(headersFor(rules, '/exact'), { 'x-a': '1, 2', 'x-c': '4' });
  assert.deepEqual(headersFor(rules, '/exact/more'), { 'x-a': '1, 2' });
});

test('the shipped public/_headers carries a CSP that allows only self scripts and the beacon', async () => {
  const text = await readFile(new URL('../public/_headers', import.meta.url), 'utf8');
  const rules = parseHeaders(text);
  const csp = headersFor(rules, '/')['content-security-policy'];
  const directives = csp.split(';').map((d) => d.trim().split(/\s+/));
  const names = directives.map(([name]) => name);
  assert.equal(new Set(names).size, names.length, 'a repeated directive is ignored by browsers');
  assert.deepEqual(Object.fromEntries(directives.map(([name, ...sources]) => [name, sources])), {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'", 'https://static.cloudflareinsights.com'],
    'connect-src': ["'self'", 'https://cloudflareinsights.com'],
    'worker-src': ["'self'"],
    'img-src': ["'self'", 'data:'],
    'style-src': ["'self'"],
    'font-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  });
  assert.deepEqual(unsupportedPatterns(rules), []);
  assert.equal(headersFor(rules, '/_astro/x.css')['content-security-policy'], csp);
  assert.match(headersFor(rules, '/_astro/x.css')['cache-control'], /immutable/);
  assert.equal(headersFor(rules, '/')['cache-control'], undefined);
  assert.equal(headersFor(rules, '/')['cross-origin-resource-policy'], 'same-origin');
  assert.equal(headersFor(rules, '/og/gummy.png')['cross-origin-resource-policy'], undefined);
});

test('unsupportedPatterns reports placeholders and inner wildcards', () => {
  assert.deepEqual(unsupportedPatterns(parseHeaders('/*\n/a/*\n/a\n/:x\n/*/b\nhttps://x.dev/*\n')), ['/:x', '/*/b', 'https://x.dev/*']);
});

test('cspRow names the violation', () => {
  assert.deepEqual(cspRow('/', 'dark', 320, 'style-src inline'), {
    page: '/', mode: 'dark', width: 320, rule: 'csp-violation', impact: 'n/a', target: 'style-src inline',
  });
});

test('incompleteRows maps axe incomplete results like violations', () => {
  const rows = incompleteRows('/', 'light', 1280, [{ id: 'color-contrast', impact: 'serious', nodes: [{ target: ['a.x'] }] }]);
  assert.deepEqual(rows, [{ page: '/', mode: 'light', width: 1280, rule: 'color-contrast', impact: 'serious', target: 'a.x' }]);
});

test('formatWarnings is empty without rows, collapses duplicates and counts the rest', () => {
  assert.equal(formatWarnings([]), '');
  const r = { page: '/', mode: 'light', width: 1280, rule: 'color-contrast', impact: 'serious', target: 'a.x' };
  const out = formatWarnings([r, { ...r }, { ...r, mode: 'dark' }]);
  assert.match(out, /^a11y warnings: 2 axe incomplete results to review/);
  assert.equal(out.split('\n').length, 3);
  assert.match(formatWarnings([r]), /1 axe incomplete result to review/);
});

test('isCspConsole recognizes Chrome policy messages only', () => {
  assert.ok(isCspConsole("Refused to execute inline script because it violates the following Content Security Policy directive: ..."));
  assert.ok(isCspConsole('Refused to load the image'));
  assert.ok(!isCspConsole('Failed to load resource: net::ERR_FAILED'));
});
