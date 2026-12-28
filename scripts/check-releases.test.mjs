import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changelogProblem, checked, comparePage, releaseProblem, releaseTag, releaseVersion, tagCommit, versionIn } from './check-releases.mjs';

const product = (status, fact = status) => ({ name: 'P', repo: 'https://github.com/o/p', status, facts: [{ label: 'Version', value: fact }] });

test('releaseVersion reads the tag from the redirect, with or without a v', () => {
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/v0.4.0'), '0.4.0');
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/1.0.2'), '1.0.2');
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/v1.0.0-rc.1'), '1.0.0-rc.1');
  assert.equal(releaseVersion('https://github.com/o/p/releases'), null);
  assert.equal(releaseVersion(null), null);
});

test('releaseTag keeps the v, which the address of a file needs', () => {
  assert.equal(releaseTag('https://github.com/o/p/releases/tag/v0.4.0'), 'v0.4.0');
  assert.equal(releaseTag(null), '');
});

test('versionIn finds a version inside a status line', () => {
  assert.equal(versionIn('0.4.0, Linux and WSL 2'), '0.4.0');
  assert.equal(versionIn('Release 2'), null);
});

test('a page passes only when status and fact both name the newest release', () => {
  assert.equal(releaseProblem(product('0.4.0, Linux', '0.4.0'), '0.4.0'), null);
  assert.match(releaseProblem(product('0.2.0'), '0.4.0'), /says 0\.2\.0 .* newest release is 0\.4\.0/);
  assert.match(releaseProblem(product('0.4.0', '0.2.0'), '0.4.0'), /says 0\.2\.0/);
  assert.match(releaseProblem(product('0.4.0'), null), /no latest release/);
});

test('only released tools with a public repository are checked', () => {
  const all = [
    { name: 'a', repoPublic: true, stage: 'released' },
    { name: 'b', repoPublic: false, stage: 'released' },
    { name: 'c', repoPublic: true, stage: 'development' },
  ];
  assert.deepEqual(checked(all).map((p) => p.name), ['a']);
});

// A page in the shape of the real ones, and the files of its release.
const steps = (over = {}) => Object.entries({
  Requirements: { text: 'Node 26.15.0 on Linux, or WSL 2. Writes need coreutils 9.5.' },
  'Build it': { text: 'Copy `manifest.json`. See [the steps](https://github.com/o/p/blob/v1.2.0/README.md#x).', code: 'git clone --branch v1.2.0 https://github.com/o/p.git\ncd p\nnpm ci && npm run build\nchmod go-w . ~' },
  'Run it': { code: 'node cli.js serve' },
  ...over,
}).map(([title, step]) => ({ title, ...step }));
const page = (over = {}, stepsOver = {}) => ({ ...product('1.2.0'), lead: 'Runs `claude`. See [more](https://example.com/v9.9.9).', ...over, install: { steps: steps(stepsOver) } });
const files = [
  'Requires `claude`. WSL 1 is refused. coreutils 9.4 is too old; it needs GNU coreutils 9.5 or',
  'later. Through WSL 2 only.',
  '{ "node": ">=26.15.0 <27", "@types/node": "26.6.11" }',
  'npm ci && npm run build',
  'chmod go-w . ~ ~/.config   # every folder above',
  'node cli.js diff',
  'node cli.js serve     # starts it',
  'Copy `manifest.json`.',
].join('\n');
const rules = {
  needs: { Node: /"node": ">=([\d.]+)/, coreutils: /needs GNU coreutils ([\d.]+\d) or later/, WSL: /Through WSL (\d+) only/ },
  steps: { 'Build it': ['git clone', 'cd p', 'npm ci', 'npm run build', 'chmod go-w . ~'], 'Run it': ['node cli.js serve'] },
  own: ['chmod go-w . ~'],
};
const compare = (over, stepsOver, source = files) => comparePage(page(over, stepsOver), 'v1.2.0', source, rules);
const clean = { problems: [], warnings: [] };
const blocks = (result, ...patterns) => {
  assert.equal(result.problems.length, patterns.length, result.problems.join('\n'));
  patterns.forEach((pattern, i) => assert.match(result.problems[i], pattern));
};
const requirements = (text) => compare({}, { Requirements: { text } });
const build = (code) => compare({}, { 'Build it': { code } });

test('a page passes when its requirements, names, commands and links are the release\'s', () => {
  assert.deepEqual(compare(), clean);
  assert.deepEqual(compare({ where: 'Linux, with Node.js 26.15.0.', facts: [{ label: 'Version', value: '1.2.0' }, { label: 'Node', value: '26.15.0' }] }), clean);
});

test('the same facts in other words pass', () => {
  assert.deepEqual(requirements('Node (at least 26.15.0), WSL (version 2), coreutils version (9.5).'), clean);
  for (const node of ['Node version 26.15.0', 'node v26.15.0', 'Node >=26.15.0', 'Node: 26.15.0']) assert.deepEqual(requirements(`${node}, WSL 2, coreutils 9.5.`), clean, node);
  assert.deepEqual(build('git clone --depth 1 -b v1.2.0 https://github.com/o/p.git\ncd p\nnpm ci\nnpm run build\nchmod go-w . ~'), clean, 'one command a line');
});

test('a requirement the release does not have blocks, even when its files hold that number', () => {
  blocks(requirements('Node 26.6.11, WSL 2, coreutils 9.5.'), /says "Node 26\.6\.11"; the release needs Node 26\.15\.0/);
  blocks(requirements('Node 26, WSL 2, coreutils 9.5.'), /says "Node 26"/);
  blocks(requirements('Node 26.15.0, WSL 2, coreutils 9.4.'), /says "coreutils 9\.4"/);
  blocks(requirements('Node 26.15.0, WSL 1, coreutils 9.5.'), /says "WSL 1"/);
  blocks(requirements('Node 26.15.0, coreutils 9.5.'), /does not say which WSL/);
  blocks(requirements('Node 26.15.0, WSL 2, coreutils 9.5, git 2.40.'), /says "git 2\.40"/);
  for (const wsl of ['WSL (version 1)', 'WSL version (1)', 'WSL1', 'WSL, version 1', 'WSL at least 1', 'WSL version: 1']) blocks(requirements(`Node 26.15.0, WSL 2, ${wsl}, coreutils 9.5.`), /the release needs WSL 2/);
});

test('a release that states a requirement in new words blocks until SOURCES follows', () => {
  blocks(compare({}, {}, files.replace('Through WSL 2 only', 'Needs WSL 2')), /no longer state the WSL requirement/);
});

test('numbers in the text only warn, and only when the release lacks them', () => {
  const says = (lead) => compare({ lead });
  assert.deepEqual(says('WSL 1 is refused.'), { problems: [], warnings: ['P: the page says "WSL 1"; the release needs WSL 2'] });
  assert.deepEqual(says('Tested with git 2.40.'), { problems: [], warnings: ['P: the page says "git 2.40", which is not in the release\'s files'] });
  assert.deepEqual(says('Not with coreutils before 9.5.'), clean);
});

test('a name set as code must be in the release whole', () => {
  for (const name of ['manifest.js', 'manifest', 'json', 'codex']) blocks(compare({ lead: `Copy \`${name}\`.` }), new RegExp(`says "${name}"`));
  const join = page({ lead: 'Run `sudo join <user>`.' });
  blocks(comparePage(join, 'v1.2.0', files, rules), /says "sudo join <user>"/);
  assert.deepEqual(comparePage(join, 'v1.2.0', files, { ...rules, own: [...rules.own, 'sudo join <user>'] }), clean, 'unless the page adds it on purpose');
});

const get = 'git clone --branch v1.2.0 https://github.com/o/p.git\ncd p\nnpm ci';
test('commands are compared whole and by step', () => {
  blocks(compare({}, { 'Run it': { code: 'node cli.js diff' } }), /step "Run it" must hold exactly these commands: node cli\.js serve$/);
  blocks(build(`${get} && npm run build\nchmod go-w .`), /says "chmod go-w \."/, /"Build it" must hold exactly/);
  blocks(build(`${get} && make all\nchmod go-w . ~`), /says "make all"/, /"Build it" must hold exactly/);
  blocks(build(`${get} && npm run build\nchmod go-w . ~\nnode cli.js serve`), /"Build it" must hold exactly/);
  blocks(compare({}, { 'Run it': { code: 'node cli.js serve\nnode cli.js serve' } }), /"Run it" must hold exactly/);
  blocks(compare({}, { More: { code: 'node cli.js serve' } }), /step "More" has commands that SOURCES does not list/);
});

test('commands and steps keep their order, and a step says its settings', () => {
  const strict = { ...rules, steps: { 'Build it': ['git clone', 'cd p', 'npm ci', 'npm run build'], 'Run it': ['node cli.js serve'] }, says: { 'Run it': ['`mode: 1`'] } };
  const run = { code: 'node cli.js serve', text: 'Set `mode: 1`.' };
  const at = (code, over) => comparePage(page({}, { 'Build it': { code }, 'Run it': { ...run, ...over } }), 'v1.2.0', `${files}\n\`mode: 1\` \`mode: 2\``, strict);
  const clone = 'git clone --depth 1 --branch v1.2.0 https://github.com/o/p.git';
  assert.deepEqual(at(`${clone}\ncd p\nnpm ci && npm run build`), clean);
  blocks(at(`${clone}\ncd p\nnpm run build && npm ci`), /"Build it" must hold exactly/);
  blocks(at(`cd p\n${clone}\nnpm ci && npm run build`), /must hold exactly/);
  blocks(at(`${clone}\nnpm ci && npm run build`), /must hold exactly/);
  blocks(at(`${clone.replace('1', '0')}\ncd p\nnpm ci && npm run build`), /clone with --branch/, /must hold exactly/);
  blocks(at(`${clone}\ncd p\nnpm ci && npm run build`, { text: 'Set `mode: 2`.' }), /"Run it" does not say `mode: 1`/, /says "mode: 2"; the step "Run it" needs mode: 1/);
  for (const text of ['Replace `mode: 1` with `mode: 2`.', 'Not `mode: 1` but `mode` 2.']) blocks(at(`${clone}\ncd p\nnpm ci && npm run build`, { text }), /needs mode: 1/);
  assert.deepEqual(at(`${clone}\ncd p\nnpm ci && npm run build`, { text: 'Set `mode: 1`. The `mode` is for the group.', note: '`mode: 1`' }), clean);
  const swapped = page({}, { 'Build it': { code: `${clone}\ncd p\nnpm ci && npm run build` }, 'Run it': run });
  swapped.install.steps.reverse();
  blocks(comparePage(swapped, 'v1.2.0', `${files}\n\`mode: 1\``, strict), /the steps must come in this order: Build it, Run it/);
});

test('clones and links name the tag of the release', () => {
  const code = (clone) => build(`${clone}\ncd p\nnpm ci\nnpm run build\nchmod go-w . ~`);
  for (const clone of ['git clone https://github.com/o/p.git', 'git clone --branch main https://github.com/o/p.git', 'git clone --branch v1.2.01 https://github.com/o/p.git', 'git clone -b v1.2.0 -b main https://github.com/o/p.git']) blocks(code(clone), /clone with --branch v1\.2\.0/, /must hold exactly/);
  for (const link of ['blob/main/README.md', 'tree/v1.1.0', '#readme']) blocks(compare({}, { More: { text: `[x](https://github.com/o/p${link[0] === '#' ? '' : '/'}${link})` } }), /does not point at v1\.2\.0/);
  assert.deepEqual(compare({}, { More: { text: '[x](https://github.com/o/p/issues) and [y](https://github.com/o/p2/blob/main/x)' } }), clean);
});

const [TAG, COMMIT, OTHER] = ['1', '2', '3'].map((n) => n.repeat(40));
const refs = `003e${OTHER} refs/tags/v1.2.0-rc.1\n003e${TAG} refs/tags/v1.2.0\n0041${COMMIT} refs/tags/v1.2.0^{}\n003e${OTHER} refs/tags/light\n0000`;

test('tagCommit reads the commit behind an annotated tag, and a light tag itself', () => {
  assert.equal(tagCommit(refs, 'v1.2.0'), COMMIT);
  assert.equal(tagCommit(refs, 'light'), OTHER);
  assert.equal(tagCommit(refs, 'v1.2'), null);
});

test('changelogProblem refuses a copy from another commit, repository or tag', () => {
  const p = { name: 'T', repo: 'https://github.com/o/t', changelog: 'https://github.com/o/t/blob/main/docs/C.md' };
  const copy = `---\nversion: 1.2.0\ncommit: ${COMMIT}\nsource: https://github.com/o/t/blob/v1.2.0/docs/C.md\nolder: false\n---\n`;
  assert.equal(changelogProblem(p, copy, 'v1.2.0', COMMIT), null);
  assert.match(changelogProblem(p, copy, 'v1.2.0', OTHER), /copied from .* at 2+; v1\.2\.0 is 3+/);
  assert.match(changelogProblem(p, copy, 'v1.2.0', null), /not a tag/);
  assert.match(changelogProblem(p, copy.replace('/o/t/', '/x/t/'), 'v1.2.0', COMMIT), /x\/t/);
  assert.match(changelogProblem(p, copy, 'v1.3.0', COMMIT), /v1\.3\.0 is/);
});
