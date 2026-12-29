import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkDiff, compareViews, pairPages, reason, report, shotName, withPage, withWebFonts } from './compare-shots.mjs';

test('pairPages marks pages that only one build has', () => {
  assert.deepEqual(pairPages(['/', '/old/'], ['/', '/new/']), [
    { path: '/', state: 'both' },
    { path: '/new/', state: 'new' },
    { path: '/old/', state: 'removed' },
  ]);
});

test('withWebFonts makes optional fonts wait, in stylesheets only', () => {
  const css = Buffer.from('@font-face{font-display:optional}@font-face{font-display: optional;}');
  assert.equal(withWebFonts('_astro/a.css', css), '@font-face{font-display:swap}@font-face{font-display:swap;}');
  assert.equal(withWebFonts('index.html', css), css);
});

test('shotName is a flat file name', () => {
  assert.equal(shotName(1, '/', 390, 'dark'), '01-home-390-dark');
  assert.equal(shotName(12, '/agent-panel/install/', 1440, 'light'), '12-agent-panel--install-1440-light');
  assert.equal(shotName(3, '/404.html', 390, 'light'), '03-404-390-light');
});

test('shotName keeps pages apart whose paths flatten to the same text', () => {
  const names = ['/', '/home/', '/a/b/', '/a--b/'].map((path, i) => shotName(i + 1, path, 390, 'dark'));
  assert.equal(new Set(names).size, 4);
});

test('report warns when the base build is broken, and only then', () => {
  const pages = pairPages(['/'], ['/']);
  assert.doesNotMatch(report(pages, []), /base build is broken/);
  assert.match(report(pages, [], ['/ /_astro/site.css']), /base build is broken[^]*`\/ \/_astro\/site\.css`/);
});

test('report names what is broken in the result, so a red job explains itself', () => {
  const text = report(pairPages(['/'], ['/']), [], [], [], ['/ /_astro/gone.css']);
  assert.match(text, /problems of its own, which fail this job:\*\*\n\n- `\/ \/_astro\/gone\.css`/);
  assert.doesNotMatch(text, /base build is broken/);
});

test('report counts views and names new, removed and changed ones', () => {
  const pages = pairPages(['/', '/old/'], ['/', '/new/']);
  assert.match(report(pages, []), /0 of 4 views differ/);
  const text = report(pages, [
    { path: '/', width: 390, mode: 'dark', name: 'home-390-dark', pixels: 12, before: 900, after: 940 },
    { path: '/', width: 1440, mode: 'dark', name: 'home-1440-dark', pixels: 3, before: 900, after: 900 },
  ]);
  assert.match(text, /2 of 4 views differ, new pages: 1, removed pages: 1/);
  assert.match(text, /`\/new\/` is new \(pictures `02-\*`\)/);
  assert.match(text, /`\/old\/` is removed/);
  assert.match(text, /390 px, dark: 12 pixels differ, height 900 to 940/);
  assert.match(text, /1440 px, dark: 3 pixels differ \(/);
});

// Four views of a page, each picture the given text.
const page = (text) => Object.fromEntries(['390-light', '390-dark', '1440-light', '1440-dark'].map((k) => [k, Buffer.from(text)]));
const compare = async (before, after, diff) => {
  const [b, a, saved] = [new Map(Object.entries(before)), new Map(Object.entries(after)), new Map()];
  const pages = pairPages(b.keys(), a.keys());
  return { pages, saved, ...(await compareViews(pages, b, a, diff, async (name, png) => void saved.set(name, String(png)))) };
};
const differs = async () => ({ count: 5, heights: [1, 2], png: Buffer.from('diff') });

test('compareViews saves the pictures of a page only one build has', async () => {
  const { saved, changed, failed } = await compare({ '/': page('same'), '/old/': page('old') }, { '/': page('same'), '/new/': page('new') }, differs);
  assert.deepEqual([changed.length, failed.length, saved.size], [0, 0, 8]);
  assert.equal(saved.get('02-new-390-dark-2-after.png'), 'new');
  assert.equal(saved.get('03-old-1440-light-1-before.png'), 'old');
});

test('compareViews goes on after a view it cannot compare, and keeps both of its pictures', async () => {
  const diff = async (b) => {
    if (String(b) === 'huge') throw new Error('too large\n  at stack');
    return differs();
  };
  const { pages, saved, changed, failed } = await compare({ '/a/': page('huge'), '/b/': page('1') }, { '/a/': page('huger'), '/b/': page('2') }, diff);
  assert.deepEqual([failed.length, changed.length], [4, 4]);
  assert.deepEqual([...saved.keys()].filter((n) => n.startsWith('01-a-390-light')), ['01-a-390-light-1-before.png', '01-a-390-light-2-after.png']);
  assert.equal(saved.get('02-b-390-light-3-diff.png'), 'diff');
  const text = report(pages, changed, [], failed);
  assert.match(text, /4 of 8 views differ, 4 not compared/);
  assert.match(text, /`\/a\/` at 390 px, light: \*\*not compared\*\*, too large \(`01-a-390-light`\)/);
});

test('compareViews lists a view with a missing picture, and skips one without a differing pixel', async () => {
  const { '390-dark': _, ...three } = page('new');
  const { saved, changed, failed } = await compare({ '/': page('old') }, { '/': three }, async () => ({ count: 0, heights: [1, 1] }));
  assert.deepEqual(failed.map((f) => [f.name, f.reason]), [['01-home-390-dark', 'a picture is missing']]);
  assert.deepEqual([[...saved.keys()], changed.length], [['01-home-390-dark-1-before.png'], 0]);
});

test('checkDiff refuses a comparison that misses a pixel or a longer picture', async () => {
  const samples = { same: 'same', dot: 'dot', longer: 'longer', wider: 'wider' };
  const counts = { same: 0, dot: 1, longer: 8, wider: 6 };
  const diff = (wrong) => async (_, png) => ({ count: { ...counts, ...wrong }[png] });
  await checkDiff(diff(), samples);
  await assert.rejects(checkDiff(diff({ dot: 0 }), samples), /0 pixels differ in the "dot" sample, not 1/);
  await assert.rejects(checkDiff(diff({ longer: 0 }), samples), /"longer"/);
});

test('reason is one short line without Markdown', () => {
  assert.equal(reason(new Error('bad `x` <b>[l](u)|\nstack')), 'bad x bl(u)');
  assert.equal(reason(new Error('x\r\r## Heading')), 'x');
  assert.equal(reason(new Error('y'.repeat(500))).length, 160);
  assert.equal(reason(new Error('page.evaluate: Error: too large\n    at x')), 'too large');
});

// Counts the browsers started and closed; a page is the number of its browser.
const browsers = (failFrom = Infinity) => {
  const log = { started: 0, closed: 0 };
  const start = async () => {
    if (log.started + 1 >= failFrom) throw new Error('cannot start Chrome', { cause: 'launch' });
    const id = ++log.started;
    return { id, close: async () => void log.closed++ };
  };
  return { log, start };
};

test('withPage gives the next view a new browser after a failure or a view that never ends', async () => {
  const { log, start } = browsers();
  const seen = await withPage(async (b) => b.id, async (use) => [
    await use(async (id) => id),
    await use(async () => { throw new Error('crashed'); }).catch(reason),
    await use(async (id) => id),
    await use(() => new Promise(() => {})).catch(reason),
    await use(async (id) => id),
  ], { start, limit: 20 });
  assert.deepEqual(seen, [1, 'crashed', 2, 'no answer in 0.02 s', 3]);
  assert.deepEqual(log, { started: 3, closed: 3 });
});

test('withPage says so when Chrome does not start again', async () => {
  const { start } = browsers(2);
  const work = (use) => use(async () => { throw new Error('crashed'); });
  await assert.rejects(withPage(async (b) => b.id, work, { start }), { cause: 'launch' });
});

test('a view that got wider says so, as a page that scrolls sideways does', async () => {
  const wider = async () => ({ count: 5, widths: [390, 2000], heights: [900, 900], png: Buffer.from('diff') });
  const { pages, changed } = await compare({ '/': page('old') }, { '/': page('new') }, wider);
  assert.match(report(pages, changed), /390 px, light: 5 pixels differ, width 390 to 2000 \(/);
});

test('a view Chrome could not picture gives its own reason and build', async () => {
  const slow = { ...page('same'), '390-dark': new Error('page.goto: Timeout 30000ms exceeded.\nCall log') };
  const { pages, saved, changed, failed } = await compare({ '/': slow }, { '/': page('same') }, differs);
  assert.deepEqual([[...saved.keys()], changed.length], [['01-home-390-dark-2-after.png'], 0]);
  assert.match(report(pages, changed, [], failed), /390 px, dark: \*\*not compared\*\*, no before picture: Timeout 30000ms exceeded\. \(/);
});
