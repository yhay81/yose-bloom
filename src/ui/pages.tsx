import { product } from "../config/product";
import { Layout } from "./layout";

const flowerNames = ["cosmos", "tulip", "daisy", "poppy", "bell", "leaf"] as const;
const flowerLabels = {
  bell: "ベルフラワー",
  cosmos: "コスモス",
  daisy: "デイジー",
  leaf: "葉",
  poppy: "ポピー",
  tulip: "チューリップ",
} as const;

function Flower({
  className = "",
  index,
  name,
}: {
  className?: string;
  index: number;
  name: (typeof flowerNames)[number];
}) {
  return (
    <span
      aria-hidden="true"
      class={`flower flower-${name} flower-${index} ${className}`.trim()}
      data-flower={name}
    >
      <i class="petal petal-a"></i>
      <i class="petal petal-b"></i>
      <i class="petal petal-c"></i>
      <i class="petal petal-d"></i>
      <b></b>
      <em></em>
    </span>
  );
}

function BouquetArt({ compact = false }: { compact?: boolean }) {
  return (
    <div aria-hidden="true" class={`bouquet-art${compact ? " compact" : ""}`}>
      <div class="stems">
        <i></i>
        <i></i>
        <i></i>
        <i></i>
        <i></i>
        <i></i>
      </div>
      {flowerNames.map((name, index) => (
        <Flower index={index + 1} name={name} />
      ))}
      <div class="wrap-paper">
        <i></i>
        <i></i>
        <b></b>
      </div>
    </div>
  );
}

export function HomePage() {
  return (
    <Layout>
      <section class="studio" id="create">
        <div class="studio-canvas" data-theme="garden">
          <div class="canvas-label">
            <span class="paper-tab">FOR YOU</span>
            <span id="preview-count">6 BLOOMS</span>
          </div>
          <BouquetArt />
          <div class="canvas-card">
            <span id="preview-occasion">ありがとう</span>
            <strong id="preview-recipient">あなたへ</strong>
            <p id="preview-prompt">一輪ずつ、ことばが集まります。</p>
          </div>
          <div class="paper-shadow"></div>
        </div>

        <form class="maker" id="create-form">
          <header class="maker-heading">
            <div class="step-mark">01</div>
            <div>
              <p>新しい花束</p>
              <h1>{product.headline}</h1>
            </div>
          </header>

          <label class="field">
            <span>贈る相手</span>
            <input
              autocomplete="off"
              id="recipient"
              maxlength={30}
              placeholder="さくらさんへ"
              required
              type="text"
            />
          </label>

          <fieldset class="choice-field">
            <legend>きっかけ</legend>
            <div class="occasion-picker">
              <label>
                <input checked name="occasion" type="radio" value="farewell" />
                <span>送別</span>
              </label>
              <label>
                <input name="occasion" type="radio" value="birthday" />
                <span>誕生日</span>
              </label>
              <label>
                <input name="occasion" type="radio" value="thanks" />
                <span>感謝</span>
              </label>
              <label>
                <input name="occasion" type="radio" value="graduation" />
                <span>卒業</span>
              </label>
              <label>
                <input name="occasion" type="radio" value="cheer" />
                <span>応援</span>
              </label>
              <label>
                <input name="occasion" type="radio" value="other" />
                <span>その他</span>
              </label>
            </div>
          </fieldset>

          <label class="field">
            <span>
              みんなへの一言 <small>任意</small>
            </span>
            <textarea
              id="prompt"
              maxlength={100}
              placeholder="一緒に過ごした思い出を、一言ずつお願いします。"
              rows={2}
            ></textarea>
            <small class="counter" id="prompt-count">
              0 / 100
            </small>
          </label>

          <fieldset class="choice-field">
            <legend>包み紙</legend>
            <div class="theme-picker">
              <label class="theme-garden">
                <input checked name="theme" type="radio" value="garden" />
                <span>
                  <i></i>庭
                </span>
              </label>
              <label class="theme-sunset">
                <input name="theme" type="radio" value="sunset" />
                <span>
                  <i></i>
                  夕映
                </span>
              </label>
              <label class="theme-meadow">
                <input name="theme" type="radio" value="meadow" />
                <span>
                  <i></i>
                  草原
                </span>
              </label>
              <label class="theme-night">
                <input name="theme" type="radio" value="night" />
                <span>
                  <i></i>夜
                </span>
              </label>
            </div>
          </fieldset>

          <label class="honeypot" aria-hidden="true">
            Website
            <input autocomplete="off" id="website" tabindex={-1} type="text" />
          </label>

          <button class="button primary" id="create-button" type="submit">
            <span class="button-flower" aria-hidden="true">
              ✿
            </span>
            集めるURLをつくる
            <span aria-hidden="true">→</span>
          </button>
          <p class="form-note">
            登録不要 <i></i> 35日後に自動削除 <i></i> 最大50輪
          </p>
          <p class="action-status" id="create-status" aria-live="polite"></p>
        </form>
      </section>
      <script src="/home.js?v=1" type="module"></script>
    </Layout>
  );
}

export function BouquetPage({ bouquetId, recipient }: { bouquetId: string; recipient: string }) {
  const canonical = `${product.url}/b/${bouquetId}`;
  return (
    <Layout canonical={canonical} noindex title={`${recipient}の花束 | ${product.name}`}>
      <section class="bouquet-workspace" data-bouquet-id={bouquetId} id="bouquet-app">
        <header class="bouquet-toolbar">
          <div class="recipient-chip">
            <span class="tiny-flower" aria-hidden="true">
              ✿
            </span>
            <div>
              <small>FOR</small>
              <strong>{recipient}</strong>
            </div>
          </div>
          <div class="toolbar-actions">
            <span class="status-pill" id="bouquet-status">
              受付中
            </span>
            <button class="button compact" id="copy-contribute-button" type="button">
              URLをコピー
            </button>
          </div>
        </header>

        <div class="bouquet-grid">
          <section class="live-bouquet" data-theme="garden" id="bouquet-stage">
            <div class="live-topline">
              <span id="occasion-label">花束</span>
              <strong id="bloom-count">0輪</strong>
            </div>
            <div class="dynamic-bouquet" id="bouquet-visual" aria-label="集まった花"></div>
            <div class="empty-vase" id="empty-bouquet">
              <BouquetArt compact />
              <p>最初の一輪を待っています。</p>
            </div>
            <div class="prompt-note" id="prompt-note" hidden></div>
          </section>

          <aside class="write-card">
            <div class="write-heading">
              <span class="step-mark">＋</span>
              <div>
                <p>ADD A BLOOM</p>
                <h1>一輪を添える</h1>
              </div>
            </div>
            <form id="bloom-form">
              <label class="field">
                <span>お名前・ニックネーム</span>
                <input
                  autocomplete="name"
                  id="bloom-name"
                  maxlength={20}
                  placeholder="あおい"
                  required
                  type="text"
                />
              </label>
              <label class="field">
                <span>メッセージ</span>
                <textarea
                  id="bloom-message"
                  maxlength={140}
                  placeholder="一緒に働けてうれしかったです。新しい場所でも応援しています！"
                  required
                  rows={5}
                ></textarea>
                <small class="counter" id="message-count">
                  0 / 140
                </small>
              </label>
              <fieldset class="choice-field">
                <legend>一輪を選ぶ</legend>
                <div class="flower-picker">
                  {flowerNames.map((name, index) => (
                    <label>
                      <input
                        aria-label={flowerLabels[name]}
                        checked={index === 0}
                        name="flower"
                        type="radio"
                        value={name}
                      />
                      <span>
                        <Flower index={index + 1} name={name} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label class="honeypot" aria-hidden="true">
                Website
                <input autocomplete="off" id="bloom-website" tabindex={-1} type="text" />
              </label>
              <button class="button primary" id="save-bloom-button" type="submit">
                この一輪を添える
                <span aria-hidden="true">→</span>
              </button>
              <p class="action-status" id="bloom-status-message" aria-live="polite"></p>
            </form>
            <button class="report-link" id="report-button" type="button">
              不適切な花束を報告
            </button>
          </aside>
        </div>

        <section class="owner-desk" hidden id="owner-panel">
          <header>
            <div>
              <p>ORGANIZER DESK</p>
              <h2>幹事の机</h2>
            </div>
            <span>この欄は幹事リンクでだけ表示されます</span>
          </header>
          <div class="owner-link-grid">
            <article>
              <span class="link-icon">↗</span>
              <div>
                <small>みんなに送る</small>
                <strong>書き込みURL</strong>
              </div>
              <button class="button compact" id="owner-copy-contribute" type="button">
                コピー
              </button>
            </article>
            <article>
              <span class="link-icon gift">◇</span>
              <div>
                <small>本人に渡す</small>
                <strong>受取URL</strong>
              </div>
              <button class="button compact" id="copy-reveal-button" type="button">
                コピー
              </button>
            </article>
          </div>
          <div class="owner-message-list" id="owner-message-list"></div>
          <div class="owner-controls">
            <button class="button primary compact" id="toggle-status-button" type="button">
              受付を締め切る
            </button>
            <button class="button compact" id="copy-owner-button" type="button">
              幹事リンクをコピー
            </button>
            <button class="text-button danger" id="delete-bouquet-button" type="button">
              花束を削除
            </button>
          </div>
          <p class="action-status" id="owner-status-message" aria-live="polite"></p>
        </section>
      </section>
      <script src="/bouquet.js?v=1" type="module"></script>
    </Layout>
  );
}

export function RevealPage({ bouquetId, recipient }: { bouquetId: string; recipient: string }) {
  const canonical = `${product.url}/r/${bouquetId}`;
  return (
    <Layout canonical={canonical} noindex title={`${recipient}へ | ${product.name}`}>
      <section class="reveal-room" data-bouquet-id={bouquetId} id="reveal-app">
        <div class="reveal-gate" id="reveal-gate">
          <div class="wrapped-bouquet" aria-hidden="true">
            <BouquetArt compact />
            <span class="ribbon"></span>
          </div>
          <div class="gift-tag">
            <small>FOR YOU</small>
            <strong>{recipient}</strong>
          </div>
          <button class="button primary" id="open-bouquet-button" type="button">
            花束をほどく
            <span aria-hidden="true">✿</span>
          </button>
          <p class="action-status" id="reveal-status" aria-live="polite"></p>
        </div>
        <div class="revealed-bouquet" hidden id="revealed-bouquet">
          <header>
            <span id="reveal-occasion">ことばの花束</span>
            <h1 id="reveal-recipient">{recipient}</h1>
            <p id="reveal-prompt"></p>
          </header>
          <div class="message-garden" id="message-garden"></div>
          <a class="button compact" href="/">
            自分も花束をつくる
          </a>
        </div>
      </section>
      <script src="/reveal.js?v=1" type="module"></script>
    </Layout>
  );
}

export function GuidePage() {
  return (
    <Layout title={`使い方 | ${product.name}`}>
      <article class="guide-board">
        <header>
          <BouquetArt compact />
          <div>
            <span>3つのURLだけ</span>
            <h1>集めて、閉じて、贈る。</h1>
          </div>
        </header>
        <ol class="guide-steps">
          <li>
            <span>01</span>
            <div class="guide-icon share" aria-hidden="true">
              ↗
            </div>
            <h2>みんなに配る</h2>
            <p>幹事が花束を作り、書き込みURLを参加者へ送ります。</p>
          </li>
          <li>
            <span>02</span>
            <div class="guide-icon bloom" aria-hidden="true">
              ✿
            </div>
            <h2>一輪ずつ集める</h2>
            <p>参加者は登録なしで、名前と140字の一言を添えます。</p>
          </li>
          <li>
            <span>03</span>
            <div class="guide-icon gift" aria-hidden="true">
              ◇
            </div>
            <h2>本人へ贈る</h2>
            <p>受付を閉じてから、別の受取URLを本人だけに渡します。</p>
          </li>
        </ol>
        <section class="guide-boundaries">
          <div>
            <strong>保存は35日</strong>
            <p>期限を過ぎると花束とメッセージを自動削除します。</p>
          </div>
          <div>
            <strong>写真も住所も不要</strong>
            <p>保存する内容を表示名と短文に絞っています。</p>
          </div>
          <div>
            <strong>最大50輪</strong>
            <p>職場やクラス、小さなコミュニティで使える大きさです。</p>
          </div>
        </section>
      </article>
    </Layout>
  );
}

export function PrivacyPage() {
  return (
    <Layout title={`プライバシー | ${product.name}`}>
      <article class="prose">
        <header>
          <span class="paper-tab">PRIVACY</span>
          <h1>花束は、URLを知る人の間だけに。</h1>
        </header>
        <section>
          <h2>花束に保存する情報</h2>
          <p>
            贈る相手の表示、用途、幹事からの一言、包み紙、参加者の表示名、140字以内のメッセージ、選んだ花をD1へ保存します。写真、住所、メールアドレス、電話番号、決済情報は求めません。
          </p>
        </section>
        <section>
          <h2>3つの秘密URL</h2>
          <p>
            書き込みURL、幹事URL、受取URLを分けています。幹事と受取の秘密鍵はURLの#以降に置き、通常のHTTPリクエストや検索エンジンへ送りません。花束ページは検索対象外です。
          </p>
        </section>
        <section>
          <h2>保持と削除</h2>
          <p>
            花束とメッセージは作成から35日後に自動削除します。幹事はそれ以前に花束全体を削除でき、個別メッセージを非表示にできます。品質改善用の匿名操作イベントは120日以内に削除し、メッセージ本文やIPアドレスを含めません。
          </p>
        </section>
        <section>
          <h2>書かないでほしいもの</h2>
          <p>
            住所、連絡先、パスワードなどの秘密情報は入力しないでください。URLは投稿できません。不適切な花束は、書き込み画面から報告できます。
          </p>
        </section>
      </article>
    </Layout>
  );
}

export function MissingBouquetPage() {
  return (
    <Layout noindex title={`花束が見つかりません | ${product.name}`}>
      <article class="missing-card">
        <BouquetArt compact />
        <div>
          <h1>この花束は見つかりません。</h1>
          <p>URLが違うか、幹事が削除したか、35日の保存期限を過ぎています。</p>
          <a class="button primary compact" href="/">
            新しい花束をつくる
          </a>
        </div>
      </article>
    </Layout>
  );
}

export function MissingPage() {
  return (
    <Layout noindex title={`ページが見つかりません | ${product.name}`}>
      <article class="missing-card">
        <BouquetArt compact />
        <div>
          <h1>ページが見つかりません。</h1>
          <p>URLを確かめるか、新しい花束をつくってください。</p>
          <a class="button primary compact" href="/">
            ホームへ戻る
          </a>
        </div>
      </article>
    </Layout>
  );
}
