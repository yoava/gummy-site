import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative, resolve, sep, posix } from 'node:path';
import { parse } from 'parse5';

// Every internal href/src in the built site must resolve to a file in the output, and every
// #fragment must name an id (or a[name]) on its target page. No href may point at the GitHub repo of a
// product whose repoPublic is false. External links are listed, not fetched, unless --external is given.

const LINK_ATTRS = new Set(['href', 'src', 'action', 'poster', 'data']);
const NON_LINK_SCHEME_RE = /^(?:mailto|tel|sms|data|javascript|blob|about):/i;
const EXTERNAL_RE = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i;

export function extract(html) {
  const ids = new Set();
  const refs = [];
  const stack = [parse(html, { scriptingEnabled: false })];
  while (stack.length) {
    const node = stack.pop();
    if (node.attrs) {
      const get = (n) => node.attrs.find((a) => a.name === n)?.value;
      const id = get('id');
      if (id) ids.add(id);
      if (node.nodeName === 'a' && get('name')) ids.add(get('name'));
      for (const a of node.attrs) {
        if (LINK_ATTRS.has(a.name) && node.nodeName !== 'object') refs.push({ tag: node.nodeName, attr: a.name, value: a.value });
        if (a.name === 'srcset') {
          for (const part of a.value.split(',')) {
            const url = part.trim().split(/\s+/)[0];
            if (url) refs.push({ tag: node.nodeName, attr: 'srcset', value: url });
          }
        }
      }
    }
    if (node.content) stack.push(node.content);
    if (node.childNodes) stack.push(...node.childNodes);
  }
  return { ids, refs };
}

export function classify(value) {
  const v = value.trim();
  if (v === '' || NON_LINK_SCHEME_RE.test(v)) return { kind: 'skip' };
  if (EXTERNAL_RE.test(v)) return { kind: 'external', url: v };
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return { kind: 'external', url: v };
  return { kind: 'internal', value: v };
}

// Page URL path ("/a/b/") plus a reference -> { path, fragment }, both still percent-encoded.
export function resolveRef(pageUrl, value) {
  const hashAt = value.indexOf('#');
  const fragment = hashAt === -1 ? null : value.slice(hashAt + 1);
  const rest = hashAt === -1 ? value : value.slice(0, hashAt);
  const pathPart = rest.split('?')[0];
  if (pathPart === '') return { path: pageUrl, fragment };
  const base = pathPart.startsWith('/') ? pathPart : posix.join(pageUrl.endsWith('/') ? pageUrl : posix.dirname(pageUrl) + '/', pathPart);
  const normalized = posix.normalize(base);
  const trailing = pathPart.endsWith('/') || pathPart.endsWith('/.') || pathPart.endsWith('/..');
  return { path: trailing && !normalized.endsWith('/') ? normalized + '/' : normalized, fragment };
}

async function fileKind(p) {
  try {
    const s = await stat(p);
    return s.isDirectory() ? 'dir' : s.isFile() ? 'file' : null;
  } catch {
    return null;
  }
}

// URL path -> file under root, or null. A directory resolves to its index.html.
async function targetFile(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const full = resolve(root, '.' + decoded);
  if (full !== root && !full.startsWith(root + sep)) return null;
  const kind = await fileKind(full);
  if (kind === 'file' && !decoded.endsWith('/')) return full;
  if (kind === 'dir' || (kind === 'file' && decoded.endsWith('/'))) {
    const index = join(full, 'index.html');
    return (await fileKind(index)) === 'file' ? index : null;
  }
  return null;
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield p;
  }
}

const HTML_RE = /\.html?$/i;
const PRODUCTS_DIR = fileURLToPath(new URL('../src/content/products/', import.meta.url));

/** Repo URLs (https://github.com/<owner>/<repo>) of products with repoPublic false. */
export async function privateRepos(dir = PRODUCTS_DIR) {
  const urls = [];
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.json'))) {
    const product = JSON.parse(await readFile(join(dir, name), 'utf8'));
    if (product.repoPublic === false) urls.push(product.repo);
  }
  return urls;
}

/** The private repo an external URL points into (the repo itself or any path below it), or null. */
export function privateRepoOf(url, repos) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname.toLowerCase() !== 'github.com') return null;
  const [owner, repo] = u.pathname.split('/').filter(Boolean);
  if (!owner || !repo) return null;
  const key = `${owner}/${repo.replace(/\.git$/i, '')}`.toLowerCase();
  return repos.find((r) => new URL(r).pathname.slice(1).toLowerCase() === key) ?? null;
}

/** HEAD, falling back to GET; follows redirects. Returns null when the link is fine, else a reason. */
export async function fetchStatus(url, { timeoutMs = 10_000, fetchFn = fetch } = {}) {
  const attempt = (method) => fetchFn(url, { method, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  try {
    let res = await attempt('HEAD');
    if (!res.ok) res = await attempt('GET');
    return res.ok ? null : `HTTP ${res.status}`;
  } catch (err) {
    return err.name === 'TimeoutError' ? `timeout after ${timeoutMs} ms` : String(err.cause?.code ?? err.message);
  }
}

export async function checkDir(dir, { privateRepos: repos = [] } = {}) {
  const root = resolve(dir);
  const pages = new Map(); // abs file -> { url, ids, refs }
  for await (const file of walk(root)) {
    if (!HTML_RE.test(file)) continue;
    const rel = relative(root, file).split(sep).join('/');
    const url = '/' + rel.replace(/(?:^|\/)index\.html?$/i, (m) => (m.startsWith('/') ? '/' : ''));
    pages.set(file, { rel, url, ...extract(await readFile(file, 'utf8')) });
  }

  const failures = [];
  const externals = new Map();
  const idCache = new Map([...pages].map(([f, p]) => [f, p.ids]));
  let checked = 0;

  for (const [, page] of pages) {
    for (const ref of page.refs) {
      const c = classify(ref.value);
      if (c.kind === 'skip') continue;
      if (c.kind === 'external') {
        externals.set(c.url, (externals.get(c.url) ?? 0) + 1);
        const repo = privateRepoOf(c.url, repos);
        if (repo) failures.push(`${page.rel}: <${ref.tag} ${ref.attr}="${ref.value}"> links to ${repo}, a repository that is not public`);
        continue;
      }
      checked++;
      const { path, fragment } = resolveRef(page.url, c.value);
      const file = await targetFile(root, path);
      const where = `${page.rel}: <${ref.tag} ${ref.attr}="${ref.value}">`;
      if (!file) {
        failures.push(`${where} does not resolve to a file`);
        continue;
      }
      if (fragment === null || fragment === '' || fragment.toLowerCase() === 'top') continue;
      if (!HTML_RE.test(file)) {
        failures.push(`${where} has a fragment but the target is not HTML`);
        continue;
      }
      if (!idCache.has(file)) idCache.set(file, extract(await readFile(file, 'utf8')).ids);
      let id = fragment;
      try {
        id = decodeURIComponent(fragment);
      } catch {}
      if (!idCache.get(file).has(id)) failures.push(`${where} names a fragment that does not exist`);
    }
  }
  return { files: pages.size, checked, failures, externals };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const external = args.includes('--external');
  const dir = resolve(args.find((a) => !a.startsWith('--')) ?? 'dist');
  const { files, checked, failures, externals } = await checkDir(dir, { privateRepos: await privateRepos() });
  if (files === 0) {
    console.error('check-links: no HTML files found; build first');
    process.exit(1);
  }
  for (const f of failures) console.error(`check-links: ${f}`);
  if (external) {
    const urls = [...externals.keys()].sort();
    const results = await Promise.all(urls.map(async (url) => [url, await fetchStatus(url)]));
    for (const [url, problem] of results) {
      console.log(`  ${problem ? 'FAIL' : 'ok  '} ${url}${problem ? ` (${problem})` : ''}`);
      if (problem) failures.push(`${url}: ${problem}`);
    }
    console.log(`check-links: ${urls.length} external link(s) fetched`);
  } else if (externals.size) {
    console.log(`check-links: ${externals.size} external link(s), not fetched:`);
    for (const url of [...externals.keys()].sort()) console.log(`  ${url}`);
  }
  if (failures.length) {
    console.error(`check-links: ${failures.length} broken link(s)`);
    process.exit(1);
  }
  console.log(`check-links: ${checked} internal link(s) in ${files} HTML file(s) resolve`);
}
