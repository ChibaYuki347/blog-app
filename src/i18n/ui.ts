import type { Locale } from './locales';

/**
 * Site UI strings only.
 *
 * Article text lives in `blog-content`; this dictionary is the chrome around
 * it. `ja` is the source of truth: its keys define `UIKey`, and `en` is typed
 * as `Record<UIKey, string>` so a missing English string is a type error.
 */
const ja = {
  'site.title': 'chiba-yuki blog',
  'site.description': 'Astro と GitHub Pages で運用している、日英バイリンガルの技術ブログ。',

  'nav.home': 'ホーム',
  'nav.posts': '記事',
  'nav.tags': 'タグ',
  'nav.rss': 'RSS',
  'nav.skipToContent': '本文へスキップ',

  'home.latestPosts': '最新の記事',
  'home.allTags': 'タグ一覧',

  'list.empty': 'まだ記事がありません。',
  'list.postCount': '記事',

  'post.readMore': '続きを読む',
  'post.publishedOn': '公開日',
  'post.updatedOn': '更新日',
  'post.tags': 'タグ',
  'post.author': '著者',
  'post.backToList': '記事一覧へ戻る',
  'post.draft': '下書き',
  'post.scheduled': '予約公開',

  'tag.heading': 'タグ',
  'tag.postsIn': 'の記事',
  'tag.backToTags': 'タグ一覧へ戻る',

  'lang.label': '言語',
  'lang.switchTo': '英語で読む',
  'lang.notTranslated': 'この記事は英語に翻訳されていません（英語版トップへ移動します）',

  'comments.heading': 'コメント',

  'rss.title': 'chiba-yuki blog',
  'rss.description': 'Astro と GitHub Pages で運用している技術ブログの日本語版フィード。',

  'footer.sourceApp': 'サイトのソース',
  'footer.sourceContent': '記事のソース',

  'notFound.title': 'ページが見つかりません',
  'notFound.description': 'お探しのページは存在しないか、移動した可能性があります。',
  'notFound.backHome': 'ホームへ戻る',
} as const;

export type UIKey = keyof typeof ja;

const en: Record<UIKey, string> = {
  'site.title': 'chiba-yuki blog',
  'site.description':
    'A bilingual engineering blog, built with Astro and published on GitHub Pages.',

  'nav.home': 'Home',
  'nav.posts': 'Posts',
  'nav.tags': 'Tags',
  'nav.rss': 'RSS',
  'nav.skipToContent': 'Skip to content',

  'home.latestPosts': 'Latest posts',
  'home.allTags': 'Tags',

  'list.empty': 'No posts yet.',
  'list.postCount': 'posts',

  'post.readMore': 'Read more',
  'post.publishedOn': 'Published',
  'post.updatedOn': 'Updated',
  'post.tags': 'Tags',
  'post.author': 'Author',
  'post.backToList': 'Back to all posts',
  'post.draft': 'Draft',
  'post.scheduled': 'Scheduled',

  'tag.heading': 'Tag',
  'tag.postsIn': 'posts',
  'tag.backToTags': 'Back to all tags',

  'lang.label': 'Language',
  'lang.switchTo': '日本語で読む',
  'lang.notTranslated': 'No Japanese translation available (goes to the Japanese home page)',

  'comments.heading': 'Comments',

  'rss.title': 'chiba-yuki blog',
  'rss.description': 'English feed of a bilingual engineering blog built with Astro.',

  'footer.sourceApp': 'Site source',
  'footer.sourceContent': 'Article source',

  'notFound.title': 'Page not found',
  'notFound.description': 'The page you are looking for does not exist or has moved.',
  'notFound.backHome': 'Back to home',
};

export const ui = { ja, en } satisfies Record<Locale, Record<UIKey, string>>;
