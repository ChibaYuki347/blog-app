import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/**
 * Posts live in a *separate repository* (`ChibaYuki347/blog-content`) that is
 * checked out into `./content` at build time. See `scripts/content-pull.mjs`
 * and `.github/workflows/deploy.yml`.
 *
 * Directory layout (the contract with blog-content):
 *
 *   content/posts/<slug>/index.ja.md      Japanese version
 *   content/posts/<slug>/index.en.md      English version (optional)
 *   content/posts/<slug>/images/*         shared between translations
 *
 * `lang` and `translationKey` are deliberately NOT part of the frontmatter.
 * They are derived from the file path so authors cannot introduce
 * inconsistencies between a translation pair:
 *
 *   "2026-08-18-hello-world/index.ja.md"  ->  id "ja/2026-08-18-hello-world"
 *                                             lang           = "ja"
 *                                             translationKey = "2026-08-18-hello-world"
 */
const posts = defineCollection({
  loader: glob({
    pattern: '**/index.{ja,en}.{md,mdx}',
    base: './content/posts',
    generateId: ({ entry }) => {
      const normalized = entry.replace(/\\/g, '/');
      const match = /^(.+)\/index\.(ja|en)\.mdx?$/.exec(normalized);
      const slug = match?.[1];
      const lang = match?.[2];
      if (!slug || !lang) {
        throw new Error(
          `[content] Unexpected post path "${entry}". ` +
            'Posts must be "<slug>/index.ja.md" or "<slug>/index.en.md".',
        );
      }
      return `${lang}/${slug}`;
    },
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(80),
      description: z.string().max(160),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      author: z.string().default('yuki'),
      heroImage: image().optional(),
      draft: z.boolean().default(false),
    }),
});

export const collections = { posts };
