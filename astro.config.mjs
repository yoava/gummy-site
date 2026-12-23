import { defineConfig, passthroughImageService } from 'astro/config';

export default defineConfig({
  site: 'https://gummy.page',
  output: 'static',
  image: { service: passthroughImageService() },
  // External stylesheets only, so the CSP's style-src needs no 'unsafe-inline' (ADR-015).
  build: { inlineStylesheets: 'never' },
  // The highlighter writes style attributes, which the same CSP blocks.
  markdown: { syntaxHighlight: false },
});
