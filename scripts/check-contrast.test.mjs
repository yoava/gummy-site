import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkPairs,
  checkTokensMatchKit,
  loadAll,
  parseTokens,
  ratio,
  resolveToken,
} from './check-contrast.mjs';

const real = await loadAll();

test('WCAG ratio of black on white is 21', () => {
  assert.equal(Math.round(ratio('#000000', '#FFFFFF') * 1000) / 1000, 21);
});

test('computed ratio matches every row of contrast.csv', () => {
  for (const r of real.csv) {
    assert.ok(
      Math.abs(ratio(r.foreground_hex, r.background_hex) - r.ratio) <= 0.01,
      `${r.foreground},${r.background}`,
    );
  }
});

test('tokens.css matches the kit colors', () => {
  assert.deepEqual(checkTokensMatchKit(real.tokens, real.kit), []);
});

test('every pair in pairs.json passes, light and dark', () => {
  assert.deepEqual(checkPairs(real), []);
  assert.ok(real.pairs.some((p) => p.mode === 'light') && real.pairs.some((p) => p.mode === 'dark'));
});

test('dark mode overrides light tokens', () => {
  assert.equal(resolveToken('--page', real.tokens.light), '#FFFFFF');
  assert.equal(resolveToken('--page', real.tokens.dark), '#16111C');
});

test('a pair missing from contrast.csv fails', () => {
  const pairs = [{ id: 'x', mode: 'dark', fg: '--muted', bg: '--agent-panel-fill', use: 'text' }];
  const failures = checkPairs({ ...real, pairs });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /not in contrast\.csv/);
});

test('a pair below its minimum fails', () => {
  const pairs = [{ id: 'x', mode: 'light', fg: '--control', bg: '--page', use: 'text' }];
  const failures = checkPairs({ ...real, pairs });
  assert.match(failures[0], /below 4\.5:1/);
});

test('a wrong csv ratio fails the cross-check', () => {
  const csv = real.csv.map((r) => ({ ...r, ratio: r.ratio + 1 }));
  const pairs = [{ id: 'x', mode: 'light', fg: '--text', bg: '--page', use: 'text' }];
  assert.match(checkPairs({ ...real, csv, pairs })[0], /computed/);
});

test('an undefined token and a non-kit color fail', () => {
  const pairs = [{ id: 'x', mode: 'light', fg: '--nope', bg: '--page', use: 'text' }];
  assert.match(checkPairs({ ...real, pairs })[0], /not defined/);
  const tokens = parseTokens(':root{--gummy-ink:#241932;--gummy-extra:#123456;}');
  assert.ok(checkTokensMatchKit(tokens, real.kit).some((f) => f.includes('--gummy-extra')));
});
