import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { contentType, headersFor, mapPath, parseHeaders } from './check-a11y.mjs';

// dist/ on a free loopback port with the headers of dist/_headers and Brotli, for the browser and Lighthouse
// checks. Test use only; production is Cloudflare (ADR-002).
export async function serve(dist) {
  const rules = parseHeaders(await readFile(join(dist, '_headers'), 'utf8'));
  // Read and compress up front, so no measured visit waits for it.
  const cache = new Map();
  for (const e of await readdir(dist, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const file = join(e.parentPath, e.name);
    const rel = relative(dist, file).split('\\').join('/');
    const body = await readFile(file);
    const text = /^text\/|json|xml|svg|wasm/.test(contentType(rel));
    cache.set(rel, { body, br: text ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) : null });
  }
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const rel = mapPath(pathname);
    const hit = cache.get(rel);
    if (!hit) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      return res.end('not found');
    }
    const zip = hit.br && /\bbr\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, {
      ...headersFor(rules, pathname),
      'content-type': contentType(rel),
      ...(zip ? { 'content-encoding': 'br', vary: 'accept-encoding' } : {}),
    });
    res.end(zip ? hit.br : hit.body);
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
