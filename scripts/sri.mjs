import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The site's own script (ADR-009, amended 2026-12-22), served from the output root.
export const SITE_SCRIPT = '/site.js';

export function sriHash(buf) {
  return `sha384-${createHash('sha384').update(buf).digest('base64')}`;
}

// The build runs from the repo root; check-no-js compares the tag with the built file.
export function siteScriptIntegrity() {
  return sriHash(readFileSync(resolve('public', SITE_SCRIPT.slice(1))));
}
