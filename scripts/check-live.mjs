import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { headersFor, parseHeaders, unsupportedPatterns } from './check-a11y.mjs';

// After a deploy: every built file is live, byte for byte, with the headers of `dist/_headers`, and an unknown address
// answers 404 with the built 404 page (ADR-002). It cannot see a live file that the build does not have.
// No npm packages, so the job that runs it installs nothing. Usage: check-live.mjs [--origin URL] [--wait SECONDS] [dist]

// The URL a built file is served at; null for files that are configuration or are not served by name.
export function liveUrl(file) {
  const p = file.split(sep).join('/');
  if (p === '_headers' || p === '_redirects' || p === '404.html') return null;
  return `/${p.replace(/(^|\/)index\.html$/, '$1')}`;
}

// What `_headers` asks of one path: the headers it sets, and the names it removes there.
export function expectedHeaders(rules, path) {
  const set = headersFor(rules, path);
  const here = rules.filter((r) => 'x' in headersFor([{ ...r, detach: [], headers: [['x', '']] }], path));
  return { set, gone: here.flatMap((r) => r.detach.map((n) => n.toLowerCase())).filter((n) => !(n in set)) };
}

export async function pageProblem(url, body, { set, gone }, get = fetch, status = 200) {
  let r, got;
  try {
    r = await get(url, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(20_000) });
    got = Buffer.from(await r.arrayBuffer());
  } catch (e) {
    return `${url}: ${e.cause?.code ?? e.message}`;
  }
  if (r.status !== status) return `${url}: HTTP ${r.status}`;
  if (!got.equals(body)) return `${url}: differs from the build`;
  for (const [k, v] of Object.entries(set)) if (r.headers.get(k) !== v) return `${url}: header ${k} is "${r.headers.get(k) ?? ''}"`;
  for (const k of gone) if (r.headers.has(k)) return `${url}: header ${k} should not be there`;
  return null;
}

async function check(dist, origin) {
  const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(dist.length + 1));
  const rules = parseHeaders(await readFile(join(dist, '_headers'), 'utf8'));
  if (unsupportedPatterns(rules).length || !headersFor(rules, '/')['content-security-policy']) throw new Error('dist/_headers has a rule this check cannot read, or no Content-Security-Policy for /');
  if (!files.includes('index.html')) throw new Error(`no index.html in ${dist}: not a build`);
  const urls = files.map((f) => [f, liveUrl(f), 200]).filter(([, u]) => u);
  urls.push(['404.html', '/no-such-page-check-live/', 404]);
  const problems = [];
  for (let i = 0; i < urls.length; i += 8)
    problems.push(...(await Promise.all(urls.slice(i, i + 8).map(async ([f, u, status]) => pageProblem(origin + u, await readFile(join(dist, f)), expectedHeaders(rules, u), fetch, status)))).filter(Boolean));
  return { count: urls.length, problems };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : fallback);
  const origin = opt('--origin', 'https://gummy.page');
  const wait = Number(opt('--wait', '0'));
  if (!(wait >= 0)) throw new Error('--wait needs a number of seconds');
  const until = Date.now() + 1000 * wait;
  const dist = resolve(args[0] ?? 'dist');
  let result = await check(dist, origin);
  while (result.problems.length && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 10_000));
    result = await check(dist, origin);
  }
  for (const p of result.problems) console.error(`live: ${p}`);
  console.log(`live: ${result.count} files checked at ${origin}, ${result.problems.length} problem(s)`);
  if (!result.count || result.problems.length) process.exitCode = 1;
}
