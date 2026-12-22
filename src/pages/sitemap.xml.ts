import type { APIRoute } from 'astro';
import { pages } from '../lib/meta';
import { getProducts } from '../lib/products';

export const GET: APIRoute = async ({ site }) => {
  const urls = pages(await getProducts()).map((p) => `  <url><loc>${new URL(p.path, site).href}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  );
};
