import { defaultLocale, isLocale, type Locale } from './locales';
import { ui, type UIKey } from './ui';

export { locales, defaultLocale, localeNames, localeTags, isLocale } from './locales';
export type { Locale } from './locales';
export type { UIKey } from './ui';

/**
 * Astro's configured `base`, without a trailing slash.
 * `''` in production (base `/`), `'/blog-app'` in preview builds.
 */
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');

/**
 * Prefixes a root-relative path with Astro's `base`.
 *
 * Astro rewrites imported asset URLs automatically, but NOT paths written by
 * hand in `href`. Every internal link in this project therefore goes through
 * here (usually via `localizePath`) so preview builds resolve under /blog-app/.
 *
 *   production: withBase('/tags/astro/') -> '/tags/astro/'
 *   preview:    withBase('/tags/astro/') -> '/blog-app/tags/astro/'
 */
export function withBase(path: string): string {
  const normalized = `/${path.replace(/^\/+/, '')}`;
  return BASE ? `${BASE}${normalized}` : normalized;
}

/** Inverse of `withBase`. Idempotent: safe on paths that lack the prefix. */
export function stripBase(pathname: string): string {
  if (!BASE) return pathname || '/';
  if (pathname === BASE) return '/';
  return pathname.startsWith(`${BASE}/`) ? pathname.slice(BASE.length) : pathname;
}

/**
 * Derives the active locale from a URL.
 *
 * `/en/...` -> "en", everything else -> "ja" (the default locale is not
 * prefixed, see `astro.config.mjs`). The `base` prefix is removed first, so
 * this behaves identically in preview builds.
 */
export function getLocaleFromUrl(url: URL | string): Locale {
  const pathname = typeof url === 'string' ? url : url.pathname;
  const segment = stripBase(pathname).split('/').filter(Boolean)[0];
  return segment && isLocale(segment) && segment !== defaultLocale ? segment : defaultLocale;
}

/** Returns a `t()` function bound to a locale, falling back to the default locale. */
export function useTranslations(locale: Locale) {
  return function t(key: UIKey): string {
    return ui[locale][key] ?? ui[defaultLocale][key];
  };
}

/**
 * Turns a locale-agnostic path into a locale-specific one, including `base`.
 *
 *   localizePath('/', 'ja')             -> '/'      (preview: '/blog-app/')
 *   localizePath('/', 'en')             -> '/en/'   (preview: '/blog-app/en/')
 *   localizePath('/tags/astro/', 'en')  -> '/en/tags/astro/'
 */
export function localizePath(path: string, locale: Locale): string {
  const normalized = `/${path.replace(/^\/+/, '')}`;
  if (locale === defaultLocale) return withBase(normalized);
  return withBase(normalized === '/' ? `/${locale}/` : `/${locale}${normalized}`);
}

/** Strips both `base` and the locale prefix, yielding the locale-agnostic path. */
export function delocalizePath(path: string): string {
  const stripped = stripBase(path).replace(/^\/(en)(?=\/|$)/, '');
  return stripped === '' ? '/' : stripped;
}

/** Formats a date for the given locale (UTC, so builds are reproducible). */
export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ja' ? 'ja-JP' : 'en-US', {
    year: 'numeric',
    month: locale === 'ja' ? 'numeric' : 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** `YYYY-MM-DD`, for `<time datetime>`. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
