# ADR-016 — License

**Status:** accepted (2026-12-20, owner: W11 A)

## Decision

- Site code: MIT, like Agent Panel, Vault MCP and Agent Buddy (`LICENSE`).
- Site text, the Gummy names, logos, wordmark, icons, brand color values and product screenshots: all rights reserved (`NOTICE`).
- Fonts (Fraunces, Geist, Geist Mono): SIL OFL 1.1; Pagefind: MIT; both listed with their texts in `THIRD_PARTY_NOTICES.md`.
- Imported product docs (full scope, ADR-005) keep their product's license, named on the page that shows them.

## Why

Others can reuse the build and checks; nobody can republish the site or brand as their own. Matches the products already public.

## Options rejected

- **Site text under CC BY 4.0:** allows republishing the copy, which adds nothing for visitors.
- **Everything MIT except marks:** same, for copy and screenshots.

## Review

When the full scope imports product docs, or if someone asks to reuse the copy.
