import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Each public product's page must name its newest GitHub release (ADR-005), and the versions, commands and
// names it gives must be in that release's own files. Needs the network, so it is not part of `npm run ci`:
// run it before a deploy. Exit 1 when a page is behind, says something else, or a release cannot be read.
// It reads GitHub Releases, not tags: a product publishes a release for each version.

const PRODUCTS = fileURLToPath(new URL('../src/content/products/', import.meta.url));
const VERSION = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/;

// The files of a release that its page is written from, and commands the page changes on purpose.
const SOURCES = {
  'agent-panel': { files: ['README.md', 'manifest.json'] },
  'vault-mcp': {
    files: ['README.md', 'package.json', 'examples/config.example.yaml', 'docs/current/runbooks/deploy-cloudflare.md'],
    own: ['chmod go-w . ~'], // the README adds ~/.config, which may not exist and is not above config.yaml
  },
};

export const versionIn = (s) => s?.match(VERSION)?.[0] ?? null;

// Tools with a public repository and something to install.
export const checked = (products) => products.filter((p) => p.repoPublic && p.stage === 'released');

// The tag of a releases/latest redirect: https://github.com/OWNER/REPO/releases/tag/v1.2.3
export const releaseTag = (location) => decodeURIComponent(location?.match(/\/releases\/tag\/([^/?#]+)$/)?.[1] ?? '');
export const releaseVersion = (location) => versionIn(releaseTag(location));

export function releaseProblem(product, latest) {
  if (!latest) return `${product.name}: no latest release found at ${product.repo}`;
  const fact = versionIn(product.facts.find((f) => f.label === 'Version')?.value);
  const status = versionIn(product.status);
  if (fact === latest && status === latest) return null;
  return `${product.name}: the page says ${fact ?? 'no version'} (status ${status ?? 'none'}); the newest release is ${latest}`;
}

// What the page says that the release's files do not: version numbers with the word before them, whole
// commands, and names set as code. It misses a version that the files give for another tool nearby.
export function factProblems(product, source, own = []) {
  const flat = (s) => s.replace(/\s+/g, ' ').trim();
  const text = flat(source);
  const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
  const { steps = [] } = product.install ?? {};
  const said = strings({ ...product, install: { ...product.install, steps: steps.map(({ code, ...step }) => step) } }).join('\n').replace(/https?:\/\/[^\s)`]+/g, '');
  const bare = (l) => flat(l.replace(/\s#\s.*/, ''));
  const lines = new Set([...source.split('\n'), ...[...source.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map((m) => m[1])].map((l) => bare(l)));
  const ours = [...own, `git clone ${product.repo}.git`, `cd ${product.repo.split('/').pop()}`, versionIn(product.status)];
  const near = (word, v) => [...text.matchAll(new RegExp(`(?<![\\d.])${v.replaceAll('.', '\\.')}(?!\\d|\\.\\d)`, 'g'))].some((m) => !word || text.slice(Math.max(0, m.index - 60), m.index + 60).toLowerCase().includes(word.toLowerCase()));
  const named = /\b(Node|Code|Obsidian|Go|Python)(?:\.js)? v?(\d+(?:\.\d+)*)(?!\w|\.\d)/g;
  const numbers = /(?:([A-Za-z]+) )?(?<![\w.])v?(\d+(?:\.\d+)+)(?!\w|\.\d)/g;
  const versions = [
    ...[...said.matchAll(named)].filter((m) => !near(m[1], m[2])),
    ...[...said.replace(named, '').matchAll(numbers)].filter((m) => !ours.includes(m[2]) && !near(m[1], m[2])),
  ].map((m) => m[0]);
  const names = [...said.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((s) => !text.includes(flat(s)));
  const commands = steps.flatMap((s) => s.code?.split('\n') ?? []).filter((l) => l.trim() && !ours.includes(l) && !lines.has(bare(l)));
  return [...new Set([...versions, ...names, ...commands])].map((s) => `${product.name}: the page says "${s}", which is not in the release's files`);
}

async function sourceOf(product, tag) {
  const files = SOURCES[product.slug]?.files;
  if (!files) throw new Error(`no files listed for ${product.slug} in SOURCES`);
  const read = async (file) => {
    const r = await fetch(`${product.repo.replace('//github.com/', '//raw.githubusercontent.com/')}/${encodeURIComponent(tag)}/${file}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${file} at ${tag}`);
    return r.text();
  };
  return (await Promise.all(files.map(read))).join('\n');
}

async function latestRelease(repo) {
  const r = await fetch(`${repo}/releases/latest`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  if (r.status < 300 || r.status > 399) throw new Error(`HTTP ${r.status}`);
  return releaseTag(r.headers.get('location'));
}

if (import.meta.main) {
  const files = (await readdir(PRODUCTS)).filter((f) => f.endsWith('.json'));
  const products = checked(await Promise.all(files.map(async (f) => JSON.parse(await readFile(join(PRODUCTS, f), 'utf8')))));
  let failed = 0;
  for (const p of products) {
    let problems;
    try {
      const tag = await latestRelease(p.repo);
      problems = [releaseProblem(p, versionIn(tag))].filter(Boolean);
      if (tag) problems.push(...factProblems(p, await sourceOf(p, tag), SOURCES[p.slug]?.own));
    } catch (e) {
      problems = [`${p.name}: could not ask GitHub (${e.cause?.code ?? e.message})`];
    }
    failed += problems.length;
    for (const problem of problems) console.log(`releases: ${problem}`);
    if (!problems.length) console.log(`releases: ${p.name} ${versionIn(p.status)} is the newest, and its page matches the release's files`);
  }
  if (failed) process.exitCode = 1;
}
