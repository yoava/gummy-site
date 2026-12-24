import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHeaders } from './check-a11y.mjs';
import { expectedHeaders, liveUrl, pageProblem } from './check-live.mjs';

test('liveUrl maps index files to folders and skips what is not served by name', () => {
  assert.equal(liveUrl('index.html'), '/');
  assert.equal(liveUrl('about/index.html'), '/about/');
  assert.equal(liveUrl('og/gummy.png'), '/og/gummy.png');
  for (const f of ['_headers', '_redirects', '404.html']) assert.equal(liveUrl(f), null);
});

test('expectedHeaders follows every rule for the path, comments and removals included', () => {
  const rules = parseHeaders('/*\n  X-A: 1\n# note\n  X-B: 2\n\n/og/*\n  ! X-B\n  Cache-Control: x\n');
  assert.deepEqual(expectedHeaders(rules, '/'), { set: { 'x-a': '1', 'x-b': '2' }, gone: [] });
  assert.deepEqual(expectedHeaders(rules, '/og/a.png'), { set: { 'x-a': '1', 'cache-control': 'x' }, gone: ['x-b'] });
  // Cloudflare's own cache-control may stay where no rule removes it.
  const removed = parseHeaders('/*\n  X-A: 1\n\n/og/*\n  ! Cache-Control\n');
  assert.deepEqual(expectedHeaders(removed, '/').gone, []);
  assert.deepEqual(expectedHeaders(removed, '/og/a.png').gone, ['cache-control']);
});

test('pageProblem passes an identical page and reports status, content, header and network errors', async () => {
  const body = Buffer.from('<p>hi</p>');
  const get = (status, text, headers = {}) => async () => new Response(text, { status, headers });
  const h = { 'x-frame-options': 'DENY' };
  const want = { set: h, gone: ['x-old'] };
  assert.equal(await pageProblem('u', body, want, get(200, '<p>hi</p>', h)), null);
  assert.match(await pageProblem('u', body, want, get(404, 'x')), /HTTP 404/);
  assert.match(await pageProblem('u', body, want, get(200, 'old', h)), /differs/);
  assert.match(await pageProblem('u', body, want, get(200, '<p>hi</p>')), /x-frame-options/);
  assert.match(await pageProblem('u', body, want, async () => { throw new Error('offline'); }), /offline/);
  assert.match(await pageProblem('u', body, want, get(200, '<p>hi</p>', { ...h, 'x-old': '1' })), /x-old should not/);
  const cut = new ReadableStream({ start: (c) => c.error(new Error('reset mid-body')) });
  assert.match(await pageProblem('u', body, want, async () => new Response(cut)), /reset mid-body/);
  assert.equal(await pageProblem('u', body, want, get(404, '<p>hi</p>', h), 404), null);
  assert.match(await pageProblem('u', body, want, get(200, '<p>hi</p>', h), 404), /HTTP 200/);
});
