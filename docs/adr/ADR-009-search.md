# ADR-009 — Search

**Status:** accepted (2026-12-19)

## Decision

Pagefind from launch. It runs after the build over the static HTML and writes its index and search UI into the output folder (`npx pagefind --site <out>`). The browser searches that static index, so no server is needed. This is the only client JavaScript the site ships (ADR-006).

- Owner's pick over the recommendation to wait. Search is in place before docs pages arrive, and adding pages later needs no new setup.
- The Pagefind version is pinned in `package.json`. CI runs the index step on Windows, macOS and Linux.

## Options considered

- **Pagefind now (chosen).**
- **No search until docs pages exist:** about 13 pages at launch; the owner preferred search from the start.
- **Hosted search (Algolia and the like):** needs an account, keys and a third-party request on every search.

## Review

Revisit if the index grows past what one Pagefind bundle loads quickly, or if the site needs search across product repos.
