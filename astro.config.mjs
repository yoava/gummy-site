import { defineConfig, passthroughImageService } from 'astro/config';

export default defineConfig({
  site: 'https://gummy.page',
  output: 'static',
  image: { service: passthroughImageService() },
});
