import { getCollection, type CollectionEntry } from 'astro:content';
import { isLocale, locales, type Locale } from '../i18n/locales';
import { localizePath } from '../i18n/utils';

export type Post = CollectionEntry<'posts'>;

export interface PostIdParts {
  lang: Locale;
  translationKey: string;
}

const POST_ID_PATTERN = /^(ja|en)\/(.+)$/;

/**
 * Splits a collection id back into its two derived facets.
 *
 *   "ja/2026-08-18-hello-world" -> { lang: 'ja', translationKey: '2026-08-18-hello-world' }
 *
 * See `src/content.config.ts` for why these are derived rather than authored.
 */
export function parsePostId(id: string): PostIdParts {
  const match = POST_ID_PATTERN.exec(id);
  const lang = match?.[1];
  const translationKey = match?.[2];
  if (!lang || !translationKey || !isLocale(lang)) {
    throw new Error(`[posts] Malformed post id "${id}". Expected "<lang>/<translationKey>".`);
  }
  return { lang, translationKey };
}

export function getLang(post: Post): Locale {
  return parsePostId(post.id).lang;
}

/** Stable key shared by every translation of an article (= the post directory name). */
export function getTranslationKey(post: Post): string {
  return parsePostId(post.id).translationKey;
}

/** `/posts/<slug>/` for ja, `/en/posts/<slug>/` for en. */
export function getPostPath(post: Post): string {
  const { lang, translationKey } = parsePostId(post.id);
  return localizePath(`/posts/${translationKey}/`, lang);
}

/**
 * A post is visible when it is not a draft and its publication date has passed.
 *
 * During `astro dev` both rules are relaxed so authors can preview drafts and
 * scheduled posts locally. Production builds always apply them, and the daily
 * cron in `deploy.yml` is what actually releases scheduled posts.
 */
export function isPublished(post: Post, now: Date = new Date()): boolean {
  if (import.meta.env.DEV) return true;
  if (post.data.draft) return false;
  return post.data.pubDate.getTime() <= now.getTime();
}

/** Newest first; ties broken by translation key so the order is deterministic. */
export function byPubDateDesc(a: Post, b: Post): number {
  const delta = b.data.pubDate.getTime() - a.data.pubDate.getTime();
  return delta !== 0 ? delta : getTranslationKey(b).localeCompare(getTranslationKey(a));
}

interface PostIndex {
  byLocale: Record<Locale, Post[]>;
  byTranslationKey: Map<string, Partial<Record<Locale, Post>>>;
}

let indexPromise: Promise<PostIndex> | undefined;

async function buildIndex(): Promise<PostIndex> {
  const published = (await getCollection('posts', isPublished)).sort(byPubDateDesc);

  const byLocale = Object.fromEntries(locales.map((locale) => [locale, [] as Post[]])) as Record<
    Locale,
    Post[]
  >;
  const byTranslationKey = new Map<string, Partial<Record<Locale, Post>>>();

  for (const post of published) {
    const { lang, translationKey } = parsePostId(post.id);
    byLocale[lang].push(post);

    const group = byTranslationKey.get(translationKey) ?? {};
    group[lang] = post;
    byTranslationKey.set(translationKey, group);
  }

  return { byLocale, byTranslationKey };
}

function getIndex(): Promise<PostIndex> {
  // `import.meta.env.DEV` rebuilds on every request so drafts stay fresh.
  if (import.meta.env.DEV) return buildIndex();
  indexPromise ??= buildIndex();
  return indexPromise;
}

/**
 * Published posts for one locale, newest first.
 *
 * There is deliberately no fallback to the other language: `/en/` only ever
 * lists articles that actually have an English version.
 */
export async function getPublishedPosts(locale: Locale): Promise<Post[]> {
  const { byLocale } = await getIndex();
  return byLocale[locale];
}

/** The same article in another locale, or `undefined` when it is untranslated. */
export async function getTranslation(post: Post, locale: Locale): Promise<Post | undefined> {
  const { byTranslationKey } = await getIndex();
  return byTranslationKey.get(getTranslationKey(post))?.[locale];
}

/**
 * Map of locale -> URL for every locale in which this article exists.
 * Used for hreflang alternates and the language switcher.
 */
export async function getTranslationPaths(post: Post): Promise<Partial<Record<Locale, string>>> {
  const { byTranslationKey } = await getIndex();
  const group = byTranslationKey.get(getTranslationKey(post)) ?? {};
  const paths: Partial<Record<Locale, string>> = {};
  for (const locale of locales) {
    const translated = group[locale];
    if (translated) paths[locale] = getPostPath(translated);
  }
  return paths;
}

export interface TagSummary {
  slug: string;
  count: number;
}

/** Tags used by published posts in a locale, sorted by frequency then slug. */
export async function getTagSummaries(locale: Locale): Promise<TagSummary[]> {
  const posts = await getPublishedPosts(locale);
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));
}

export async function getPostsByTag(locale: Locale, tag: string): Promise<Post[]> {
  const posts = await getPublishedPosts(locale);
  return posts.filter((post) => post.data.tags.includes(tag));
}

/** Locales in which the tag has at least one published post. */
export async function getLocalesForTag(tag: string): Promise<Locale[]> {
  const result: Locale[] = [];
  for (const locale of locales) {
    const posts = await getPostsByTag(locale, tag);
    if (posts.length > 0) result.push(locale);
  }
  return result;
}
