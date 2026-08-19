// @ts-check
import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';

/**
 * Preview mode publishes to the GitHub Pages default URL
 * (https://chibayuki347.github.io/blog-app/) instead of the custom domain.
 *
 * It exists because blog.chiba-yuki.com cannot resolve yet: the chiba-yuki.com
 * zone is in a lame-delegation state. Without a `base`, every asset and link on
 * the github.io URL resolves at the domain root and 404s.
 *
 * PRODUCTION IS THE DEFAULT: with no environment variable set you get the
 * custom domain and `base: '/'`. Once DNS is fixed, deleting the
 * `PAGES_PREVIEW` env from .github/workflows/deploy.yml is the entire
 * migration.
 */
const preview = process.env.PAGES_PREVIEW === 'true';

const site = preview ? 'https://chibayuki347.github.io' : 'https://blog.chiba-yuki.com';
const base = preview ? '/blog-app' : '/';

/**
 * public/CNAME tells GitHub Pages to serve the custom domain. Shipping it in a
 * preview artifact would contradict the whole point of preview mode, so it is
 * dropped from the output there. It is always present in production builds.
 */
function stripCnameInPreview() {
  return {
    name: 'blog-app:strip-cname-in-preview',
    hooks: {
      /** @type {(options: { dir: URL, logger: { info: (msg: string) => void } }) => void} */
      'astro:build:done': ({ dir, logger }) => {
        if (!preview) return;
        const cname = new URL('./CNAME', dir);
        if (fs.existsSync(cname)) {
          fs.rmSync(cname);
          logger.info('Removed CNAME from the preview build.');
        }
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site,
  base,
  i18n: {
    locales: ['ja', 'en'],
    defaultLocale: 'ja',
    routing: {
      // Japanese is the primary language and lives at the root (`/`),
      // English is served under `/en/`.
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    mdx(),
    sitemap({
      // Emits <xhtml:link rel="alternate" hreflang="..."> entries in the sitemap.
      i18n: {
        defaultLocale: 'ja',
        locales: {
          ja: 'ja-JP',
          en: 'en-US',
        },
      },
      filter: (page) => !page.includes('/404'),
    }),
    stripCnameInPreview(),
  ],
  markdown: {
    shikiConfig: {
      // Dual themes: `src/styles/global.css` swaps them with prefers-color-scheme.
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: true,
    },
  },
});
