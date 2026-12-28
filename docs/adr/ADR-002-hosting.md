# ADR-002 — Hosting and deploy

**Status:** accepted (2026-12-17); amended 2026-12-28 (owner): deploys wait for approval in a `production` environment

## Context

The site is static files (ADR-001: `gummy.page`, registered at Cloudflare). It should cost nothing to serve, take a custom domain, and deploy from the repo.

## Options considered

### Cloudflare Workers, static assets, free plan (chosen)

- Static asset requests are free and unlimited; no storage charge. Free plan: 20,000 files per version, 25 MiB per file.
- Custom domain, DNS, TLS, Email Routing and the registrar in one account; gummy-vault-mcp already runs on Cloudflare.
- `_redirects` and `_headers` supported.

### Cloudflare Pages

- Same network and free static serving.
- Cloudflare: "If you are starting a new project, use Workers instead of Pages. Pages continues to work, but new features and optimizations are focused on Workers."

### GitHub Pages

- Free for public repos; private repos need GitHub Pro.
- Soft limits 100 GB/month and 10 builds/hour; no server-side redirects or headers.

### Vercel Hobby, home machine

- Vercel Hobby is non-commercial only; a home machine exposes the network for no gain (brief).

## Decision

Cloudflare Workers with static assets on the free plan, no Worker script.

- Beats Pages: Cloudflare directs new projects to Workers (cloudflare-docs `workers/best-practices.mdx`).
- Beats GitHub Pages: no traffic cap (`workers/static-assets/billing-and-limitations.mdx`: "Requests to static assets are free and unlimited"), redirects and headers, works with a private repo, one account with the domain.

Setup:

- GitHub Actions builds, checks and runs `wrangler deploy`, started by hand from `main`. The deploy job waits for the owner's approval in the `production` environment, which only `main` can use and which holds the Cloudflare token (owner-created, scoped to Workers for this account) and account id. The run stops before building when that environment is missing, lacks a rule or has any reviewer but the owner, or when a Cloudflare secret is stored for the whole repository. Approve within 7 days, while the build is kept; reject a waiting run before starting another, which would queue behind it. After the approval, a build that is no longer the newest commit on `main` is refused, so a rollback is a revert on `main` and a new run, never an old run started again. A last job checks that every built file is live with its headers, and that an unknown address answers 404; Cloudflare features that rewrite HTML (Email Obfuscation, Rocket Loader) stay off, or it fails. Automatic Web Analytics stays on (ADR-008): Cloudflare adds its script only to requests that ask for HTML, and this check does not ask for it. A push to `main` never deploys: each deploy needs the owner's yes.
- The approval stops other branches and people, not a program holding the owner's GitHub login, which could approve a run or change the rules. No agent approves a run.
- Pull requests from branches in this repo run `wrangler preview --name pr-<number>` (Worker Previews, Wrangler 4.135.0 or later, pinned in `tools/wrangler`; ADR-015); the Preview is deleted when the PR closes. Cloudflare docs point branches and PRs to Previews, not to `versions upload --preview-alias`, whose Version URLs run on production configuration.
- Pull requests from forks build without secrets and get no Preview; never `pull_request_target`. Previews are off: they need the same token as a repository secret, which any branch of this repo could then use to deploy to production, since Cloudflare has no preview-only token scope. `preview.yml` skips itself while that secret is unset; changes are reviewed from a local build.
- Off: Workers Caching and `run_worker_first`; both bill requests that are otherwise free, and past the free 100,000 requests/day the latter returns 429.

## Consequences

- Hosting costs $0; the domain is the only bill.
- Preview URLs are public; nothing unreleased goes in a PR that must stay private.
- Fallback: GitHub Pages, after its custom domain and HTTPS are verified, then a DNS change; it loses headers, and published redirects move to generated pages. The build output stays host-neutral for this.
