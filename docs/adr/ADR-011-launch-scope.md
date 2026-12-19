# ADR-011 — Launch scope

**Status:** accepted (2026-12-19)

## Decision

Launch the quick scope first. Once it is released and stable, continue to the full scope (owner, 2026-12-19).

Quick:
- **Home,** with Why Gummy standing in for `/together/`.
- **`/about/`.**
- **Each product's overview and install pages,** in light and dark mode.
- **Agent Buddy and ASDLC** are shown as in development; their install pages say there is nothing to install yet.
- **Docs and changelog** link to each product's repo (ADR-003).
- **Search** with Pagefind (ADR-009).

Full adds:
- Each product's use, docs and changelog pages, once the product has that content (ADR-003, ADR-005).
- `/together/`.

Release bar for quick:
- Every page matches the approved mockups in light and dark.
- All links resolve.
- WCAG 2.2 AA passes.
- A first visitor can get from home to a product's install steps.

Nothing from full starts before quick is live and stable (owner's quality-first rule).

## Options considered

- **Quick, then full (chosen).**
- **Full at launch:** docs pages depend on product repos that have no `docs/user/` yet, which would delay launch.

## Review

When quick has been live and stable, start full.
