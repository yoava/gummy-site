import type { APIRoute } from 'astro';
import { pages, SITE_LINE, SITE_NAME } from '../lib/meta';
import { getProducts } from '../lib/products';

export const GET: APIRoute = async ({ site }) => {
  const products = await getProducts();
  const link = (path: string) => new URL(path, site).href;
  const tools = products.flatMap((p) => [
    `- [${p.name}](${link(`/${p.slug}/`)}): ${p.summary} Status: ${p.status}`,
    `- [Install ${p.name}](${link(`/${p.slug}/install/`)}): ${p.where}`,
    ...(p.changelogPage ? [`- [${p.name} changelog](${link(`/${p.slug}/changelog/`)}): what changed in recent releases`] : []),
  ]);
  const rest = pages([]).map((p) => `- [${p.name}](${link(p.path)})`);
  return new Response(`# ${SITE_NAME}

> ${SITE_LINE}

Each tool stands alone. The status says what exists today. Unofficial: not affiliated with, endorsed by, or sponsored by Anthropic, OpenAI or Obsidian.

## Tools

${tools.join('\n')}

## Site

${rest.join('\n')}
`);
};
