import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDir, findSiteScriptViolations, findViolations, runtimeSupported, sriHash } from './check-no-js.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CLI = join(here, 'check-no-js.mjs');
const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';

const bad = {
  'inline script': '<script>alert(1)</script>',
  'empty inline script': '<script></script>',
  'external script': '<script src="/app.js"></script>',
  'module script': '<script type="module">import "/x.js"</script>',
  'attribute that looks like src': '<script data-x=" src=/pagefind/a.js >" src="/evil.js"></script>',
  'path traversal': '<script src="/pagefind/../evil.js"></script>',
  'encoded traversal': '<script src="/pagefind/%2e%2e/evil.js"></script>',
  'query on allowed file': '<script src="/pagefind/pagefind.js?x=/evil.js"></script>',
  'hash on allowed file': '<script src="/pagefind/pagefind.js#x"></script>',
  'unlisted pagefind file': '<script src="/pagefind/evil.js"></script>',
  'nested pagefind path': '<script src="/pagefind/sub/pagefind.js"></script>',
  'backslash path': '<script src="/pagefind\\..\\evil.js"></script>',
  'beacon lookalike': '<script src="https://static.cloudflareinsights.com/beacon.min.js.evil.js"></script>',
  'beacon with query': `<script src="${BEACON}?x=1"></script>`,
  'allowed src with inline code': '<script src="/pagefind/pagefind.js">alert(1)</script>',
  'inline script in noscript': '<noscript><script>alert(1)</script></noscript>',
  'inline script in template': '<template><script>alert(1)</script></template>',
  'onclick': '<button onclick="x()">a</button>',
  'uppercase handler': '<button ONCLICK="x()">a</button>',
  'svg onload': '<svg/onload=x>',
  'unspaced onerror': '<img src="x"onerror=y>',
  'handler on svg child': '<svg><a onfocus="x()"></a></svg>',
  'javascript: href': '<a href="javascript:alert(1)">a</a>',
  'JavaScript: mixed case': '<a href="JaVaScRiPt:alert(1)">a</a>',
  'javascript: with whitespace': '<a href="  java\tscript\n:alert(1)">a</a>',
  'javascript: src': '<img src="javascript:alert(1)">',
  'javascript: action': '<form action="javascript:alert(1)"></form>',
  'javascript: formaction': '<button formaction="javascript:alert(1)">a</button>',
  'javascript: xlink:href': '<svg><a xlink:href="javascript:alert(1)"></a></svg>',
  iframe: '<iframe src="/x"></iframe>',
  frame: '<frameset><frame src="/x"></frameset>',
  object: '<object data="/x"></object>',
  embed: '<embed src="/x">',
  'noscript style breakout': '<noscript><style></noscript><script>alert(1)</script></style></noscript>',
  'noscript comment breakout': '<noscript><!--</noscript><script>alert(1)</script>--></noscript>',
  'plain noscript': '<noscript>x</noscript>',
  'base hijack': '<base href="https://evil.example/"><script src="/pagefind/pagefind.js"></script>',
  portal: '<portal src="/x"></portal>',
  fencedframe: '<fencedframe src="/x"></fencedframe>',
  'svg animate values': '<svg><a><animate attributeName="href" values="javascript:alert(1)"/><text y=20>x</text></a></svg>',
  'svg set to': '<svg><a><set attributeName="xlink:href" to="javascript:alert(1)"/></a></svg>',
  'meta refresh': '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
  'svg script with href': '<svg><script href="https://evil.example/x.js"></script></svg>',
  'svg script with xlink:href': '<svg><script xlink:href="https://evil.example/x.js"></script></svg>',
  'svg script with allowed src': '<svg><script src="/pagefind/pagefind.js"></script></svg>',
  'math script': '<math><script src="/pagefind/pagefind.js"></script></math>',
  'html script with href': '<script src="/pagefind/pagefind.js" href="https://evil.example/x.js"></script>',
  'entity-encoded javascript:': '<div data-x="java&#x09;script&colon;alert(1)"></div>',
};

for (const [name, html] of Object.entries(bad)) {
  test(`fails on ${name}`, () => {
    assert.ok(findViolations(html).length > 0, html);
  });
}

const good = {
  'Cloudflare beacon': `<script defer src="${BEACON}" data-cf-beacon='{"token":"x"}'></script>`,
  'allowlisted Pagefind file': '<script src="/pagefind/pagefind-ui.js"></script>',
  'JSON-LD': '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
  'JSON-LD with odd case': '<script type=" Application/LD+JSON ">{}</script>',
  'comment containing a script': '<!-- <script>alert(1)</script> <a onclick="x">--><p>ok</p>',
  'title text containing onclick': '<p title="onclick=alert(1)">onclick="x" javascript:y</p>',
  'plain markup': '<p>one on two=three</p>',
  'non-handler names': '<div data-onclick="x" on-click="y" on1="z"></div>',
  'javascript word in a URL path': '<a href="/docs/javascript-intro">a</a>',
  'ordinary link and image': '<a href="/x/"><img src="/y.png" alt=""></a>',
};

for (const [name, html] of Object.entries(good)) {
  test(`passes on ${name}`, () => {
    assert.deepEqual(findViolations(html), []);
  });
}

// Handler rule: an attribute named `on` + letters is a handler. A bare `online`
// matches that pattern and is flagged; the check does not guess intent.
test('flags any attribute named on + letters', () => {
  assert.equal(findViolations('<div online="x"></div>').length, 1);
});

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'check-no-js-'));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('checkDir counts clean HTML and allows JS under pagefind/', async () => {
  await withTempDir(async (dir) => {
    await mkdir(join(dir, 'pagefind'));
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'pagefind', 'pagefind.js'), '//');
    assert.deepEqual(await checkDir(dir), { files: 1, failures: [] });
  });
});

test('checkDir reports HTML violations with a slash-separated path', async () => {
  await withTempDir(async (dir) => {
    await mkdir(join(dir, 'a'));
    await writeFile(join(dir, 'a', 'index.html'), '<script>x()</script>');
    const { files, failures } = await checkDir(dir);
    assert.equal(files, 1);
    assert.equal(failures.length, 1);
    assert.equal(failures[0].file, 'a/index.html');
  });
});

test('checkDir fails on .js and .mjs files outside pagefind/', async () => {
  await withTempDir(async (dir) => {
    await mkdir(join(dir, '_astro'));
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, '_astro', 'a.js'), '//');
    await writeFile(join(dir, '_astro', 'b.mjs'), '//');
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file).sort(), ['_astro/a.js', '_astro/b.mjs']);
  });
});

function cli(dir, ...args) {
  return spawnSync(process.execPath, [CLI, dir, ...args], { encoding: 'utf8' });
}

test('CLI exits 1 when there are no HTML files', async () => {
  await withTempDir(async (dir) => {
    assert.equal(cli(dir).status, 1);
  });
});

test('CLI exits 1 on a violation', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<script>x()</script>');
    assert.equal(cli(dir).status, 1);
  });
});

test('CLI exits 0 on clean output', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    assert.equal(cli(dir).status, 0);
  });
});

test('CLI --expect-fail exits 0 on a violation and 1 on clean output', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    assert.equal(cli(dir, '--expect-fail').status, 1);
    await writeFile(join(dir, 'index.html'), '<script>x()</script>');
    assert.equal(cli(dir, '--expect-fail').status, 0);
  });
});

test('the planted fixture is rejected', () => {
  assert.equal(cli(join(here, 'fixtures', 'planted-script')).status, 1);
  assert.equal(cli(join(here, 'fixtures', 'planted-script'), '--expect-fail').status, 0);
});

test('checkDir scans svg, htm and uppercase extensions and names every file', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'x.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await writeFile(join(dir, 'evil.htm'), '<script>alert(1)</script>');
    await writeFile(join(dir, 'EVIL.HTML'), '<script>alert(1)</script>');
    const { failures } = await checkDir(dir);
    assert.deepEqual([...new Set(failures.map((f) => f.file))].sort(), ['EVIL.HTML', 'evil.htm', 'x.svg']);
  });
});

test('checkDir fails on a UTF-16 BOM and on a NUL byte', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'le.html'), Buffer.from([0xff, 0xfe, 0x3c, 0x00]));
    await writeFile(join(dir, 'be.html'), Buffer.from([0xfe, 0xff, 0x00, 0x3c]));
    await writeFile(join(dir, 'nul.html'), Buffer.from('<p>a\0b</p>'));
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file).sort(), ['be.html', 'le.html', 'nul.html']);
  });
});

test('checkDir fails on a symlink', async (t) => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    try {
      await symlink(join(dir, 'index.html'), join(dir, 'link.html'));
    } catch {
      return t.skip('symlinks not permitted here');
    }
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file), ['link.html']);
  });
});

test('runtimeSupported needs import.meta.main', () => {
  assert.equal(runtimeSupported({}), false);
  assert.equal(runtimeSupported({ main: false }), true);
});

test('checkDir allows only top-level allowlisted JS under pagefind/', async () => {
  await withTempDir(async (dir) => {
    await mkdir(join(dir, 'pagefind', 'sub'), { recursive: true });
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'pagefind', 'pagefind-ui.js'), '//');
    await writeFile(join(dir, 'pagefind', 'evil.js'), '//');
    await writeFile(join(dir, 'pagefind', 'sub', 'pagefind.js'), '//');
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file).sort(), ['pagefind/evil.js', 'pagefind/sub/pagefind.js']);
  });
});

test('checkDir fails on XSLT, XHTML and server-parsed file types', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'a.xsl'), '<xsl:stylesheet/>');
    await writeFile(join(dir, 'b.XHTML'), '<p>x</p>');
    for (const n of ['c.xslt', 'd.xht', 'e.shtml', 'f.shtm', 'g.mht', 'h.mhtml']) await writeFile(join(dir, n), 'x');
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file).sort(), ['a.xsl', 'b.XHTML', 'c.xslt', 'd.xht', 'e.shtml', 'f.shtm', 'g.mht', 'h.mhtml']);
  });
});

test('checkDir fails on DOCTYPE/ENTITY in svg and on xml-stylesheet in xml', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'e.svg'), '<!DOCTYPE svg [<!ENTITY x "javascript:alert(1)">]><svg xmlns="http://www.w3.org/2000/svg"/>');
    await writeFile(join(dir, 's.xml'), '<?xml-stylesheet type="text/xsl" href="evil.xsl"?><r/>');
    await writeFile(join(dir, 'late.xml'), '<?xml version="1.0"?><?xml-stylesheet href="x"?><r/>');
    const { failures } = await checkDir(dir);
    assert.deepEqual([...new Set(failures.map((f) => f.file))].sort(), ['e.svg', 'late.xml', 's.xml']);
  });
});

test('checkDir passes an svg with an XML declaration and a sitemap-style xml', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    await writeFile(join(dir, 'i.svg'), '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>');
    await writeFile(
      join(dir, 'sitemap-0.xml'),
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://gummy.page/</loc></url></urlset>',
    );
    assert.deepEqual((await checkDir(dir)).failures, []);
  });
});

test('the site script passes only with the built file\'s integrity', () => {
  const good = sriHash(Buffer.from('//site'));
  const tag = (attrs, body = '') => `<script src="/site.js"${attrs}>${body}</script>`;
  assert.deepEqual(findViolations(tag(` integrity="${good}"`), { siteIntegrity: good }), []);
  for (const html of [
    tag(''),
    tag(' integrity="sha384-AAAA"'),
    tag(` integrity="${good} sha512-AAAA"`),
    tag(` integrity="${good}"`, 'alert(1)'),
    `<script src="/site.js?x" integrity="${good}"></script>`,
    `<script src="/sub/site.js" integrity="${good}"></script>`,
  ]) {
    assert.equal(findViolations(html, { siteIntegrity: good }).length, 1, html);
  }
  assert.equal(findViolations(tag(` integrity="${good}"`)).length, 1, 'no built file');
});

test('checkDir allows site.js at the root with a matching integrity', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'site.js'), '//site');
    const good = sriHash(Buffer.from('//site'));
    await writeFile(join(dir, 'index.html'), `<script src="/site.js" integrity="${good}"></script>`);
    assert.deepEqual(await checkDir(dir), { files: 1, failures: [] });
    await writeFile(join(dir, 'site.js'), '//changed');
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file), ['index.html']);
  });
});

test('checkDir fails on site.js outside the root and on a tag with no built file', async () => {
  await withTempDir(async (dir) => {
    await mkdir(join(dir, 'sub'));
    await writeFile(join(dir, 'sub', 'site.js'), '//');
    await writeFile(join(dir, 'index.html'), `<script src="/site.js" integrity="${sriHash(Buffer.from('//'))}"></script>`);
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures.map((f) => f.file).sort(), ['index.html', 'sub/site.js']);
  });
});

test('the site script tag fails with any attribute besides src and integrity', () => {
  const good = sriHash(Buffer.from('//site'));
  for (const extra of [' async', ' defer', ' type="module"', ' nomodule', ' crossorigin', ` integrity="${good}"`]) {
    const html = `<script src="/site.js" integrity="${good}"${extra}></script>`;
    const expected = extra.startsWith(' integrity') ? 0 : 1;
    assert.equal(findViolations(html, { siteIntegrity: good }).length, expected, html);
  }
  assert.equal(findViolations(`<svg><script src="/site.js" integrity="${good}" href="https://evil.example/x.js"></script></svg>`, { siteIntegrity: good }).length, 1);
});

test('site.js may not use network, HTML-writing or eval APIs', async () => {
  const { readFile } = await import('node:fs/promises');
  assert.deepEqual(findSiteScriptViolations(await readFile(join(here, '..', 'public', 'site.js'), 'utf8')), []);
  for (const code of [
    'fetch("/x")',
    'new XMLHttpRequest()',
    'navigator.sendBeacon("/x")',
    'new WebSocket("wss://x")',
    'import("/x.js")',
    'import ("/x.js")',
    'el.innerHTML = s',
    'el.insertAdjacentHTML("beforeend", s)',
    'eval(s)',
    'new Function(s)',
    'document.write(s)',
    'document.cookie',
    'new Worker("/w.js")',
    'window.open(u)',
    'location.href = u',
    'document.createElement("script")',
    'el.src = u',
  ]) {
    assert.equal(findSiteScriptViolations(code).length, 1, code);
  }
  assert.deepEqual(findSiteScriptViolations('navigator.clipboard.writeText(t)'), []);
});

test('checkDir fails when the built site.js uses a banned API', async () => {
  await withTempDir(async (dir) => {
    await writeFile(join(dir, 'site.js'), 'fetch("/x")');
    await writeFile(join(dir, 'index.html'), '<p>hi</p>');
    const { failures } = await checkDir(dir);
    assert.deepEqual(failures, [{ file: 'site.js', snippet: 'site.js uses "fetch"' }]);
  });
});
