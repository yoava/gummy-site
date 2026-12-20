import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// WCAG minimums by use. "large-text" is text at 24px, or 18.66px bold, and up.
export const MINIMUM = { text: 4.5, 'large-text': 3, ui: 3 };

const root = fileURLToPath(new URL('..', import.meta.url));
export const PATHS = {
  tokens: resolve(root, 'src/styles/tokens.css'),
  pairs: resolve(root, 'src/styles/pairs.json'),
  colors: resolve(root, 'src/brand/colors.json'),
  csv: resolve(root, 'src/brand/contrast.csv'),
};

const HEX = /^#[0-9a-f]{6}$/i;

function channel(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function declarations(block) {
  const map = new Map();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) map.set(m[1], m[2].trim());
  return map;
}

// tokens.css has `:root {}` blocks and one `@media (prefers-color-scheme: dark) { :root {} }`.
export function parseTokens(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const media = /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*)\}\s*$/.exec(text);
  const base = media ? text.slice(0, media.index) : text;
  const light = declarations(base);
  const dark = new Map(light);
  if (media) for (const [k, v] of declarations(media[1])) dark.set(k, v);
  return { light, dark };
}

export function resolveToken(name, map, seen = []) {
  const value = map.get(name);
  if (value === undefined) throw new Error(`token ${name} is not defined`);
  if (HEX.test(value)) return value.toUpperCase();
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  if (!ref) throw new Error(`token ${name} has value "${value}", expected a hex color or var()`);
  if (seen.includes(ref[1])) throw new Error(`token ${name} refers to itself`);
  return resolveToken(ref[1], map, [...seen, name]);
}

export function parseCsv(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const cols = head.split(',');
  return rows.map((r) => {
    const cells = r.split(',');
    const row = Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
    return {
      ...row,
      foreground_hex: row.foreground_hex.toUpperCase(),
      background_hex: row.background_hex.toUpperCase(),
      ratio: Number(row.ratio),
      minimum: Number(row.minimum),
    };
  });
}

// Kit names -> hex, flattened to the --gummy-* names tokens.css uses.
export function kitColors(colors) {
  const out = new Map();
  for (const [k, v] of Object.entries(colors)) {
    if (typeof v === 'string') out.set(`--gummy-${k}`, v.toUpperCase());
  }
  for (const [k, v] of Object.entries(colors.dark)) out.set(`--gummy-dark-${k}`, v.toUpperCase());
  for (const [slug, p] of Object.entries(colors.products)) {
    for (const [k, v] of Object.entries(p)) {
      if (/^#/.test(v)) out.set(`--gummy-${slug}-${k}`, v.toUpperCase());
    }
  }
  return out;
}

export function checkTokensMatchKit(tokens, kit) {
  const failures = [];
  for (const [name, hex] of kit) {
    const got = tokens.light.get(name);
    if (got === undefined) failures.push(`${name} missing from tokens.css`);
    else if (got.toUpperCase() !== hex) failures.push(`${name} is ${got}, kit has ${hex}`);
  }
  for (const [name, value] of tokens.light) {
    if (name.startsWith('--gummy-') && !kit.has(name)) failures.push(`${name} is not a kit color (${value})`);
  }
  return failures;
}

export function checkPairs({ tokens, pairs, csv }) {
  const failures = [];
  for (const pair of pairs) {
    const label = pair.id;
    const need = MINIMUM[pair.use];
    if (need === undefined) {
      failures.push(`${label}: unknown use "${pair.use}"`);
      continue;
    }
    let fg, bg;
    try {
      const map = tokens[pair.mode];
      if (!map) throw new Error(`unknown mode "${pair.mode}"`);
      fg = resolveToken(pair.fg, map);
      bg = resolveToken(pair.bg, map);
    } catch (e) {
      failures.push(`${label}: ${e.message}`);
      continue;
    }
    const mine = ratio(fg, bg);
    const row = csv.find((r) => r.foreground_hex === fg && r.background_hex === bg);
    if (!row) {
      failures.push(`${label}: ${fg} on ${bg} is not in contrast.csv`);
      continue;
    }
    if (Math.abs(mine - row.ratio) > 0.01) {
      failures.push(`${label}: computed ${mine.toFixed(3)} but contrast.csv says ${row.ratio}`);
    } else if (row.ratio < need || mine < need) {
      failures.push(`${label}: ${mine.toFixed(2)}:1 is below ${need}:1 for ${pair.use}`);
    }
  }
  return failures;
}

export async function loadAll(paths = PATHS) {
  const [css, pairs, colors, csv] = await Promise.all(
    [paths.tokens, paths.pairs, paths.colors, paths.csv].map((p) => readFile(p, 'utf8')),
  );
  return {
    tokens: parseTokens(css),
    pairs: JSON.parse(pairs),
    kit: kitColors(JSON.parse(colors)),
    csv: parseCsv(csv),
  };
}

if (import.meta.main) {
  const { tokens, pairs, kit, csv } = await loadAll();
  const failures = [...checkTokensMatchKit(tokens, kit), ...checkPairs({ tokens, pairs, csv })];
  for (const f of failures) console.error(`check-contrast: ${f}`);
  if (failures.length) process.exit(1);
  console.log(`check-contrast: ${pairs.length} pairs in contrast.csv at AA or better, ${kit.size} kit colors match`);
}
