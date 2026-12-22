# Backlog

Highest first.

1. Public-site standards (ADR-017): run the W3C validator and a structured-data test, which need a person's browser.
2. After public (ADR-004 check 7): the two Cloudflare secrets in an environment limited to `main`, when the deploy pipeline (item 3) gets them.
3. Deploy pipeline (ADR-002, ADR-015): the first PR Preview (needs the account's workers.dev subdomain and the two secrets), check that its URL serves the CSP, then add the `push` to `main` trigger in `deploy.yml`. Until then the owner deploys with `wrangler deploy` from a clean clone.
4. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
5. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
6. After public: screenshot comparison in CI, with baselines from the CI image. `check:browsers --shots` already takes the pictures.
7. When svgo asks for `css-select` 7 or later: drop the three `overrides` in `package.json`.
8. When `astro check` accepts TypeScript 7, or `@astrojs/ts-content-mapper` is no longer experimental: move to TypeScript 7 and drop its `ignore` in `.github/dependabot.yml`.
