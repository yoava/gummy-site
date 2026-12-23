import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checked, releaseProblem, releaseVersion, versionIn } from './check-releases.mjs';

const product = (status, fact = status) => ({ name: 'P', repo: 'https://github.com/o/p', status, facts: [{ label: 'Version', value: fact }] });

test('releaseVersion reads the tag from the redirect, with or without a v', () => {
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/v0.4.0'), '0.4.0');
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/1.0.2'), '1.0.2');
  assert.equal(releaseVersion('https://github.com/o/p/releases/tag/v1.0.0-rc.1'), '1.0.0-rc.1');
  assert.equal(releaseVersion('https://github.com/o/p/releases'), null);
  assert.equal(releaseVersion(null), null);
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
