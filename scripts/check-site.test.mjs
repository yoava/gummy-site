import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUDGET, fontProblem, gluedWords, overBudget, ORIGIN, pageProblems, placeholders, pngSize, privateRepos, readPage, sameSet, shown } from './check-site.mjs';

const d = 'A description that is long enough to be useful in a search result, and no longer.';
const good = (over = {}) => {
  const o = { title: 'T', desc: d, canonical: `${ORIGIN}/a/`, ld: '{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":"WebSite"}]}', h1: '<h1>x</h1>', ...over };
  return readPage(`<!doctype html><html lang="en"><head><title>${o.title}</title><meta name="viewport" content="w">
<meta name="description" content="${o.desc}"><link rel="canonical" href="${o.canonical}">
<meta property="og:url" content="${ORIGIN}/a/"><meta property="og:title" content="${o.title}"><meta property="og:description" content="${o.desc}">
<meta property="og:type" content="website"><meta property="og:image" content="${ORIGIN}/og/a.png"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${o.ld}</script></head><body>${o.h1}<svg><title>icon</title></svg></body></html>`);
};

test('a complete page passes, and an svg title is not the page title', () => assert.deepEqual(pageProblems('/a/', good()), []));

test('each broken field is reported', () => {
  const one = (over, re) => {
    const p = pageProblems('/a/', good(over));
    assert.equal(p.length, 1, p.join('\n'));
    assert.match(p[0], re);
  };
  one({ title: 'x'.repeat(61) }, /title is 61/);
  one({ desc: 'short' }, /description is 5/);
  one({ canonical: `${ORIGIN}/b/` }, /canonical/);
  one({ ld: '{' }, /does not parse/);
  one({ ld: '{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":"WebSite","aggregateRating":"https://e.f/"}]}' }, /ratings/);
  one({ ld: '{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":"WebSite","flavor":"mint"}]}' }, /no property flavor/);
  one({ h1: '' }, /0 h1/);
});

test('an unlisted page must be noindex without a canonical', () => {
  assert.deepEqual(pageProblems('/search/', good()), ['/search/ should be noindex', '/search/ is noindex but has a canonical link']);
});

test('gluedWords finds a lost space on either side of a tag', () => {
  assert.deepEqual(gluedWords('<p>under<a href="/">its policy</a>.</p>'), ['underits policy']);
  assert.deepEqual(gluedWords('<p>the <code>a</code>file, <a href="/">x</a>, <code>id</code>s (<a href="/">y</a>)</p>'), ['afile,']);
});

test('privateRepos names a private repository and not a public one', () => {
  const products = [{ repo: 'https://github.com/o/a', repoPublic: false }, { repo: 'https://github.com/o/b', repoPublic: true }];
  assert.deepEqual(privateRepos('see https://github.com/o/a and https://github.com/o/b', products), ['https://github.com/o/a']);
});

test('placeholders finds values to fill in, not the ones meant for the reader', () => {
  const found = (html) => placeholders(shown(html));
  assert.deepEqual(found('<p>Get it: &lt;STORE URL>.</p>'), ['<STORE URL>']);
  assert.deepEqual(found('<meta name="description" content="At &lt;STORE_URL>">'), ['<STORE_URL>']);
  assert.deepEqual(found('<a href="&lt;URL>">x</a>'), ['<URL>']);
  assert.deepEqual(found('<script type="application/ld+json">{"url":"\\u003cURL>"}</script>'), ['<URL>']);
  assert.deepEqual(found('<P>Run <code>x -- &lt;printed command></code> in <code>&lt;vault>/a</code></P>'), []);
});

test('sameSet finds missing, extra and repeated entries', () => {
  assert.equal(sameSet('s', ['a', 'c', 'c'], ['a', 'b']).length, 4);
  assert.deepEqual(sameSet('s', ['b', 'a'], ['a', 'b']), []);
});

test('budgets and PNG size', () => {
  assert.deepEqual(overBudget({ fonts: BUDGET.fonts, css: 0 }), []);
  assert.match(overBudget({ fonts: BUDGET.fonts + 1 })[0], /fonts weigh/);
  assert.equal(pngSize(Buffer.alloc(24)), null);
});

test('a preloaded font must be used, and must not swap in late', () => {
  const face = (file, display) => `@font-face{font-family:F;font-display:${display};src:url(/_astro/${file})format("woff2")}`;
  const css = [face('a.woff2', 'optional') + face('b.woff2', 'swap')];
  assert.deepEqual(fontProblem('/_astro/a.woff2', css), []);
  assert.match(fontProblem('/_astro/b.woff2', css)[0], /not optional/);
  assert.match(fontProblem('/_astro/c.woff2', css)[0], /no stylesheet uses/);
  assert.match(fontProblem('/_astro/a.woff', css)[0], /no stylesheet uses/);
  assert.match(fontProblem('/_astro/a.woff2', [...css, face('a.woff2', 'swap')])[0], /not optional/);
});
