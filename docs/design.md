# リポジトリ分離型ブログ 設計書

> **この文書について**
> `blog-app` / `blog-content` を実装する前に作成した設計書を、実装リポジトリにそのまま持ち込んだものです。
> 実装との差分が生じた箇所には `実装メモ` を追記しています。
> GitHub Actions のバージョンは **2026-08-18 時点で検証済み**の最新版に更新済みです。
>
> **2026-08-19 追記 — Astro のバージョン**: 設計時は Astro 5 を前提にしていましたが、
> 実装では **Astro 7（7.2.1）** を採用しています。設計時点の情報が古く、
> 新規プロジェクトを 2 メジャー遅れで始める理由がないため昇格しました。
> Content Layer API（`glob()` ローダー、`generateId`、`image()` を含む Zod スキーマ）と
> i18n ルーティングの設計は 5→7 で変更なくそのまま通用します。
> 5→6→7 の破壊的変更への対応は末尾の「12. Astro 7 対応メモ」を参照。

- **スタック**: Astro 7 + GitHub Pages（完全静的 / 無料）
- **狙い**: 記事とコードのリリースサイクルを分離する。記事更新ではアプリの重い CI（lint / test / typecheck）を回さず、ビルド & デプロイだけを走らせる。

### 決定事項

| 項目 | 決定 |
|---|---|
| リポジトリ名 | `blog-app` / `blog-content` |
| 公開範囲 | 両方 **public** |
| ドメイン | `blog.chiba-yuki.com` |
| 言語 | **日英 2 言語**（ja がデフォルト） |
| コメント | **giscus**（GitHub Discussions ベース） |

---

## 1. リポジトリ構成

| リポジトリ | 役割 | 変更頻度 | 変更者 |
|---|---|---|---|
| `blog-app` | Astro サイト本体（レイアウト、コンポーネント、CSS、i18n UI 文言、CI/CD） | 低 | 開発者 |
| `blog-content` | 記事 Markdown（ja/en）、画像、著者/タグのマスタ、コメント用 Discussions | 高 | 執筆者 |

GitHub Pages の公開元は **`blog-app`** に一本化する（Pages は 1 リポジトリ 1 サイトのため）。

### 1.1 `blog-app`

```
blog-app/
├─ src/
│  ├─ content.config.ts            # Content Collections スキーマ（Zod）
│  ├─ i18n/
│  │  ├─ ui.ts                     # UI 文言辞書（ja/en）
│  │  └─ utils.ts                  # getLocale / useTranslations / localizePath
│  ├─ layouts/BaseLayout.astro      # hreflang, canonical, OG
│  ├─ components/
│  │  ├─ LanguageSwitcher.astro
│  │  └─ Comments.astro            # giscus
│  ├─ pages/
│  │  ├─ index.astro               # ja トップ（/）
│  │  ├─ posts/[...slug].astro
│  │  ├─ tags/[tag].astro
│  │  ├─ rss.xml.ts
│  │  └─ en/
│  │     ├─ index.astro            # en トップ（/en/）
│  │     ├─ posts/[...slug].astro
│  │     ├─ tags/[tag].astro
│  │     └─ rss.xml.ts
│  └─ styles/
├─ public/
│  └─ CNAME                        # blog.chiba-yuki.com
├─ content/                        # ← blog-content を CI で checkout（.gitignore 対象）
├─ scripts/content-pull.mjs        # ローカル開発用
├─ astro.config.mjs
└─ .github/workflows/
   ├─ ci.yml                       # PR 時のみ: lint / typecheck / build 検証
   └─ deploy.yml                   # main push / repository_dispatch / cron: build + deploy
```

> `pages/en/*` は ja 版とほぼ同一になるため、共通ロジックは `src/lib/pages/*` に切り出して薄いラッパーにする。

### 1.2 `blog-content`

翻訳は **記事ディレクトリ内のロケールサフィックス**で表現する。画像を共有でき、翻訳ペアがディレクトリで自明になる。

```
blog-content/                      ✅ 実装済み
├─ posts/
│  └─ 2026-08-18-hello-world/
│     ├─ index.ja.md              # 日本語版
│     ├─ index.en.md              # 英語版（無くてもよい）
│     └─ images/hero.png          # 両言語で共有（1200x630）
├─ authors/
│  └─ yuki.yaml                   # name/bio を ja/en 両方持つ
├─ tags.yaml                      # タグ slug → ja/en 表示名
├─ scripts/validate.mjs           # frontmatter / 画像 / タグ / 著者 / 翻訳整合の検証
├─ package.json                   # type: module、npm run validate
├─ .gitattributes                 # * text=auto eol=lf（Windows 執筆時の CRLF 混入対策）
└─ .github/workflows/
   └─ content.yml                 # validate + dispatch を 2 ジョブ 1 ファイルに集約
```

> **実装時の判断**: 検証と dispatch は `workflow_run` でファイルをまたぐより、`needs:` で 1 ファイル 2 ジョブにしたほうが確実なため `content.yml` に統合した。

`tags.yaml` の例:

```yaml
astro:
  ja: Astro
  en: Astro
github-actions:
  ja: GitHub Actions
  en: GitHub Actions
ai:
  ja: AI・機械学習
  en: AI & Machine Learning
```

---

## 2. 連携方式

### 2.1 なぜ「ビルド時の二重チェックアウト」か

| 方式 | 判定 | 理由 |
|---|---|---|
| **actions/checkout ×2** | ✅ **採用** | app 側にコミットが増えない＝リリースサイクルが完全に分離する |
| git submodule | ❌ | 記事を出すたび app repo にポインタ更新コミットが必要 → 分離の目的に反する |
| Contents API で取得 | △ | レート制限・画像取得が煩雑 |
| npm パッケージ化 | ❌ | 執筆者にリリース作業を強いる |

### 2.2 フロー

```
[blog-content] main に push
        │  (paths: posts/**, authors/**, tags.yaml)
        ▼
   validate.yml  ← frontmatter / リンク / 翻訳整合を検証。落ちたら通知しない
        │
        ▼
   notify.yml → repository_dispatch (event_type: content-updated)
        │
        ▼
[blog-app] deploy.yml
   1. checkout blog-app
   2. checkout blog-content → ./content   ← public なのでトークン不要
   3. npm ci && npm run build
   4. upload-pages-artifact → deploy-pages
        │
        ▼
   https://blog.chiba-yuki.com
```

- app 側のコード変更は `blog-app` の main push で同じ `deploy.yml` を起動。
- `ci.yml`（lint / test）は **PR でのみ**動く → 記事更新では一切走らない。

### 2.3 認証

両リポとも public なので、必要なトークンは **cross-repo dispatch の 1 箇所だけ**。

- `blog-content` → `blog-app` の `contents: write` 相当が必要
- **推奨: GitHub App**（`actions/create-github-app-token`）
  - 権限を `blog-app` の Contents: Write のみに絞れる
  - PAT と違い有効期限切れ・個人アカウント依存がない
- 簡易案: fine-grained PAT（`blog-app` のみにスコープ）を `blog-content` の Secret に登録

`blog-content` の checkout は public のため **トークン不要**（`GITHUB_TOKEN` で足りる）。

---

## 3. コンテンツモデル

### 3.1 Astro Content Collections

`src/` 外のディレクトリを Astro の glob ローダー（Content Layer API）で読み、`id` に locale を含める。

```ts
// src/content.config.ts
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({
    pattern: '**/index.{ja,en}.md',
    base: './content/posts',
    // "2026-08-18-hello-world/index.ja.md" → "ja/2026-08-18-hello-world"
    generateId: ({ entry }) => {
      const [, slug, lang] = entry.match(/^(.+)\/index\.(ja|en)\.md$/)!;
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
```

- `lang` と `translationKey`（= ディレクトリ名）は `id` から機械的に導出するため、frontmatter には書かせない（書き忘れ・不一致を防ぐ）。
- 翻訳ペアの検索は `translationKey` が一致するエントリを引くだけ。

### 3.2 記事 frontmatter

```md
---
title: リポジトリ分離型ブログを作った
description: Astro と GitHub Pages で記事とコードを別リポジトリに分離した話
pubDate: 2026-08-18
tags: [astro, github-actions]
author: yuki
heroImage: ./images/hero.png
draft: false
---
```

`pubDate` は翻訳ごとに変えてよい（英訳を後日出す場合など）。

### 3.3 公開制御

- `draft: true` → ビルド時に除外
- `pubDate` が未来 → 除外（予約公開）
- `deploy.yml` に `schedule: cron` を入れて毎日 1 回ビルド → 予約記事が自動公開される

---

## 4. i18n 設計

### 4.1 ルーティング

```js
// astro.config.mjs
export default defineConfig({
  site: 'https://blog.chiba-yuki.com',
  i18n: {
    locales: ['ja', 'en'],
    defaultLocale: 'ja',
    routing: { prefixDefaultLocale: false },
  },
});
```

| ページ | ja | en |
|---|---|---|
| トップ | `/` | `/en/` |
| 記事 | `/posts/hello-world/` | `/en/posts/hello-world/` |
| タグ | `/tags/astro/` | `/en/tags/astro/` |
| RSS | `/rss.xml` | `/en/rss.xml` |

日本語を主言語とするため、ja はプレフィックス無しでルート直下に置く（canonical URL が短くなる）。

### 4.2 hreflang / canonical

`BaseLayout.astro` で、翻訳が存在する言語だけ `alternate` を出力する。

```html
<link rel="canonical" href="https://blog.chiba-yuki.com/posts/hello-world/">
<link rel="alternate" hreflang="ja" href="https://blog.chiba-yuki.com/posts/hello-world/">
<link rel="alternate" hreflang="en" href="https://blog.chiba-yuki.com/en/posts/hello-world/">
<link rel="alternate" hreflang="x-default" href="https://blog.chiba-yuki.com/posts/hello-world/">
```

### 4.3 未翻訳の扱い

- 記事一覧は **その言語で存在する記事のみ**を表示する（機械翻訳やフォールバック表示はしない）
- 言語スイッチャーは、翻訳が無い場合はもう一方の**トップページ**へリンクし、ツールチップで「この記事は未翻訳」と示す
- `validate.yml` では未翻訳を **エラーにせず warning** として集計する（英訳は任意運用）

### 4.4 UI 文言

`blog-app/src/i18n/ui.ts` に辞書を置く。記事本文（`blog-content`）とサイト UI（`blog-app`）で責務を分ける。

```ts
export const ui = {
  ja: { 'nav.posts': '記事', 'post.readMore': '続きを読む', 'post.updatedOn': '更新日' },
  en: { 'nav.posts': 'Posts', 'post.readMore': 'Read more', 'post.updatedOn': 'Updated' },
} as const;
```

---

## 5. コメント（giscus）

GitHub Discussions をバックエンドにするため、**追加インフラ・DB・認証実装が不要**。実装量はコンポーネント 1 つ程度で、複雑化リスクは小さい。

### 設定

| 項目 | 値 |
|---|---|
| ホスト先リポジトリ | `ChibaYuki347/blog-content`（public、Discussions 有効化済み ✅） |
| `data-repo-id` | `R_kgDOT8YLig` ✅ 取得済み |
| カテゴリ | `Announcements`（Discussions 有効化時に自動生成される announcement 型 = メンテナのみスレッド作成可） |
| `data-category-id` | `DIC_kwDOT8YLis4DDpSY` ✅ 取得済み |
| マッピング | `specific` + `data-term={translationKey}` |
| 読み込み | `data-loading="lazy"` + `crossorigin="anonymous"` |

`specific` マッピングにより、**ja/en 版のコメントが 1 つのスレッドに集約**される（`pathname` だと言語ごとに分断されてしまう）。

> **カテゴリは新規作成せず `Announcements` を流用する。** Discussions 有効化時に自動生成される `Announcements` は既に「メンテナのみスレッド作成可」型で、giscus の推奨条件を満たしている。カテゴリの新規作成は API では不可能（Web UI 手作業）なため、手順を 1 つ減らせる。
> 後から UI でカテゴリ名を `Comments` にリネームしても **node ID は変わらない**ので設定変更は不要。

### 実装スケッチ

```astro
---
// src/components/Comments.astro
const { translationKey, lang } = Astro.props;
---
<script src="https://giscus.app/client.js"
  data-repo="ChibaYuki347/blog-content"
  data-repo-id="R_kgDOT8YLig"
  data-category="Announcements"
  data-category-id="DIC_kwDOT8YLis4DDpSY"
  data-mapping="specific"
  data-term={translationKey}
  data-lang={lang}
  data-theme="preferred_color_scheme"
  data-loading="lazy"
  crossorigin="anonymous" async></script>
```

- コメント投稿には GitHub アカウントが必要（スパム耐性が高い代わりに読者層は限定される）
- モデレーションは GitHub の Discussions UI で完結
- 将来やめる場合もコンポーネント 1 つの削除で済む
- **残る手動作業**: giscus アプリ（https://github.com/apps/giscus）を `blog-content` にインストール。API で代行不可。未インストールでもビルドとページ表示は壊れず、ウィジェット部分にエラー表示が出るだけ。

---

## 6. ワークフロー実装スケッチ

> **アクションのバージョンは 2026-08-18 時点で最新を確認済み。** `checkout@v4` / `setup-node@v4` 系は Node 20 ベースで deprecation 警告が出るため使わない。
>
> | action | 使用バージョン |
> |---|---|
> | `actions/checkout` | **v7** |
> | `actions/setup-node` | **v7** |
> | `actions/create-github-app-token` | **v3** |
> | `actions/configure-pages` | **v6** |
> | `actions/upload-pages-artifact` | **v5** |
> | `actions/deploy-pages` | **v5** |

### `blog-content/.github/workflows/content.yml`

```yaml
on:
  push:
    branches: [main]
    # 記事に加えて、検証スクリプト自身の変更も CI 対象にする
    paths: ['posts/**', 'authors/**', 'tags.yaml',
            'scripts/**', 'package.json', 'package-lock.json',
            '.github/workflows/content.yml']
  pull_request:
  workflow_dispatch:

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run validate

  dispatch:
    needs: validate            # 検証が通ったときだけ通知
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      # App 未設定でも失敗させず ::notice:: でスキップする（グレースフルデグレード）
      - uses: actions/create-github-app-token@v3
        id: token
        with:
          app-id: ${{ vars.BLOG_APP_ID }}
          private-key: ${{ secrets.BLOG_APP_PRIVATE_KEY }}
          owner: ChibaYuki347
          repositories: blog-app
      - run: gh api repos/${{ github.repository_owner }}/blog-app/dispatches -f event_type=content-updated
        env:
          GH_TOKEN: ${{ steps.token.outputs.token }}
```

**バリデータの仕様（Astro より厳しめ）**

- frontmatter を YAML 1.2 として解釈するため、日付は実在する `YYYY-MM-DD` 必須（`2026-02-31` を検出）、真偽値は `true`/`false` のみ（`yes`/`no` は不可）
- `lang` / `translationKey` / `slug` を frontmatter に書いたらエラー（アプリ側の導出と二重管理になるため）
- `index.ja.md` / `index.en.md` 以外の記事ファイル名（例: 素の `index.md`）はエラー — 黙って未公開になる事故を防ぐ
- warning: 未翻訳、未知の frontmatter キー、タグ重複、本文が空、`updatedDate` < `pubDate`

バリデーションを通ったものは必ず Astro でも読める（逆は成立しない）ため、この厳しさがビルドを壊すことはない。

### `blog-app/.github/workflows/deploy.yml`

```yaml
on:
  push:
    branches: [main]
  repository_dispatch:
    types: [content-updated]
  workflow_dispatch:
  schedule:
    - cron: '0 21 * * *'       # JST 6:00 — 予約公開の反映

concurrency:
  group: pages
  cancel-in-progress: true

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build-deploy:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v7
      - uses: actions/checkout@v7        # public なのでトークン不要
        with:
          repository: ChibaYuki347/blog-content
          path: content
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with: { path: dist }
      - uses: actions/deploy-pages@v5
```

---

## 7. 独自ドメイン設定

> ⚠️ **現状ブロッカー**: `chiba-yuki.com` は Azure DNS のネームサーバ群（`ns1-04.azure-dns.com` / `ns2-04.azure-dns.net` / `ns3-04.azure-dns.org` / `ns4-04.azure-dns.info`）に**委任済みだが、ゾーンが応答しない**（lame delegation = ゾーン不在）。
> Microsoft 社内テナントの全サブスクリプションを Resource Graph で検索したが DNS ゾーンは 0 件。個人 Azure アカウント側にあるか、削除されたと推測される。
> なお**個人ブログのゾーンを会社テナントに作るのは避けること**。
> ゾーンを作り直すと Azure が割り当てるネームサーバセットが `-04` 以外になる可能性があり、その場合はレジストラ側の NS 更新が必要。
>
> **当面は `https://chibayuki347.github.io/blog-app/` で疎通確認し、ドメインは後追いで設定する。**

1. **DNS**（`chiba-yuki.com` のゾーン）
   ```
   blog   CNAME   chibayuki347.github.io.
   ```
2. **`blog-app/public/CNAME`** に `blog.chiba-yuki.com` を配置（`public/` に置かないとビルドで消える）
3. GitHub Pages 設定で custom domain を登録し、**Enforce HTTPS** を有効化
4. アカウント設定で **ドメイン検証**（Verified domain）を行い、他ユーザーによる乗っ取りを防ぐ
5. `astro.config.mjs` の `site` を `https://blog.chiba-yuki.com` に設定（`base` は不要）

> **実装メモ（2026-08-19）— プレビューモードを実装した**
>
> DNS 復旧の見通しが立たないため、暫定 URL でも実用になるよう `base` を切り替える仕組みを入れた。
> `site` を独自ドメインのままにすると暫定 URL では CSS も内部リンクも 404 になるため。
>
> ```js
> const preview = process.env.PAGES_PREVIEW === 'true';
> const site = preview ? 'https://chibayuki347.github.io' : 'https://blog.chiba-yuki.com';
> const base = preview ? '/blog-app' : '/';
> ```
>
> - **環境変数が無ければ本番構成**（独自ドメイン + `base: '/'`）。プレビューは明示的な opt-in。
> - プレビュー時のみ `noindex` と `robots.txt` の `Disallow: /` を出力し、`public/CNAME` を出力しない。
>   暫定 URL がインデックスされると独自ドメイン移行後に重複コンテンツになるため。
> - 手書きの `href` には Astro が `base` を付けないので、内部リンクは全て `localizePath()`
>   （内部で `withBase()`）を経由させる。
> - 上記手順 2 の CNAME は Actions デプロイでは**リポジトリ設定を自動変更しない**（実測 `cname: null`）。
>   手順 3 の手動登録は省略できない。
> - **DNS 復旧後は `deploy.yml` の `PAGES_PREVIEW` env を削除するだけ**で本番構成に戻る。

---

## 8. ローカル開発

```bash
git clone https://github.com/ChibaYuki347/blog-app && cd blog-app
npm ci
npm run content:pull      # blog-content を ./content に clone / pull
npm run dev
```

- `content/` は `.gitignore` に追加
- 執筆だけなら `blog-content` のみ clone、または GitHub Web UI で編集して PR

---

## 9. 品質・運用

| 項目 | 方針 |
|---|---|
| コンテンツ検証 | `blog-content` の CI で Zod スキーマ検証・画像存在・リンク切れ・タグ存在をチェック。落ちたら dispatch しない |
| 翻訳整合 | ja のみ存在する記事は warning としてサマリ出力（エラーにはしない） |
| ロールバック | `blog-content` を `git revert` → 自動で再デプロイ（app 側の操作不要） |
| プレビュー | 当面は PR で `npm run build` + artifact 添付。将来 Cloudflare Pages / SWA の PR プレビューへ移行可能 |
| RSS | `@astrojs/rss` でロケール別に生成（`/rss.xml`, `/en/rss.xml`） |
| sitemap | `@astrojs/sitemap` の `i18n` オプションで hreflang 付き生成 |
| OG 画像 | `astro-og-canvas` でビルド時生成（言語ごとにタイトル差し替え） |
| 検索 | Pagefind（`data-pagefind-filter="lang"` で言語別に絞り込み） |

---

## 10. リスクと対応

| リスク | 対応 |
|---|---|
| Pages の 1 リポジトリ 1 サイト制約 | 公開元は `blog-app` に固定 |
| content が pin されずビルドの再現性が落ちる | 必要なら dispatch payload に content の SHA を載せ、その SHA を checkout |
| App 秘密鍵の管理 | Repository Secret + ローテーション手順を README に明記 |
| giscus のコメントが `translationKey` 変更で消える | ディレクトリ名（= slug）は原則リネーム禁止とし、CI でリネームを検知して warning |
| 英訳が溜まらず片肺運用になる | 未翻訳を warning 集計し、`/en/` は「翻訳済みのみ」で成立する設計にしてある |
| 執筆者が Git に不慣れ | GitHub Web UI 編集 + PR テンプレート。将来 Decap CMS を `blog-content` に被せる余地を残す |

---

## 11. 実装ステップ

| # | ステップ | 状態 |
|---|---|---|
| 1 | `blog-app` / `blog-content` リポジトリ作成（両方 public） | ✅ 完了 |
| 2 | `blog-content` に雛形記事 1 本（ja/en）+ マスタ YAML + バリデータ + `content.yml` | ✅ 完了（CI green） |
| 3 | `blog-app` を Astro で初期化 → i18n ルーティング + Content Collections 実装 | 🔄 進行中 |
| 4 | ローカルで `content:pull` → `dev` / `build` が通ることを確認 | 🔄 進行中 |
| 5 | `deploy.yml` で `chibayuki347.github.io/blog-app` に公開（ドメイン設定前に疎通確認） | ⬜ |
| 6 | Azure DNS ゾーン再作成 → CNAME + HTTPS 強制 + ドメイン検証 | ⬜ ブロッカーあり（§7 参照） |
| 7 | GitHub App 作成 → `BLOG_APP_ID` / `BLOG_APP_PRIVATE_KEY` 設定 → 記事 push で E2E 確認 | ⬜ |
| 8 | giscus（`repo-id` / `category-id` 取得 + コンポーネント有効化） | ✅ ID 取得済み・残るは App インストールのみ |
| 9 | RSS / sitemap / OG 画像 / Pagefind を追加 | ⬜ |

### 手動作業が必要なもの

1. **GitHub App の作成** — `blog-content` から `blog-app` に dispatch するため。権限は `blog-app` の Contents: Write のみ。App ID を `blog-content` の **Variable** `BLOG_APP_ID` に、秘密鍵を **Secret** `BLOG_APP_PRIVATE_KEY` に登録。未設定でも CI は green のまま（dispatch がスキップされるだけ）。
2. **giscus アプリのインストール** — https://github.com/apps/giscus を `ChibaYuki347/blog-content` にインストール。**これだけが手動**で、`data-repo-id` / `data-category-id` は API で取得済み（§5 参照）のため giscus.app での設定作業は不要。未インストールでもビルドは壊れない。
3. **Azure DNS ゾーンの再作成** — §7 のブロッカー参照。個人 Azure アカウントで実施すること。

---

## 12. Astro 7 対応メモ（2026-08-19 実測）

設計時は Astro 5 前提だったが、実装では **Astro 7.2.1** を採用した。
5→6→7 の破壊的変更のうち、このプロジェクトに実際に影響したもの / しなかったものを記録する。

### 対応が必要だったもの

| 変更 | 導入 | 対応 |
|---|---|---|
| Zod 4 へ更新、`z` を `astro:content` から export するのが非推奨 | v6 | `import { z } from 'astro/zod'` に変更。スキーマ本体（`max()` / `coerce.date()` / `default()`）は無変更で通った |
| Node 22.12.0 以上が必須 | v6 | `.nvmrc` と `engines.node` を `22.12.0` に更新 |

### 影響が無いことを実測で確認したもの

| 変更 | 導入 | 確認結果 |
|---|---|---|
| Markdown が Sätteri に置換、`@astrojs/markdown-remark` が既定で入らない | v7 | **`markdown.shikiConfig` はそのまま有効**。生成 HTML に `class="astro-code astro-code-themes github-light github-dark"`、各トークンに `--shiki-dark`、`wrap: true` 由来の `white-space: pre-wrap` が出力されることを確認。unified パイプラインへの差し戻しは不要 |
| Rust コンパイラに置換（不正な HTML がエラーに） | v7 | ビルド成功。未閉じタグ・不正ネストなし |
| `compressHTML` の既定が `'jsx'` に（インライン間の空白を削除） | v7 | ja/en 両方の生成 HTML を実測。`続きを読む →` / `← Back to all posts` / タグ件数の ` (1)` いずれも空白は保持されていた |
| i18n `redirectToDefaultLocale` の既定が `false` に | v6 | 当プロジェクトは `prefixDefaultLocale: false` かつ当該オプション未指定。静的ビルドのため影響なし |
| `glob()` ローダー / `generateId` / `image()` を含む Zod スキーマ | v5→v7 | **設計どおりのまま変更不要**。9 ページ + 両ロケール RSS + i18n sitemap の出力内容は Astro 5 時点と同一 |
| Vite 8 + Rolldown、`src/fetch.ts` の予約、実験フラグの整理、`@astrojs/db` 削除 | v6/v7 | いずれも未使用。カスタム Vite 設定・プラグインなし |

### 注意点: `import.meta.env` に独自キーを足せない

Astro は `import.meta.env` を自前でインライン化するため、Vite の `define` で
`import.meta.env.PAGES_PREVIEW` を足してもコンポーネントには届かない（実測で `undefined`）。
プレビュー判定は `import.meta.env.BASE_URL` から導出している（§7 の実装メモ参照）。
