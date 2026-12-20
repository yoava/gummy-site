import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const products = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/products' }),
  schema: z.object({
    name: z.string(),
    slug: z.string(),
    flavor: z.enum(['berry', 'mint', 'blue', 'apricot', 'lemon']),
    status: z.string(),
    runsOn: z.array(z.enum(['macos', 'linux', 'windows'])),
    repo: z.url(),
  }),
});

const docs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
  }),
});

export const collections = { products, docs };
