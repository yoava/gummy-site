import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { parse } from 'parse5';
import { SITE_SCRIPT, sriHash } from './sri.mjs';

export const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';

// The site's own script is allowed only at the output root, and only from a tag whose
// integrity is exactly the SHA-384 of the built file.
export { SITE_SCRIPT, sriHash };

// What /site.js may never do (ADR-009): reach the network, write HTML or run strings as code.
// Matched on the built file with comments left in, so a comment must not name these either.
const SITE_SCRIPT_BANNED_RE =
  /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection|importScripts|Worker|SharedWorker|eval|Function|innerHTML|outerHTML|insertAdjacentHTML|createContextualFragment|DOMParser|write|writeln|cookie|open|postMessage|setAttributeNS|createElement|appendChild|append|prepend|replaceWith|insertBefore|src|href|action|location)\b|\bimport\s*\(/;

export function findSiteScriptViolations(text) {
  const m = SITE_SCRIPT_BANNED_RE.exec(text);
  return m ? [`site.js uses "${m[0]}"`] : [];
}

const HTML_NS = 'http://www.w3.org/1999/xhtml';

// JavaScript files Pagefind 1.6.0 emits in dist/pagefind/ (a page may load these).
export const PAGEFIND_SCRIPTS = new Set([
  'pagefind.js',
  'pagefind-ui.js',
  'pagefind-modular-ui.js',
  'pagefind-component-ui.js',
  'pagefind-highlight.js',
  'pagefind-worker.js',
]);

const FORBIDDEN_TAGS = new Set(['iframe', 'frame', 'object', 'embed', 'noscript', 'base', 'portal', 'fencedframe']);
// HTML event-handler attributes are `on` + letters (onclick, onerror, onload).
// Names with other characters (data-onclick, on-click, on1) are not handlers.
// A bare `online` matches the pattern and is flagged: no pattern can tell it from a handler.
const HANDLER_RE = /^on[a-z]+$/;
const JS_FILE_RE = /\.(?:js|mjs|cjs)$/i;
// Extensions the site never emits; browsers treat them as XSLT or server-parsed markup.
const BANNED_FILE_RE = /\.(?:xslt?|xhtml|xht|shtml|shtm|mht|mhtml)$/i;
const XML_FILE_RE = /\.(?:svg|xml)$/i;
const XML_DECL_RE = /^<\?xml +(?:(?:version|encoding|standalone) *= *(?:"[^"]*"|'[^']*') *)+\?>/;
const MARKUP_FILE_RE = /\.(html?|xhtml|svg|xml|xsl)$/i;

function isPagefindScript(src) {
  const m = /^\/pagefind\/([^/?#\\%]+)$/.exec(src);
  return m !== null && !m[1].includes('..') && PAGEFIND_SCRIPTS.has(m[1]);
}

// Browsers drop tabs, newlines and control characters inside a URL scheme.
// Any attribute may carry one (SVG animate values, meta refresh content).
function hasJsUrl(value) {
  return value.replace(/[\s\0-\x1f\x7f]/g, '').toLowerCase().includes('javascript:');
}

// import.meta.main exists from Node 24.2; without it the CLI would silently do nothing.
export function runtimeSupported(meta) {
  return meta.main !== undefined;
}

function attrName(a) {
  return a.prefix ? `${a.prefix}:${a.name}` : a.name;
}

function describe(node, detail) {
  return `<${node.nodeName}> ${detail}`.replace(/\s+/g, ' ').slice(0, 120);
}

function checkScript(node, found, siteIntegrity) {
  const attr = (n) => node.attrs.find((a) => a.name === n)?.value;
  const src = attr('src');
  const type = attr('type')?.trim().toLowerCase();
  const body = node.childNodes.map((c) => c.value ?? '').join('');
  if (node.namespaceURI !== HTML_NS) {
    found.push(describe(node, 'outside HTML (SVG or MathML script)'));
  } else if (node.attrs.some((a) => a.name === 'href')) {
    found.push(describe(node, 'has an href'));
  } else if (src === SITE_SCRIPT) {
    const extra = node.attrs.map((a) => attrName(a)).filter((n) => n !== 'src' && n !== 'integrity');
    if (!siteIntegrity || attr('integrity') !== siteIntegrity) {
      found.push(describe(node, `src="${src}" without the built file's integrity`));
    } else if (extra.length) found.push(describe(node, `src="${src}" with ${extra.join(', ')}`));
    else if (body.trim()) found.push(describe(node, 'has both src and inline code'));
  } else if (src !== undefined) {
    if (src !== BEACON && !isPagefindScript(src)) found.push(describe(node, `src="${src}"`));
    else if (body.trim()) found.push(describe(node, 'has both src and inline code'));
  } else if (type !== 'application/ld+json') {
    found.push(describe(node, `inline script: ${body.trim()}`));
  }
}

export function findViolations(html, { siteIntegrity } = {}) {
  const found = [];
  const stack = [parse(html, { scriptingEnabled: false })];
  while (stack.length) {
    const node = stack.pop();
    if (node.attrs) {
      for (const a of node.attrs) {
        const name = attrName(a);
        if (HANDLER_RE.test(name)) found.push(describe(node, `${name}="${a.value}"`));
        if (hasJsUrl(a.value)) found.push(describe(node, `${name}="${a.value}"`));
      }
    }
    if (node.nodeName === 'script') checkScript(node, found, siteIntegrity);
    else if (FORBIDDEN_TAGS.has(node.nodeName)) found.push(describe(node, 'is forbidden'));
    if (node.content) stack.push(node.content);
    if (node.childNodes) stack.push(...node.childNodes);
  }
  return found;
}

// parse5 reads XML as HTML, so XML-only vectors need a raw-text check.
export function findXmlViolations(text) {
  const found = [];
  if (/<!DOCTYPE/i.test(text)) found.push('<!DOCTYPE> in XML file');
  if (/<!ENTITY/i.test(text)) found.push('<!ENTITY> in XML file');
  const rest = text.replace(/^\uFEFF/, '').replace(XML_DECL_RE, '');
  const pi = /<\?[^\s?>]*/.exec(rest);
  if (pi) found.push(`processing instruction ${pi[0]} in XML file`);
  return found;
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) yield { path: p, symlink: true };
    else if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield { path: p };
  }
}

function decode(buf) {
  if (buf.length >= 2 && ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff))) {
    return { error: 'UTF-16 byte order mark' };
  }
  if (buf.includes(0)) return { error: 'NUL byte' };
  return { text: buf.toString('utf8') };
}

export async function checkDir(dir) {
  const root = resolve(dir);
  const failures = [];
  let files = 0;
  let siteIntegrity;
  try {
    siteIntegrity = sriHash(await readFile(join(root, SITE_SCRIPT.slice(1))));
  } catch {
    siteIntegrity = undefined;
  }
  for await (const { path: file, symlink } of walk(root)) {
    const rel = relative(root, file).split(sep).join('/');
    if (symlink) {
      failures.push({ file: rel, snippet: 'symlink in output' });
    } else if (BANNED_FILE_RE.test(file)) {
      failures.push({ file: rel, snippet: 'forbidden file type' });
    } else if (MARKUP_FILE_RE.test(file)) {
      files++;
      const { text, error } = decode(await readFile(file));
      if (error) failures.push({ file: rel, snippet: error });
      else {
        const all = XML_FILE_RE.test(file) ? [...findXmlViolations(text), ...findViolations(text, { siteIntegrity })] : findViolations(text, { siteIntegrity });
        for (const s of all) failures.push({ file: rel, snippet: s });
      }
    } else if (JS_FILE_RE.test(file)) {
      const m = /^pagefind\/([^/]+)$/.exec(rel);
      if (rel === SITE_SCRIPT.slice(1)) {
        for (const s of findSiteScriptViolations(await readFile(file, 'utf8'))) failures.push({ file: rel, snippet: s });
      } else if (!m || !PAGEFIND_SCRIPTS.has(m[1])) {
        failures.push({ file: rel, snippet: 'JavaScript file outside the allowlist' });
      }
    }
  }
  return { files, failures };
}

if (!runtimeSupported(import.meta)) {
  console.error('check-no-js: needs Node >=24.2 (import.meta.main is undefined)');
  process.exit(1);
}

if (import.meta.main) {
  const expectFail = process.argv.includes('--expect-fail');
  const dir = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'dist');
  const { files, failures } = await checkDir(dir);
  if (files === 0) {
    console.error('check-no-js: no HTML files found; build first');
    process.exit(1);
  }
  for (const f of failures) console.error(`${f.file}: ${f.snippet}`);
  if (expectFail) {
    if (!failures.length) {
      console.error(`check-no-js: ${dir} should have failed but passed`);
      process.exit(1);
    }
    console.log(`check-no-js: planted fixture rejected (${failures.length} violation(s))`);
  } else {
    if (failures.length) process.exit(1);
    console.log(`check-no-js: ${files} HTML file(s) clean`);
  }
}
