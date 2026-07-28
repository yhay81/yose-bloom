import { Hono } from "hono";
import type { Context } from "hono";
import { requestId } from "hono/request-id";

import { securityHeaders } from "./middleware/security";
import {
  BouquetPage,
  GuidePage,
  HomePage,
  MissingBouquetPage,
  MissingPage,
  PrivacyPage,
  RevealPage,
} from "./ui/pages";

export type Bindings = {
  ASSETS: Fetcher;
  DB: D1Database;
};

type AppContext = Context<{ Bindings: Bindings }>;

type BouquetStatus = "closed" | "hidden" | "open";

type BouquetRow = {
  created_at: number;
  expires_at: number;
  id: string;
  occasion: string;
  owner_token_hash: string;
  prompt: string;
  recipient: string;
  reveal_token_hash: string;
  status: BouquetStatus;
  theme: string;
};

type BloomRow = {
  created_at: number;
  flower: string;
  id: string;
  is_hidden: number;
  message: string;
  name: string;
};

class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: 400 | 403 | 404 | 409 | 413 | 415,
  ) {
    super(code);
  }
}

const app = new Hono<{ Bindings: Bindings }>();
const idPattern = /^[0-9a-f]{32}$/i;
const secretPattern = /^[0-9a-f]{64}$/i;
const sessionPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const occasions = new Set(["farewell", "birthday", "thanks", "graduation", "cheer", "other"]);
const themes = new Set(["garden", "sunset", "meadow", "night"]);
const flowers = new Set(["cosmos", "tulip", "daisy", "poppy", "bell", "leaf"]);
const reportReasons = new Set(["spam", "unsafe", "other"]);
const telemetryNames = new Set([
  "visited",
  "bouquet_created",
  "contribution_saved",
  "share_copied",
  "bouquet_closed",
  "reveal_opened",
  "returned",
]);
const blockedLinkPattern = /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|jp)\b)/i;

const randomHex = (byteLength: number) => {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
};

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const sameHash = (left: string, right: string) => {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
};

const cleanup = (db: D1Database) =>
  db.batch([
    db.prepare("DELETE FROM bouquets WHERE expires_at <= unixepoch()"),
    db.prepare("DELETE FROM product_events WHERE created_at < unixepoch() - (120 * 86400)"),
  ]);

const enforceSameOrigin = (c: AppContext) => {
  const fetchSite = c.req.header("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    throw new ApiError("cross_site_request", 403);
  }
  const origin = c.req.header("origin");
  if (origin && origin !== new URL(c.req.url).origin) {
    throw new ApiError("cross_site_request", 403);
  }
};

const parseJson = async (c: AppContext, maximumBytes: number) => {
  const contentType = c.req.header("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new ApiError("unsupported_media_type", 415);
  }
  const contentLength = Number(c.req.header("content-length") ?? "0");
  if (contentLength > maximumBytes) {
    throw new ApiError("payload_too_large", 413);
  }
  const rawBody = await c.req.text();
  if (new TextEncoder().encode(rawBody).byteLength > maximumBytes) {
    throw new ApiError("payload_too_large", 413);
  }
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    throw new ApiError("invalid_json", 400);
  }
};

const cleanText = (value: unknown, maximumLength: number) => {
  if (typeof value !== "string") {
    return "";
  }
  const withoutControls = Array.from(value)
    .map((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127 ? " " : character;
    })
    .join("");
  return withoutControls.replaceAll(/\s+/g, " ").trim().slice(0, maximumLength);
};

const getBouquet = (db: D1Database, bouquetId: string) =>
  db
    .prepare(
      `SELECT id, owner_token_hash, reveal_token_hash, recipient, occasion,
        prompt, theme, status, created_at, expires_at
       FROM bouquets
       WHERE id = ? AND expires_at > unixepoch()`,
    )
    .bind(bouquetId)
    .first<BouquetRow>();

const bearerToken = (c: AppContext) => {
  const authorization = c.req.header("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!secretPattern.test(token)) {
    throw new ApiError("access_denied", 403);
  }
  return token;
};

const requireToken = async (c: AppContext, bouquetId: string, kind: "owner" | "reveal") => {
  const token = bearerToken(c);
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  const expected = kind === "owner" ? bouquet?.owner_token_hash : bouquet?.reveal_token_hash;
  if (!bouquet || !expected || !sameHash(await sha256(token), expected)) {
    throw new ApiError("access_denied", 403);
  }
  return bouquet;
};

const publicBouquet = async (db: D1Database, bouquet: BouquetRow) => {
  const visibleCount = await db
    .prepare("SELECT COUNT(*) AS count FROM blooms WHERE bouquet_id = ? AND is_hidden = 0")
    .bind(bouquet.id)
    .first<{ count: number }>();
  return {
    bloomCount: Number(visibleCount?.count ?? 0),
    createdAt: new Date(bouquet.created_at * 1000).toISOString(),
    expiresAt: new Date(bouquet.expires_at * 1000).toISOString(),
    id: bouquet.id,
    occasion: bouquet.occasion,
    prompt: bouquet.prompt,
    recipient: bouquet.recipient,
    status: bouquet.status,
    theme: bouquet.theme,
  };
};

const readBlooms = async (db: D1Database, bouquetId: string, includeHidden: boolean) => {
  const result = await db
    .prepare(
      `SELECT id, name, message, flower, is_hidden, created_at
       FROM blooms
       WHERE bouquet_id = ?${includeHidden ? "" : " AND is_hidden = 0"}
       ORDER BY created_at, id`,
    )
    .bind(bouquetId)
    .all<BloomRow>();
  return result.results.map((bloom) => ({
    createdAt: new Date(bloom.created_at * 1000).toISOString(),
    flower: bloom.flower,
    hidden: Boolean(bloom.is_hidden),
    id: bloom.id,
    message: bloom.message,
    name: bloom.name,
  }));
};

app.use("*", requestId());
app.use("*", securityHeaders);

app.get("/", (c) => c.html(<HomePage />));
app.get("/create", (c) => c.redirect("/#create", 302));
app.get("/guide", (c) => c.html(<GuidePage />));
app.get("/privacy", (c) => c.html(<PrivacyPage />));

app.get("/b/:bouquetId", async (c) => {
  const bouquetId = c.req.param("bouquetId");
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (!idPattern.test(bouquetId)) {
    return c.html(<MissingBouquetPage />, 404);
  }
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  if (!bouquet || bouquet.status === "hidden") {
    return c.html(<MissingBouquetPage />, 404);
  }
  return c.html(<BouquetPage bouquetId={bouquetId} recipient={bouquet.recipient} />);
});

app.get("/r/:bouquetId", async (c) => {
  const bouquetId = c.req.param("bouquetId");
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (!idPattern.test(bouquetId)) {
    return c.html(<MissingBouquetPage />, 404);
  }
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  if (!bouquet || bouquet.status === "hidden") {
    return c.html(<MissingBouquetPage />, 404);
  }
  return c.html(<RevealPage bouquetId={bouquetId} recipient={bouquet.recipient} />);
});

app.get("/api/bouquets/:bouquetId", async (c) => {
  const bouquetId = c.req.param("bouquetId");
  c.header("Cache-Control", "no-store");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  if (!bouquet || bouquet.status === "hidden") {
    throw new ApiError("not_found", 404);
  }
  return c.json(await publicBouquet(c.env.DB, bouquet));
});

app.post("/api/bouquets", async (c) => {
  enforceSameOrigin(c);
  const payload = await parseJson(c, 4096);
  if (!payload || typeof payload !== "object") {
    throw new ApiError("invalid_bouquet", 400);
  }
  const source = payload as Record<string, unknown>;
  const recipient = cleanText(source.recipient, 30);
  const prompt = cleanText(source.prompt, 100);
  const occasion = typeof source.occasion === "string" ? source.occasion : "";
  const theme = typeof source.theme === "string" ? source.theme : "";
  const sessionId = typeof source.sessionId === "string" ? source.sessionId : "";
  const honeypot = cleanText(source.website, 100);
  if (
    !recipient ||
    blockedLinkPattern.test(recipient) ||
    blockedLinkPattern.test(prompt) ||
    !occasions.has(occasion) ||
    !themes.has(theme) ||
    !sessionPattern.test(sessionId) ||
    honeypot
  ) {
    throw new ApiError("invalid_bouquet", 400);
  }
  await cleanup(c.env.DB);
  const bouquetId = randomHex(16);
  const ownerToken = randomHex(32);
  const revealToken = randomHex(32);
  const expiresAt = Math.floor(Date.now() / 1000) + 35 * 86_400;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO bouquets
        (id, owner_token_hash, reveal_token_hash, creator_session_id,
         recipient, occasion, prompt, theme, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      bouquetId,
      await sha256(ownerToken),
      await sha256(revealToken),
      sessionId,
      recipient,
      occasion,
      prompt,
      theme,
      expiresAt,
    ),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO product_events
        (session_id, name, context, occurred_on) VALUES (?, 'bouquet_created', ?, ?)`,
    ).bind(sessionId, bouquetId, new Date().toISOString().slice(0, 10)),
  ]);
  c.header("Cache-Control", "no-store");
  return c.json({ bouquetId, ownerToken, revealToken }, 201);
});

app.post("/api/bouquets/:bouquetId/blooms", async (c) => {
  enforceSameOrigin(c);
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  if (!bouquet || bouquet.status === "hidden") {
    throw new ApiError("not_found", 404);
  }
  if (bouquet.status !== "open") {
    throw new ApiError("bouquet_closed", 409);
  }
  const payload = await parseJson(c, 4096);
  if (!payload || typeof payload !== "object") {
    throw new ApiError("invalid_bloom", 400);
  }
  const source = payload as Record<string, unknown>;
  const name = cleanText(source.name, 20);
  const message = cleanText(source.message, 140);
  const flower = typeof source.flower === "string" ? source.flower : "";
  const sessionId = typeof source.sessionId === "string" ? source.sessionId : "";
  const honeypot = cleanText(source.website, 100);
  if (
    !name ||
    !message ||
    blockedLinkPattern.test(name) ||
    blockedLinkPattern.test(message) ||
    !flowers.has(flower) ||
    !sessionPattern.test(sessionId) ||
    honeypot
  ) {
    throw new ApiError("invalid_bloom", 400);
  }

  const requestedBloomId = typeof source.bloomId === "string" ? source.bloomId : "";
  const requestedEditToken = typeof source.editToken === "string" ? source.editToken : "";
  if (!requestedBloomId && !requestedEditToken) {
    const count = await c.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM blooms WHERE bouquet_id = ?",
    )
      .bind(bouquetId)
      .first<{ count: number }>();
    if (Number(count?.count ?? 0) >= 50) {
      throw new ApiError("bouquet_full", 409);
    }
  }
  let bloomId = randomHex(16);
  let editToken = randomHex(32);
  let isUpdate = false;
  if (requestedBloomId || requestedEditToken) {
    if (!idPattern.test(requestedBloomId) || !secretPattern.test(requestedEditToken)) {
      throw new ApiError("bloom_access_denied", 403);
    }
    const existing = await c.env.DB.prepare(
      "SELECT id, edit_token_hash FROM blooms WHERE id = ? AND bouquet_id = ?",
    )
      .bind(requestedBloomId, bouquetId)
      .first<{ edit_token_hash: string; id: string }>();
    if (!existing || !sameHash(await sha256(requestedEditToken), existing.edit_token_hash)) {
      throw new ApiError("bloom_access_denied", 403);
    }
    bloomId = existing.id;
    editToken = requestedEditToken;
    isUpdate = true;
  }
  await c.env.DB.batch([
    isUpdate
      ? c.env.DB.prepare(
          `UPDATE blooms SET name = ?, message = ?, flower = ?, is_hidden = 0,
            updated_at = unixepoch() WHERE id = ? AND bouquet_id = ?`,
        ).bind(name, message, flower, bloomId, bouquetId)
      : c.env.DB.prepare(
          `INSERT INTO blooms
            (id, bouquet_id, edit_token_hash, name, message, flower)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).bind(bloomId, bouquetId, await sha256(editToken), name, message, flower),
    c.env.DB.prepare("UPDATE bouquets SET updated_at = unixepoch() WHERE id = ?").bind(bouquetId),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO product_events
        (session_id, name, context, occurred_on)
       VALUES (?, 'contribution_saved', ?, ?)`,
    ).bind(sessionId, bouquetId, new Date().toISOString().slice(0, 10)),
  ]);
  c.header("Cache-Control", "no-store");
  return c.json({ bloomId, editToken });
});

app.get("/api/bouquets/:bouquetId/manage", async (c) => {
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await requireToken(c, bouquetId, "owner");
  c.header("Cache-Control", "no-store");
  return c.json({
    ...(await publicBouquet(c.env.DB, bouquet)),
    blooms: await readBlooms(c.env.DB, bouquetId, true),
  });
});

app.patch("/api/bouquets/:bouquetId/status", async (c) => {
  enforceSameOrigin(c);
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await requireToken(c, bouquetId, "owner");
  if (bouquet.status === "hidden") {
    throw new ApiError("not_found", 404);
  }
  const payload = await parseJson(c, 1024);
  const status =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>).status : "";
  if (status !== "open" && status !== "closed") {
    throw new ApiError("invalid_status", 400);
  }
  await c.env.DB.prepare("UPDATE bouquets SET status = ?, updated_at = unixepoch() WHERE id = ?")
    .bind(status, bouquetId)
    .run();
  return c.json({ status });
});

app.patch("/api/bouquets/:bouquetId/blooms/:bloomId", async (c) => {
  enforceSameOrigin(c);
  const bouquetId = c.req.param("bouquetId");
  const bloomId = c.req.param("bloomId");
  if (!idPattern.test(bouquetId) || !idPattern.test(bloomId)) {
    throw new ApiError("not_found", 404);
  }
  await requireToken(c, bouquetId, "owner");
  const payload = await parseJson(c, 1024);
  const hidden =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>).hidden : null;
  if (typeof hidden !== "boolean") {
    throw new ApiError("invalid_bloom", 400);
  }
  const result = await c.env.DB.prepare(
    "UPDATE blooms SET is_hidden = ?, updated_at = unixepoch() WHERE id = ? AND bouquet_id = ?",
  )
    .bind(hidden ? 1 : 0, bloomId, bouquetId)
    .run();
  if (!result.success) {
    throw new ApiError("not_found", 404);
  }
  return c.json({ hidden });
});

app.delete("/api/bouquets/:bouquetId", async (c) => {
  enforceSameOrigin(c);
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  await requireToken(c, bouquetId, "owner");
  await c.env.DB.prepare("DELETE FROM bouquets WHERE id = ?").bind(bouquetId).run();
  return c.json({ deleted: true });
});

app.get("/api/bouquets/:bouquetId/reveal", async (c) => {
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await requireToken(c, bouquetId, "reveal");
  if (bouquet.status === "hidden") {
    throw new ApiError("not_found", 404);
  }
  if (bouquet.status !== "closed") {
    throw new ApiError("bouquet_not_ready", 409);
  }
  await c.env.DB.prepare(
    "UPDATE bouquets SET revealed_at = COALESCE(revealed_at, unixepoch()) WHERE id = ?",
  )
    .bind(bouquetId)
    .run();
  c.header("Cache-Control", "no-store");
  return c.json({
    ...(await publicBouquet(c.env.DB, bouquet)),
    blooms: await readBlooms(c.env.DB, bouquetId, false),
  });
});

app.post("/api/bouquets/:bouquetId/report", async (c) => {
  enforceSameOrigin(c);
  const bouquetId = c.req.param("bouquetId");
  if (!idPattern.test(bouquetId)) {
    throw new ApiError("not_found", 404);
  }
  const bouquet = await getBouquet(c.env.DB, bouquetId);
  if (!bouquet || bouquet.status === "hidden") {
    throw new ApiError("not_found", 404);
  }
  const payload = await parseJson(c, 1024);
  if (!payload || typeof payload !== "object") {
    throw new ApiError("invalid_report", 400);
  }
  const source = payload as Record<string, unknown>;
  const sessionId = typeof source.sessionId === "string" ? source.sessionId : "";
  const reason = typeof source.reason === "string" ? source.reason : "";
  if (!sessionPattern.test(sessionId) || !reportReasons.has(reason)) {
    throw new ApiError("invalid_report", 400);
  }
  await c.env.DB.prepare(
    "INSERT OR IGNORE INTO reports (bouquet_id, reporter_session_id, reason) VALUES (?, ?, ?)",
  )
    .bind(bouquetId, sessionId, reason)
    .run();
  const result = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM reports WHERE bouquet_id = ?",
  )
    .bind(bouquetId)
    .first<{ count: number }>();
  if (Number(result?.count ?? 0) >= 3) {
    await c.env.DB.prepare(
      "UPDATE bouquets SET status = 'hidden', updated_at = unixepoch() WHERE id = ?",
    )
      .bind(bouquetId)
      .run();
  }
  return c.json({ reported: true });
});

app.post("/api/telemetry", async (c) => {
  enforceSameOrigin(c);
  const payload = await parseJson(c, 1024);
  if (!payload || typeof payload !== "object") {
    throw new ApiError("invalid_event", 400);
  }
  const source = payload as Record<string, unknown>;
  const sessionId = typeof source.sessionId === "string" ? source.sessionId : "";
  const name = typeof source.name === "string" ? source.name : "";
  const context = typeof source.context === "string" ? source.context : "";
  if (
    !sessionPattern.test(sessionId) ||
    !telemetryNames.has(name) ||
    (context !== "home" && context !== "" && !idPattern.test(context))
  ) {
    throw new ApiError("invalid_event", 400);
  }
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO product_events
        (session_id, name, context, occurred_on) VALUES (?, ?, ?, ?)`,
    ).bind(sessionId, name, context, new Date().toISOString().slice(0, 10)),
    c.env.DB.prepare("DELETE FROM product_events WHERE created_at < unixepoch() - (120 * 86400)"),
    c.env.DB.prepare("DELETE FROM bouquets WHERE expires_at <= unixepoch()"),
  ]);
  return c.body(null, 204);
});

app.get("/healthz", (c) =>
  c.json({
    healthy: true,
    service: "yose-bloom",
    time: new Date().toISOString(),
  }),
);

app.notFound((c) => {
  if (c.req.method === "GET" && !c.req.path.startsWith("/api/")) {
    return c.html(<MissingPage />, 404);
  }
  return c.json(
    {
      error: "not_found",
      requestId: c.get("requestId"),
    },
    404,
  );
});

app.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json({ error: error.code }, error.status);
  }
  console.error(
    JSON.stringify({
      event: "request_failed",
      message: error.message,
      requestId: c.get("requestId"),
    }),
  );
  return c.json(
    {
      error: "internal_error",
      requestId: c.get("requestId"),
    },
    500,
  );
});

export { app };
export default {
  fetch: app.fetch,
  scheduled(_controller: ScheduledController, env: Bindings, context: ExecutionContext) {
    context.waitUntil(cleanup(env.DB));
  },
};
