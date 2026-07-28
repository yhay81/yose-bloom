import type { Child } from "hono/jsx";

import { product } from "../config/product";

type LayoutProps = {
  canonical?: string;
  children: Child;
  description?: string;
  noindex?: boolean;
  title?: string;
};

export function Layout({
  canonical = product.url,
  children,
  description = product.description,
  noindex = false,
  title = product.name,
}: LayoutProps) {
  return (
    <html itemscope itemtype="https://schema.org/WebApplication" lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="#f7f2e7" name="theme-color" />
        <meta content={description} name="description" />
        {noindex ? <meta content="noindex,nofollow,noarchive" name="robots" /> : null}
        <meta content={product.name} itemProp="name" />
        <meta content={description} itemProp="description" />
        <meta content={product.url} itemProp="url" />
        <meta content={product.applicationCategory} itemProp="applicationCategory" />
        <meta content="Any" itemProp="operatingSystem" />
        <meta content="true" itemProp="isAccessibleForFree" />
        <meta content={description} property="og:description" />
        <meta content={product.ogImage} property="og:image" />
        <meta content={product.ogImageAlt} property="og:image:alt" />
        <meta content="630" property="og:image:height" />
        <meta content="1200" property="og:image:width" />
        <meta content="ja_JP" property="og:locale" />
        <meta content={title} property="og:title" />
        <meta content="website" property="og:type" />
        <meta content={canonical} property="og:url" />
        <meta content="summary_large_image" name="twitter:card" />
        <meta content={product.ogImage} name="twitter:image" />
        <link href={canonical} rel="canonical" />
        <link href="/styles.css?v=1" rel="stylesheet" />
        <title>{title}</title>
      </head>
      <body>
        <a class="skip-link" href="#main">
          本文へ移動
        </a>
        <header class="site-header">
          <a class="brand" href="/">
            <span aria-hidden="true" class="brand-bloom">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <b></b>
            </span>
            <span>
              <strong>Yose Bloom</strong>
              <small>ヨセブルーム</small>
            </span>
          </a>
          <nav aria-label="メイン">
            <a href="/guide">使い方</a>
            <a class="nav-button" href="/#create">
              花束をつくる
            </a>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          <span>© 2026 {product.name}</span>
          <nav aria-label="フッター">
            <a href="https://tool-shelf.yusuke8h.workers.dev">ほかのツール</a>
            <a href="/privacy">プライバシー</a>
            <a href="https://github.com/yhay81/yose-bloom">GitHub</a>
          </nav>
        </footer>
      </body>
    </html>
  );
}
