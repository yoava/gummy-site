import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { versionIn } from './check-releases.mjs';

// Copies a tool's changelog at a release tag into src/content/changelogs/ (ADR-005). Never runs in the build.
// Usage: node scripts/sync-changelog.mjs SLUG TAG PATH_TO_CLONE

/** `changelog` is the product's changelog URL: https://github.com/OWNER/REPO/blob/BRANCH/FILE */
export function fileIn(changelog) {
  const m = changelog.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/(.+)$/);
  if (!m) throw new Error(`${changelog} is not a file on GitHub`);
  return m[1];
}

/** The entries of the newest entry's major version; older ones stay in the repository, for page weight (ADR-017). */
export function currentMajor(body) {
  const major = (heading) => versionIn(heading)?.split('.')[0];
  const parts = body.split(/^(?=## )/m);
  const first = parts.findIndex((p) => p.startsWith('## '));
  const older = parts.findIndex((p, i) => i > first && major(p.split('\n')[0]) !== major(parts[first].split('\n')[0]));
  return { text: (older < 0 ? parts : parts.slice(0, older)).join(''), older: older >= 0 };
}

/** The text without its top heading, with relative links pointing at the tag. The wording does not change. */
export function convert(text, { repo, tag, commit, file }) {
  const version = versionIn(tag);
  const body = text.replace(/\r\n/g, '\n').replace(/^# .*\n+/, '');
  const newest = body.match(/^## (.*)$/m)?.[1];
  if (!version || versionIn(newest) !== version) throw new Error(`the newest entry is "${newest ?? 'none'}", not ${tag}`);
  const folder = `${repo}/blob/${tag}/${file}`;
  const { text: kept, older } = currentMajor(body);
  const linked = kept.replace(/\]\((?![a-z][a-z+.-]*:|#)([^)\s]+)\)/gi, (_, path) => `](${new URL(path, folder).href})`);
  return `---\nversion: ${version}\ncommit: ${commit}\nsource: ${folder}\nolder: ${older}\n---\n\n${linked.trimEnd()}\n`;
}

if (import.meta.main) {
  const [slug, tag, clone] = process.argv.slice(2);
  if (!clone) throw new Error('Usage: node scripts/sync-changelog.mjs SLUG TAG PATH_TO_CLONE');
  const at = (path) => fileURLToPath(new URL(`../src/content/${path}`, import.meta.url));
  const product = JSON.parse(await readFile(at(`products/${slug}.json`), 'utf8'));
  if (!product.repoPublic) throw new Error(`${product.name}: its repository is not public`);
  const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const file = fileIn(product.changelog);
  const commit = git('rev-parse', '--verify', `refs/tags/${tag}^{commit}`).trim();
  await writeFile(at(`changelogs/${slug}.md`), convert(git('show', `${commit}:${file}`), { repo: product.repo, tag, commit, file }));
  console.log(`${product.name}: ${file} at ${tag} (${commit.slice(0, 7)})`);
}
