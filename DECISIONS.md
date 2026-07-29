# Decisions

## 2026-07-29: narrow the incumbent job

- Decision: 印刷・PDF・写真・ギフトを再現せず、短文を一輪として集める私的なWeb花束だけを公開する
- Reason: 既存大手の機能量と版権テンプレートへ正面から競争せず、参加摩擦と視覚的な贈答体験を最初に検証できる
- Trade-off: 物理保存や長文・写真を必要とする幹事には適さない

## 2026-07-29: no accounts

- Decision: Better Authを使わず、幹事・受取・投稿編集の256-bit秘密鍵を分ける
- Reason: 参加者登録は一回限りの寄せ書きで離脱要因になり、メールや本人情報の保有責任も増やす
- Mitigation: D1にはhashだけを保存し、幹事鍵・受取鍵はURL fragment、投稿編集鍵はlocalStorageに保持する

## 2026-07-29: seal messages until close

- Decision: 書き込みURLの公開APIは輪数だけを返し、受取APIも幹事が受付を閉じるまで本文を返さない
- Reason: 他の参加者の文面を模倣することと、受取人がサプライズを先に見ることを防ぐ
- Trade-off: 参加者は全体の内容を投稿前に確認できない

## 2026-07-29: minimize content and retention

- Decision: 表示名20字、本文140字、最大50輪、URL投稿禁止、35日自動削除
- Reason: 職場・クラス・小規模コミュニティの一言を集めるジョブに十分で、秘密情報・スパム・長期保管責任を抑えられる
- Trade-off: 長文、連絡先、資料リンク、無期限アルバムには使えない

## 2026-07-29: visual product surface

- Decision: 花、茎、包み紙、リボン、メッセージカードをHTML/CSSで描き、見出しを32px以下に保つ
- Reason: サービスの用途を説明文ではなく操作対象そのものから伝え、テーマ変更と投稿数を即時に視覚へ反映できる
- Trade-off: 写実的な花の種類より、軽さ、可変性、アクセシビリティを優先する

## 2026-07-29: publish from yhay81.com

- Decision: 正規URLを`https://yose-bloom.yhay81.com`とし、WranglerのCustom Domain設定を配信構成の正本にする
- Reason: 個人プロジェクトの公開面を`yhay81.com`へ統一し、検索、共有、将来の運営移管で変わらないサービス識別子を持たせる
- Compatibility: 旧`workers.dev`で作られた花束の秘密URLは最長35日有効なため、旧入口は2026-09-02まで残す。正規URL、OG、サイトマップ、IndexNow、Tool Shelfは即日新URLへ切り替える
- Follow-up: 期限後に有効な旧URLが残っていないことを確認し、`workers_dev`を`false`にする
