import { defineConfig } from 'astro/config';

/**
 * A fully static site, hosted in the EU, with no trackers of any kind
 * (SPEC.md §12). There is no analytics integration here and there should never
 * be one: the privacy promise on the site has to be true of the site too.
 */
export default defineConfig({
  site: 'https://pauseloop8.app',
  output: 'static',
  build: { inlineStylesheets: 'always' },
  // No integrations: no analytics, no fonts CDN, no embeds.
  integrations: [],
});
