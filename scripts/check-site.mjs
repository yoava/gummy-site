import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';
import { parse } from 'parse5';
import { htmlFiles, mapPath, pageUrl } from './check-a11y.mjs';
import vocabulary from './schema-org.json' with { type: 'json' };
import { schemaProblems } from './schema-org.mjs';

// Metadata, crawler files and weight of the built site (ADR-017). Exit 1 on any problem.

export const ORIGIN = 'https://gummy.page';
// Served outside the sitemap: noindex, no canonical.
export const UNLISTED = ['/search/', '/404.html'];
// Bytes a first visit transfers, Brotli for text. Fonts: display, body and code faces.
export const BUDGET = { fonts: 125_000, css: 15_000, js: 5_000, html: 15_000 };

// A preloaded font that no stylesheet uses is wasted; one that may swap in late moves the text.
export function fontProblem(href, css) {
  const faces = css
    .flatMap((c) => c.match(/@font-face\s*\{[^}]*\}/g) ?? [])
    .filter((f) => [...f.matchAll(/url\(["']?([^"')]+)/g)].some((m) => m[1] === href));
  if (!faces.length) return [`preloads ${href}, which no stylesheet uses`];
  return faces.every((f) => /font-display:\s*optional/.test(f)) ? [] : [`preloads ${href}, whose font-display is not optional`];
}

const PRODUCTS = fileURLToPath(new URL('../src/content/products/', import.meta.url));

const attrs = (n) => Object.fromEntries((n.attrs ?? []).map((a) => [a.name, a.value]));
const INLINE = new Set(['a', 'code', 'strong', 'em', 'b', 'i']);
const text = (n) => (n.childNodes ?? []).map((c) => c.value ?? text(c)).join('');

export function readPage(html) {
  const page = { title: '', meta: {}, links: [], jsonLd: [], h1: 0, lang: '', scripts: [] };
  const walk = (n) => {
    const a = attrs(n);
    if (n.tagName === 'html') page.lang = a.lang ?? '';
    if (n.tagName === 'title' && n.namespaceURI.endsWith('xhtml')) page.title = text(n);
    if (n.tagName === 'meta' && (a.name || a.property)) page.meta[a.name ?? a.property] = a.content ?? '';
    if (n.tagName === 'link') page.links.push(a);
    if (n.tagName === 'h1') page.h1++;
    if (n.tagName === 'script') a.type === 'application/ld+json' ? page.jsonLd.push(text(n)) : page.scripts.push(a.src);
    for (const c of n.childNodes ?? []) walk(c);
  };
  walk(parse(html));
  return page;
}

export function pageProblems(path, page) {
  const out = [];
  const bad = (m) => out.push(`${path} ${m}`);
  const canonical = page.links.filter((l) => l.rel === 'canonical').map((l) => l.href);
  if (page.lang !== 'en') bad('has no lang="en"');
  if (page.h1 !== 1) bad(`has ${page.h1} h1 elements`);
  if (!page.title || page.title.length > 60) bad(`title is ${page.title.length} characters (1-60)`);
  if (!page.meta.viewport) bad('has no viewport');
  if (UNLISTED.includes(path)) {
    if (page.meta.robots !== 'noindex') bad('should be noindex');
    if (canonical.length) bad('is noindex but has a canonical link');
    return out;
  }
  const d = page.meta.description ?? '';
  if (d.length < 70 || d.length > 160) bad(`description is ${d.length} characters (70-160)`);
  if (page.meta.robots) bad(`has robots "${page.meta.robots}"`);
  if (canonical.length !== 1 || canonical[0] !== ORIGIN + path) bad(`canonical is ${canonical.join(', ') || 'missing'}`);
  for (const [k, v] of Object.entries({
    'og:url': ORIGIN + path,
    'og:title': page.title,
    'og:description': d,
    'og:type': 'website',
    'twitter:card': 'summary_large_image',
  }))
    if (page.meta[k] !== v) bad(`${k} is "${page.meta[k] ?? ''}"`);
  if (!page.meta['og:image']?.startsWith(`${ORIGIN}/og/`)) bad('has no og:image');
  if (page.jsonLd.length !== 1) bad(`has ${page.jsonLd.length} JSON-LD blocks`);
  for (const j of page.jsonLd) {
    try {
      const data = JSON.parse(j);
      const types = data['@graph'].map((n) => n['@type']);
      for (const m of schemaProblems(data, vocabulary)) bad(`JSON-LD: ${m}`);
      for (const t of ['Organization', 'WebSite']) if (!types.includes(t)) bad(`JSON-LD has no ${t}`);
      if (/aggregateRating|"review"/.test(j)) bad('JSON-LD claims ratings or reviews');
    } catch {
      bad('JSON-LD does not parse');
    }
  }
  return out;
}

// Words run together at an inline element's edge: the compiler drops a line break next to a tag. A plural s
// after code is fine.
export function gluedWords(html) {
  const out = [];
  const walk = (n) => {
    const kids = n.childNodes ?? [];
    kids.forEach((c, i) => {
      if (INLINE.has(c.tagName)) {
        const [before, inside, after] = [kids[i - 1]?.value ?? '', text(c), kids[i + 1]?.value ?? ''];
        if (/[\p{L}\p{N},.;:)]$/u.test(before) && /^[\p{L}\p{N}]/u.test(inside)) out.push((before.slice(-20) + inside.slice(0, 20)).trim());
        if (/[\p{L}\p{N}]$/u.test(inside) && /^(?!s\b)[\p{L}\p{N}(]/u.test(after)) out.push((inside.slice(-20) + after.slice(0, 20)).trim());
      }
      walk(c);
    });
  };
  walk(parse(html));
  return out;
}

// A value still to be filled in, such as <STORE URL>. Lowercase ones (<printed command>, <vault>) are for the reader.
export const placeholders = (s) => [...new Set(s.match(/<[A-Z][A-Z0-9]*(?:[ _-][A-Z0-9]+)*>/g) ?? [])];

// Everything a reader, a search result or a share card shows: text, attribute values and structured data.
export function shown(html) {
  const out = [];
  const walk = (n) => {
    for (const a of n.attrs ?? []) out.push(a.value);
    if (n.value) out.push(n.value);
    for (const c of n.childNodes ?? []) walk(c);
  };
  walk(parse(html));
  return out.join('\n').replaceAll('\\u003c', '<');
}

export const privateRepos = (body, products) => products.filter((p) => !p.repoPublic && body.includes(p.repo)).map((p) => p.repo);

export const sameSet = (what, got, want) => [
  ...want.filter((x) => !got.includes(x)).map((x) => `${what} lacks ${x}`),
  ...got.filter((x) => !want.includes(x)).map((x) => `${what} lists ${x}, which is not an indexable page`),
  ...got.filter((x, i) => got.indexOf(x) !== i).map((x) => `${what} lists ${x} twice`),
];

// PNG width and height from the IHDR chunk.
export const pngSize = (b) => (b.toString('latin1', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null);

export function overBudget(weights) {
  return Object.entries(weights)
    .filter(([k, v]) => v > BUDGET[k])
    .map(([k, v]) => `${k} weigh ${v} bytes on a first visit; the budget is ${BUDGET[k]}`);
}

export async function run(dist) {
  const problems = [];
  const read = (p) => readFile(join(dist, p));
  const zipped = async (p) => brotliCompressSync(await read(p)).length;
  const files = await htmlFiles(dist);
  const seen = { title: new Map(), description: new Map() };
  const listed = [];
  const heaviest = { fonts: 0, css: 0, js: 0, html: 0 };

  for (const file of files) {
    const path = pageUrl(file);
    const html = (await read(file)).toString();
    const page = readPage(html);
    problems.push(...gluedWords(html).map((w) => `${path} runs words together: "${w}"`));
    problems.push(...pageProblems(path, page));
    problems.push(...placeholders(shown(html)).map((w) => `${path} still holds the placeholder ${w}`));
    if (!UNLISTED.includes(path)) {
      listed.push(ORIGIN + path);
      for (const [k, v] of [['title', page.title], ['description', page.meta.description]]) {
        if (seen[k].has(v)) problems.push(`${path} has the same ${k} as ${seen[k].get(v)}`);
        seen[k].set(v, path);
      }
      const image = page.meta['og:image']?.slice(ORIGIN.length + 1);
      const size = image ? pngSize(await read(image).catch(() => Buffer.alloc(24))) : null;
      if (!size || size[0] !== 1200 || size[1] !== 630) problems.push(`${path} share image ${image} is not a 1200x630 PNG`);
    }
    const css = [];
    for (const l of page.links.filter((x) => x.rel === 'stylesheet')) css.push([mapPath(l.href), (await read(mapPath(l.href))).toString()]);
    const preloads = page.links.filter((x) => x.rel === 'preload' && x.as === 'font').map((x) => x.href);
    problems.push(...preloads.flatMap((p) => fontProblem(p, css.map(([, text]) => text))).map((w) => `${path} ${w}`));
    if (preloads.length !== 2) problems.push(`${path} preloads ${preloads.length} fonts, not 2`);
    // First-visit weight. Search counts its HTML only: Pagefind's own files load there and nowhere else.
    if (path === '/search/') {
      heaviest.html = Math.max(heaviest.html, await zipped(file));
      continue;
    }
    const w = { fonts: 0, css: 0, js: 0, html: await zipped(file) };
    for (const [rel] of css) w.css += await zipped(rel);
    for (const s of page.scripts.filter(Boolean)) w.js += await zipped(mapPath(s));
    const fonts = new Set(preloads);
    for (const [, text] of css) for (const m of text.matchAll(/url\(["']?([^"')]*geist-mono-latin-wght-normal[^"')]*)/g)) fonts.add(m[1]);
    for (const f of fonts) w.fonts += (await stat(join(dist, mapPath(f)))).size;
    for (const k of Object.keys(heaviest)) heaviest[k] = Math.max(heaviest[k], w[k]);
  }
  problems.push(...overBudget(heaviest));

  const sitemap = (await read('sitemap.xml')).toString();
  problems.push(...sameSet('sitemap.xml', [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), listed));
  const llms = (await read('llms.txt')).toString();
  problems.push(...sameSet('llms.txt', [...llms.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]), listed));
  problems.push(...placeholders(llms).map((w) => `llms.txt still holds the placeholder ${w}`));
  const robots = (await read('robots.txt')).toString();
  if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) problems.push('robots.txt does not name the sitemap');
  if (/^\s*disallow\s*:\s*\S/im.test(robots)) problems.push('robots.txt blocks something; ADR-017 allows every crawler');
  if (!/^<\?xml [^>]*\?>\n<urlset [^>]*>\n(  <url><loc>[^<&]+<\/loc><\/url>\n)+<\/urlset>\n$/.test(sitemap)) problems.push('sitemap.xml is not in the expected form');
  // Tools: the structured data and llms.txt match the product files, and no text file names a private repository.
  const products = await Promise.all((await readdir(PRODUCTS)).filter((f) => f.endsWith('.json')).map(async (f) => JSON.parse(await readFile(join(PRODUCTS, f), 'utf8'))));
  for (const p of products) {
    const html = (await read(`${p.slug}/index.html`)).toString();
    const node = JSON.parse(readPage(html).jsonLd[0] ?? '{"@graph":[]}')['@graph'].find((n) => n['@type'] === 'SoftwareSourceCode');
    if (node?.name !== p.name || node?.codeRepository !== (p.repoPublic ? p.repo : undefined)) problems.push(`/${p.slug}/ structured data does not match its product file`);
    if (!llms.includes(`${p.summary} Status: ${p.status}`)) problems.push(`llms.txt lacks the status of ${p.name}`);
  }
  for (const f of await readdir(dist, { recursive: true })) {
    if (!/\.(html|txt|xml|js|css|json)$/.test(f)) continue;
    problems.push(...privateRepos((await read(f)).toString(), products).map((r) => `${f} names the private repository ${r}`));
  }
  const top = await readdir(dist);
  for (const f of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png']) if (!top.includes(f)) problems.push(`${f} is missing`);

  for (const p of problems) console.error(`site: ${p}`);
  const kb = Object.entries(heaviest).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)} KB`).join(', ');
  console.log(`site: ${files.length} pages, ${problems.length} problem(s); heaviest first visit: ${kb}`);
  return problems.length ? 1 : 0;
}

if (import.meta.main) process.exitCode = await run(fileURLToPath(new URL('../dist/', import.meta.url)));
