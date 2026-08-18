export const locales = ['ja', 'en'] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'ja';

/** BCP 47 tags used for `<html lang>`, hreflang and OG locale. */
export const localeTags: Record<Locale, string> = {
  ja: 'ja-JP',
  en: 'en-US',
};

/** Native display names, used by the language switcher. */
export const localeNames: Record<Locale, string> = {
  ja: '日本語',
  en: 'English',
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
