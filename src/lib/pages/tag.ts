import type { Locale } from '../../i18n/locales';
import { localizePath } from '../../i18n/utils';
import { getLocalesForTag, getPostsByTag, getTagSummaries, type Post } from '../posts';

export interface TagPageProps {
  tag: string;
  posts: Post[];
  translations: Partial<Record<Locale, string>>;
}

export interface TagStaticPath {
  params: { tag: string };
  props: TagPageProps;
}

/**
 * Shared `getStaticPaths` for `/tags/[tag]` and `/en/tags/[tag]`.
 *
 * A tag page only exists in a locale when that locale has at least one
 * published post carrying the tag, so hreflang alternates never point at a 404.
 */
export async function getTagStaticPaths(locale: Locale): Promise<TagStaticPath[]> {
  const summaries = await getTagSummaries(locale);

  return Promise.all(
    summaries.map(async ({ slug }) => {
      const [posts, localesWithTag] = await Promise.all([
        getPostsByTag(locale, slug),
        getLocalesForTag(slug),
      ]);

      const translations: Partial<Record<Locale, string>> = {};
      for (const other of localesWithTag) {
        translations[other] = localizePath(`/tags/${slug}/`, other);
      }

      return {
        params: { tag: slug },
        props: { tag: slug, posts, translations },
      };
    }),
  );
}
