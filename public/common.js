const sessionKey = "yose-bloom:session:v1";
const visitKey = "yose-bloom:last-visit:v1";
const secretKey = "yose-bloom:secrets:v1";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const idPattern = /^[0-9a-f]{32}$/i;
const secretPattern = /^[0-9a-f]{64}$/i;

export const occasionLabels = {
  birthday: "誕生日",
  cheer: "応援",
  farewell: "送別",
  graduation: "卒業",
  other: "ことばの花束",
  thanks: "ありがとう",
};

export const flowerNames = new Set(["cosmos", "tulip", "daisy", "poppy", "bell", "leaf"]);

export const makeId = () => {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replaceAll(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    const value = character === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

export const sessionId = (() => {
  const stored = localStorage.getItem(sessionKey);
  if (stored && uuidPattern.test(stored)) {
    return stored;
  }
  const created = makeId();
  localStorage.setItem(sessionKey, created);
  return created;
})();

export const trackVisit = (context = "home") => {
  const today = new Date().toISOString().slice(0, 10);
  const lastVisit = localStorage.getItem(visitKey);
  track("visited", context);
  if (lastVisit && lastVisit !== today) {
    track("returned", context);
  }
  localStorage.setItem(visitKey, today);
};

export const track = (name, context = "") => {
  void fetch("/api/telemetry", {
    body: JSON.stringify({ context, name, sessionId }),
    headers: { "content-type": "application/json" },
    keepalive: true,
    method: "POST",
  }).catch(() => undefined);
};

export const apiJson = async (url, options = {}) => {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error ?? "request_failed");
    error.status = response.status;
    throw error;
  }
  return body;
};

export const authorization = (token) => ({
  authorization: `Bearer ${token}`,
});

export const copyText = async (value) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) {
    throw new Error("copy_failed");
  }
};

export const setStatus = (element, message, kind = "") => {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  element.textContent = message;
  element.dataset.kind = kind;
};

const readSecretStore = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(secretKey) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const readSecrets = (bouquetId) => {
  const stored = readSecretStore()[bouquetId] ?? {};
  const hash = new URLSearchParams(location.hash.slice(1));
  const owner = hash.get("owner");
  const reveal = hash.get("reveal");
  const result = {
    owner: owner && secretPattern.test(owner) ? owner : stored.owner,
    reveal: reveal && secretPattern.test(reveal) ? reveal : stored.reveal,
  };
  if (
    idPattern.test(bouquetId) &&
    (secretPattern.test(result.owner ?? "") || secretPattern.test(result.reveal ?? ""))
  ) {
    rememberSecrets(bouquetId, result);
  }
  return result;
};

export const rememberSecrets = (bouquetId, secrets) => {
  if (!idPattern.test(bouquetId)) {
    return;
  }
  const stored = readSecretStore();
  stored[bouquetId] = {
    owner: secretPattern.test(secrets.owner ?? "") ? secrets.owner : stored[bouquetId]?.owner,
    reveal: secretPattern.test(secrets.reveal ?? "") ? secrets.reveal : stored[bouquetId]?.reveal,
  };
  localStorage.setItem(secretKey, JSON.stringify(stored));
};

export const createFlower = (name, index = 0, extraClass = "") => {
  const safeName = flowerNames.has(name) ? name : "cosmos";
  const flower = document.createElement("span");
  flower.className = `flower flower-${safeName} flower-${(index % 6) + 1} ${extraClass}`.trim();
  flower.dataset.flower = safeName;
  ["a", "b", "c", "d"].forEach((suffix) => {
    const petal = document.createElement("i");
    petal.className = `petal petal-${suffix}`;
    flower.append(petal);
  });
  flower.append(document.createElement("b"), document.createElement("em"));
  flower.setAttribute("aria-hidden", "true");
  return flower;
};

export const formatExpiry = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("ja-JP", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Tokyo",
  }).format(date);
};
