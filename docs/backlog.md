# Backlog

Highest first.

1. Public-site standards (ADR-017): run the W3C validator and a structured-data test, which need a person's browser.
2. Deploy pipeline (ADR-002), in this order, since secrets stored before the rules are usable from any branch:
   1. Create the `production` environment with its rules: owner as required reviewer, self-review allowed, administrators cannot bypass, and a custom branch policy that lists only `main`.
   2. Read the rules back with `gh api repos/yoava/gummy-site/environments/production`, and check that the repository has no `CLOUDFLARE_*` secrets of its own.
   3. The owner stores the two Cloudflare secrets in the environment.
   4. First run of `deploy.yml`. If only `verify` fails, re-run that job alone: it needs no approval. Until it has passed, the owner deploys with `wrangler deploy` from a clean clone. Then change the Deploys rule in `AGENTS.md`: the workflow has no fast path.
3. After launch: the full scope (ADR-011). Docs, use and changelog pages come through reviewed sync PRs (ADR-005), plus `/together/`.
4. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
5. After public: screenshot comparison in CI, with baselines from the CI image. `check:browsers --shots` already takes the pictures.
6. When svgo asks for `css-select` 7 or later: drop the three `overrides` in `package.json`.
7. When `astro check` accepts TypeScript 7, or `@astrojs/ts-content-mapper` is no longer experimental: move to TypeScript 7 and drop its `ignore` in `.github/dependabot.yml`.
