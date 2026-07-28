import { beforeEach, describe, expect, it, vi } from "vitest";

import { app, type Bindings } from "../src/worker";

const bouquetId = "a".repeat(32);
const bloomId = "b".repeat(32);
const sessionId = "7c0dbe70-8c47-4fc0-aa62-52427133c612";
const ownerToken = "1".repeat(64);
const revealToken = "2".repeat(64);

type BouquetState = {
  blooms?: Array<{
    created_at: number;
    flower: string;
    id: string;
    is_hidden: number;
    message: string;
    name: string;
  }>;
  bouquet?: {
    created_at: number;
    expires_at: number;
    id: string;
    occasion: string;
    owner_token_hash: string;
    prompt: string;
    recipient: string;
    reveal_token_hash: string;
    status: "closed" | "hidden" | "open";
    theme: string;
  } | null;
  bloomCount?: number;
  existingBloom?: { edit_token_hash: string; id: string } | null;
  reportCount?: number;
};

const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const defaultState = async (
  status: "closed" | "hidden" | "open" = "open",
): Promise<BouquetState> => ({
  bloomCount: 1,
  blooms: [
    {
      created_at: Math.floor(Date.now() / 1000),
      flower: "cosmos",
      id: bloomId,
      is_hidden: 0,
      message: "新しい場所でも応援しています！",
      name: "あおい",
    },
  ],
  bouquet: {
    created_at: Math.floor(Date.now() / 1000),
    expires_at: Math.floor(Date.now() / 1000) + 86_400,
    id: bouquetId,
    occasion: "farewell",
    owner_token_hash: await hash(ownerToken),
    prompt: "思い出を一言ずつお願いします。",
    recipient: "さくらさんへ",
    reveal_token_hash: await hash(revealToken),
    status,
    theme: "garden",
  },
});

const makeBindings = (state: BouquetState = {}) => {
  const calls: Array<{ arguments: unknown[]; sql: string }> = [];
  const batch = vi.fn(() => Promise.resolve([]));
  const prepare = vi.fn((sql: string) => {
    const call = { arguments: [] as unknown[], sql };
    calls.push(call);
    const statement = {
      all: vi.fn(async () => {
        if (sql.includes("FROM blooms")) {
          return { results: state.blooms ?? [] };
        }
        return { results: [] };
      }),
      bind: vi.fn((...arguments_: unknown[]) => {
        call.arguments = arguments_;
        return statement;
      }),
      first: vi.fn(async () => {
        if (sql.includes("FROM bouquets")) {
          return state.bouquet ?? null;
        }
        if (sql.includes("COUNT(*) AS count FROM blooms")) {
          return { count: state.bloomCount ?? state.blooms?.length ?? 0 };
        }
        if (sql.includes("SELECT id, edit_token_hash FROM blooms")) {
          return state.existingBloom ?? null;
        }
        if (sql.includes("COUNT(*) AS count FROM reports")) {
          return { count: state.reportCount ?? 1 };
        }
        return null;
      }),
      run: vi.fn(() => Promise.resolve({ success: true })),
    };
    return statement;
  });
  return {
    batch,
    bindings: {
      ASSETS: {
        fetch: () => Promise.resolve(new Response("not used")),
      },
      DB: {
        batch,
        prepare,
      },
    } as unknown as Bindings,
    calls,
    prepare,
  };
};

const sameOriginHeaders = {
  "content-type": "application/json",
  "sec-fetch-site": "same-origin",
};

describe("Yose Bloom worker", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a compact visual bouquet maker without experiment copy", async () => {
    const { bindings } = makeBindings();
    const response = await app.request("/", undefined, bindings);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(html).toContain('lang="ja"');
    expect(html).toContain('itemtype="https://schema.org/WebApplication"');
    expect(html).toContain('id="create-form"');
    expect(html).toContain('class="bouquet-art"');
    expect(html).toContain("ことばを、一輪ずつ。");
    expect(html).not.toContain("data-template-surface");
    expect(html).not.toContain('class="hero"');
    expect(html).not.toContain("PUBLIC VALIDATION");
    expect(html).not.toContain("成功条件");
  });

  it("renders private contribution and reveal rooms only for a live id", async () => {
    const state = await defaultState();
    const { bindings } = makeBindings(state);
    const contribution = await app.request(`/b/${bouquetId}`, undefined, bindings);
    const reveal = await app.request(`/r/${bouquetId}`, undefined, bindings);
    const contributionHtml = await contribution.text();
    const revealHtml = await reveal.text();

    expect(contribution.status).toBe(200);
    expect(contribution.headers.get("x-robots-tag")).toContain("noindex");
    expect(contributionHtml).toContain(`data-bouquet-id="${bouquetId}"`);
    expect(contributionHtml).toContain('id="bloom-form"');
    expect(contributionHtml).toContain('id="owner-panel"');
    expect(reveal.status).toBe(200);
    expect(revealHtml).toContain("花束をほどく");
    expect(revealHtml).toContain('content="noindex,nofollow,noarchive"');
  });

  it("does not render hidden or missing bouquets", async () => {
    const state = await defaultState("hidden");
    const { bindings } = makeBindings(state);
    const response = await app.request(`/b/${bouquetId}`, undefined, bindings);
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(html).toContain("この花束は見つかりません");
  });

  it("creates separate owner and reveal secrets", async () => {
    const { batch, bindings, calls } = makeBindings();
    const response = await app.request(
      "/api/bouquets",
      {
        body: JSON.stringify({
          occasion: "farewell",
          prompt: "思い出を一言ずつお願いします。",
          recipient: "さくらさんへ",
          sessionId,
          theme: "garden",
          website: "",
        }),
        headers: sameOriginHeaders,
        method: "POST",
      },
      bindings,
    );
    const body = await response.json<{
      bouquetId: string;
      ownerToken: string;
      revealToken: string;
    }>();

    expect(response.status).toBe(201);
    expect(body.bouquetId).toMatch(/^[0-9a-f]{32}$/);
    expect(body.ownerToken).toMatch(/^[0-9a-f]{64}$/);
    expect(body.revealToken).toMatch(/^[0-9a-f]{64}$/);
    expect(body.ownerToken).not.toBe(body.revealToken);
    expect(batch).toHaveBeenCalledTimes(2);
    expect(calls.some((call) => call.sql.includes("INSERT INTO bouquets"))).toBe(true);
    expect(calls.some((call) => call.sql.includes("'bouquet_created'"))).toBe(true);
  });

  it("rejects cross-site creation, honeypots, and URLs in visible content", async () => {
    const { batch, bindings } = makeBindings();
    const crossSite = await app.request(
      "/api/bouquets",
      {
        body: "{}",
        headers: { ...sameOriginHeaders, "sec-fetch-site": "cross-site" },
        method: "POST",
      },
      bindings,
    );
    const linked = await app.request(
      "/api/bouquets",
      {
        body: JSON.stringify({
          occasion: "thanks",
          prompt: "https://example.com を見て",
          recipient: "さくらさんへ",
          sessionId,
          theme: "garden",
          website: "",
        }),
        headers: sameOriginHeaders,
        method: "POST",
      },
      bindings,
    );
    const bot = await app.request(
      "/api/bouquets",
      {
        body: JSON.stringify({
          occasion: "thanks",
          prompt: "",
          recipient: "さくらさんへ",
          sessionId,
          theme: "garden",
          website: "filled-by-bot",
        }),
        headers: sameOriginHeaders,
        method: "POST",
      },
      bindings,
    );

    expect(crossSite.status).toBe(403);
    expect(linked.status).toBe(400);
    expect(bot.status).toBe(400);
    expect(batch).not.toHaveBeenCalled();
  });

  it("returns public bouquet shape without messages or secrets", async () => {
    const state = await defaultState();
    const { bindings } = makeBindings(state);
    const response = await app.request(`/api/bouquets/${bouquetId}`, undefined, bindings);
    const body = await response.json<Record<string, unknown>>();

    expect(response.status).toBe(200);
    expect(body.recipient).toBe("さくらさんへ");
    expect(body.bloomCount).toBe(1);
    expect(body).not.toHaveProperty("blooms");
    expect(body).not.toHaveProperty("ownerToken");
    expect(body).not.toHaveProperty("revealToken");
    expect(JSON.stringify(body)).not.toContain("新しい場所でも");
  });

  it("stores one anonymous bloom and returns only its edit secret", async () => {
    const state = await defaultState();
    state.bloomCount = 0;
    const { batch, bindings, calls } = makeBindings(state);
    const response = await app.request(
      `/api/bouquets/${bouquetId}/blooms`,
      {
        body: JSON.stringify({
          flower: "cosmos",
          message: "新しい場所でも応援しています！",
          name: "あおい",
          sessionId,
          website: "",
        }),
        headers: sameOriginHeaders,
        method: "POST",
      },
      bindings,
    );
    const body = await response.json<{ bloomId: string; editToken: string }>();

    expect(response.status).toBe(200);
    expect(body.bloomId).toMatch(/^[0-9a-f]{32}$/);
    expect(body.editToken).toMatch(/^[0-9a-f]{64}$/);
    expect(batch).toHaveBeenCalledOnce();
    expect(calls.some((call) => call.sql.includes("INSERT INTO blooms"))).toBe(true);
    expect(calls.some((call) => call.sql.includes("'contribution_saved'"))).toBe(true);
  });

  it("rejects contribution after close, at capacity, or with a URL", async () => {
    const closedState = await defaultState("closed");
    const fullState = await defaultState();
    fullState.bloomCount = 50;
    const linkedState = await defaultState();
    linkedState.bloomCount = 0;
    const validPayload = JSON.stringify({
      flower: "cosmos",
      message: "新しい場所でも応援しています！",
      name: "あおい",
      sessionId,
      website: "",
    });
    const linkedPayload = JSON.stringify({
      flower: "cosmos",
      message: "https://example.com",
      name: "あおい",
      sessionId,
      website: "",
    });
    const closed = await app.request(
      `/api/bouquets/${bouquetId}/blooms`,
      { body: validPayload, headers: sameOriginHeaders, method: "POST" },
      makeBindings(closedState).bindings,
    );
    const full = await app.request(
      `/api/bouquets/${bouquetId}/blooms`,
      { body: validPayload, headers: sameOriginHeaders, method: "POST" },
      makeBindings(fullState).bindings,
    );
    const linked = await app.request(
      `/api/bouquets/${bouquetId}/blooms`,
      { body: linkedPayload, headers: sameOriginHeaders, method: "POST" },
      makeBindings(linkedState).bindings,
    );

    expect(closed.status).toBe(409);
    expect(full.status).toBe(409);
    expect(linked.status).toBe(400);
  });

  it("shows all messages to the organizer with the correct secret", async () => {
    const state = await defaultState();
    const { bindings } = makeBindings(state);
    const response = await app.request(
      `/api/bouquets/${bouquetId}/manage`,
      { headers: { authorization: `Bearer ${ownerToken}` } },
      bindings,
    );
    const body = await response.json<{
      blooms: Array<{ message: string; name: string }>;
    }>();

    expect(response.status).toBe(200);
    expect(body.blooms).toHaveLength(1);
    expect(body.blooms[0]?.message).toContain("応援");
  });

  it("does not accept the reveal secret for organizer access", async () => {
    const state = await defaultState();
    const { bindings } = makeBindings(state);
    const response = await app.request(
      `/api/bouquets/${bouquetId}/manage`,
      { headers: { authorization: `Bearer ${revealToken}` } },
      bindings,
    );

    expect(response.status).toBe(403);
  });

  it("keeps recipient messages sealed until the organizer closes the bouquet", async () => {
    const openState = await defaultState("open");
    const closedState = await defaultState("closed");
    const openResponse = await app.request(
      `/api/bouquets/${bouquetId}/reveal`,
      { headers: { authorization: `Bearer ${revealToken}` } },
      makeBindings(openState).bindings,
    );
    const closedResponse = await app.request(
      `/api/bouquets/${bouquetId}/reveal`,
      { headers: { authorization: `Bearer ${revealToken}` } },
      makeBindings(closedState).bindings,
    );
    const body = await closedResponse.json<{
      blooms: Array<{ message: string }>;
    }>();

    expect(openResponse.status).toBe(409);
    expect(closedResponse.status).toBe(200);
    expect(body.blooms[0]?.message).toContain("応援");
  });

  it("changes acceptance state only with the organizer secret", async () => {
    const state = await defaultState();
    const { bindings, calls } = makeBindings(state);
    const response = await app.request(
      `/api/bouquets/${bouquetId}/status`,
      {
        body: JSON.stringify({ status: "closed" }),
        headers: {
          ...sameOriginHeaders,
          authorization: `Bearer ${ownerToken}`,
        },
        method: "PATCH",
      },
      bindings,
    );

    expect(response.status).toBe(200);
    expect(calls.some((call) => call.sql.includes("UPDATE bouquets SET status"))).toBe(true);
  });

  it("hides a bouquet after three distinct report records", async () => {
    const state = await defaultState();
    state.reportCount = 3;
    const { bindings, calls } = makeBindings(state);
    const response = await app.request(
      `/api/bouquets/${bouquetId}/report`,
      {
        body: JSON.stringify({ reason: "unsafe", sessionId }),
        headers: sameOriginHeaders,
        method: "POST",
      },
      bindings,
    );

    expect(response.status).toBe(200);
    expect(calls.some((call) => call.sql.includes("status = 'hidden'"))).toBe(true);
  });

  it("documents the actual private data and deletion boundary", async () => {
    const { bindings } = makeBindings();
    const response = await app.request("/privacy", undefined, bindings);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("表示名、140字以内のメッセージ");
    expect(html).toContain("URLの#以降");
    expect(html).toContain("35日後");
    expect(html).toContain("120日以内");
    expect(html).toContain("IPアドレスを含めません");
  });

  it("serves HTML for missing pages and JSON for missing API routes", async () => {
    const { bindings } = makeBindings();
    const page = await app.request("/missing", undefined, bindings);
    const api = await app.request("/api/missing", undefined, bindings);
    const pageHtml = await page.text();
    const apiBody = await api.json<{ error: string; requestId: string }>();

    expect(page.status).toBe(404);
    expect(pageHtml).toContain("ページが見つかりません");
    expect(pageHtml).toContain('content="noindex,nofollow,noarchive"');
    expect(api.status).toBe(404);
    expect(apiBody.error).toBe("not_found");
    expect(apiBody.requestId).toBeTruthy();
  });

  it("exposes a non-sensitive health response", async () => {
    const { bindings } = makeBindings();
    const response = await app.request("/healthz", undefined, bindings);
    const body = await response.json<{ healthy: boolean; service: string }>();

    expect(response.status).toBe(200);
    expect(body).toEqual(expect.objectContaining({ healthy: true, service: "yose-bloom" }));
  });
});
