import {
  apiJson,
  authorization,
  copyText,
  createFlower,
  formatExpiry,
  occasionLabels,
  readSecrets,
  sessionId,
  setStatus,
  track,
  trackVisit,
} from "./common.js";

const app = document.querySelector("#bouquet-app");
const bouquetId = app?.dataset.bouquetId ?? "";
const secrets = readSecrets(bouquetId);
const editStorageKey = `yose-bloom:bloom:${bouquetId}:v1`;
let bouquet = null;
let manager = null;

const elements = {
  bloomCount: document.querySelector("#bloom-count"),
  copyContribute: document.querySelector("#copy-contribute-button"),
  deleteBouquet: document.querySelector("#delete-bouquet-button"),
  empty: document.querySelector("#empty-bouquet"),
  form: document.querySelector("#bloom-form"),
  formStatus: document.querySelector("#bloom-status-message"),
  message: document.querySelector("#bloom-message"),
  messageCount: document.querySelector("#message-count"),
  name: document.querySelector("#bloom-name"),
  occasion: document.querySelector("#occasion-label"),
  ownerCopy: document.querySelector("#copy-owner-button"),
  ownerCopyContribute: document.querySelector("#owner-copy-contribute"),
  ownerList: document.querySelector("#owner-message-list"),
  ownerPanel: document.querySelector("#owner-panel"),
  ownerStatus: document.querySelector("#owner-status-message"),
  prompt: document.querySelector("#prompt-note"),
  report: document.querySelector("#report-button"),
  revealCopy: document.querySelector("#copy-reveal-button"),
  save: document.querySelector("#save-bloom-button"),
  stage: document.querySelector("#bouquet-stage"),
  status: document.querySelector("#bouquet-status"),
  toggle: document.querySelector("#toggle-status-button"),
  visual: document.querySelector("#bouquet-visual"),
};

const contributeUrl = `${location.origin}/b/${bouquetId}`;
const revealUrl = () =>
  secrets.reveal ? `${location.origin}/r/${bouquetId}#reveal=${secrets.reveal}` : "";
const ownerUrl = () => {
  const hash = new URLSearchParams();
  if (secrets.owner) {
    hash.set("owner", secrets.owner);
  }
  if (secrets.reveal) {
    hash.set("reveal", secrets.reveal);
  }
  return `${contributeUrl}#${hash}`;
};

const getEditRecord = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(editStorageKey) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const setFormDisabled = (disabled) => {
  elements.form?.querySelectorAll("input, textarea, button").forEach((control) => {
    control.disabled = disabled;
  });
};

const renderFlowers = (count) => {
  if (!(elements.visual instanceof HTMLElement)) {
    return;
  }
  elements.visual.replaceChildren();
  const flowerOptions = ["cosmos", "tulip", "daisy", "poppy", "bell", "leaf"];
  const visible = Math.min(Math.max(count, 0), 24);
  for (let index = 0; index < visible; index += 1) {
    const stem = document.createElement("span");
    stem.className = `live-stem stem-${(index % 8) + 1}`;
    const flower = createFlower(flowerOptions[index % flowerOptions.length], index, "live-flower");
    const label = document.createElement("small");
    label.textContent = `${index + 1}`;
    flower.append(label);
    stem.append(flower);
    elements.visual.append(stem);
  }
  elements.empty?.toggleAttribute("hidden", count > 0);
};

const renderPublic = (data) => {
  bouquet = data;
  if (elements.bloomCount) {
    elements.bloomCount.textContent = `${data.bloomCount}輪`;
  }
  if (elements.occasion) {
    elements.occasion.textContent = occasionLabels[data.occasion] ?? "ことばの花束";
  }
  if (elements.prompt) {
    elements.prompt.textContent = data.prompt;
    elements.prompt.toggleAttribute("hidden", !data.prompt);
  }
  if (elements.stage instanceof HTMLElement) {
    elements.stage.dataset.theme = data.theme;
  }
  const open = data.status === "open";
  if (elements.status) {
    elements.status.textContent = open ? `受付中・${formatExpiry(data.expiresAt)}まで` : "受付終了";
    elements.status.dataset.state = data.status;
  }
  setFormDisabled(!open);
  if (!open) {
    setStatus(elements.formStatus, "この花束の受付は終了しました。");
  }
  renderFlowers(data.bloomCount);
};

const renderManager = (data) => {
  manager = data;
  elements.ownerPanel?.removeAttribute("hidden");
  if (elements.toggle) {
    elements.toggle.textContent = data.status === "open" ? "受付を締め切る" : "受付を再開する";
  }
  if (!(elements.ownerList instanceof HTMLElement)) {
    return;
  }
  elements.ownerList.replaceChildren();
  if (data.blooms.length === 0) {
    const empty = document.createElement("p");
    empty.className = "owner-empty";
    empty.textContent = "まだメッセージはありません。";
    elements.ownerList.append(empty);
    return;
  }
  data.blooms.forEach((bloom, index) => {
    const card = document.createElement("article");
    card.className = "owner-message";
    card.dataset.hidden = String(bloom.hidden);
    card.append(createFlower(bloom.flower, index, "owner-flower"));
    const copy = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = bloom.name;
    const message = document.createElement("p");
    message.textContent = bloom.message;
    copy.append(name, message);
    const button = document.createElement("button");
    button.className = "text-button";
    button.type = "button";
    button.textContent = bloom.hidden ? "表示する" : "隠す";
    button.addEventListener("click", () => toggleBloom(bloom));
    card.append(copy, button);
    elements.ownerList.append(card);
  });
};

const loadPublic = async () => {
  const data = await apiJson(`/api/bouquets/${bouquetId}`);
  renderPublic(data);
};

const loadManager = async () => {
  if (!secrets.owner) {
    return;
  }
  try {
    const data = await apiJson(`/api/bouquets/${bouquetId}/manage`, {
      headers: authorization(secrets.owner),
    });
    renderManager(data);
  } catch {
    setStatus(elements.ownerStatus, "幹事リンクを確認できませんでした。", "error");
  }
};

const toggleBloom = async (bloom) => {
  try {
    await apiJson(`/api/bouquets/${bouquetId}/blooms/${bloom.id}`, {
      body: JSON.stringify({ hidden: !bloom.hidden }),
      headers: {
        ...authorization(secrets.owner),
        "content-type": "application/json",
      },
      method: "PATCH",
    });
    await Promise.all([loadPublic(), loadManager()]);
  } catch {
    setStatus(elements.ownerStatus, "表示を変更できませんでした。", "error");
  }
};

elements.message?.addEventListener("input", () => {
  if (elements.messageCount) {
    elements.messageCount.textContent = `${elements.message.value.length} / 140`;
  }
});

elements.form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (
    !(elements.form instanceof HTMLFormElement) ||
    !(elements.save instanceof HTMLButtonElement) ||
    !elements.form.reportValidity()
  ) {
    return;
  }
  elements.save.disabled = true;
  setStatus(elements.formStatus, "一輪を束ねています…");
  const flower = elements.form.querySelector('input[name="flower"]:checked')?.value ?? "";
  const existing = getEditRecord();
  try {
    const result = await apiJson(`/api/bouquets/${bouquetId}/blooms`, {
      body: JSON.stringify({
        bloomId: existing.bloomId,
        editToken: existing.editToken,
        flower,
        message: elements.message?.value ?? "",
        name: elements.name?.value ?? "",
        sessionId,
        website: document.querySelector("#bloom-website")?.value ?? "",
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    localStorage.setItem(
      editStorageKey,
      JSON.stringify({
        bloomId: result.bloomId,
        editToken: result.editToken,
        flower,
        message: elements.message?.value ?? "",
        name: elements.name?.value ?? "",
      }),
    );
    setStatus(
      elements.formStatus,
      existing.bloomId ? "一輪を更新しました。" : "一輪を添えました。",
      "success",
    );
    elements.save.textContent = "この一輪を更新する";
    await Promise.all([loadPublic(), loadManager()]);
  } catch (error) {
    const messages = {
      bloom_access_denied: "この端末の編集情報を確認できませんでした。",
      bouquet_closed: "受付は終了しました。",
      bouquet_full: "50輪集まりました。幹事が受付を締め切るまでお待ちください。",
      invalid_bloom: "表示名とメッセージを確認してください。URLは投稿できません。",
    };
    setStatus(
      elements.formStatus,
      messages[error.message] ?? "一輪を保存できませんでした。",
      "error",
    );
  } finally {
    elements.save.disabled = bouquet?.status !== "open";
  }
});

const copyWithStatus = async (value, target, message, eventName = "share_copied") => {
  if (!value) {
    setStatus(target, "このURLはこの端末に残っていません。", "error");
    return;
  }
  try {
    await copyText(value);
    setStatus(target, message, "success");
    track(eventName, bouquetId);
  } catch {
    setStatus(target, "コピーできませんでした。", "error");
  }
};

elements.copyContribute?.addEventListener("click", () =>
  copyWithStatus(contributeUrl, elements.formStatus, "書き込みURLをコピーしました。"),
);
elements.ownerCopyContribute?.addEventListener("click", () =>
  copyWithStatus(contributeUrl, elements.ownerStatus, "書き込みURLをコピーしました。"),
);
elements.revealCopy?.addEventListener("click", () =>
  copyWithStatus(revealUrl(), elements.ownerStatus, "受取URLをコピーしました。"),
);
elements.ownerCopy?.addEventListener("click", () =>
  copyWithStatus(ownerUrl(), elements.ownerStatus, "幹事リンクをコピーしました。"),
);

elements.toggle?.addEventListener("click", async () => {
  if (!manager || !secrets.owner) {
    return;
  }
  const next = manager.status === "open" ? "closed" : "open";
  try {
    await apiJson(`/api/bouquets/${bouquetId}/status`, {
      body: JSON.stringify({ status: next }),
      headers: {
        ...authorization(secrets.owner),
        "content-type": "application/json",
      },
      method: "PATCH",
    });
    if (next === "closed") {
      track("bouquet_closed", bouquetId);
    }
    setStatus(
      elements.ownerStatus,
      next === "closed"
        ? "受付を締め切りました。受取URLを本人へ送れます。"
        : "受付を再開しました。",
      "success",
    );
    await Promise.all([loadPublic(), loadManager()]);
  } catch {
    setStatus(elements.ownerStatus, "受付状態を変更できませんでした。", "error");
  }
});

elements.deleteBouquet?.addEventListener("click", async () => {
  if (!secrets.owner || !confirm("花束とすべてのメッセージを削除します。元に戻せません。")) {
    return;
  }
  try {
    await apiJson(`/api/bouquets/${bouquetId}`, {
      headers: authorization(secrets.owner),
      method: "DELETE",
    });
    location.assign("/");
  } catch {
    setStatus(elements.ownerStatus, "削除できませんでした。", "error");
  }
});

elements.report?.addEventListener("click", async () => {
  if (!confirm("この花束を不適切な内容として報告しますか？")) {
    return;
  }
  try {
    await apiJson(`/api/bouquets/${bouquetId}/report`, {
      body: JSON.stringify({ reason: "unsafe", sessionId }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    setStatus(elements.formStatus, "報告を受け付けました。", "success");
  } catch {
    setStatus(elements.formStatus, "報告できませんでした。", "error");
  }
});

const previous = getEditRecord();
if (previous.name && elements.name) {
  elements.name.value = previous.name;
}
if (previous.message && elements.message) {
  elements.message.value = previous.message;
  elements.message.dispatchEvent(new Event("input"));
}
if (previous.flower) {
  const input = elements.form?.querySelector(`input[name="flower"][value="${previous.flower}"]`);
  if (input) {
    input.checked = true;
  }
}
if (previous.bloomId && elements.save) {
  elements.save.textContent = "この一輪を更新する";
}

Promise.all([loadPublic(), loadManager()]).catch(() => {
  setStatus(elements.formStatus, "花束を読み込めませんでした。URLを確認してください。", "error");
  setFormDisabled(true);
});
trackVisit(bouquetId);
