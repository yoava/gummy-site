# ADR-004 — Repository visibility

**Status:** accepted (2026-12-17)

## Context

The site's source lives in `github.com/yoava/gummy-site`. The site itself is public whatever the repo's visibility; three of the five products are private repos, and the brand repo is private.

## Options considered

### Private until launch, then public after checks (chosen)

- Drafts about private products stay hidden until launch scope (ADR on launch scope) allows them.
- Keeps both options: private to public is one switch; public to private does not recall forks and caches.
- Costs: Actions limited to 2,000 free minutes/month until launch; no outside doc fixes before launch.

### Public from the start

- Unlimited Actions minutes, doc fixes by pull request, matches the public products.
- Every draft and commit is public from its first push; a mistake needs a history rewrite and may survive in forks.

### Private forever

- Hides the source with no benefit once the content is public; GitHub Pages fallback needs GitHub Pro.

## Decision

Private until launch; public after every check below passes.

- Beats public from the start: going public later stays possible; going private later does not undo exposure.
- Beats private forever: after launch the source holds nothing the site does not show, and public allows doc fixes.

Checks before switching to public, each recorded with its result in the launch task:

1. History: a secret scanner (for example gitleaks) over all commits finds nothing.
2. Personal data: no personal paths, hostnames, emails or vault content in any file or commit message, harness files included.
3. Brand: only shipped assets from gummy-brand (SVGs, PNGs, color values); fonts Geist and Geist Mono with their OFL, each with its source commit noted; no guide PDF, `source/` or scripts.
4. Products: every page about a private product is within launch scope and approved by the owner.
5. Licenses: which terms cover site code, prose, logos, screenshots, imported docs and fonts is stated; third-party notices (Geist and Geist Mono, SIL OFL 1.1) present.
6. Trademarks: vendor names only as "works with" text, marked unofficial (gummy-brand naming rules).
7. Repo settings: secrets only in GitHub and Cloudflare, Actions limited to the deploy workflow's needs; branch protection on `main` set and verified after the switch (GitHub Free offers none on private repos).
8. GitHub data: every branch and tag, commit author emails, Actions logs, artifacts and caches, PR and issue text, release assets and wiki reviewed; GitHub makes Actions history public with the repo. Any credential found is revoked first, then removed.
9. Site output: the approved commit and build recorded; search index, screenshots and source maps reviewed; old Previews deleted.

## Amendment (2026-12-20)

The repo may go public before the first deploy (W7): GitHub Actions minutes on the private repo are blocked by billing and free on a public one, and no check below needs a live site. Check 9's "old Previews deleted" and the beacon check (backlog) run after the first deploy; check 7's branch protection is set right after the switch.

## Consequences

- Until launch, only the owner sees the source; PR preview URLs are still public addresses.
- A failed check blocks the switch until fixed; a history finding needs a rewrite before going public, or a fresh public repo from an approved snapshot (losing history and PR record).
