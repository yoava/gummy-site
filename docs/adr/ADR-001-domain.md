# ADR-001 — Domain

**Status:** accepted (2026-12-17)

## Context

The site needs one address for the whole suite. Bare `gummy` is taken on every common TLD (gummy-brand `BRAND.md`, naming rules). The address should say "Gummy", the brand word, and cost little to keep.

## Options considered

### `gummy.page` (chosen)

- The brand word alone; $10.20/year at Cloudflare, renewal the same.
- Google registry, like `.dev`; the TLD is on the HSTS preload list, so the apex and every public subdomain must serve HTTPS.
- Reads neutral, not descriptive.

### `gummy.tools`

- The brand word, and the extension describes the suite.
- $31.20/year at Cloudflare, $40 at Route 53; may be a premium name (not checked).

### `gummies.dev`

- $8.20 first year, $12.20 renewal at Cloudflare.
- Not the brand word; `gummy.dev` is someone else's; "gummies" search results are edibles and supplements.

### A `.ai` name (`getgummy.ai`, `gummyhq.ai`, ...)

- `gummy.ai` and `gummies.ai` are taken; free names are prefixed.
- $80/year at Cloudflare; $137/year at Route 53 with a two-year minimum and no privacy protection.

### Free subdomain (`gummy-tools.github.io`, `*.pages.dev`)

- $0, but the address belongs to the host; GitHub Pages cannot 301-redirect, so moving later strands links and ranking.

## Decision

`gummy.page`, registered at Cloudflare Registrar (at-cost pricing, same account as DNS, hosting and Email Routing).

- Beats `gummy.tools`: same brand word at a third of the yearly cost. The owner chose price over the descriptive extension.
- Beats `gummies.dev`: the address matches the name on every logo and product.
- Beats `.ai`: 8x the cost and only prefixed names are free.
- Beats a free subdomain: an owned domain lets the host change with a DNS edit.

Evidence (before purchase, 2026-12-17 local time): `gummy.page` had no DNS (Cloudflare DoH, status NXDOMAIN) and no registry record (rdap.org, 404). Prices: Cloudflare from cfdomainpricing.com (third-party tracker, updated 2026-12-15); Route 53 from its price list PDF linked at aws.amazon.com/route53/pricing.

## Consequences

- Registered at Cloudflare 2026-12-16, expires 2028-12-16 (RDAP, UTC dates; the purchase came after the availability check); nameservers on Cloudflare.
- Every site URL, the contact address and product READMEs link under `https://gummy.page/`.
- Renewal ($10.20/year) on auto-renew.
