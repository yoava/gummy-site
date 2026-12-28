import assert from 'node:assert/strict';
import { test } from 'node:test';
import { absoluteLinks, convert, currentMajor, fileIn } from './sync-changelog.mjs';

const at = { repo: 'https://github.com/o/p', tag: 'v1.2.0', commit: 'abc1234', file: 'docs/CHANGELOG.md' };

test('fileIn reads the path from a GitHub file URL and refuses a releases page', () => {
  assert.equal(fileIn('https://github.com/o/p/blob/main/docs/CHANGELOG.md'), 'docs/CHANGELOG.md');
  assert.throws(() => fileIn('https://github.com/o/p/releases'), /not a file/);
});

test('convert drops the top heading, records the source and points relative links at the tag', () => {
  const out = convert('# Changelog\r\n\r\n## 1.2.0\r\n\r\nSee [a](A.md), [b](../B.md#x), [c](https://c.d/) and [d](#e).\r\n', at);
  assert.equal(
    out,
    '---\nversion: 1.2.0\ncommit: abc1234\nsource: https://github.com/o/p/blob/v1.2.0/docs/CHANGELOG.md\nolder: false\n---\n\n## 1.2.0\n\nSee [a](https://github.com/o/p/blob/v1.2.0/docs/A.md), [b](https://github.com/o/p/blob/v1.2.0/B.md#x), [c](https://c.d/) and [d](#e).\n',
  );
});

test('convert refuses a changelog whose newest entry is not the tag', () => {
  assert.throws(() => convert('# Changelog\n\n## Unreleased\n\n## 1.2.0\n', at), /"Unreleased", not v1\.2\.0/);
  assert.throws(() => convert('# Changelog\n', at), /none/);
});

test('currentMajor keeps the newest major version and says whether older entries were left out', () => {
  assert.deepEqual(currentMajor('Intro\n\n## 1.1.0\n\nb\n\n## 1.0.0\n\na\n\n## 0.9.0\n\nold\n'), { text: 'Intro\n\n## 1.1.0\n\nb\n\n## 1.0.0\n\na\n\n', older: true });
  assert.deepEqual(currentMajor('## 0.2.0\n\nb\n\n## 0.1.0\n'), { text: '## 0.2.0\n\nb\n\n## 0.1.0\n', older: false });
});

test('currentMajor keeps the addresses its links use, wherever they are defined', () => {
  const kept = '## 2.0.0\n\n[Guide][doc] and [2.0.0]\n\n';
  const { text } = currentMajor(`${kept}## 1.0.0\n\n[old]\n\n[2.0.0]: https://e.f/2\n[old]: old.md\n[doc]: guide.md\n[doc]: other.md\n`);
  assert.equal(text, `${kept}[2.0.0]: https://e.f/2\n[doc]: guide.md\n`);
  assert.equal(currentMajor('## 2.0.0\n[a]\n## 1.0.0\n[a]: b.md\n').text, '## 2.0.0\n[a]\n\n[a]: b.md\n');
  assert.match(convert(`${kept}## 1.0.0\n\n[doc]: guide.md\n`, { ...at, tag: 'v2.0.0' }), /\n\[doc\]: https:\/\/github\.com\/o\/p\/blob\/v2\.0\.0\/docs\/guide\.md\n$/);
});

test('a heading inside a code block ends nothing, and one without a version is refused', () => {
  const body = '## 1.1.0\n\n```md\n## Usage\n\n## 0.1.0\n```\n\nafter\n\n## 1.0.0\n\na\n';
  assert.deepEqual(currentMajor(body), { text: body, older: false });
  assert.throws(() => currentMajor('## 1.1.0\n\n## Usage\n\n## 1.0.0\n'), /"Usage" names no version/);
});

test('absoluteLinks changes links, images and definitions, never code', () => {
  const to = (s) => absoluteLinks(s, 'https://e.f/docs/C.md');
  const code = '`[a](A.md)` 🍬\n\n```\n[a](A.md)\n```\n';
  assert.equal(to(code), code);
  assert.equal(to('🍬 [`x` A.md](A.md "A.md") ![A.md](<A.md>) [r]\n\n[r]: ../R.md\n'), '🍬 [`x` A.md](https://e.f/docs/A.md "A.md") ![A.md](<https://e.f/docs/A.md>) [r]\n\n[r]: https://e.f/R.md\n');
  assert.equal(to('[a](https://g.h/) [b](#c) <https://g.h/>'), '[a](https://g.h/) [b](#c) <https://g.h/>');
});

test('absoluteLinks refuses what it cannot place', () => {
  assert.throws(() => absoluteLinks('[a](/docs/A.md)', 'https://e.f/C.md'), /cannot resolve/);
  assert.throws(() => absoluteLinks('![see [a](doc)](doc)', 'https://e.f/C.md'), /cannot place the link doc/);
  assert.throws(() => absoluteLinks('![see [a](doc)](do\\_c)', 'https://e.f/C.md'), /cannot/);
  assert.throws(() => absoluteLinks('<img src="a.png">', 'https://e.f/C.md'), /relative address in HTML/);
});
