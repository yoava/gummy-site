import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const slug = z.enum(['agent-buddy', 'agent-panel', 'vault-mcp', 'asdlc', 'stack-guru']);

const products = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/products' }),
  schema: z.object({
    name: z.string(),
    slug,
    flavor: z.enum(['berry', 'mint', 'blue', 'apricot', 'lemon']),
    /** Order on the home page, lowest first. */
    order: z.number().int(),
    /** One line for the home page index. */
    line: z.string(),
    /** `released` has something to install today; `development` does not. */
    stage: z.enum(['released', 'development']),
    /** Status text as shown on the home page. */
    status: z.string(),
    /** Where the tool runs today, as one line. */
    where: z.string(),
    repo: z.url(),
    /** False while the repository is private: no link to it may be rendered. */
    repoPublic: z.boolean(),
    changelog: z.url(),
    /** True when /<slug>/changelog/ exists, from src/content/changelogs/<slug>.md. */
    changelogPage: z.boolean().default(false),
    headline: z.string(),
    lead: z.string(),
    /** Search-result and share text, and the llms.txt line. */
    summary: z.string().min(70).max(160),
    /** Fact list in the band: label and value. */
    facts: z.array(z.object({ label: z.string(), value: z.string() })),
    /** Opening line of "Why this one", when the copy file has one. */
    whyIntro: z.string().optional(),
    why: z.array(z.object({ title: z.string(), text: z.string(), tags: z.array(slug).default([]) })),
    /** Short list of planned features, for tools that are not released. */
    planned: z.array(z.string()).optional(),
    alternatives: z
      .object({
        intro: z.string(),
        rows: z.array(z.object({ ifYou: z.string(), pick: z.string() })),
        note: z.string(),
      })
      .optional(),
    callout: z.string().optional(),
    /** Label of the main button on the overview, when it is more specific than "Install". */
    cta: z.string().optional(),
    /** Where it runs, one row per platform or requirement; the overview shows these rows. */
    runs: z.array(z.object({ title: z.string(), text: z.string() })).optional(),
    /** Trademark line, for a product that works with another company's product. */
    trademark: z.string().optional(),
    install: z.object({
      lead: z.string(),
      /** Empty when there is nothing to install yet; `empty` then says so. */
      steps: z.array(
        z.object({
          title: z.string(),
          text: z.string().optional(),
          code: z.string().optional(),
          note: z.string().optional(),
        }),
      ),
      empty: z.string().optional(),
    }),
  }),
});

// Written by scripts/sync-changelog.mjs from the tool's repository; never edited here (ADR-005).
const changelogs = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/changelogs' }),
  schema: z.object({ version: z.string(), commit: z.string(), source: z.url(), older: z.boolean() }),
});

export const collections = { products, changelogs };
