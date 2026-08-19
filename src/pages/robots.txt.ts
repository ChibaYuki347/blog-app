import type { APIContext } from 'astro';
import { withBase } from '../i18n/utils';
import { IS_PREVIEW, SITE } from '../lib/site';

/**
 * Generated rather than kept in `public/` so it can differ per build target.
 *
 * Preview builds are served from https://chibayuki347.github.io/blog-app/.
 * Letting crawlers index that URL would create a duplicate of every article,
 * competing with the custom domain once DNS is fixed, so preview disallows
 * everything.
 */
export const GET = (context: APIContext) => {
  const site = context.site ?? new URL(SITE.url);

  const body = IS_PREVIEW
    ? ['# Preview deployment - not for indexing.', 'User-agent: *', 'Disallow: /', ''].join('\n')
    : [
        'User-agent: *',
        'Allow: /',
        '',
        `Sitemap: ${new URL(withBase('/sitemap-index.xml'), site).href}`,
        '',
      ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
