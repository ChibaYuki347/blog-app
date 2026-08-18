import type { Locale } from '../../i18n/locales';
import { getPublishedPosts, getTranslationKey, getTranslationPaths, type Post } from '../posts';

export interface PostPageProps {
  post: Post;
  /** Locale -> URL, only for locales in which this article is published. */
  translations: Partial<Record<Locale, string>>;
}

export interface PostStaticPath {
  params: { slug: string };
  props: PostPageProps;
}

/**
 * Shared `getStaticPaths` for `/posts/[...slug]` and `/en/posts/[...slug]`.
 *
 * Only articles that exist in the requested locale get a route — there is no
 * fallback to the other language.
 */
export async function getPostStaticPaths(locale: Locale): Promise<PostStaticPath[]> {
  const posts = await getPublishedPosts(locale);

  return Promise.all(
    posts.map(async (post) => ({
      params: { slug: getTranslationKey(post) },
      props: {
        post,
        translations: await getTranslationPaths(post),
      },
    })),
  );
}
