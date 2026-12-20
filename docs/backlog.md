# Backlog

Highest first.

1. Finish the launch pages (ADR-011). Done when every page matches the approved mockups in light and dark (pages are built; no visual comparison has been made) and the manual accessibility pass ADR-014 names is done: keyboard path through every page, 200% zoom, a screen reader read of home and one install page. The axe-core check (WCAG 2.2 AA) runs in CI.
2. Deploy pipeline: push to `main` deploys, and each PR gets a Worker Preview (ADR-002). Serve a Content-Security-Policy from `_headers` that allows only self and `static.cloudflareinsights.com` scripts. Done when a test PR gets a preview URL with that header. The first deploy needs Yoav's yes.
3. Launch: ADR-004's nine checks, DNS for gummy.page, then the repo goes public. Each step needs Yoav's yes.
4. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
5. After launch: `hello@gummy.page` via Cloudflare Email Routing (ADR-013), catch-all Drop. Until then the site's contact is GitHub issues. Needs Yoav (Cloudflare login, DNS records).
6. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
