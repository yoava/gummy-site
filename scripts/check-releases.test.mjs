import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checked, factProblems, releaseProblem, releaseTag, releaseVersion, versionIn } from './check-releases.mjs';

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

const page = (over = {}) => ({
  ...product('1.2.0'),
  lead: 'Needs Node 26.15.0 and `claude` on PATH. See [the steps](https://example.com/v9.9.9).',
  install: { steps: [{ title: 'Build it', text: 'Then open it.', code: 'git clone https://github.com/o/p.git\ncd p\nchmod go-w . ~' }] },
  ...over,
});
const files = 'Requires Node 26.15.0 and `claude`.\nchmod go-w . ~ ~/.config   # every folder above\n```sh\nmake it\n```\nRun `p serve`.' + ' '.repeat(80) + 'x'.repeat(80) + ' Writes need coreutils 9.5.';

test('a page passes when its versions, names and commands are in the release', () => {
  assert.deepEqual(factProblems(page(), files, ['chmod go-w . ~']), []);
  assert.deepEqual(factProblems(page({ lead: 'Needs Node.js 26.15.0, or node v26.15.0.' }), files, ['chmod go-w . ~']), []);
});

test('a version, name or command the release does not have is a problem', () => {
  const says = (over) => factProblems(page(over), files, ['chmod go-w . ~']).map((m) => m.match(/says "(.*)", which/)[1]);
  assert.deepEqual(says({ lead: 'Needs Node 24.24.0.' }), ['Node 24.24.0']);
  assert.deepEqual(says({ lead: 'Needs Node 9.5.' }), ['Node 9.5'], 'the version of something else');
  for (const v of ['Node 18', 'Node v18.0.0', 'Node 1.2.0']) assert.deepEqual(says({ lead: `Needs ${v}.` }), [v]);
  assert.deepEqual(says({ facts: [{ label: 'Version', value: '1.2.0' }, { label: 'Runs on', value: 'Node 26.15' }] }), ['Node 26.15']);
  assert.deepEqual(says({ lead: 'Run `codex`.' }), ['codex']);
  assert.deepEqual(says({ install: { steps: [{ title: 'Build it', code: 'cd p\nmake all' }] } }), ['make all']);
  assert.deepEqual(says({ install: { steps: [{ title: 'Build it', code: 'chmod go-w .\np serve' }] } }), ['chmod go-w .'], 'part of a command');
  assert.deepEqual(says({ install: { steps: [{ title: 'Build it', text: 'Needs 3.9 or later.' }] } }), ['Needs 3.9']);
});
