# ADR-002 — Hosting and deploy

**Status:** accepted (2026-12-17)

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

- GitHub Actions builds and runs `wrangler deploy`, started by hand (`workflow_dispatch`) for now; a push to `main` starts it once Actions runs and a first Preview has passed (backlog). It uses a Cloudflare API token (owner-created, scoped to Workers for this account) as a repo secret.
- Pull requests from branches in this repo run `wrangler preview --name pr-<number>` (Worker Previews, Wrangler 4.135.0 or later, pinned in `tools/wrangler`; ADR-015); the Preview is deleted when the PR closes. Cloudflare docs point branches and PRs to Previews, not to `versions upload --preview-alias`, whose Version URLs run on production configuration.
- Pull requests from forks build without secrets and get no Preview; never `pull_request_target`. The Cloudflare secrets are repository secrets, set in the Wrangler step of the deploy, preview and cleanup jobs only, after a secret-free build job. Environments need GitHub Pro on a private repo, so moving them into an environment limited to `main` is a launch step, when the repo is public (backlog).
- Off: Workers Caching and `run_worker_first`; both bill requests that are otherwise free, and past the free 100,000 requests/day the latter returns 429.

## Consequences

- Hosting costs $0; the domain is the only bill.
- Preview URLs are public; nothing unreleased goes in a PR that must stay private.
- Fallback: GitHub Pages, after its custom domain and HTTPS are verified, then a DNS change; it loses headers, and published redirects move to generated pages. The build output stays host-neutral for this.
