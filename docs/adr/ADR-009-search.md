# ADR-009 — Search

**Status:** accepted (2026-12-19, amended 2026-12-22)

## Decision

Pagefind from launch. It runs after the build over the static HTML and writes its index and search UI into the output folder (`npx pagefind --site <out>`). The browser searches that static index, so no server is needed. Besides `/site.js` (amendment below), this is the only client JavaScript the site ships.

- Owner's pick over the recommendation to wait. Search is in place before docs pages arrive, and adding pages later needs no new setup.
- The Pagefind version is pinned in `package.json`. CI runs the index step on Windows, macOS and Linux.

## Amendment (2026-12-22): one site script

Owner's pick (site W14 B), after seeing the Quiet Index install page. One more client script, `/site.js`, does two things:

- **Theme switch:** a button in the header overrides the OS theme. The choice is kept in `localStorage` (`gummy-theme`; no cookie). Switching back to the OS's mode clears it. The script loads synchronously in `<head>`, so a saved theme is set before first paint.
- **Copy buttons** on code blocks, using the Clipboard API, with "Copied" announced in a status region.

Rules:

- Same-origin, so the CSP's `script-src 'self'` covers it with no change. The tag carries a SHA-384 `integrity` hash computed from the file at build, and `npm run check:js` fails if the hash and the file differ.
- No network requests, no data besides the one `localStorage` key, no `innerHTML`, no third-party code.
- Without JavaScript nothing breaks: the copy buttons ship `hidden`, CSS hides the theme switch until the script has run, the theme follows the OS, and commands stay selectable text.
- Search stays Pagefind. The mock's own search is not used.

Rejected: an inline `<head>` script pinned by a CSP hash. It needs the CSP in `public/_headers` to change with every edit of the script, and a file with SRI gives the same pinning.

## Options considered

- **Pagefind now (chosen).**
- **No search until docs pages exist:** about 13 pages at launch; the owner preferred search from the start.
- **Hosted search (Algolia and the like):** needs an account, keys and a third-party request on every search.

## Review

Revisit if the index grows past what one Pagefind bundle loads quickly, or if the site needs search across product repos.
