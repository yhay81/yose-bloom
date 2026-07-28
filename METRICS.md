# Metrics

Yose Bloomは登録を要求しません。作成、投稿、締切、開封はD1の業務行から集計し、訪問と共有だけをブラウザ生成の匿名セッションIDで補います。人数や利用を推測値で補完しません。

## Product metrics

| Metric                     | Source                          | Meaning                    |
| -------------------------- | ------------------------------- | -------------------------- |
| `users`                    | distinct `visited` session      | 匿名の訪問端末             |
| `bouquets_created`         | `bouquets`                      | 作成された花束             |
| `shared_bouquets`          | distinct `share_copied` context | URLがコピーされた花束      |
| `bouquets_with_blooms`     | bloom集約                       | 1輪以上集まった花束        |
| `bouquets_with_ten_blooms` | bloom集約                       | 10輪以上集まった花束       |
| `blooms_saved`             | `blooms`                        | 現在保持中のメッセージ     |
| `closed_bouquets`          | bouquet status                  | 幹事が受付を閉じた花束     |
| `revealed_bouquets`        | `revealed_at`                   | 受取人が初めて開封した花束 |
| `repeat_organizers`        | creator session集約             | 2件以上作った匿名幹事      |
| `returns`                  | distinct `returned` session     | 別日に再訪した端末         |

## Funnel

- Creation: `bouquets_created / users`
- Share: `shared_bouquets / bouquets_created`
- First contribution: `bouquets_with_blooms / bouquets_created`
- Collection depth: `bouquets_with_ten_blooms / bouquets_created`
- Completion: `closed_bouquets / bouquets_with_blooms`
- Delivery: `revealed_bouquets / closed_bouquets`

分母が0の比率は`null`として扱い、0%と表示しません。

## Data and retention

- 業務データ: 贈る相手の表示、用途、一言、包み紙、参加者の表示名、本文、花、権限鍵のSHA-256、作成者の匿名セッションID
- 匿名イベント: session ID、操作名、花束IDまたは`home`、発生日
- 非収集: 写真、住所、メールアドレス、電話番号、支払情報、IPアドレス、User-Agent
- 保持: 花束と本文35日、匿名イベント120日
- 出力: 集計値だけを公開判断に使い、本文と識別子をレポートへ出さない

## Revenue handoff

公開実験では決済しない。`EXPERIMENT.md`の利用・支払意思条件を満たした後、個人運営のまま小さな有料機能を検証する。継続収益とサポート責任が生じた段階で`haya-inc`管理への移管を判断する。
