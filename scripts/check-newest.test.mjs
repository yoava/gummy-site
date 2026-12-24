import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newestProblem } from './check-newest.mjs';

const [a, b] = ['a'.repeat(40), 'b'.repeat(40)];

test('newestProblem passes only the newest commit', () => {
  assert.equal(newestProblem(a, a), null);
  assert.match(newestProblem(a, b), /from aaaaaaa to bbbbbbb/);
});

test('newestProblem refuses a missing or odd answer, even when both sides match', () => {
  for (const [x, y] of [[undefined, undefined], ['', ''], [a, undefined], ['main', 'main']]) assert.match(newestProblem(x, y), /cannot tell/);
});
