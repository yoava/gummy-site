# ADR-008 — Analytics

**Status:** accepted (2026-12-19); amended 2026-12-28 (owner): Cloudflare adds the script, the site does not

## Decision

Cloudflare Web Analytics on every page, with the owner's explicit approval of the script (2026-12-19).

- **Snippet:** Cloudflare adds the JS beacon itself (automatic setup) to pages it sends to a browser. The site's code holds no snippet; one added by hand would count every visit twice.
- **Production only:** Cloudflare adds it on `gummy.page`. Local builds have none, so test traffic is not counted.
- **Token:** the site token is public by design, since it appears in every page. It is not in this repository.
- **Privacy:** the beacon uses no cookies or `localStorage` and does not fingerprint visitors (Cloudflare Web Analytics docs). The site needs no cookie banner for it.
- **Allowed scripts:** client JavaScript is now Pagefind and `/site.js` (ADR-009) plus this beacon, nothing else. A Content-Security-Policy, if set, must allow `static.cloudflareinsights.com`.

## Planned follow-up: Umami, after launch

The owner decided on 2026-12-19 to add self-hosted Umami after launch for events. Nothing is built before the quick launch is live and stable (ADR-011).

- **Events tracked:** install clicks, copied commands, outbound GitHub links, UTM tags.
- **Hosting:** Umami and Postgres in Docker on the owner's own server, with automatic updates.
- **Exposure:** a Cloudflare Tunnel serves only the tracking script and its collect endpoint. The dashboard sits behind Cloudflare Access.
- **JavaScript:** this adds a third client script. The allowed-script list in this ADR and in AGENTS.md changes in the same commit that adds it.
- **Server name:** no personal hostname appears in the repo; the tracking host is a `gummy.page` subdomain.

## Options considered

- **Cloudflare Web Analytics (chosen):** free, cookieless, and on the same vendor as hosting.
- **The same script, added by hand in the layout:** the first plan. The automatic one was already running, so it would have counted twice.
- **None:** keeps zero third-party script. The owner wants traffic numbers.
- **Server-side request metrics only:** no script, but Workers static-asset requests give no per-page views or referrers.

## Review

Revisit if Cloudflare changes the beacon's privacy terms or the free limits, or if the site adds a CSP that needs tightening.
