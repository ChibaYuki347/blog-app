import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { defaultLocale, type Locale } from '../i18n/locales';

/**
 * Loads the master data that lives alongside the articles in `blog-content`:
 *
 *   content/tags.yaml          tag slug -> display names
 *   content/authors/<id>.yaml  author profiles
 *
 * These are read directly from disk (rather than through a content collection)
 * so that a missing or malformed file in the *other* repository degrades
 * gracefully — an unknown tag simply renders its slug — instead of failing the
 * whole site build.
 */

const CONTENT_ROOT = path.resolve(process.cwd(), 'content');

export interface LocalizedText {
  ja: string;
  en: string;
}

export interface AuthorLink {
  label: string;
  url: string;
}

export interface Author {
  id: string;
  name: LocalizedText;
  bio?: LocalizedText;
  github?: string;
  avatar?: string;
  links: AuthorLink[];
}

export interface Tag {
  slug: string;
  name: LocalizedText;
}

function readYaml(file: string): unknown {
  try {
    if (!fs.existsSync(file)) return undefined;
    return yaml.load(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.warn(`[content] Failed to parse "${path.relative(process.cwd(), file)}":`, error);
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Accepts either a plain string (used for both locales) or a `{ ja, en }` map,
 * and always returns a fully populated `{ ja, en }` pair.
 */
function normalizeLocalized(value: unknown, fallback: string): LocalizedText {
  if (typeof value === 'string') {
    return { ja: value, en: value };
  }
  if (isRecord(value)) {
    const ja = typeof value.ja === 'string' ? value.ja : undefined;
    const en = typeof value.en === 'string' ? value.en : undefined;
    return { ja: ja ?? en ?? fallback, en: en ?? ja ?? fallback };
  }
  return { ja: fallback, en: fallback };
}

/** Accepts `[{ label, url }]` or `{ label: url }`. */
function normalizeLinks(value: unknown): AuthorLink[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const url = typeof entry.url === 'string' ? entry.url : undefined;
      if (!url) return [];
      const label = typeof entry.label === 'string' ? entry.label : url;
      return [{ label, url }];
    });
  }
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([label, url]) =>
      typeof url === 'string' ? [{ label, url }] : [],
    );
  }
  return [];
}

function loadTags(): Map<string, Tag> {
  const map = new Map<string, Tag>();
  const raw = readYaml(path.join(CONTENT_ROOT, 'tags.yaml'));
  if (!isRecord(raw)) return map;
  for (const [slug, value] of Object.entries(raw)) {
    map.set(slug, { slug, name: normalizeLocalized(value, slug) });
  }
  return map;
}

function loadAuthors(): Map<string, Author> {
  const map = new Map<string, Author>();
  const dir = path.join(CONTENT_ROOT, 'authors');
  let files: string[] = [];
  try {
    files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  } catch {
    files = [];
  }
  for (const file of files) {
    if (!/\.ya?ml$/i.test(file)) continue;
    const id = file.replace(/\.ya?ml$/i, '');
    const raw = readYaml(path.join(dir, file));
    if (!isRecord(raw)) continue;
    map.set(id, {
      id,
      name: normalizeLocalized(raw.name, id),
      bio: raw.bio === undefined ? undefined : normalizeLocalized(raw.bio, ''),
      github: typeof raw.github === 'string' ? raw.github : undefined,
      avatar: typeof raw.avatar === 'string' ? raw.avatar : undefined,
      links: normalizeLinks(raw.links),
    });
  }
  return map;
}

const tags = loadTags();
const authors = loadAuthors();

export function getTag(slug: string): Tag {
  return tags.get(slug) ?? { slug, name: { ja: slug, en: slug } };
}

/** Localized display name for a tag; falls back to the slug itself. */
export function getTagLabel(slug: string, locale: Locale): string {
  return getTag(slug).name[locale] || getTag(slug).name[defaultLocale] || slug;
}

export function getAuthor(id: string): Author | undefined {
  return authors.get(id);
}

/** Localized author name; falls back to the raw author id. */
export function getAuthorName(id: string, locale: Locale): string {
  const author = authors.get(id);
  if (!author) return id;
  return author.name[locale] || author.name[defaultLocale] || id;
}

export function getAuthorBio(id: string, locale: Locale): string | undefined {
  const bio = authors.get(id)?.bio;
  if (!bio) return undefined;
  return bio[locale] || bio[defaultLocale] || undefined;
}
