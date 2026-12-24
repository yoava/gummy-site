# ADR-017 — Public-site standards

**Status:** accepted (owner, 2026-12-22), Light tier (two-way door)

## Decision

- **Crawlers:** search, AI answers and AI training are all allowed (owner). `robots.txt` blocks nothing and names the sitemap. `/llms.txt` lists every page with its tool's status.
- **Metadata:** each page has a unique title and description, a canonical link, Open Graph and Twitter tags with a 1200x630 image, and JSON-LD. Tools are `SoftwareSourceCode`, not `SoftwareApplication`: Google's result for that needs ratings, and we have none. A private repository is never named. `/search/` and the 404 page are `noindex`.
- **Pages:** `/privacy/` and `/accessibility/` say what is true today, including what is not checked yet.
- **Bars:** Lighthouse performance 95 (median of three runs) and the other categories 100 (every run), mobile and desktop. Largest paint 2.5 s, layout shift 0.1, blocking time 200 ms, slowest interaction 200 ms, on a slowed CPU and network. First visit: fonts 125 KB, CSS 15 KB, own scripts 5 KB, HTML 15 KB. A budget rises only in a commit that says why.
- **Checks:** `check:site` and `check:html` run in `npm run ci`; `check:browsers` runs in CI on Linux and before a deploy; Lighthouse runs before a deploy and against the live site. `check:site` also compares every JSON-LD type and property with a saved part of the schema.org vocabulary; for a new type, run `node scripts/sync-schema-org.mjs` with every type the site emits.

## Why

- Open crawling suits tools that people find through search and assistants.
- Fonts are most of the page weight; three faces fit in 107 KB, so 125 KB leaves room for one small change.
- Lighthouse has its own lockfile in `tools/lighthouse`, like Wrangler (ADR-015), so CI never installs it.

## Options rejected

- **Blocking AI training crawlers:** the owner wants the reach.
- **`@astrojs/sitemap`:** a dependency for a list the site already has.
- **Lighthouse in CI:** shared runners make its performance score noisy; `check:browsers` holds the same vitals.
- **Critical CSS inlined:** needs `'unsafe-inline'` or hashes (ADR-015) to save one 6 KB request.
- **Nu HTML checker in CI:** needs Java; `html-validate` runs in Node, and the W3C service checks the live pages.

## Review

When a page misses a bar for a reason the site cannot fix, or when a crawler starts ignoring `robots.txt` at a cost.
