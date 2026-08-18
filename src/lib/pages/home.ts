import type { Locale } from '../../i18n/locales';
import { localizePath } from '../../i18n/utils';
import { getPublishedPosts, getTagSummaries, type Post, type TagSummary } from '../posts';

export interface HomePageData {
  posts: Post[];
  tags: TagSummary[];
  translations: Partial<Record<Locale, string>>;
}

/**
 * Shared data for `/` and `/en/`.
 *
 * The two locale entry points are intentionally thin wrappers around this so
 * they cannot drift apart.
 */
export async function getHomePageData(locale: Locale): Promise<HomePageData> {
  const [posts, tags] = await Promise.all([getPublishedPosts(locale), getTagSummaries(locale)]);

  return {
    posts,
    tags,
    // Both home pages always exist, so both hreflang alternates are valid.
    translations: {
      ja: localizePath('/', 'ja'),
      en: localizePath('/', 'en'),
    },
  };
}
