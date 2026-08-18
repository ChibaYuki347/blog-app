import type { Locale } from '../i18n/locales';

/** Static site metadata. Keep in sync with `astro.config.mjs` and `public/CNAME`. */
export const SITE = {
  url: 'https://blog.chiba-yuki.com',
  domain: 'blog.chiba-yuki.com',
  appRepo: 'ChibaYuki347/blog-app',
  contentRepo: 'ChibaYuki347/blog-content',
  contentRepoUrl: 'https://github.com/ChibaYuki347/blog-content',
  appRepoUrl: 'https://github.com/ChibaYuki347/blog-app',
  /** Fallback author name when `authors/<id>.yaml` is missing from blog-content. */
  fallbackAuthor: 'yuki',
  postsPerFeed: 20,
} as const;

/**
 * giscus configuration.
 *
 * The repo/category ids below are public values for a public repository (they
 * are embedded verbatim in the generated HTML), so they are checked in as
 * defaults rather than kept secret. They can still be overridden at build time
 * with `PUBLIC_GISCUS_*` environment variables — useful for pointing a fork at
 * a different discussion backend.
 *
 * Category: `Announcements`. Discussions creates it automatically and it is
 * already an announcement-type category (only maintainers can open threads),
 * which is exactly what giscus recommends. Renaming it to `Comments` in the
 * GitHub UI later does NOT change the node id, so no code change is needed.
 */
export const GISCUS = {
  repo: SITE.contentRepo,
  repoId: (import.meta.env.PUBLIC_GISCUS_REPO_ID ?? 'R_kgDOT8YLig').trim(),
  category: import.meta.env.PUBLIC_GISCUS_CATEGORY ?? 'Announcements',
  categoryId: (import.meta.env.PUBLIC_GISCUS_CATEGORY_ID ?? 'DIC_kwDOT8YLis4DDpSY').trim(),
} as const;

/**
 * Guards against a half-configured fork: with no ids we render nothing at all
 * rather than emitting a script that would fail at runtime.
 */
export function isGiscusConfigured(): boolean {
  return GISCUS.repoId.length > 0 && GISCUS.categoryId.length > 0;
}

/** OG locale strings (`ja_JP` / `en_US`). */
export const ogLocales: Record<Locale, string> = {
  ja: 'ja_JP',
  en: 'en_US',
};
