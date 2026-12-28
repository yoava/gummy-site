# Backlog

Highest first.

1. Public-site standards (ADR-017): once the W3C validator is back, run it on the home and Vault MCP pages, in a person's browser. It has been offline since a [break-in on 19 and 20 December](https://status.w3.org/incidents/rldclvrkyfxb), with no return date.
2. Deploy pipeline (ADR-002), in this order, since secrets stored before the rules are usable from any branch:
   1. Create the `production` environment with its rules: owner as required reviewer, self-review allowed, administrators cannot bypass, and a custom branch policy that lists only `main`.
   2. Read the rules back with `gh api repos/yoava/gummy-site/environments/production`, and check that the repository has no `CLOUDFLARE_*` secrets of its own.
   3. The owner stores the two Cloudflare secrets in the environment.
   4. First run of `deploy.yml`. If only `verify` fails, re-run that job alone: it needs no approval. Until it has passed, the owner deploys with `wrangler deploy` from a clean clone. Then change the Deploys rule in `AGENTS.md`: the workflow has no fast path.
3. After launch: the full scope (ADR-011). Docs and use pages come through reviewed sync PRs (ADR-005) once a product has `docs/user/`.
4. After launch: self-hosted Umami for events (ADR-008's planned follow-up). Done when install clicks, copied commands, outbound GitHub links and UTM tags show in its dashboard, behind Cloudflare Access.
5. When svgo asks for `css-select` 7 or later: drop the three `overrides` in `package.json`.
6. When `astro check` accepts TypeScript 7, or Astro's docs recommend `@astrojs/ts-content-mapper`: move to TypeScript 7 and drop its `ignore` in `.github/dependabot.yml`.
