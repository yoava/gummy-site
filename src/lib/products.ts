import { getCollection } from 'astro:content';

export const GITHUB = 'https://github.com/yoava';

export async function getProducts() {
  const entries = await getCollection('products');
  return entries.map((e) => e.data).sort((a, b) => a.order - b.order);
}

export type Slug = 'agent-buddy' | 'agent-panel' | 'vault-mcp' | 'asdlc' | 'stack-guru';

export type Product = Awaited<ReturnType<typeof getProducts>>[number];

export const REPO_PENDING = 'The repository opens with its release.';

export const issuesUrl = (p: Product) => `${p.repo}/issues`;
