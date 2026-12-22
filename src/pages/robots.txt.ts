import type { APIRoute } from 'astro';

// Search, AI answers and AI training are all allowed (owner, ADR-017).
export const GET: APIRoute = ({ site }) =>
  new Response(`# Search engines, AI assistants and AI training crawlers are welcome.
User-agent: *
Allow: /

Sitemap: ${new URL('/sitemap.xml', site).href}
`);
