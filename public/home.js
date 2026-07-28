import { apiJson, occasionLabels, sessionId, setStatus, trackVisit } from "./common.js";

const form = document.querySelector("#create-form");
const recipient = document.querySelector("#recipient");
const prompt = document.querySelector("#prompt");
const previewRecipient = document.querySelector("#preview-recipient");
const previewPrompt = document.querySelector("#preview-prompt");
const previewOccasion = document.querySelector("#preview-occasion");
const promptCount = document.querySelector("#prompt-count");
const canvas = document.querySelector(".studio-canvas");
const status = document.querySelector("#create-status");
const button = document.querySelector("#create-button");

const selected = (name) => form?.querySelector(`input[name="${name}"]:checked`)?.value ?? "";

const updatePreview = () => {
  if (previewRecipient) {
    previewRecipient.textContent = recipient?.value.trim() || "あなたへ";
  }
  if (previewPrompt) {
    previewPrompt.textContent = prompt?.value.trim() || "一輪ずつ、ことばが集まります。";
  }
  if (previewOccasion) {
    previewOccasion.textContent = occasionLabels[selected("occasion")] ?? "花束";
  }
  if (promptCount) {
    promptCount.textContent = `${prompt?.value.length ?? 0} / 100`;
  }
  if (canvas instanceof HTMLElement) {
    canvas.dataset.theme = selected("theme") || "garden";
  }
};

form?.addEventListener("input", updatePreview);
form?.addEventListener("change", updatePreview);

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!(form instanceof HTMLFormElement) || !(button instanceof HTMLButtonElement)) {
    return;
  }
  if (!form.reportValidity()) {
    return;
  }
  button.disabled = true;
  setStatus(status, "花束を包んでいます…");
  try {
    const result = await apiJson("/api/bouquets", {
      body: JSON.stringify({
        occasion: selected("occasion"),
        prompt: prompt?.value ?? "",
        recipient: recipient?.value ?? "",
        sessionId,
        theme: selected("theme"),
        website: document.querySelector("#website")?.value ?? "",
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const hash = new URLSearchParams({
      owner: result.ownerToken,
      reveal: result.revealToken,
    });
    location.assign(`/b/${result.bouquetId}#${hash}`);
  } catch (error) {
    const message =
      error.message === "invalid_bouquet"
        ? "入力内容を確かめてください。URLや連絡先は入れられません。"
        : "花束を作れませんでした。少し待ってからもう一度お試しください。";
    setStatus(status, message, "error");
    button.disabled = false;
  }
});

updatePreview();
trackVisit("home");
