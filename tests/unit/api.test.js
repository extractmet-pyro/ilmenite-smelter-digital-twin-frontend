import { describe, it, expect, vi, beforeEach } from "vitest";
import { api, ApiError, apiBase, can, auth } from "../../src/lib/api.js";

describe("api client", () => {
  beforeEach(() => { vi.restoreAllMocks(); auth.clear(); window.FSF_CONFIG = { apiBase: "http://x.test/" }; });
  it("uses runtime base URL without trailing slash", () => { expect(apiBase()).toBe("http://x.test"); });
  it("parses the backend error envelope", async () => {
    global.fetch = vi.fn(async () => ({ ok: false, status: 422, statusText: "Unprocessable",
      text: async () => JSON.stringify({ error: { code: "VALIDATION", message: "bad", details: { a: 1 }, request_id: "r1" } }) }));
    await expect(api("/api/v1/x")).rejects.toMatchObject({ status: 422, code: "VALIDATION", requestId: "r1" });
  });
  it("maps network failures", async () => {
    global.fetch = vi.fn(async () => { throw new TypeError("fail"); });
    const e = await api("/api/v1/x").catch((x) => x);
    expect(e).toBeInstanceOf(ApiError); expect(e.code).toBe("NETWORK");
  });
  it("sends bearer token when logged in", async () => {
    auth.set("tok123", "engineer", "eng");
    global.fetch = vi.fn(async (_u, o) => ({ ok: true, status: 200, text: async () => JSON.stringify({ h: o.headers.Authorization }) }));
    expect((await api("/api/v1/x")).h).toBe("Bearer tok123");
    expect(can("operator")).toBe(true); expect(can("admin")).toBe(false);
  });
});

describe("password-free mode", () => {
  it("switches to open access when the backend reports AUTH_MODE=open", async () => {
    const { detectAuthMode, auth, can } = await import("../../src/lib/api.js");
    globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ mode: "open", role: "admin" }) });
    expect(await detectAuthMode()).toBe(true);
    expect(auth.open).toBe(true);
    expect(auth.token).toBe(null);
    expect(can("admin")).toBe(true);
  });
  it("keeps login behaviour when the backend requires login", async () => {
    const { detectAuthMode, auth } = await import("../../src/lib/api.js");
    auth.clear();
    globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ mode: "login", role: null }) });
    expect(await detectAuthMode()).toBe(false);
    expect(auth.open).toBe(false);
  });
});
