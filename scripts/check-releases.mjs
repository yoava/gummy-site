import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Each public product's page must name its newest GitHub release (ADR-005). Needs the network, so it is not
// part of `npm run ci`: run it before a deploy. Exit 1 when a page is behind or a release cannot be read.
// It reads GitHub Releases, not tags: a product publishes a release for each version.

const PRODUCTS = fileURLToPath(new URL('../src/content/products/', import.meta.url));
const VERSION = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/;

export const versionIn = (s) => s?.match(VERSION)?.[0] ?? null;

// Tools with a public repository and something to install.
export const checked = (products) => products.filter((p) => p.repoPublic && p.stage === 'released');

// The version of a releases/latest redirect: https://github.com/OWNER/REPO/releases/tag/v1.2.3
export const releaseVersion = (location) => versionIn(decodeURIComponent(location?.match(/\/releases\/tag\/([^/?#]+)$/)?.[1] ?? ''));

export function releaseProblem(product, latest) {
  if (!latest) return `${product.name}: no latest release found at ${product.repo}`;
  const fact = versionIn(product.facts.find((f) => f.label === 'Version')?.value);
  const status = versionIn(product.status);
  if (fact === latest && status === latest) return null;
  return `${product.name}: the page says ${fact ?? 'no version'} (status ${status ?? 'none'}); the newest release is ${latest}`;
}

async function latestRelease(repo) {
  const r = await fetch(`${repo}/releases/latest`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  if (r.status < 300 || r.status > 399) throw new Error(`HTTP ${r.status}`);
  return releaseVersion(r.headers.get('location'));
}

if (import.meta.main) {
  const files = (await readdir(PRODUCTS)).filter((f) => f.endsWith('.json'));
  const products = checked(await Promise.all(files.map(async (f) => JSON.parse(await readFile(join(PRODUCTS, f), 'utf8')))));
  let failed = 0;
  for (const p of products) {
    let problem;
    try {
      problem = releaseProblem(p, await latestRelease(p.repo));
    } catch (e) {
      problem = `${p.name}: could not ask GitHub (${e.cause?.code ?? e.message})`;
    }
    if (problem) failed++;
    console.log(`releases: ${problem ?? `${p.name} ${versionIn(p.status)} is the newest`}`);
  }
  if (failed) process.exitCode = 1;
}
