# ADR-013 — Contact

**Status:** accepted (2026-12-19)

## Decision

Two channels (owner, 2026-12-19):

- **Questions and bugs:** each product page has a link to that product's GitHub issues, on public repos only. A product with a private repo shows the email alias instead.
- **Email:** `hello@gummy.page`, an alias forwarded by Cloudflare Email Routing to the owner's own address. The owner's own address never appears in the repo or on the site.

Rules:

- **Encoding:** the alias appears on `/about/` and in the footer, encoded as HTML character entities in both the `mailto:` link and its text. No JavaScript is used (ADR-008, ADR-009). This stops naive scrapers only; the alias is meant to be public.
- **Rules in Cloudflare:** `hello`, `security` and `postmaster` each forward to the verified destination (live 2026-12-22). The catch-all is set to Drop, so mail to other local parts is discarded.
- **Owner setup:** the owner sets up the routing in his Cloudflare account; no agent does. Inbound Email Routing is free and unlimited on the Workers Free plan (Cloudflare Email Service pricing).

## Options considered

- **GitHub issues and an email alias (chosen).**
- **GitHub issues only:** leaves no channel for private repos or non-developers.
- **A contact form:** needs a server endpoint and spam handling, which conflicts with static output.

## Review

Revisit if spam to the alias becomes a burden. Options then: an obfuscation that needs JavaScript, a CAPTCHA'd form, or dropping the alias.
