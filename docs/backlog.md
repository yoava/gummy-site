# Backlog

Highest first.

1. Enforce Conventional Commits in CI (commit-msg check). Done when a PR with a non-conforming commit message fails CI.
2. Build the launch pages in the picked layout (ADR-011). Done when every page matches the approved mockups in light and dark, all links resolve (a link check in CI, ADR-007), an accessibility check (WCAG 2.2 AA) passes, and a first visitor can get from home to a product's install steps. Remove `src/pages/docs-sample.astro` and `src/content/docs/sample.md` (the ADR-007 kill-rule proof) in the same change.
3. Deploy pipeline: push to `main` deploys, and each PR gets a Worker Preview (ADR-002). Serve a Content-Security-Policy from `_headers` that allows only self and `static.cloudflareinsights.com` scripts. Done when a test PR gets a preview URL with that header. The first deploy needs Yoav's yes.
4. Launch: ADR-004's nine checks, DNS for gummy.page, then the repo goes public. Each step needs Yoav's yes.
5. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
6. After launch: `hello@gummy.page` via Cloudflare Email Routing (ADR-013), catch-all Drop. Until then the site's contact is GitHub issues. Needs Yoav (Cloudflare login, DNS records).
7. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
