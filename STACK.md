# Stack

## Yose Bloom selection

- Runtime: Cloudflare Workers
- Routing/API: Hono
- Server UI: Hono JSX
- Tooling: Vite+ (`vite-plus`, Vite互換)
- Persistence: 花束、本文、hash化した権限鍵、匿名集計をD1
- Authentication: Better Authは不採用。花束単位の幹事鍵、受取鍵、投稿編集鍵で権限を分け、全参加者の登録を避ける
- Assets: 花と紙の造形はHTML/CSS、操作は小さなES modules。外部フォント、画像CDN、分析SDKなし
- Tests: VitestによるWorker/API contract、実ブラウザによるデスクトップ・モバイルの贈答フロー
- Deployment: Wrangler、Workers Assets、D1 migrations、scheduled cleanup

## Why no Better Auth

中核ジョブは、一回限りの花束に多人数が短文を一つずつ追加することです。アカウントは参加摩擦を増やし、保持する本人情報と復旧責任も増やします。利用者が継続プロフィール、履歴同期、課金管理を必要とする証拠が得られた段階で再評価します。

## Quality constraints

- Node.js 24 LTS、npm lockfile、依存バージョン固定
- formatting、lint、型検査、テスト、build、high severity auditを公開前に必須化
- Cloudflare監視は有効、本文と秘密鍵をログへ出さない
- privateページを検索とキャッシュから除外
- GitHub Actionsでpush/PRごとに同じ監査を再実行
