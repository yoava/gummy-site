# Backlog

Highest first.

1. Finish the launch pages (ADR-011). Done when every page matches the approved mockups in light and dark (pages are built; no visual comparison has been made) and the manual accessibility pass ADR-014 names is done: keyboard path through every page, 200% zoom, a screen reader read of home and one install page. The axe-core check (WCAG 2.2 AA) runs in CI.
2. Deploy pipeline: workflows, `wrangler.jsonc` and the CSP in `_headers` are in place (ADR-002, ADR-015). Remaining: first PR Preview after the owner creates the Cloudflare API token and account ID and sets them as repository secrets (W3/W6), then check that the Preview URL serves the CSP (preview URLs are on workers.dev; `workers_dev: false` plus `preview_urls: true` should keep production off it); first production deploy by `workflow_dispatch` after the owner's yes (W7), then add the `push` to `main` trigger in `deploy.yml`.
3. Launch (ADR-004, amended 2026-12-20): the pre-public checks, then the repo goes public (W8) before the first deploy, so Actions runs. Right after the switch: branch protection on `main`, move the two Cloudflare secrets into an environment limited to `main`, re-check Actions logs and PR text. After the first deploy (W7) and DNS: delete old Previews, verify the Cloudflare Web Analytics beacon loads under the CSP on the live site (auto-injection on the proxied custom domain, or the manual snippet, ADR-008), record the deployed commit.
4. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
5. After launch: `hello@gummy.page` via Cloudflare Email Routing (ADR-013), catch-all Drop. Until then the site's contact is GitHub issues. Needs Yoav (Cloudflare login, DNS records).
6. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
