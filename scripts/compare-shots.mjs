import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { htmlFiles, MODES, pageUrl, parseHeaders, serveDist } from './check-a11y.mjs';

// What a change does to the look of the site (ADR-018): every page of two builds in the same Chrome, at phone and
// desktop width, in light and dark. Saves before, after and diff pictures of each view that differs, the pictures of
// pages only one build has, and a report. A view that cannot be compared is listed, and the rest still is.
// Usage: compare-shots.mjs BEFORE_DIST AFTER_DIST OUT_DIR. OUT_DIR is created; an existing one is refused.
// A difference is news, not an error.
// Exit: 0 compared, 1 a build is broken or a view was not compared, 2 Chrome could not start or bad usage.

export const WIDTHS = [390, 1440];

// Pages of both builds, sorted, each with where it exists.
export function pairPages(before, after) {
  const [b, a] = [new Set(before), new Set(after)];
  return [...new Set([...b, ...a])].sort().map((path) => ({ path, state: !b.has(path) ? 'new' : !a.has(path) ? 'removed' : 'both' }));
}

// The page's number keeps names apart: `/a/b/` and `/a--b/` would otherwise share one.
export const shotName = (number, path, width, mode) =>
  `${String(number).padStart(2, '0')}-${path.replace(/^\/|\/$|\.html$/g, '').replaceAll('/', '--') || 'home'}-${width}-${mode}`;

// A base that asks for missing files has wrong pictures, so its differences may not come from the change.
export function report(pages, changed, baseProblems = [], failed = [], problems = []) {
  const lines = [];
  for (const state of ['new', 'removed'])
    for (const [i, p] of pages.entries()) if (p.state === state) lines.push(`- \`${p.path}\` is ${state} (pictures \`${String(i + 1).padStart(2, '0')}-*\`)`);
  for (const f of failed) lines.push(`- \`${f.path}\` at ${f.width} px, ${f.mode}: **not compared**, ${f.reason} (\`${f.name}\`)`);
  for (const c of changed) {
    const [from, to] = c.widths ?? [];
    const size = (from === to ? '' : `, width ${from} to ${to}`) + (c.before === c.after ? '' : `, height ${c.before} to ${c.after}`);
    lines.push(`- \`${c.path}\` at ${c.width} px, ${c.mode}: ${c.pixels} pixels differ${size} (\`${c.name}\`)`);
  }
  const count = (state) => pages.filter((p) => p.state === state).length;
  const head = [
    `${changed.length} of ${count('both') * WIDTHS.length * MODES.length} views differ`,
    failed.length && `${failed.length} not compared`,
    count('new') && `new pages: ${count('new')}`,
    count('removed') && `removed pages: ${count('removed')}`,
  ].filter(Boolean).join(', ');
  const list = (title, items) => (items.length ? [`**${title}**`, '', ...items.map((m) => `- \`${reason(m)}\``), ''] : []);
  const warning = [
    ...list('The base build is broken, so these differences may not come from this change:', baseProblems),
    ...list('This change has problems of its own, which fail this job:', problems),
  ];
  return ['## Screenshot comparison', '', ...warning, head, ...(lines.length ? ['', ...lines] : []), ''].join('\n');
}

// One line, safe inside the summary's Markdown.
export const reason = (err) => String(err?.message ?? err).split(/[\r\n]/)[0].replace(/^page\.\w+: (Error: )?/, '').replace(/[`*<>[\]|]/g, '').slice(0, 160);

// Goes through every view. `diff` takes two PNGs and `save` a file name and its bytes; a view whose pictures are
// missing or an Error, or whose `diff` throws is listed as failed, with the pictures there are.
export async function compareViews(pages, before, after, diff, save) {
  const [changed, failed] = [[], []];
  for (const [i, { path, state }] of pages.entries()) {
    for (const width of WIDTHS) {
      for (const mode of MODES) {
        const view = { path, width, mode, name: shotName(i + 1, path, width, mode) };
        const got = [before, after].map((views) => views.get(path)?.[`${width}-${mode}`]);
        const [b, a] = got.map((shot) => (shot instanceof Error ? undefined : shot));
        if (b && a && b.equals(a)) continue;
        let result;
        try {
          const lost = got.findIndex((shot) => shot instanceof Error);
          if (lost >= 0) throw new Error(`no ${['before', 'after'][lost]} picture: ${reason(got[lost])}`);
          if ((state !== 'new' && !b) || (state !== 'removed' && !a)) throw new Error('a picture is missing');
          if (state === 'both') result = await diff(b, a);
        } catch (err) {
          failed.push({ ...view, reason: reason(err) });
        }
        if (result?.count === 0) continue;
        if (b) await save(`${view.name}-1-before.png`, b);
        if (a) await save(`${view.name}-2-after.png`, a);
        if (!result) continue;
        await save(`${view.name}-3-diff.png`, result.png);
        changed.push({ ...view, pixels: result.count, widths: result.widths, before: result.heights[0], after: result.heights[1] });
      }
    }
  }
  return { changed, failed };
}

// Runs in the browser: two PNGs (base64) -> how many pixels differ, and a picture of them in red over the faded
// new view. The shorter view counts as different below its end.
export async function diffInPage([before, after]) {
  const load = async (b64) => createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
  const [b, a] = await Promise.all([load(before), load(after)]);
  const [w, h] = [Math.max(a.width, b.width), Math.max(a.height, b.height)];
  const pixels = (img) => {
    const c = new OffscreenCanvas(w, h).getContext('2d');
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, w, h);
  };
  const [pb, pa] = [pixels(b), pixels(a)];
  // Over Chrome's size limit a canvas stays blank without an error, and two blanks look the same. Pictures are opaque.
  if (pb.data[3] !== 255 || pa.data[3] !== 255) throw new Error(`${w} x ${h} pixels is too large to compare`);
  const [x, y] = [new Uint32Array(pb.data.buffer), new Uint32Array(pa.data.buffer)];
  let count = 0;
  for (let i = 0; i < x.length; i++) {
    const d = i * 4;
    if (x[i] !== y[i]) {
      count++;
      pa.data.set([220, 0, 0, 255], d);
    } else for (let k = 0; k < 3; k++) pa.data[d + k] = 255 - (255 - pa.data[d + k]) * 0.25;
  }
  if (!count) return { count, heights: [b.height, a.height] };
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  canvas.getContext('2d').putImageData(pa, 0, 0);
  const png = canvas.toDataURL('image/png').split(',')[1];
  if (!png) throw new Error(`${w} x ${h} pixels is too large to draw`);
  return { count, widths: [b.width, a.width], heights: [b.height, a.height], png };
}

// Runs in the browser: small PNGs (base64) with a known difference from the first one.
export function samplesInPage() {
  const draw = (w, h, dot) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [w, h];
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fffffe';
    if (dot) c.fillRect(2, 1, 1, 1);
    return canvas.toDataURL('image/png').split(',')[1];
  };
  return { same: draw(4, 3), dot: draw(4, 3, true), longer: draw(4, 5), wider: draw(6, 3) };
}

// Identical pictures never reach `diff`, so a broken one would go unseen until it hides a change: try it on every run.
export async function checkDiff(diff, samples) {
  for (const [name, count] of Object.entries({ same: 0, dot: 1, longer: 8, wider: 6 })) {
    const got = (await diff(samples.same, samples[name])).count;
    if (got !== count) throw new Error(`the comparison is broken: ${got} pixels differ in the "${name}" sample, not ${count}`);
  }
}

async function launch() {
  const { chromium } = createRequire(import.meta.url)('playwright-core');
  const path = process.env.A11Y_CHROME_PATH;
  try {
    return await chromium.launch(path ? { executablePath: path } : { channel: 'chrome' });
  } catch (err) {
    throw new Error(`cannot start Chrome: ${String(err.message).split('\n')[0]}`, { cause: 'launch' });
  }
}

// `work` gets `use`, which runs a function on a page made by `open`. When that function fails, the page or all of
// Chrome may be gone, so the next one gets a new Chrome. A script that blocks the page would wait forever, hence the limit.
export async function withPage(open, work, { start = launch, limit = 60_000 } = {}) {
  let browser = await start();
  try {
    let page = await open(browser);
    return await work(async (fn) => {
      let timer;
      const late = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer in ${limit / 1000} s`)), limit);
      });
      try {
        return await Promise.race([fn(page), late]);
      } catch (err) {
        await browser.close().catch(() => 0);
        browser = await start();
        page = await open(browser);
        throw err;
      } finally {
        clearTimeout(timer);
      }
    });
  } finally {
    await browser.close().catch(() => 0);
  }
}

async function picture(page, path, width, mode) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme: mode });
  await page.goto(`https://gummy.page${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready.then(() => 0));
  // Lazy images below the fold load only when asked.
  const broken = await page.evaluate(async () => {
    for (const img of document.images) img.loading = 'eager';
    const failed = await Promise.all([...document.images].map((img) => img.decode().then(() => '', () => img.currentSrc || img.src || 'no address')));
    return failed.filter(Boolean);
  });
  // Two broken images look the same.
  if (broken.length) throw new Error(`image does not decode: ${broken.join(', ')}`);
  return page.screenshot({ fullPage: true, animations: 'disabled' });
}

// Pictures always show the web fonts: an `optional` font that came a moment late would count as a change.
export const withWebFonts = (rel, body) =>
  rel.endsWith('.css') ? body.toString().replaceAll(/font-display:\s*optional/g, 'font-display:swap') : body;

// Every view of one build: page path -> { "390-light": PNG, ... }. A file the site asks for and lacks is a problem.
// A view that cannot be pictured holds its Error: a slow runner is no sign that the build is broken.
async function shoot(dist, problems) {
  const paths = (await htmlFiles(dist)).map(pageUrl);
  if (!paths.length) throw new Error(`no pages in ${dist}`);
  const rules = parseHeaders(await readFile(join(dist, '_headers'), 'utf8'));
  const open = async (browser) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    await serveDist(context, dist, rules, (row) => problems.add(`${row.page} ${row.target}`), withWebFonts);
    return context.newPage();
  };
  return withPage(open, async (use) => {
    const views = new Map();
    for (const path of paths) {
      const shots = {};
      for (const width of WIDTHS) {
        for (const mode of MODES) {
          try {
            shots[`${width}-${mode}`] = await use((page) => picture(page, path, width, mode));
          } catch (err) {
            if (err.cause === 'launch') throw err;
            shots[`${width}-${mode}`] = err instanceof Error ? err : new Error(String(err));
          }
        }
      }
      views.set(path, shots);
    }
    return views;
  });
}

export async function run(beforeDist, afterDist, out) {
  const problems = new Set();
  await mkdir(out);
  const baseProblems = new Set(); // reported, but not this change's fault, so they do not fail the run
  const before = await shoot(beforeDist, baseProblems);
  const after = await shoot(afterDist, problems);
  const pages = pairPages(before.keys(), after.keys());
  const { changed, failed } = await withPage((browser) => browser.newPage(), async (use) => {
    const diff = async (...pair) => {
      const result = await use((page) => page.evaluate(diffInPage, pair.map((png) => png.toString('base64'))));
      return { ...result, png: result.png && Buffer.from(result.png, 'base64') };
    };
    const samples = await use((page) => page.evaluate(samplesInPage));
    await checkDiff(diff, Object.fromEntries(Object.entries(samples).map(([name, png]) => [name, Buffer.from(png, 'base64')])));
    return compareViews(pages, before, after, diff, (name, png) => writeFile(join(out, name), png));
  });
  const text = report(pages, changed, [...baseProblems], failed, [...problems]);
  await writeFile(join(out, 'report.md'), text);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text);
  console.log(text);
  for (const m of problems) console.error(`shots: ${m}`);
  return problems.size || failed.length ? 1 : 0;
}

if (import.meta.main) {
  const [before, after, out, ...rest] = process.argv.slice(2);
  if (!out || rest.length) {
    console.error('usage: compare-shots.mjs BEFORE_DIST AFTER_DIST OUT_DIR');
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = await run(before, after, out);
    } catch (err) {
      console.error(`shots: ${err.message}`);
      process.exitCode = err.cause === 'launch' ? 2 : 1;
    }
  }
}
