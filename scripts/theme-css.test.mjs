import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildThemeCss, PATHS } from './theme-css.mjs';

const SAMPLE = `:root { --page: #fff; --text: var(--ink); /* note: x */ }
@media (prefers-color-scheme: dark) {
  :root { --page: #000; --text: var(--glow); }
}
`;

test('dark block goes under [data-theme="dark"], light values of the same tokens under light', () => {
  const css = buildThemeCss(SAMPLE);
  assert.match(css, /:root\[data-theme="dark"\] \{\n  color-scheme: dark;\n  --page: #000;\n  --text: var\(--glow\);\n\}/);
  assert.match(css, /:root\[data-theme="light"\] \{\n  color-scheme: light;\n  --page: #fff;\n  --text: var\(--ink\);\n\}/);
});

test('fails without a dark block', () => {
  assert.throws(() => buildThemeCss(':root { --page: #fff; }'), /no prefers-color-scheme: dark block/);
});

test('fails when a dark token has no light value', () => {
  const css = ':root { --page: #fff; }\n@media (prefers-color-scheme: dark) { :root { --page: #000; --x: #111; } }';
  assert.throws(() => buildThemeCss(css), /--x is set for dark but has no light value/);
});

test('src/styles/theme.css is up to date with tokens.css', async () => {
  const [tokens, theme] = await Promise.all([readFile(PATHS.tokens, 'utf8'), readFile(PATHS.theme, 'utf8')]);
  assert.equal(theme, buildThemeCss(tokens), 'run `npm run theme-css`');
});
