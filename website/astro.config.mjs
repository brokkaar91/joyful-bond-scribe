import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The ScreenLimit website: fully static, English at / and Dutch at /nl/,
 * hosted on Cloudflare Pages. The only server code is the waitlist function in
 * functions/api/waitlist.js (a Cloudflare Pages Function, not part of Astro).
 *
 * No cookies and no trackers. The one allowed extra is cookieless Cloudflare
 * Web Analytics (docs/DECISIONS.md, 2026-09-24); see src/layouts/Base.astro.
 *
 * React is here only for interactive islands built from the shadcn registries
 * (KokonutUI, Bklit UI) and Motion — see docs/UI-STACK.md. Tailwind runs as a
 * Vite plugin; its styles load only on pages that import src/styles/ui.css.
 */
/**
 * The app's tsconfig one folder up extends `expo/tsconfig.base`. Vite's
 * resolver reads it while building, and it only exists when the app's own
 * packages are installed. Cloudflare Workers Builds installs only the website's
 * packages, so every build there failed with "Tsconfig not found
 * expo/tsconfig.base" (from 2026-10 on). A tiny stand-in, created only when the
 * real file is missing, fixes that; node_modules is git-ignored.
 */
const appTsconfig = new URL('../node_modules/expo/tsconfig.base.json', import.meta.url);
if (!fs.existsSync(appTsconfig)) {
  fs.mkdirSync(new URL('./', appTsconfig), { recursive: true });
  fs.writeFileSync(appTsconfig, '{ "compilerOptions": {} }\n');
}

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
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'always', format: 'directory' },
  integrations: [react(), devOnlyPages],
  vite: {
    plugins: [tailwindcss()],
    // @visx (used by Bklit UI charts) ships ESM with extensionless imports,
    // which Node cannot load during static rendering; let Vite bundle it.
    ssr: { noExternal: [/^@visx\//] },
  },
});
