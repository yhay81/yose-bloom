# Security

脆弱性の報告は、公開Issueへ秘密鍵や実メッセージを貼らず、GitHubのPrivate vulnerability reportingを利用してください。

## Controls

- 128-bitの花束ID、256-bitの幹事鍵・受取鍵・投稿編集鍵
- 権限鍵はD1へSHA-256 hashだけを保存し、一定時間比較を行う
- 幹事鍵と受取鍵をURL fragmentへ置き、HTTPリクエストとreferrerへ含めない
- 書き込み、幹事、受取の権限を分離し、締切前の受取APIは本文を返さない
- JSON content type、body size、same-origin、ID、enum、文字数、URL不在、honeypotを検証
- 一つの花束を最大50輪、本文140字、表示名20字、保持35日に制限
- 幹事による個別非表示と全削除、3つの異なる匿名セッション報告後の花束非表示
- CSP、HSTS、COOP、CORP、frame拒否、MIME sniffing拒否、権限API拒否
- `noindex,nofollow,noarchive`と`Cache-Control: no-store`を私的ページとAPIへ適用
- 毎日のscheduled処理による花束35日、匿名イベント120日の期限削除

## Known boundaries

- 秘密URLを受け取った人は、その権限で操作できます。URL転送を完全には防げません。
- 自動の本文モデレーションは行いません。高エントロピーURL、URL投稿拒否、幹事非表示、報告で露出を抑えます。
- IPアドレスを保存しないため、同一人物が複数端末・セッションを使う濫用を厳密には識別しません。
- メール、外部ログイン、ファイル、決済、住所、物理配送を扱わず、攻撃面と継続責任を限定します。
