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

Decision: Astro 7 (7.5.2), static output, Node 22 LTS or later in an even-numbered major. It wins on the three criteria with 5 anchors and 55 of the 100 weight:
- **Content model:** Zod-validated content collections, so a bad status fails the build.
- **Agent maintainability:** typed components and mainstream syntax.
- **Output control:** exact markup and scoped CSS; fonts imported from npm.

Fallback: Eleventy 3.

Fits Gummy's own stack guidance: gummy-stack-guru's Web UI research picks Astro as its Public site default (7.4.4, firm, gap 12), and its docs pick, Starlight, runs on Astro 7. Stack guru needs no change.

TypeScript: pin 6.x. `@astrojs/check` 0.9.12 supports TypeScript `^5.0.0 || ^6.0.0`; TypeScript 7 (7.1.2) is not supported yet, matching stack guru's open caveat. Move to 7 only once `astro check` supports it.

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

Votes: Opus and Fable both put Astro first. They are one family, Anthropic, so they count as one vote. Missing: a non-Anthropic family; Codex is capped. The board is provisional until Codex scores it once it is back.

Refutation: Fable checked the facts against the npm registry, GitHub and Context7, and corrected four:
- Eleventy 3.1.8 was published on 2026-11-03.
- Eleventy has a data-schema hook. This raised Eleventy's content score from 3 to 4 on rescoring.
- The Hugo binary is at v0.172.4.
- Geist and Geist Mono also ship as `@fontsource-variable` packages.

Risks for Astro, scored as impact × probability:

| Risk | Inherent | Mitigation | Residual |
| --- | --- | --- | --- |
| Dependency weight: 283 packages bring update noise, a compromised transitive package, or a breaking major | 3×3=9 | Lockfile; `npm ci`; Dependabot with grouped minor updates; no image service, so no native `sharp`; majors only by ADR | 3×2=6 |
| Windows CI breaks (native binaries, path separators in glob loaders, Node floor) | 4×2=8 | Windows, macOS and Linux CI matrix from the first commit; Node pinned in `.node-version`; kill rule: one working day | 4×1=4 |
| Zero-JS drifts: an agent adds a script, an integration or a client directive | 2×3=6 | CI check fails on any `<script>` in the built HTML except Pagefind and the beacon | 2×1=2 |

Overall: highest score 9 inherent, 6 residual. Chance of an impact-4+ event (Windows CI) is about 20–40% inherent and under 10% residual. Avoiding Astro means giving up build-time checks on product facts and typed components, the two criteria weighted 20.

Consequences:
- **Good:** product facts and docs are checked at build; one mainstream toolchain for agents; Pagefind and fonts integrate through npm.
- **Bad:** the largest dependency tree of the four; Astro majors need migration work.

Prediction: by the review date, the quick launch builds green on all three operating systems, with no more than one Astro-caused CI failure a month, and the zero-JS check has caught or prevented any stray script. Confidence 75%.

Skipped:
- Premortem as a separate round (Standard tier; Fable's premortem is folded into the risks).
- A second refute round after rescoring (budget).
- Research standards (step 3): no security or compliance standard applies beyond ADR-002's supply chain.
