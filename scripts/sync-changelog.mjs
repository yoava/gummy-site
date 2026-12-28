import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { markdownToMdast } from 'satteri';
import { versionIn } from './check-releases.mjs';

// Copies a tool's changelog at a release tag into src/content/changelogs/ (ADR-005). Never runs in the build.
// Usage: node scripts/sync-changelog.mjs SLUG TAG PATH_TO_CLONE

/** `changelog` is the product's changelog URL: https://github.com/OWNER/REPO/blob/BRANCH/FILE */
export function fileIn(changelog) {
  const m = changelog.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/(.+)$/);
  if (!m) throw new Error(`${changelog} is not a file on GitHub`);
  return m[1];
}

const nodes = (n) => [n, ...(n.children ?? []).flatMap(nodes)];

// The parser that renders the page also reads it here, so an example in a code block is no heading and no link.
const entries = (body) =>
  markdownToMdast(body)
    .children.filter((n) => n.type === 'heading' && n.depth === 2)
    .map((n) => ({ start: n.position.start.offset, title: body.slice(n.position.start.offset, n.position.end.offset).replace(/^#+ */, '') }));

// The text up to `end`, with the link addresses it uses that are defined below that point.
function withDefinitions(body, end) {
  const all = nodes(markdownToMdast(body));
  const used = new Set(all.filter((n) => /Reference$/.test(n.type) && n.position.start.offset < end).map((n) => n.identifier));
  const first = new Map(all.filter((n) => n.type === 'definition').reverse().map((n) => [n.identifier, n]));
  const lost = [...first.values()].filter((n) => used.has(n.identifier) && n.position.start.offset >= end).reverse();
  const kept = body.slice(0, end);
  return lost.length ? `${kept.trimEnd()}\n\n${lost.map((n) => body.slice(n.position.start.offset, n.position.end.offset)).join('\n')}\n` : kept;
}

/** The entries of the newest entry's major version; older ones stay in the repository, for page weight (ADR-017). */
export function currentMajor(body) {
  const [first, ...rest] = entries(body);
  for (const { start, title } of rest) {
    const version = versionIn(title);
    if (!version) throw new Error(`the heading "${title}" names no version`);
    if (version.split('.')[0] !== versionIn(first.title)?.split('.')[0]) return { text: withDefinitions(body, start), older: true };
  }
  return { text: body, older: false };
}

/** Relative link and image addresses, resolved against `base`. Anything it cannot place is refused, not left broken. */
export function absoluteLinks(text, base) {
  const relative = (url) => url && !/^([a-z][a-z+.-]*:|#)/i.test(url);
  const edits = [];
  const visit = (node) => {
    node.children?.forEach(visit);
    const start = node.children?.at(-1)?.position.end.offset ?? node.position.start.offset;
    const source = text.slice(start, node.position.end.offset);
    if (node.type === 'html' && [...node.value.matchAll(/\b(?:href|src)\s*=\s*["']?([^"'\s>]+)/gi)].some((m) => relative(m[1]))) throw new Error(`relative address in HTML: ${node.value}`);
    if (!['link', 'image', 'definition'].includes(node.type) || !relative(node.url)) return;
    const at = [...source.matchAll(/\](?:\(|:)\s*<?/g)].map((m) => m.index + m[0].length).find((i) => source.startsWith(node.url, i));
    if (at === undefined || node.url.startsWith('/')) throw new Error(`cannot resolve the link ${node.url}`);
    edits.push([start + at, node.url]);
  };
  visit(markdownToMdast(text));
  const result = edits.sort((a, b) => b[0] - a[0]).reduce((s, [at, url]) => s.slice(0, at) + new URL(url, base).href + s.slice(at + url.length), text);
  // An image's description can hold a link of its own, so read the result again: every address must be the resolved one.
  const addresses = (source) => nodes(markdownToMdast(source)).flatMap((n) => (n.url ? [n.url] : []));
  const wrong = addresses(text).find((url, i) => (relative(url) ? new URL(url, base).href : url) !== addresses(result)[i]);
  if (wrong) throw new Error(`cannot place the link ${wrong}`);
  return result;
}

/** The text without its top heading, with relative links pointing at the tag. The wording does not change. */
export function convert(text, { repo, tag, commit, file }) {
  const version = versionIn(tag);
  const body = text.replace(/\r\n/g, '\n').replace(/^# .*\n+/, '');
  const newest = entries(body)[0]?.title;
  if (!version || versionIn(newest) !== version) throw new Error(`the newest entry is "${newest ?? 'none'}", not ${tag}`);
  const source = `${repo}/blob/${tag}/${file}`;
  const { text: kept, older } = currentMajor(body);
  return `---\nversion: ${version}\ncommit: ${commit}\nsource: ${source}\nolder: ${older}\n---\n\n${absoluteLinks(kept, source).trimEnd()}\n`;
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
