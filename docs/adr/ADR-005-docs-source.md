# ADR-005 — Where product docs come from

**Status:** accepted (2026-12-17); amended 2026-12-19: reviewed sync PRs replace the build-time fetch

## Context

Each product repo is the source of truth for its product facts (brief). Today only Gummy Agent Panel has a user manual (its README, `RELEASE_NOTES.md`, `docs/current/COMPARISON.md`); Gummy Vault MCP has a full README; Agent Buddy, ASDLC and Stack Guru hold status, plans and agent-facing docs. Three of the five repos are private. Each product has five pages (ADR-003).

## Options considered

### Split: site writes the pitch, product repos own manuals (chosen)

- Overview, why, alternatives, vision and use cases are written here in the Gummy voice; they change rarely.
- Install, use, docs and changelog come from the product repo, so the manual has one copy.
- Needs a fixed folder in each product repo.

### Site writes everything

- One voice, no coupling to product repos.
- Manuals exist twice and drift.

### Site pulls everything

- No drift.
- READMEs are written for GitHub, not the site; every product repo must keep a site-ready layout for pitch pages too.

## Decision

Split.

- Beats writing everything: Agent Panel's manual alone is about 160 README lines (`gummy-agent-panel/README.md`) that would need a second copy kept in step.
- Beats pulling everything: the pitch pages need one voice across five products, which per-repo READMEs do not have (compare the five READMEs).

Contract with each product repo:

- `docs/user/` holds the user pages: `install.md` (macOS, Linux and Windows sections), `use.md`, and further manual pages for `docs/`; plus the product's changelog file.
- On each product release, the user pages come to the site through a sync PR that records the product version, source commit and the files copied. The PR is reviewed before merge; the build never fetches from product repos, so no read token is needed (owner, 2026-12-19).
- The repo-maintenance job opens those PRs once it exists; until then a sync PR is opened by hand.
- Before a product has `docs/user/`, its install page is written in this repo from the product's README at a named commit (ADR-011 quick scope).
- A changelog page is copied by `node scripts/sync-changelog.mjs SLUG TAG CLONE` from the file the product's `changelog` names, at the release tag. The script refuses a tag that is not the file's newest entry, and the build fails when the page's version and its changelog differ. `check:releases` fails when the copy does not come from the commit the product's published tag stands for. The page holds the current major version and links to the repository for older releases, to stay inside the page-weight budget (ADR-017).
- Pitch pages record the product version their facts were checked against; a check flags a page whose product has a newer release.
- Changes in product repos are made by each product's own session.

## Consequences

- A product release reaches the site only through a reviewed sync PR; nothing changes on the site without a site commit.
- Agent Panel's README is split into `docs/user/` first; Vault MCP next.
- A sync PR that finds no `docs/user/` at the release tag fails and says so, rather than publishing empty pages.

## Options rejected in the 2026-12-19 amendment

- Build-time fetch of the latest release tag: a read token covers whole private repos, and an unreviewed product change would publish on the next build (Codex review, 2026-12-17).
