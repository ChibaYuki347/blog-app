import { defaultLocale, isLocale, type Locale } from './locales';
import { ui, type UIKey } from './ui';

export { locales, defaultLocale, localeNames, localeTags, isLocale } from './locales';
export type { Locale } from './locales';
export type { UIKey } from './ui';

/**
 * Derives the active locale from a URL.
 *
 * `/en/...` -> "en", everything else -> "ja" (the default locale is not
 * prefixed, see `astro.config.mjs`).
 */
export function getLocaleFromUrl(url: URL | string): Locale {
  const pathname = typeof url === 'string' ? url : url.pathname;
  const segment = pathname.split('/').filter(Boolean)[0];
  return segment && isLocale(segment) && segment !== defaultLocale ? segment : defaultLocale;
}

/** Returns a `t()` function bound to a locale, falling back to the default locale. */
export function useTranslations(locale: Locale) {
  return function t(key: UIKey): string {
    return ui[locale][key] ?? ui[defaultLocale][key];
  };
}

/**
 * Turns a locale-agnostic path into a locale-specific one.
 *
 *   localizePath('/', 'ja')             -> '/'
 *   localizePath('/', 'en')             -> '/en/'
 *   localizePath('/tags/astro/', 'en')  -> '/en/tags/astro/'
 */
export function localizePath(path: string, locale: Locale): string {
  const normalized = `/${path.replace(/^\/+/, '')}`;
  if (locale === defaultLocale) return normalized;
  return normalized === '/' ? `/${locale}/` : `/${locale}${normalized}`;
}

/** Strips the locale prefix from a path, yielding the locale-agnostic form. */
export function delocalizePath(path: string): string {
  const stripped = path.replace(/^\/(en)(?=\/|$)/, '');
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
