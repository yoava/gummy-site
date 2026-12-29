# ADR-007 — Stack

Status: accepted (owner, 2026-12-20)
Tier: Standard. The owner set the tier; the tier table lists a framework as Full. Undoing it is costly but bounded: the site is small, and its content is Markdown and JSON.
Review: 2027-03-19, or when the quick launch is live, whichever comes first

Context and problem: gummy.page needs a static site generator. Requirements:
- Static output on Workers static assets (ADR-002).
- Client JavaScript only for Pagefind and the Cloudflare beacon (ADR-008, ADR-009).
- CI builds on Windows, macOS and Linux.
- Brand tokens and fonts from npm and the gummy-brand kit.
- Typed product facts and synced Markdown docs (ADR-005).
- Code written by Sonnet subagents and reviewed by Opus or Codex.

Options:
- Astro 7.
- Eleventy 3.
- Hugo.
- Keep as is: hand-written HTML plus a Node script.

Dropped at the gates:
- Next.js static export: it ships the React runtime.
- VitePress: it hydrates as a Vue single-page app.

Decision: Astro 7 (7.5.2), static output, no adapter, Node 24 LTS pinned in `.node-version` (Node 22 leaves support on 2027-04-30). It wins on the three criteria with 5 anchors and 55 of the 100 weight:
- **Content model:** Zod-validated content collections, so a bad status fails the build. Zod checks frontmatter and JSON, not Markdown bodies; synced docs are covered only through the frontmatter ADR-005's sync contract requires.
- **Agent maintainability:** typed components and mainstream syntax.
- **Output control:** exact markup and scoped CSS.

Fallback: Eleventy 3.

Fits Gummy's own stack guidance: gummy-stack-guru's Web UI research picks Astro as its Public site default (7.4.4, firm, gap 12), Stack guru needs no change. Starlight, its docs pick, ships client JavaScript, so it needs its own ADR before this site uses it.

TypeScript: pin 6.x. `@astrojs/check` 0.9.12 supports TypeScript `^5.0.0 || ^6.0.0`; TypeScript 7 (7.1.2) is not supported yet, matching stack guru's open caveat. Move to 7 only once `astro check` supports it.

Other settings:
- **Fonts:** the `@fontsource-variable` packages for Geist and Geist Mono, pinned exactly. Fraunces is `src/fonts/fraunces-gummy.woff2`, built from the pinned package by `tools/fonts/fraunces.py` (amended 2026-12-22: Latin only, SOFT and WONK fixed, weights 400-650, optical size kept; 55 KB in place of 121 KB). Rebuild it when the package is updated. The two preloaded files, Fraunces and Geist's Latin one, are `font-display: optional` (amended 2026-12-29): a font that arrives late stays out of that page, and is usually cached for the next one, instead of moving the text, which reached a layout shift of 0.147 on a system without Arial. Rejected: `swap` with stand-in faces fitted to more systems, since one line that wraps differently still moves the page. Astro's Fonts API is not used, so the build fetches nothing. The gummy-brand kit supplies tokens, icons and lockups.
- **Images:** `passthroughImageService()`, so `sharp` is installed (an optional dependency of Astro) but never loaded.
- **Telemetry:** off in CI (`ASTRO_TELEMETRY_DISABLED=1`).
- **Line endings:** `.gitattributes` sets `* text=auto eol=lf`, so Windows checkouts build the same output.

Board (medians of two blind scorers, 1 to 5; weights sum to 100):

| Option | Content 20 | Agents 20 | Output 15 | Footprint 15 | Cross-OS 15 | Longevity 15 | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Astro | 5 | 5 | 5 | 1 | 4 | 4.5 | **83.5** |
| Eleventy | 4 | 3.5 | 4.5 | 2.5 | 4 | 3.5 | 73.5 |
| Hugo | 2 | 2.5 | 3.5 | 5 | 4.5 | 4.5 | 70.5 |
| Keep as is | 2 | 3 | 4.5 | 5 | 4 | 2 | 66.5 |

Sensitivity: Astro stays first under every one-weight change. In a ±1 noise test it ranks first in 77% of runs and Eleventy in 17%. That measures sensitivity to the assumed noise, not probability.

Why the others lose:
- **Eleventy:** validation is hand-wired (an `eleventyDataSchema` hook with a schema library you bring yourself), templates are untyped, and a 4.0 alpha is pending.
- **Hugo:** the best footprint, but Go templates and no schema score low on the two criteria weighted 20.
- **Keep as is:** validation, includes and bundling would all be bespoke code with no documentation.

Votes: Opus and Fable both put Astro first. They are one family, Anthropic, so they count as one vote. Missing: a non-Anthropic family; Codex is capped. The board is provisional: Codex scores it once its cap lifts. The decision reopens if Astro is not first or leads by under 5 points. Building continues meanwhile.

Refutation: Fable checked the facts against the npm registry, GitHub and Context7, and corrected four:
- Eleventy 3.1.8 was published on 2026-11-03.
- Eleventy has a data-schema hook. This raised Eleventy's content score from 3 to 4 on rescoring.
- The Hugo binary is at v0.172.4.
- Geist and Geist Mono also ship as `@fontsource-variable` packages.

A tier-1 review (Fable, 2026-12-20) kept Astro and corrected the risk table, the kill rule and the prediction below.

Risks for Astro, scored as impact × probability:

| Risk | Inherent | Mitigation | Residual |
| --- | --- | --- | --- |
| Dependency weight: 370 packages with the tooling (283 for Astro alone) bring update noise or a breaking major (two Astro majors in 2026) | 3×3=9 | Lockfile; `npm ci`; Dependabot groups minor and patch updates, and each major opens its own PR; majors only by ADR | 3×2=6 |
| A compromised package: a build one can alter the published pages, a deploy one (Wrangler's 136) can take the Cloudflare token | 5×2=10 | Lockfiles; `npm ci --ignore-scripts`; the build job holds no secrets; Wrangler has its own lockfile and gets the token in one step, scoped to Workers on this account; `check-no-js` and the CSP limit what altered pages can run | 4×1=4 |
| Windows CI breaks: six native binary families (Astro's Rust compiler, rolldown, satteri, sharp, lightningcss), path separators, line endings | 4×2=8 | Windows, macOS and Linux CI matrix from the first commit; Node pinned; `.gitattributes`; the kill rule bounds the impact | 4×2=8, impact capped at one day |
| Agents write pre-v7 Astro: v7 made the Rust compiler the only one (invalid HTML now errors), Satteri the default Markdown processor and `astro/zod` the Zod import | 3×4=12 | AGENTS.md rule: query Context7 before writing Astro code; `astro check` in CI | 3×2=6 |
| Synced docs written for GitHub render wrong: relative `.md` links, raw HTML | 3×3=9 | A link check in CI; ADR-005 sync PRs are reviewed; fallback `@astrojs/markdown-remark` | 3×2=6 |
| Zero-JS drifts: an agent adds a script, an integration, a client directive or an inline handler | 2×3=6 | CI check on the built HTML: only the allowed script sources, no inline scripts or `on*` handlers, no `javascript:` URLs, no `.js` outside `/pagefind/`; a planted fixture must fail it | 2×1=2 |

Overall: highest score 12 inherent, 8 residual. Chance of an impact-4+ event is about 20–40% inherent and residual, nearly all of it Windows CI, whose cost the kill rule limits to one working day. Avoiding Astro means giving up build-time checks on product facts and typed components, the two criteria weighted 20.

Consequences:
- **Good:** product facts are checked at build; one mainstream toolchain for agents; Pagefind and fonts integrate through npm.
- **Bad:** the largest dependency tree of the four; Astro majors need migration work, likely an ADR a year.
- **Theme toggle:** it needs a script, allowed as `/site.js` since 2026-12-22 (ADR-009). Without it the mode follows the OS.

Kill rule: if within one working day of the scaffold, `astro check`, `astro build`, Pagefind and the zero-JS check are not green on all three operating systems, with one Zod-validated collection entry, one synced Markdown page and the three fonts, switch to Eleventy. Standing rule: two or more CI failures in 30 days whose fix lands in Astro or its native dependencies reopen this ADR.

Prediction: by the review date, the quick launch builds green on all three operating systems; fewer than two commits labeled `astro-fix` in any 30 days; the planted-script fixture fails the zero-JS check in every CI run. Confidence 75%.

Skipped:
- Premortem as a separate round (Standard tier; Fable's premortem is folded into the risks).
- A second refute round after rescoring (budget).
- Research standards (step 3): no security or compliance standard applies beyond ADR-002's supply chain.
