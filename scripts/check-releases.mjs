import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Each public product's page must name its newest GitHub release (ADR-005) and agree with that release's own files.
// Blocking: the version, the requirements, names set as code, each step's commands, and links and clones that do
// not name the release's tag. Other numbers in the text can only be compared loosely, so they are warnings: read them.
// Needs the network, so it is not part of `npm run ci`: run it before a deploy. Exit 1 when a page is behind, says
// something else, its copied changelog does not come from the release's commit, or a release cannot be read. It reads GitHub Releases, not tags: a product publishes a release
// for each version.

const PRODUCTS = fileURLToPath(new URL('../src/content/products/', import.meta.url));
const VERSION = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/;

// The runbook gives this line as a file to write, for a user called notes.
const SOCKET_FOLDER = 'echo "d /run/gummy-vault-mcp 2750 $USER cloudflared -" | sudo tee /etc/tmpfiles.d/gummy-vault-mcp.conf';
// The runbook only says that cloudflared must be in the group. Tried on Ubuntu 26.04.
const JOIN_GROUP = 'sudo usermod -aG cloudflared <user>';

// For each page: the release's files it is written from; `needs`, where those files state each requirement; `steps`,
// all commands of each install step, in this order (`git clone` stands for a clone of the release); `says`, what a
// step's text must hold, a setting with no other value anywhere in the steps; and `own`, commands the page changes on purpose.
export const SOURCES = {
  'agent-panel': {
    files: ['README.md', 'manifest.json'],
    needs: { Obsidian: /"minAppVersion": "([\d.]+)"/, 'Claude Code': /The vault tools need ([\d.]+\d) or later/ },
    steps: { 'From source': ['git clone', 'cd obsidian-gummy-agent-panel', 'npm ci', 'npm run build'], 'Verify a release': ['gh attestation verify main.js --repo yoava/obsidian-gummy-agent-panel'] },
  },
  'vault-mcp': {
    files: ['README.md', 'package.json', 'examples/config.example.yaml', 'docs/current/runbooks/deploy-cloudflare.md'],
    needs: { Node: /"node": ">=([\d.]+)/, coreutils: /needs GNU coreutils ([\d.]+\d) or later/, WSL: /Through WSL (\d+) only/ },
    steps: {
      'Build it': ['git clone', 'cd gummy-vault-mcp', 'npm ci', 'npm run build'],
      'Write the configuration': ['cp examples/config.example.yaml config.yaml', 'chmod 600 config.yaml', 'chmod go-w . ~'],
      'Let cloudflared reach the socket': ['sudo groupadd --system cloudflared', SOCKET_FOLDER, 'sudo systemd-tmpfiles --create'],
      'Check it': ['node dist/cli.js dry-run --config config.yaml', 'node dist/cli.js diff --config config.yaml'],
      'Run it': ['node dist/cli.js serve --config config.yaml'],
    },
    // The example file holds other values, so finding these names in the release proves nothing.
    says: { 'Let cloudflared reach the socket': ['`socketMode: 0o660`', '`socketGroup: cloudflared`', `\`${JOIN_GROUP}\``] },
    own: [
      'chmod go-w . ~', // the README adds ~/.config, which may not exist and is not above config.yaml
      SOCKET_FOLDER,
      JOIN_GROUP,
    ],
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

/** The commit a tag stands for, from the list Git reads before a fetch. An annotated tag has a second line, `^{}`. */
export function tagCommit(refs, tag) {
  const found = [...refs.matchAll(/([0-9a-f]{40}) refs\/tags\/([^\s^]+)(\^\{\})?/g)].filter((m) => m[2] === tag);
  return (found.find((m) => m[3]) ?? found[0])?.[1] ?? null;
}

// A clone from elsewhere can hold the same tag, file and version with other text.
export function changelogProblem(product, copy, tag, commit) {
  const field = (name) => copy.match(new RegExp(`^${name}: (.*)$`, 'm'))?.[1];
  const file = product.changelog.replace(/^.*?\/blob\/[^/]+\//, '');
  if (commit && field('commit') === commit && field('source') === `${product.repo}/blob/${tag}/${file}`) return null;
  return `${product.name}: the changelog was copied from ${field('source')} at ${field('commit')}; ${tag} is ${commit ?? 'not a tag of the repository'}`;
}

const flat = (s) => s.replace(/\s+/g, ' ').trim();
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const unlinked = (s) => s.replace(/https?:\/\/[^\s)`]+/g, '');
// The commands on a line: without its comment, and one by one where && joins them.
const commandsOn = (line) => line.replace(/\s#\s.*/, '').split('&&').map(flat).filter(Boolean);
// Whether the text holds this name whole: `manifest.js` is not in "manifest.json".
const holds = (text, name) => new RegExp(`${/^[\w./-]/.test(name) ? '(?<![\\w./-])' : ''}${escaped(name)}${/[\w/]$/.test(name) ? '(?![\\w-]|[./]\\w)' : ''}`).test(text);

// Compares a page with the files of its release. `problems` block a deploy, `warnings` are for a person to read.
export function comparePage(product, tag, source, { needs = {}, steps: expected = {}, says = {}, own = [] } = {}) {
  const problems = [];
  const warnings = [];
  const text = flat(source);
  const steps = product.install?.steps ?? [];
  const version = versionIn(tag);

  // Requirements. The fields that state them must agree; a sentence elsewhere may name another version with reason.
  const where = [product.where, ...(product.facts ?? []).map((f) => `${f.label} ${f.value}`), ...strings(product.runs), ...strings(steps.filter((s) => s.title === 'Requirements'))].filter(Boolean).map(unlinked).join('\n');
  const { facts, runs, install, where: _, ...rest } = product;
  const prose = [...strings(rest), install?.lead, install?.empty, ...steps.filter((s) => s.title !== 'Requirements').flatMap((s) => [s.title, s.text, s.note])].filter(Boolean).map(unlinked).join('\n');
  const required = {};
  const mention = (name) => new RegExp(`\\b${escaped(name)}(?:\\.js| desktop)?(?:,(?= version)|[ :(]|\\bversion\\b|\\bat least\\b|>=|≥)*v?(\\d+(?:\\.\\d+)*)`, 'gi');
  for (const [name, pattern] of Object.entries(needs)) {
    required[name] = text.match(pattern)?.[1];
    if (!required[name]) {
      problems.push(`the release's files no longer state the ${name} requirement where SOURCES looks for it`);
      continue;
    }
    const stated = [...where.matchAll(mention(name))];
    if (!stated.length) problems.push(`the page does not say which ${name} it needs; the release needs ${required[name]}`);
    for (const m of stated) if (m[1] !== required[name]) problems.push(`the page says "${m[0]}"; the release needs ${name} ${required[name]}`);
    for (const m of prose.matchAll(mention(name))) if (m[1] !== required[name]) warnings.push(`the page says "${m[0]}"; the release needs ${name} ${required[name]}`);
  }
  const known = new Set([version, ...Object.values(required)]);
  const others = (s) => [...Object.keys(needs).reduce((t, name) => t.replace(mention(name), ' '), s).matchAll(/(?:([A-Za-z]+) )?(?<![\w.])v?(\d+(?:\.\d+)+)(?!\w|\.\d)/g)].filter((m) => !known.has(m[2]));
  for (const m of others(where)) problems.push(`the page says "${m[0]}", which is not a requirement of the release`);
  for (const m of others(prose)) if (!holds(text, m[2])) warnings.push(`the page says "${m[0]}", which is not in the release's files`);

  // Names set as code.
  for (const [, name] of [where, prose].join('\n').matchAll(/`([^`]+)`/g)) if (!own.includes(name) && !holds(text, flat(name))) problems.push(`the page says "${name}", which is not in the release's files`);

  // Commands: each one is in the release, and each step holds the ones it is there for.
  const given = new Set([...source.split('\n'), ...[...source.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map((m) => m[1])].flatMap(commandsOn));
  const folder = product.repo.split('/').pop();
  const extra = '(?: --depth[ =][1-9]\\d*| --single-branch)*';
  const clone = new RegExp(`^git clone${extra} (?:--branch[ =]|-b )${escaped(tag)}${extra} ${escaped(product.repo)}(?:\\.git)?$`);
  const ours = (c) => own.includes(c) || c === `cd ${folder}` || clone.test(c);
  const commands = new Map(steps.map((s) => [s.title, (s.code ?? '').split('\n').flatMap(commandsOn)]));
  for (const c of [...commands.values()].flat()) {
    if (c.startsWith('git clone ') && c.includes(product.repo)) {
      if (!clone.test(c)) problems.push(`"${c}" does not get the release: clone with --branch ${tag}`);
    } else if (!ours(c) && !given.has(c)) problems.push(`the page says "${c}", which is not in the release's files`);
  }
  for (const [title, list] of Object.entries(expected)) {
    const said = (commands.get(title) ?? []).map((c) => (clone.test(c) ? 'git clone' : c));
    if (said.join('\n') !== list.join('\n')) problems.push(`the step "${title}" must hold exactly these commands: ${list.join(', ')}`);
  }
  for (const [title, list] of commands) if (list.length && !(title in expected)) problems.push(`the step "${title}" has commands that SOURCES does not list`);
  const titles = steps.map((s) => s.title).filter((t) => t in expected);
  if (titles.join() !== Object.keys(expected).filter((t) => titles.includes(t)).join()) problems.push(`the steps must come in this order: ${Object.keys(expected).join(', ')}`);
  for (const [title, list] of Object.entries(says)) {
    for (const s of list) if (!steps.find((step) => step.title === title)?.text?.includes(s)) problems.push(`the step "${title}" does not say ${s}`);
    for (const [, key, value] of list.join('\n').matchAll(/`(\w+): ([^`]+)`/g)) {
      const setting = new RegExp(`\\b${key}(?:[\\s\\x60]*[:=][\\s\\x60]*(\\w+)|[\\s\\x60]+(\\d\\w*))`, 'g');
      for (const m of strings(steps).join('\n').matchAll(setting)) if ((m[1] ?? m[2]) !== value) problems.push(`the page says "${m[0]}"; the step "${title}" needs ${key}: ${value}`);
    }
  }

  // Links from the install steps into the repository show the release, not whatever main holds today.
  for (const [link] of strings(steps).join('\n').matchAll(/https:\/\/[^\s)`"]+/g)) {
    const path = link.startsWith(`${product.repo}/`) || link.startsWith(`${product.repo}#`) ? link.slice(product.repo.length) : '';
    if (/^#|^\/(blob|tree)\//.test(path) && !new RegExp(`^/(blob|tree)/${escaped(tag)}(/|#|$)`).test(path)) problems.push(`${link} does not point at ${tag}`);
  }
  const said = (list) => [...new Set(list)].map((m) => `${product.name}: ${m}`);
  return { problems: said(problems), warnings: said(warnings) };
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

async function changelogOf(product, tag) {
  const copy = await readFile(new URL(`../src/content/changelogs/${product.slug}.md`, import.meta.url), 'utf8');
  const r = await fetch(`${product.repo}.git/info/refs?service=git-upload-pack`, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for the tags`);
  return changelogProblem(product, copy, tag, tagCommit(await r.text(), tag));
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
      if (tag) {
        const page = comparePage(p, tag, await sourceOf(p, tag), SOURCES[p.slug]);
        problems.push(...page.problems);
        const changelog = p.changelogPage && (await changelogOf(p, tag));
        if (changelog) problems.push(changelog);
        // On GitHub a warning also shows on the run's page.
        for (const w of page.warnings) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : 'releases: warning: '}${w}`);
      }
    } catch (e) {
      problems = [`${p.name}: could not ask GitHub (${e.cause?.code ?? e.message})`];
    }
    failed += problems.length;
    for (const problem of problems) console.log(`releases: ${problem}`);
    if (!problems.length) console.log(`releases: ${p.name} ${versionIn(p.status)} is the newest, and its page matches the release's files`);
  }
  if (failed) process.exitCode = 1;
}
