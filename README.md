# blog-app

[blog.chiba-yuki.com](https://blog.chiba-yuki.com) の **アプリケーション本体**。
Astro 5 で静的サイトを生成し、GitHub Pages に配信する。

記事は入っていない。記事・画像・マスタデータは別リポジトリ
**[ChibaYuki347/blog-content](https://github.com/ChibaYuki347/blog-content)** にあり、
ビルド時に `./content` へチェックアウトして読み込む。

設計の全体像は [`docs/design.md`](docs/design.md) を参照。

> [English summary](#english-summary) is at the bottom.

---

## なぜ 2 リポジトリなのか（そして submodule ではないのか）

記事とコードは**リリースサイクルが違う**。コードは月に数回慎重に変え、記事は週に何度も気軽に変えたい。
同じリポジトリに置くと、誤字修正 1 つで lint / typecheck / build が全部走る。

```
[blog-content] main に push
      │  validate（frontmatter / タグ / 画像 / 翻訳整合）
      ▼
   repository_dispatch (event_type: content-updated)
      │
      ▼
[blog-app] deploy.yml
   1. checkout blog-app
   2. checkout blog-content → ./content   ← public なのでトークン不要
   3. npm ci && npm run build
   4. upload-pages-artifact → deploy-pages
```

**git submodule を使わない理由**: submodule は記事を出すたびに `blog-app` 側へポインタ更新コミットが必要になる。
それではリポジトリを分けた意味がない。`actions/checkout` を 2 回走らせれば、`blog-app` にコミットは 1 つも増えない。

その結果:

| ワークフロー | 起動条件 | 記事更新で走るか |
|---|---|---|
| `ci.yml`（typecheck / format / build） | **PR のみ** + `workflow_dispatch` | ❌ 走らない |
| `deploy.yml`（build + deploy） | `main` push / `repository_dispatch` / 手動 / 日次 cron | ✅ 走る |

`content/` は `.gitignore` 済み。**絶対にコミットしないこと。**

---

## ローカル開発

必要なもの: **Node 22 以上**（`.nvmrc` あり）と git。

```bash
git clone https://github.com/ChibaYuki347/blog-app
cd blog-app

npm ci                  # 依存関係
npm run content:pull    # blog-content を ./content に clone / 更新
npm run dev             # http://localhost:4321
```

`npm run content:pull` は冪等で、Windows / Linux / macOS どれでも動く。

- `./content` が無ければ `git clone --depth 1`
- あれば `git fetch` + `git reset --hard origin/main`（`./content` はビルド入力であり、編集する場所ではない）
- 別ブランチを見たいとき: `npm run content:pull -- --branch draft/foo`

### スクリプト

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバ |
| `npm run build` | `dist/` に静的サイトを生成 |
| `npm run preview` | ビルド結果をローカル配信 |
| `npm run content:pull` | `blog-content` を `./content` へ取得 |
| `npm run typecheck` | `astro check` |
| `npm run format` / `npm run format:check` | Prettier |

### 開発時のドラフト表示

`astro dev` では `draft: true` と未来日の `pubDate` の記事も**表示される**（執筆プレビューのため）。
本番ビルド（`astro build`）では常に除外される。予約公開は `deploy.yml` の日次 cron（JST 06:00）で反映される。

---

## ディレクトリ構成

```
src/
├─ content.config.ts          Content Collections スキーマ（Zod）
├─ i18n/
│  ├─ locales.ts              ロケール定義
│  ├─ ui.ts                   UI 文言辞書（ja が正、en は型で欠落を検出）
│  └─ utils.ts                getLocaleFromUrl / useTranslations / localizePath
├─ lib/
│  ├─ posts.ts                lang / translationKey の導出、公開判定、翻訳ペア解決
│  ├─ masters.ts              tags.yaml / authors/*.yaml の読み込み
│  ├─ site.ts                 サイト定数 + giscus 設定
│  └─ pages/                  ja/en 共通のページロジック（home / post / tag / rss）
├─ layouts/BaseLayout.astro   canonical / hreflang / OG / Twitter
├─ components/
│  ├─ pages/                  HomePage / PostPage / TagPage（ja/en 共用ビュー）
│  ├─ LanguageSwitcher.astro
│  └─ Comments.astro          giscus
└─ pages/                     ルートは薄いラッパーのみ
```

`src/pages/*` は「ロケールを指定して `src/lib/pages/*` と `src/components/pages/*` を呼ぶだけ」に保つ。
ja と en のロジックが分岐しないようにするため。

---

## i18n

日本語がデフォルトロケールで、URL プレフィックスを持たない。

| ページ | ja | en |
|---|---|---|
| トップ | `/` | `/en/` |
| 記事 | `/posts/<slug>/` | `/en/posts/<slug>/` |
| タグ | `/tags/<tag>/` | `/en/tags/<tag>/` |
| RSS | `/rss.xml` | `/en/rss.xml` |

- 記事一覧は**その言語に存在する記事のみ**。フォールバックも機械翻訳もしない。
- 言語スイッチャーは、翻訳が無ければもう一方の**トップページ**へリンクし、`title` / `aria-label` で未翻訳であることを示す。
- `hreflang` は**実在する翻訳のぶんだけ**出力する。`x-default` は ja（ja が無い記事は en）を指す。

---

## コンテンツの契約

`blog-content` 側のディレクトリ構造:

```
posts/<slug>/index.ja.md      日本語版
posts/<slug>/index.en.md      英語版（任意）
posts/<slug>/images/*         翻訳間で共有
authors/<id>.yaml             name / bio を ja+en で持つ
tags.yaml                     タグ slug → { ja, en }
```

frontmatter:

| キー | 型 | 必須 |
|---|---|---|
| `title` | string（80 文字以内） | ✅ |
| `description` | string（160 文字以内） | ✅ |
| `pubDate` | date | ✅ |
| `updatedDate` | date | |
| `tags` | string[]（既定 `[]`） | |
| `author` | string（既定 `yuki`） | |
| `heroImage` | 相対パス | |
| `draft` | boolean（既定 `false`） | |

### `lang` と `translationKey` は frontmatter に書かない

これらは**ファイルパスから機械的に導出**する。

```
posts/2026-08-18-hello-world/index.ja.md
      └── translationKey ───┘       └ lang

→ Collection id: "ja/2026-08-18-hello-world"
```

執筆者が書けてしまうと、翻訳ペアの間で不整合が起きうる。導出にすればその事故が原理的に起きない。
`blog-content` 側のバリデータは、これらを frontmatter に書いた場合エラーにする。

---

## コメント（giscus）

GitHub Discussions がバックエンド。追加のインフラも DB も認証実装も不要。

| 項目 | 値 |
|---|---|
| ホスト先 | `ChibaYuki347/blog-content` |
| カテゴリ | `Announcements` |
| マッピング | `specific` + `data-term={translationKey}` |

**`specific` マッピングは意図的**。ja 版と en 版のコメントが **1 つのスレッドに集約**される。
`pathname` マッピングだと言語ごとにスレッドが分断されてしまう。

設定値（repo id / category id）は public リポジトリの public な ID なので
[`src/lib/site.ts`](src/lib/site.ts) に既定値としてコミット済み。秘匿は不要。
フォークして別の Discussions に向けたい場合のみ、環境変数で上書きする（[`.env.example`](.env.example) 参照）。

```
PUBLIC_GISCUS_REPO_ID
PUBLIC_GISCUS_CATEGORY
PUBLIC_GISCUS_CATEGORY_ID
```

いずれかを空にすると `<Comments />` は**何も描画しない**（壊れた script タグを出さない）。

### カテゴリについて

設計時は `Comments` カテゴリを新設する想定だったが、Discussions 有効化時に自動生成される
`Announcements` が既に announcement 型（メンテナのみスレッド作成可）で giscus の推奨条件を満たしていたため、
そのまま流用している。**後から UI でカテゴリ名を `Comments` にリネームしても node ID は変わらない**ので、
リネームしてもコード変更は不要。

### ID を取り直す / 変更する場合

1. https://giscus.app を開く
2. リポジトリに `ChibaYuki347/blog-content` を入力
3. マッピングは **「特定の用語」(`specific`)** を選ぶ
4. カテゴリに `Announcements` を選ぶ
5. 生成された `data-repo-id` / `data-category-id` を控える

### ⚠️ 残る手動作業

**[giscus アプリ](https://github.com/apps/giscus) を `ChibaYuki347/blog-content` にインストールする必要がある。**
これは API で代行できない。未インストールの間はウィジェット部分に
「giscus is not installed」と表示されるが、**ビルドもページ表示も壊れない**。

---

## 独自ドメイン設定

### ⚠️ 現状ブロッカーと暫定 URL

`chiba-yuki.com` は Azure DNS のネームサーバに委任済みだが**ゾーンが応答しない**（lame delegation）。
ゾーンを作り直すまで `blog.chiba-yuki.com` は名前解決できない。詳細は [`docs/design.md`](docs/design.md) の 7 章。

現在の配信先は暫定 URL **`https://chibayuki347.github.io/blog-app/`**。
Pages は Actions デプロイ（`build_type: workflow`）で運用しており、`public/CNAME` は
成果物として配信されるだけで**リポジトリのカスタムドメイン設定を自動では変更しない**（API 上 `cname: null`）。
したがってカスタムドメインへのリダイレクトは起きず、暫定 URL でサイトに到達できる。

ただし `site` が `https://blog.chiba-yuki.com` で `base` を持たないため、暫定 URL では
CSS と内部リンクが `/_astro/…` `/posts/…` のようにドメイン直下を指す。
**スタイルが当たらず、内部リンクは 404 になる。** これは想定どおりで、独自ドメインが有効になれば解消する。

暫定 URL で見た目まで確認したい場合のみ、`astro.config.mjs` に `base: '/blog-app'` を
一時的に足してビルドする（**この変更はコミットしないこと**）。

### DNS 復旧後の手順

1. **DNS**（`chiba-yuki.com` のゾーンを作成し直す）
   ```
   blog   CNAME   chibayuki347.github.io.
   ```
2. Settings → Pages で **カスタムドメインに `blog.chiba-yuki.com` を設定**
   （`public/CNAME` は既に成果物として配信されている）
3. 証明書が発行されたら **Enforce HTTPS** を有効化
4. アカウント設定で**ドメイン検証**（Verified domain）を行い、乗っ取りを防ぐ
5. `astro.config.mjs` の `site` は `https://blog.chiba-yuki.com`（`base` は不要）— 設定済み

---

## CI / CD

### `ci.yml` — PR のみ

`pull_request`（+ `workflow_dispatch`）でのみ起動。format check → typecheck → build。
**記事更新では一切走らない。これがリポジトリ分離の核心。**

### `deploy.yml` — ビルドと配信

| トリガー | 用途 |
|---|---|
| `push` (`main`) | アプリ側の変更 |
| `repository_dispatch` (`content-updated`) | 記事の更新 |
| `workflow_dispatch` | 手動 |
| `schedule` (`0 21 * * *` = JST 06:00) | 予約公開の反映 |

`concurrency: { group: pages, cancel-in-progress: true }` で同時デプロイを防ぐ。

アクションのバージョンは 2026-08-18 時点の最新（`checkout@v7` / `setup-node@v7` /
`configure-pages@v6` / `upload-pages-artifact@v5` / `deploy-pages@v5`）。
v4 系は Node 20 ベースで deprecation 警告が出るため使わない。

### ⚠️ 残る手動作業: GitHub App

`blog-content` から `blog-app` へ `repository_dispatch` を送るには、
`blog-app` の **Contents: Write** 権限を持つ GitHub App が必要。

1. GitHub App を作成し、権限を `blog-app` の Contents: Write のみに絞る
2. `ChibaYuki347/blog-app` と `ChibaYuki347/blog-content` にインストール
3. `blog-content` に Variable `BLOG_APP_ID` と Secret `BLOG_APP_PRIVATE_KEY` を登録

未設定の間は dispatch が発火しないだけで、`push` / 手動 / 日次 cron でのデプロイは動く。
PAT より GitHub App を推奨する理由は、有効期限切れと個人アカウント依存を避けられるため。

---

## English summary

`blog-app` is the **application** half of a deliberately split blog:

- **This repo** — Astro 5 site, layouts, i18n UI strings, CI/CD. Changes rarely.
- **[blog-content](https://github.com/ChibaYuki347/blog-content)** — articles, images, tag/author master data. Changes often.

The content repo is checked out into `./content` by a *second* `actions/checkout` at build
time. It is **not** a git submodule: a submodule would require a pointer-bump commit here for
every article, which defeats the entire purpose. As a result `ci.yml` (typecheck, format,
build) runs on **pull requests only** and never on content updates.

```bash
npm ci
npm run content:pull   # clone/update ./content from blog-content
npm run dev            # http://localhost:4321
```

**Bilingual routing** — Japanese is the default locale and has no URL prefix; English lives
under `/en/`. Listings only ever show posts that exist in that locale (no fallback, no machine
translation), and `hreflang` alternates are emitted only for locales where a translation
actually exists, with `x-default` pointing at Japanese.

**`lang` and `translationKey` are not frontmatter fields.** They are derived from the file
path (`posts/<slug>/index.<lang>.md`) so a translation pair can never disagree with itself.

**Comments** use giscus against `blog-content`'s Discussions with `specific` mapping keyed by
`translationKey`, so the Japanese and English versions of an article share one thread.

**Remaining manual steps**: fix the `chiba-yuki.com` DNS zone and set the custom domain in the
Pages settings, install the [giscus app](https://github.com/apps/giscus) on `blog-content`, and
create the GitHub App that lets `blog-content` dispatch to this repo. None of these break the
build while outstanding. Until the domain is live the site is served at
`https://chibayuki347.github.io/blog-app/`, where it is reachable but unstyled — `site` has no
`base`, so asset and link paths resolve at the domain root.
