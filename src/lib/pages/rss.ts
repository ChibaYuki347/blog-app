import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import type { Locale } from '../../i18n/locales';
import { localeTags } from '../../i18n/locales';
import { useTranslations, withBase } from '../../i18n/utils';
import { getPostPath, getPublishedPosts } from '../posts';
import { SITE } from '../site';

/**
 * Shared feed builder for `/rss.xml` and `/en/rss.xml`.
 *
 * Each locale gets its own feed containing only the articles that exist in
 * that language.
 */
export async function buildRssFeed(locale: Locale, context: APIContext): Promise<Response> {
  const t = useTranslations(locale);
  const posts = await getPublishedPosts(locale);
  // Channel link points at the site root *including* `base`, so preview feeds
  // link into /blog-app/ rather than the domain root.
  const site = new URL(withBase('/'), context.site ?? new URL(SITE.url));

  return rss({
    title: t('rss.title'),
    description: t('rss.description'),
    site,
    items: posts.slice(0, SITE.postsPerFeed).map((post) => ({
      title: post.data.title,
      description: post.data.description,
      // Already base-aware via localizePath.
      link: getPostPath(post),
      pubDate: post.data.pubDate,
      categories: post.data.tags,
    })),
    customData: `<language>${localeTags[locale].toLowerCase()}</language>`,
  });
}
