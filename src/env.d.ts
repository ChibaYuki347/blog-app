/// <reference path="../.astro/types.d.ts" />

interface ImportMetaEnv {
  /** giscus overrides; working defaults live in `src/lib/site.ts`. */
  readonly PUBLIC_GISCUS_REPO_ID?: string;
  readonly PUBLIC_GISCUS_CATEGORY?: string;
  readonly PUBLIC_GISCUS_CATEGORY_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
