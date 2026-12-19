# ADR-012 — Changelog and news

**Status:** accepted (2026-12-19)

## Decision

For now, each product page links to its GitHub releases or `CHANGELOG.md`. The site has no news page.

- Release notes already live in each product repo; copying them by hand would drift.

## Options considered

- **Link (chosen, for now).**
- **A hand-written news page:** the owner does not want to write news by hand.
- **Generated news:** an agent writes news from product releases, on demand or on a schedule. The owner is open to it. It belongs to the repo-maintenance setup being designed separately, and nothing is built for it here.

## Review

Revisit when the repo-maintenance setup defines how generated news is written, reviewed and published.
