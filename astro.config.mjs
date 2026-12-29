import { defineConfig, passthroughImageService } from 'astro/config';

// Base.astro preloads this file. The package sets `swap`, which moves the text when the font arrives late;
// global.css sets `optional` for Fraunces, and this does the same for Geist.
const GEIST = 'geist-latin-wght-normal.woff2';
const geistOptional = {
  name: 'geist-optional',
  enforce: 'pre',
  transform(code, id) {
    if (!/@fontsource-variable\/geist\/index\.css/.test(id)) return;
    let done = 0;
    const out = code.replace(/@font-face\s*\{[^}]*\}/g, (face) =>
      face.includes(GEIST) ? face.replace(/font-display:\s*swap/, () => (done++, 'font-display: optional')) : face,
    );
    if (done !== 1) throw new Error(`${id}: ${done} faces for ${GEIST} with font-display: swap, not 1`);
    return { code: out, map: null };
  },
};

export default defineConfig({
  site: 'https://gummy.page',
  output: 'static',
  image: { service: passthroughImageService() },
  // External stylesheets only, so the CSP's style-src needs no 'unsafe-inline' (ADR-015).
  build: { inlineStylesheets: 'never' },
  // The highlighter writes style attributes, which the same CSP blocks.
  markdown: { syntaxHighlight: false },
  vite: { plugins: [geistOptional] },
});
