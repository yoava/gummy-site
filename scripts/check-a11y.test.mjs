import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentType, formatReport, mapPath, overflowRow, pageUrl, violationRows } from './check-a11y.mjs';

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
