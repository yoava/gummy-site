# gummy-site

The website for the Gummy tools: [gummy.page](https://gummy.page). A static Astro site with Pagefind search, served from Cloudflare Workers static assets.

## Build and check

Node 24 (version in `.node-version`).

```sh
npm ci --ignore-scripts
npm run ci
```

`npm run ci` type-checks, builds, indexes search, and runs the checks: no client JavaScript beyond Pagefind and the analytics beacon, every internal link resolves, every text and background pair meets WCAG AA from the brand kit's contrast table, page metadata, crawler files and first-visit weight, valid HTML, and the unit tests. CI also runs an axe-core accessibility check on every page in light and dark mode (`npm run check:a11y`, needs Google Chrome) and checks commit messages on pull requests.

`npm run check:browsers` runs the built site in Chromium, Firefox and WebKit (first `npx --no-install playwright-core install`). `node tools/lighthouse/run.mjs` scores key pages with Lighthouse (first `npm ci --ignore-scripts --prefix tools/lighthouse`); add `--origin https://gummy.page` for the live site.

## Deploy

The `Deploy` workflow is started by hand from `main` and waits for the owner's approval ([ADR-002](docs/adr/ADR-002-hosting.md)). Its first run is still to come ([backlog](docs/backlog.md)).

## Decisions and plans

Decisions are in [`docs/adr/`](docs/adr/); planned work is in [`docs/backlog.md`](docs/backlog.md). Agent and contributor rules are in [`AGENTS.md`](AGENTS.md).

## Issues

Report a problem with the site in this repository's issues. Questions about a tool go to that tool's repository.

## License

The code is under the [MIT License](LICENSE). The site's text, the Gummy names, logos and icons, and product screenshots are all rights reserved; [NOTICE](NOTICE) says what each license covers. Fonts and Pagefind keep their own licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
