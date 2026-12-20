# Backlog

Highest first. The open decisions are listed in ADR-003, ADR-005 and ADR-007 to ADR-013.

1. Record Yoav's answers on ADR-003, ADR-005 and ADR-007 to ADR-013. Each ADR states the decision; the ADR-005 rewrite gets its owed review.
2. Add the theme from gummy-brand `main`: tokens, Fraunces, Geist, Geist Mono and icons. Done when every text and background pair is in `contrast.csv`.
3. Enforce Conventional Commits in CI (commit-msg check). Done when a PR with a non-conforming commit message fails CI.
4. Build the launch pages in the picked layout (ADR-011). Done when every page matches the approved mockups in light and dark, all links resolve, an accessibility check (WCAG 2.2 AA) passes, and a first visitor can get from home to a product's install steps. Remove `src/pages/docs-sample.astro` and `src/content/docs/sample.md` (the ADR-007 kill-rule proof) in the same change.
5. Deploy pipeline: push to `main` deploys, and each PR gets a Worker Preview (ADR-002). Done when a test PR gets a preview URL. The first deploy needs Yoav's yes.
6. Launch: ADR-004's nine checks, DNS for gummy.page, then the repo goes public. Each step needs Yoav's yes.
7. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
8. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
