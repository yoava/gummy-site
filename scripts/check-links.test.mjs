import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDir, classify, extract, fetchStatus, privateRepoOf, privateRepos, resolveRef } from './check-links.mjs';

const CLI = join(dirname(fileURLToPath(import.meta.url)), 'check-links.mjs');

async function site(files, fn) {
  const dir = await mkdtemp(join(tmpdir(), 'check-links-'));
  try {
    for (const [name, body] of Object.entries(files)) {
      await mkdir(dirname(join(dir, name)), { recursive: true });
      await writeFile(join(dir, name), body);
    }
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('extract collects ids, a[name], and href/src/srcset values, including inside template', () => {
  const { ids, refs } = extract(
    '<h2 id="a">x</h2><a name="old"></a><a href="/x/">l</a><img src="/i.png" srcset="/a.png 1x, /b.png 2x"><template><a href="/t/">t</a></template>',
  );
  assert.deepEqual([...ids].sort(), ['a', 'old']);
  assert.deepEqual(refs.map((r) => r.value).sort(), ['/a.png', '/b.png', '/i.png', '/t/', '/x/']);
});

test('classify separates external, skipped and internal references', () => {
  assert.equal(classify('https://github.com/x').kind, 'external');
  assert.equal(classify('//cdn.example/x.js').kind, 'external');
  assert.equal(classify('ftp://h/x').kind, 'external');
  assert.equal(classify('mailto:a@b.c').kind, 'skip');
  assert.equal(classify('data:image/png;base64,AA').kind, 'skip');
  assert.equal(classify('').kind, 'skip');
  assert.equal(classify('/about/#contact').kind, 'internal');
  assert.equal(classify('x.html').kind, 'internal');
});

test('resolveRef handles root, relative, fragment-only and trailing-slash forms', () => {
  assert.deepEqual(resolveRef('/a/b/', '/c/'), { path: '/c/', fragment: null });
  assert.deepEqual(resolveRef('/a/b/', '../c/#x'), { path: '/a/c/', fragment: 'x' });
  assert.deepEqual(resolveRef('/a/b/', 'c.html'), { path: '/a/b/c.html', fragment: null });
  assert.deepEqual(resolveRef('/a/b/', '#top'), { path: '/a/b/', fragment: 'top' });
  assert.deepEqual(resolveRef('/a/', '?q=1'), { path: '/a/', fragment: null });
  assert.deepEqual(resolveRef('/a/', '/b?q=1#z'), { path: '/b', fragment: 'z' });
});

test('passes when links, directory indexes, files and fragments all resolve', async () => {
  await site(
    {
      'index.html': '<a href="/about/#contact">c</a><a href="/about">d</a><a href="#here" id="here">h</a><link href="/s.css"><a href="#">t</a><a href="#top">t</a>',
      'about/index.html': '<h2 id="contact">c</h2><a href="../">home</a>',
      's.css': 'a{}',
    },
    async (dir) => {
      const r = await checkDir(dir);
      assert.deepEqual(r.failures, []);
      assert.equal(r.files, 2);
      assert.equal(r.checked, 7);
    },
  );
});

test('fails on a missing page, asset, fragment and a fragment on a non-HTML file', async () => {
  await site(
    {
      'index.html':
        '<a href="/nope/">a</a><img src="/missing.png"><a href="/about/#ghost">b</a><a href="#ghost2">c</a><a href="/s.css#x">d</a>',
      'about/index.html': '<h2 id="contact">c</h2>',
      's.css': 'a{}',
    },
    async (dir) => {
      const { failures } = await checkDir(dir);
      assert.equal(failures.length, 5);
      assert.ok(failures.some((f) => /index\.html: <a href="\/nope\/"> does not resolve/.test(f)));
      assert.ok(failures.some((f) => f.includes('/about/#ghost') && f.includes('fragment')));
      assert.ok(failures.some((f) => f.includes('#ghost2')));
      assert.ok(failures.some((f) => f.includes('not HTML')));
    },
  );
});

test('a directory without index.html and a path that escapes the output both fail', async () => {
  await site({ 'index.html': '<a href="/empty/">a</a><a href="/../../etc/passwd">b</a>', 'empty/x.txt': 'x' }, async (dir) => {
    assert.equal((await checkDir(dir)).failures.length, 2);
  });
});

test('external links are listed with counts, not fetched, and never fail', async () => {
  await site(
    { 'index.html': '<a href="https://github.com/a">1</a><a href="https://github.com/a">2</a><a href="mailto:x@y.z">3</a>' },
    async (dir) => {
      const r = await checkDir(dir);
      assert.deepEqual(r.failures, []);
      assert.deepEqual([...r.externals], [['https://github.com/a', 2]]);
    },
  );
});

test('percent-encoded paths and fragments resolve', async () => {
  await site({ 'index.html': '<a href="/a%20b/#x%20y">a</a>', 'a b/index.html': '<p id="x y">x</p>' }, async (dir) => {
    assert.deepEqual((await checkDir(dir)).failures, []);
  });
});

test('CLI exits 0 when clean, 1 on a broken link and 1 with no HTML', async () => {
  await site({ 'index.html': '<a href="/">x</a>' }, async (dir) => {
    const ok = spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' });
    assert.equal(ok.status, 0);
    assert.match(ok.stdout, /1 internal link\(s\) in 1 HTML file\(s\) resolve/);
  });
  await site({ 'index.html': '<a href="/gone/">x</a><a href="https://example.org/">e</a>' }, async (dir) => {
    const bad = spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /\/gone\//);
    assert.match(bad.stdout, /https:\/\/example\.org\//);
  });
  await site({ 'x.txt': 'x' }, async (dir) => {
    assert.equal(spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' }).status, 1);
  });
});

const PRIVATE = ['https://github.com/yoava/gummy-asdlc'];

test('privateRepoOf matches the repo and anything below it, only on github.com', () => {
  assert.equal(privateRepoOf('https://github.com/yoava/gummy-asdlc', PRIVATE), PRIVATE[0]);
  assert.equal(privateRepoOf('https://github.com/yoava/gummy-asdlc/', PRIVATE), PRIVATE[0]);
  assert.equal(privateRepoOf('https://github.com/Yoava/Gummy-ASDLC/issues', PRIVATE), PRIVATE[0]);
  assert.equal(privateRepoOf('https://github.com/yoava/gummy-asdlc.git', PRIVATE), PRIVATE[0]);
  assert.equal(privateRepoOf('https://github.com/yoava/gummy-asdlc-x', PRIVATE), null);
  assert.equal(privateRepoOf('https://github.com/yoava', PRIVATE), null);
  assert.equal(privateRepoOf('https://example.com/yoava/gummy-asdlc', PRIVATE), null);
});

test('privateRepos reads repoPublic from the product JSON files', async () => {
  const repos = await privateRepos();
  assert.ok(repos.includes('https://github.com/yoava/gummy-asdlc'));
  assert.ok(!repos.includes('https://github.com/yoava/gummy-vault-mcp'));
});

test('a link to a repo whose repoPublic is false fails; a public repo link passes', async () => {
  await site(
    { 'index.html': '<a href="https://github.com/yoava/gummy-asdlc">a</a><a href="https://github.com/yoava/gummy-asdlc/issues">b</a><a href="https://github.com/yoava/gummy-vault-mcp">c</a>' },
    async (dir) => {
      const { failures } = await checkDir(dir, { privateRepos: PRIVATE });
      assert.equal(failures.length, 2);
      assert.ok(failures.every((f) => f.includes('not public')));
      assert.deepEqual((await checkDir(dir)).failures, []);
    },
  );
});

test('fetchStatus uses HEAD, falls back to GET and reports non-2xx and errors', async () => {
  const calls = [];
  const mk = (map) => async (url, { method }) => {
    calls.push(method);
    const r = map[method];
    if (r instanceof Error) throw r;
    return { ok: r >= 200 && r < 300, status: r };
  };
  assert.equal(await fetchStatus('u', { fetchFn: mk({ HEAD: 200 }) }), null);
  assert.deepEqual(calls, ['HEAD']);
  calls.length = 0;
  assert.equal(await fetchStatus('u', { fetchFn: mk({ HEAD: 405, GET: 200 }) }), null);
  assert.deepEqual(calls, ['HEAD', 'GET']);
  assert.equal(await fetchStatus('u', { fetchFn: mk({ HEAD: 404, GET: 404 }) }), 'HTTP 404');
  assert.equal(await fetchStatus('u', { fetchFn: mk({ HEAD: new Error('boom') }) }), 'boom');
  const slow = (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason)));
  assert.match(await fetchStatus('u', { timeoutMs: 20, fetchFn: slow }), /timeout/);
});
