import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';
import { serve } from '../../scripts/serve-dist.mjs';

// Lighthouse on key pages, mobile and desktop: the median performance of three runs, the worst run of every other
// category, and the lab vitals of the median run (ADR-017). By default it tests
// dist/ on localhost; --origin https://gummy.page tests the live site. Reports go to --out.
// Exit: 0 all bars met, 1 a bar missed.
const { values: o } = parseArgs({ options: { origin: { type: 'string' }, out: { type: 'string' }, runs: { type: 'string', default: '3' } } });
const PAGES = ['/', '/agent-panel/', '/agent-panel/install/', '/agent-panel/changelog/', '/why-gummy/', '/privacy/'];
const VITALS = { 'largest-contentful-paint': 2500, 'total-blocking-time': 200, 'cumulative-layout-shift': 0.1 };
const BARS = { performance: 95, accessibility: 100, 'best-practices': 100, seo: 100 };

const server = o.origin ? null : await serve(fileURLToPath(new URL('../../dist/', import.meta.url)));
const origin = o.origin ?? server.origin;
const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new'], chromePath: process.env.A11Y_CHROME_PATH });
if (o.out) await mkdir(o.out, { recursive: true });
let missed = 0;
try {
  for (const path of PAGES) {
    for (const [form, config] of [['mobile', undefined], ['desktop', desktopConfig]]) {
      const runs = [];
      for (let i = 0; i < Number(o.runs); i++) {
        const load = () => lighthouse(origin + path, { port: chrome.port, logLevel: 'error', output: 'html' }, config);
        let r = await load();
        // Chrome sometimes fails to record a trace (NO_NAVSTART). One retry; a missed bar is never retried.
        if (r.lhr.runtimeError) {
          console.log(`retry ${form} ${path}: ${r.lhr.runtimeError.code}`);
          r = await load();
        }
        if (r.lhr.runtimeError) throw new Error(`${form} ${path}: ${r.lhr.runtimeError.message}`);
        runs.push(r);
      }
      runs.sort((a, b) => a.lhr.categories.performance.score - b.lhr.categories.performance.score);
      const { lhr, report } = runs[Math.floor(runs.length / 2)];
      const score = (r, k) => Math.round((r.lhr.categories[k]?.score ?? NaN) * 100);
      const worst = (k) => runs.reduce((a, b) => (score(b, k) >= score(a, k) ? a : b));
      const scores = Object.fromEntries(Object.keys(lhr.categories).map((k) => [k, k === 'performance' ? score(runs[Math.floor(runs.length / 2)], k) : score(worst(k), k)]));
      const low = Object.entries(BARS).filter(([k, bar]) => !(scores[k] >= bar));
      const n = (id) => Math.round((lhr.audits[id]?.numericValue ?? NaN) * 1000) / 1000;
      console.log(
        `${low.length ? 'MISS' : 'ok  '} ${form.padEnd(7)} ${path.padEnd(24)} ${Object.entries(scores).map(([k, v]) => `${k} ${v}`).join(', ')}; ` +
          `LCP ${n('largest-contentful-paint')} ms, TBT ${n('total-blocking-time')} ms, CLS ${n('cumulative-layout-shift')}`,
      );
      for (const [id, max] of Object.entries(VITALS))
        if (!(lhr.audits[id]?.numericValue <= max)) {
          missed++;
          console.log(`       ${id} is over ${max}`);
        }
      for (const [k] of low) {
        missed++;
        const from = k === 'performance' ? lhr : worst(k).lhr;
        for (const ref of from.categories[k]?.auditRefs ?? []) {
          const a = from.audits[ref.id];
          if (ref.weight > 0 && a.score !== null && a.score < 0.9) console.log(`       ${k}: ${a.id} ${a.displayValue ?? ''}`);
        }
      }
      if (o.out) await writeFile(join(o.out, `${form}${path.replaceAll('/', '_')}.html`), report);
    }
  }
} finally {
  chrome.kill();
  server?.close();
}
process.exitCode = missed ? 1 : 0;
