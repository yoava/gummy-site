# ADR-006 — Visual design

**Status:** accepted (brand 2026-12-18, layout 2026-12-20, Quiet Index 2026-12-22)

## Context

The brief asks for a site that is light, easy to navigate, happy and "gummy", but professional, not goofy. Each product area has its own flavor (ADR-003). The owner rejected the first mockups' paper background (2026-12-17). Brand then drew six or more directions and a synthesis.

## Options considered

### Synthesis, existing icons (chosen)

- Pages are white; dark mode uses licorice.
- Headlines and the wordmark use the Fraunces soft serif. Text uses Geist, and checked facts use Geist Mono.
- Icons are the existing kit's, with Vault MCP's Peek note in place of the lock.

### The Peek kit on paper `#FFFAF3` (first mockups)

The owner rejected the background.

### Other redesign directions

None was picked.

## Decision

Synthesis, existing icons, the owner's pick of 2026-12-18. The source is Brand's synthesis board. Colors and assets come from the gummy-brand kit.

Rules:

- **Light mode:** white page; tinted bands carry flavor.
- **Dark mode:** licorice `#16111C` page. Mode follows the OS (`prefers-color-scheme`); a header switch overrides it (ADR-009 amended 2026-12-22).
- **Type:** Fraunces (soft) for headlines, section heads, card titles and the wordmark. Geist for body text, navigation, buttons and the disclaimer. Geist Mono for checked facts: versions, statuses, paths, commands and URLs. Facts never use Fraunces. All three fonts are self-hosted under SIL OFL 1.1.
- **Colors:** each flavor has fill, deep, glow, pale and dark shades from the kit. Ink text goes on a fill and is never colored. Deep text goes on white, glow text on licorice. Product pages wear their flavor as a band. Every text and background pair comes from the kit's contrast table, at AA or better.
- **Claims:** the home page's built-in claims sit on a licorice band.
- **Icons:** product and family icons come from the kit unchanged. Vault MCP uses Peek note.
- **Buddy** appears only on the home page and on Agent Buddy's pages, following `kit/USAGE.md`.
- **Motion:** no bouncing, confetti or scroll animations. `prefers-reduced-motion` turns motion off.
- **Meaning:** product colors identify products and never mean success, warning or danger.
- **Approval:** the home page, one product page and one install page are mocked up in light and dark, and approved before the rest is built.

Page layout: Site A, "Calm editorial" (owner, 2026-12-20). Big Fraunces headlines, one argument column, tools as a quiet index, and UI sketches as figures beside the claims. The board, `docs/design/site-a-board.html`, mocks up home, the Stack Guru overview and install pages in light and dark, which meets the approval rule. It sets layout and hierarchy, not production markup. Copy comes word for word from `docs/design/copy-and-facts.md` (Why Gummy copy A). Slots with no checked copy show a dashed "no checked copy yet" (changed 2026-12-22: page sections without checked copy are left out; the dashed tabs stay). Every page carries the footer disclaimer.

Where the board and the rules above differ, the board wins for layout: the built-in claims sit in the argument column on the page background, not on a licorice band.

Rejected: Site B, candy shop.

### Quiet Index replaces Site A (owner, 2026-12-21, gummy-brand W7; rebuild before launch, site W13)

The page look follows gummy-brand's round 4 "Quiet Index" mock, 15 pages in light and dark (gummy-brand hand-off; a copy of its board goes in `docs/design/`). It sets layout, hierarchy and markup patterns. These rules change:

- **Color on accents only, never large backgrounds.** No flavor bands: product pages carry a 4 px flavor edge under the nav and a 3 px edge on the facts list. Flavor also marks statuses, step numbers and the hover edge of tool rows.
- **Why Gummy** gets its own page, `/why-gummy/` (copy A plus a fit map of product chips per pair), and stands in for `/together/` until the full scope.
- **ASDLC icon:** option F from the kit, once it is on gummy-brand `main`.
- **The mock's script** is replaced by `/site.js` for the theme switch and copy buttons (W14 B, ADR-009 amended). Its own search is not used; search stays Pagefind.

Kit values win over the mock's values. Copy comes from `docs/design/copy-and-facts.md`, which is newer than the mock's copy file (statuses rechecked 2026-12-20). Everything above that the mock does not change still holds.

## Consequences

- Fonts and kit assets are copied from gummy-brand `main`, with the source commit noted (ADR-004 check 3). The kit update merged as gummy-brand PR #3 (kit `79641fd`).
- Dark pages use the white lockups.
- Fraunces needs its SOFT and opsz axes. How it is loaded (Brand suggests `@fontsource-variable/fraunces` `full.css`) is decided with the stack, ADR-007. Fraunces adds a third OFL font to the license check.
- The first mockups (artifact "Gummy site mockups") are superseded. Their copy carries over.
- A new product needs a flavor in the kit before it gets pages.
