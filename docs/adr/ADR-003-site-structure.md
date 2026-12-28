# ADR-003 — Site structure

**Status:** accepted (2026-12-17); amended 2026-12-19: pages exist only once they have content; amended 2026-12-28 (owner): no `/together/`, since `/why-gummy/` shows how the tools fit

## Context

One site (ADR-001, ADR-002) presents five products and the suite. Each product has its own flavor color (gummy-brand `kit/06-system/colors.json`). Visitors arrive at a product page as often as at the home page.

## Options considered

### One site, a path per product (chosen)

- One build, one deploy, one search index, one navigation.
- Google states no ranking preference between subdomains and subfolders (Search Central crawling FAQ), so the case rests on shared navigation, search and deploy.

### A subdomain per product (`buddy.gummy.page`)

- Each product feels like its own site.
- Per-subdomain DNS and deploy setup; search engines treat subdomains partly as separate sites (inferred); no visitor benefit over paths.

### A site per product on its own domain

- Multiplies domains, renewals and upkeep (brief).

## Decision

One site with a path per product, slug without the `gummy-` prefix.

- Beats subdomains: same visitor experience with one deploy and one search index.
- Beats per-product sites: one domain to renew and maintain.

```
/                 what Gummy is, the five flavors, the promise
/why-gummy/       why these tools, and how they fit together
/<product>/       overview: what, why, why not the alternatives, vision, status
  install/
  use/            usage and use cases
  docs/           manuals
  changelog/
/about/           who makes it, contact, "works with" notices
```

Product slugs: `agent-buddy`, `agent-panel`, `vault-mcp`, `asdlc`, `stack-guru`.

- A product page exists only once it has content; until then, the overview links to the product's repo for docs and releases (owner, 2026-12-19). Launch scope is in ADR-011.
- A product's pages wear its flavor as ADR-006 sets out.
- The product icon heads its pages; the Gummy mark stays in the site header.

## Consequences

- A new product adds one folder and one entry in the home page and navigation.
- A slug, once published, is permanent; a rename needs a redirect in `_redirects`.
