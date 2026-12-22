# ADR-014 — Accessibility check

**Status:** accepted (2026-12-20), Light tier (two-way door, touches only the owner)

## Decision

CI runs axe-core 4.14.1 (MPL-2.0) through playwright-core 1.66.1 (Apache-2.0) on every built page, in light and dark mode, at 320 px and 1280 px wide, with the WCAG 2.0, 2.1 and 2.2 A and AA rule tags. Any violation fails the build. It drives the Google Chrome preinstalled on the GitHub ubuntu runner (`channel: 'chrome'`) and serves `dist` to it through request routing, so no server and no browser download. It runs on ubuntu only; the other two OSes keep the build checks.

axe-core finds roughly half of WCAG issues. The launch checks (ADR-004) add a manual pass: keyboard path through every page, 200% zoom, and a screen reader read of home and one install page.

Amended 2026-12-22: axe's `target-size` rule (off by default) is on. `npm run check:browsers` adds keyboard, forced colors, 200% text, print and no-JavaScript checks in three browsers (ADR-017). It tabs through every page and includes a window at 400% zoom, so the manual pass is the screen reader read.

## Why

- Two packages, no transitive dependencies beyond axe-core, no install scripts (npm registry, 2026-12-20).
- Request routing avoids a local server, which also keeps the check runnable where binding a port is blocked.
- Same engine as the browser's own Lighthouse accessibility audit.

## Options rejected

- **pa11y-ci 5.0.0:** LGPL-3.0, 10 dependencies, bundles Puppeteer's browser download.
- **@axe-core/cli 4.14.1:** 7 dependencies and a chromedriver match to maintain.
- **Manual checks only (keep as is):** the release bar requires WCAG 2.2 AA on every page in both modes; by hand that is 28 page views per change.

## Review

When a WCAG rule fails that axe-core missed, or if the runner image drops Chrome.
