# gummy-site

The website for the Gummy tools at gummy.page. Decisions live in `docs/adr/`; read the ADR for the area before changing it. Planned work is in `docs/backlog.md`, highest priority first; remove an item in the commit that does it.

## Rules

- **Output:** static only. Client JavaScript is Pagefind search, `/site.js` (theme switch and copy buttons) and the Cloudflare Web Analytics beacon, nothing else (ADR-008, ADR-009).
- **Astro:** this is Astro 7. Query Context7 (`/withastro/docs`) before writing Astro code or config; older idioms break under the v7 compiler.
- **Builds:** run on macOS, Linux and Windows. Use Node scripts, never shell-only steps.
- **Copy:** product claims say what a tool does today and where it runs, with no guarantees. Copy statuses from the product's README at a named commit.
- **Brand assets:** tokens, icons and lockups are copied only from gummy-brand `main`, with the source commit noted in the commit body. Fonts come from the pinned `@fontsource-variable` packages; after a Fraunces update run `tools/fonts/fraunces.py` (ADR-007). Text and background pairs come from its `contrast.csv`.
- **Pages:** a new page needs a unique title (60 characters at most) and description (70-160), and an entry in `pages` in `src/lib/meta.ts`; `npm run check:site` enforces it (ADR-017). It also refuses an upper-case `<VALUE>` as not filled in yet; write one meant for the reader in lower case. End a line before an inline tag with `{' '}`: the compiler drops the line break.
- **Privacy:** no personal hostnames, paths, emails or vault content in any file. The repo is private until the ADR-004 checks pass.
- **Owner only:** deploys, DNS, releases, tags and making the repo public need Yoav's explicit yes every time.
- **Deploys:** the agent picks fast or full from everything changed since the live commit, and names the choice and why when asking for the yes. Fast (`--fast`: skips the local axe, browser and Lighthouse runs, needs CI passed on `main`): only copy, docs or a small style tweak, or a commit whose checks already passed in a full run. Full: anything else, such as scripts, headers or CSP, layout, templates, new pages, fonts, images or packages, and every release. In doubt, full.
- **Releases:** before asking for a deploy, run `npm run check:releases`; a page behind its product's newest release is fixed first (ADR-005). Its changelog page comes from `scripts/sync-changelog.mjs`; never edit `src/content/changelogs/` by hand.
- **Merges:** merge only when every required check (`ci` on the three systems, `commits`, `build`) says success; canceled, skipped or missing is not a pass.
- **Commits:** Conventional Commits (`type(scope): description`, the why in the body), linear history. Put the change's review tier in the body.
- **New decisions:** a choice with real options becomes an ADR before code. The ADR's decision comes first, then why, the rejected options, and when to review it.
