import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * A fully static site, hosted in the EU, with no trackers of any kind
 * (SPEC.md §12). There is no analytics integration here and there should never
 * be one: the privacy promise on the site has to be true of the site too.
 *
 * React is here only for interactive islands built from the shadcn registries
 * (KokonutUI, Bklit UI) and Motion — see docs/UI-STACK.md. Tailwind runs as a
 * Vite plugin; its styles load only on pages that import src/styles/ui.css, so
 * the existing pages keep their own stylesheet untouched.
 */
/** Serves src/dev/*.astro under /dev/ in `astro dev` only — never built. */
const devOnlyPages = {
  name: 'dev-only-pages',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      injectRoute({ pattern: '/dev/ui-smoke', entrypoint: './src/dev/ui-smoke.astro' });
    },
  },
};

export default defineConfig({
  site: 'https://getscreenlimit.com',
  output: 'static',
  build: { inlineStylesheets: 'always' },
  // No analytics, no fonts CDN, no embeds. React renders islands only.
  integrations: [react(), devOnlyPages],
  vite: {
    plugins: [tailwindcss()],
    // @visx (used by Bklit UI charts) ships ESM with extensionless imports,
    // which Node cannot load during static rendering; let Vite bundle it.
    ssr: { noExternal: [/^@visx\//] },
  },
});
