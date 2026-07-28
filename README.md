# Yose Bloom

みんなの短いメッセージを一輪ずつ集め、非公開の花束として贈る日本語のオンライン寄せ書きです。

- サービス: <https://yose-bloom.yusuke8h.workers.dev>
- 使い方: <https://yose-bloom.yusuke8h.workers.dev/guide>
- プライバシー: <https://yose-bloom.yusuke8h.workers.dev/privacy>
- 運営: [yhay81](https://github.com/yhay81)

## Product boundary

幹事は贈る相手、用途、一言、包み紙を選び、書き込みURLを共有します。参加者は登録なしで表示名、140字以内のメッセージ、花を一輪だけ保存・再編集できます。幹事が受付を閉じるまで受取URLでは本文を開けず、閉じた後に受取人が花束をほどきます。

公開一覧、参加者プロフィール、写真・動画、住所、メール送信、ギフト、決済、印刷、PDF出力は扱いません。花束ページは`noindex`で、作成から35日後に自動削除します。

## Local development

Node.js 24 LTSとnpm 11を使います。

```powershell
npm ci
npx wrangler d1 migrations apply yose-bloom --local
npm run dev
```

## Verification

```powershell
npm run release:check
npm run check
npm test
npm run build
npm audit --audit-level=high
```

## Deployment

```powershell
npx wrangler d1 migrations apply yose-bloom --remote
npm run deploy
npm run indexnow
npm run metrics
```

## Documents

- [EXPERIMENT.md](EXPERIMENT.md): 対象ジョブ、反証可能な公開判定
- [METRICS.md](METRICS.md): 実利用指標と収益判断
- [PRIVACY.md](PRIVACY.md): 保存データと削除境界
- [SECURITY.md](SECURITY.md): 秘密URL、入力制約、運用上の注意
- [STACK.md](STACK.md): 共通技術選択と例外
- [DECISIONS.md](DECISIONS.md): 重要な製品判断
