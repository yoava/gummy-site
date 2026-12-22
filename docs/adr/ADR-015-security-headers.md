# ADR-015 — Security headers and Wrangler install

**Status:** accepted (2026-12-20), Light tier (two-way door)

## Decision

`public/_headers` sets, for `/*`, a Content-Security-Policy that allows only: own scripts, `'wasm-unsafe-eval'` (Pagefind's WebAssembly), `static.cloudflareinsights.com` scripts and `cloudflareinsights.com` connections (ADR-008), own workers (Pagefind's search worker), own styles and fonts, and `data:` images. It also sets HSTS (2 years, includeSubDomains, no `preload`), `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and a Permissions-Policy denying camera, microphone and geolocation. No `'unsafe-inline'` anywhere.

Amended 2026-12-22: also `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy: same-origin` (removed on `/og/*`, so other sites can show share images), Permissions-Policy denying payment and USB, and a one-year immutable cache for the hashed files in `/_astro/`. No `upgrade-insecure-requests`: every resource is same-origin, `.page` is preloaded, and it would break the localhost checks.

- `build.inlineStylesheets: 'never'` in `astro.config.mjs` keeps every stylesheet external, so `style-src 'self'` holds. Pagefind's component UI sets no `style=` attributes through markup.
- `scripts/check-a11y.mjs` uses two browser contexts: axe runs with the CSP bypassed (axe is injected inline), and a second context serves `dist` with the headers of `dist/_headers`, loads every page, runs one Pagefind search, and fails on any CSP violation.
- Wrangler 4.176.0 is installed from `tools/wrangler/package.json` (exact version, private, own committed lockfile) with `npm ci --ignore-scripts --prefix tools/wrangler`, and run as `tools/wrangler/node_modules/.bin/wrangler` in the deploy and preview jobs only. Its lockfile has 136 packages, with install scripts in `esbuild`, `workerd` and `fsevents`, so it stays out of the root `package.json` and the CI path. Dependabot tracks `/tools/wrangler`. Never below 4.135.0 (Previews).
- Deploy and preview each split into a `build` job without secrets and a job that downloads the built `dist` and holds the Cloudflare secrets in the Wrangler step only.
- HSTS has no `preload`: `.page` is already on the browser preload list as a TLD.

## Options rejected

- **`'unsafe-inline'` for styles:** weakens the policy for a site with no inline need.
- **Style hashes:** break on every CSS change.
- **Wrangler as a root devDependency:** adds its 136 packages to every CI run, for jobs that need it twice.
- **`npx --yes wrangler@4.176.0`:** no lockfile, so transitive versions float.

## Review

When Umami is added (ADR-008), when Pagefind changes how it loads, or when Wrangler's preview command leaves beta.
