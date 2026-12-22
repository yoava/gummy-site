# Backlog

Highest first.

1. Public-site standards (ADR-017): deploy the current build, then run the W3C validator and a structured-data test, which need a person's browser, and the manual pass ADR-014 names: keyboard, 200% and 400% zoom, a screen reader read of home and one install page, a real phone. Then update `/accessibility/` with what was checked.
2. After public (ADR-004 check 7): branch protection on `main`, the two Cloudflare secrets in an environment limited to `main`, approval for outside contributors' runs, Actions limited to what the workflows use.
3. Deploy pipeline (ADR-002, ADR-015): the first PR Preview (needs the account's workers.dev subdomain and the two secrets), check that its URL serves the CSP, then add the `push` to `main` trigger in `deploy.yml`. Until then the owner deploys with `wrangler deploy` from a clean clone.
4. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
5. After launch: `hello@gummy.page` via Cloudflare Email Routing (ADR-013), catch-all Drop. Until then the site's contact is GitHub issues. Needs Yoav (Cloudflare login, DNS records).
6. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
7. After public: screenshot comparison in CI, with baselines from the CI image. `check:browsers --shots` already takes the pictures.
