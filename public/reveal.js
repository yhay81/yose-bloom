import {
  apiJson,
  authorization,
  createFlower,
  occasionLabels,
  readSecrets,
  setStatus,
  track,
} from "./common.js";

const app = document.querySelector("#reveal-app");
const bouquetId = app?.dataset.bouquetId ?? "";
const secrets = readSecrets(bouquetId);
const gate = document.querySelector("#reveal-gate");
const openButton = document.querySelector("#open-bouquet-button");
const status = document.querySelector("#reveal-status");
const revealed = document.querySelector("#revealed-bouquet");
const garden = document.querySelector("#message-garden");

const render = (data) => {
  const recipient = document.querySelector("#reveal-recipient");
  const occasion = document.querySelector("#reveal-occasion");
  const prompt = document.querySelector("#reveal-prompt");
  if (recipient) {
    recipient.textContent = data.recipient;
  }
  if (occasion) {
    occasion.textContent = occasionLabels[data.occasion] ?? "ことばの花束";
  }
  if (prompt) {
    prompt.textContent = data.prompt;
    prompt.toggleAttribute("hidden", !data.prompt);
  }
  if (!(garden instanceof HTMLElement)) {
    return;
  }
  garden.replaceChildren();
  data.blooms.forEach((bloom, index) => {
    const card = document.createElement("article");
    card.className = `message-bloom message-bloom-${(index % 6) + 1}`;
    card.append(createFlower(bloom.flower, index, "message-flower"));
    const paper = document.createElement("div");
    const message = document.createElement("p");
    message.textContent = bloom.message;
    const name = document.createElement("strong");
    name.textContent = bloom.name;
    paper.append(message, name);
    card.append(paper);
    garden.append(card);
  });
};

openButton?.addEventListener("click", async () => {
  if (!secrets.reveal) {
    setStatus(
      status,
      "受取用の秘密がURLにありません。幹事から届いたURLを開いてください。",
      "error",
    );
    return;
  }
  if (openButton instanceof HTMLButtonElement) {
    openButton.disabled = true;
  }
  setStatus(status, "リボンをほどいています…");
  try {
    const data = await apiJson(`/api/bouquets/${bouquetId}/reveal`, {
      headers: authorization(secrets.reveal),
    });
    render(data);
    gate?.setAttribute("hidden", "");
    revealed?.removeAttribute("hidden");
    track("reveal_opened", bouquetId);
  } catch (error) {
    const message =
      error.message === "bouquet_not_ready"
        ? "まだ受付中です。幹事が締め切ると花束を開けます。"
        : error.message === "access_denied"
          ? "受取URLを確認できませんでした。"
          : "花束を開けませんでした。";
    setStatus(status, message, "error");
    if (openButton instanceof HTMLButtonElement) {
      openButton.disabled = false;
    }
  }
});
