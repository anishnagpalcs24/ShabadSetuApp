import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  apiRequest,
  getCsrfToken,
  resolveApiBaseUrl,
  setCsrfToken,
} from "../src/shared/services/apiClient.js";

describe("Admin Dashboard apiClient same-origin & CSRF recovery", () => {
  test("forces same-origin /api/v1 on hosted Admin Portal even when VITE_API_BASE_URL points cross-origin", () => {
    assert.equal(
      resolveApiBaseUrl("https://api.shabadsetu.in/api/v1", {
        protocol: "https:",
        origin: "https://admin.shabadsetu.in",
      }),
      "/api/v1"
    );

    assert.equal(
      resolveApiBaseUrl("https://shabad-setu-app.vercel.app/api/v1", {
        protocol: "https:",
        origin: "https://admin.shabadsetu.in",
      }),
      "/api/v1"
    );

    assert.equal(
      resolveApiBaseUrl("https://shabad-setu-app.vercel.app/api/v1", {
        protocol: "https:",
        origin: "https://shabadsetu-admin-git-main.vercel.app",
      }),
      "/api/v1"
    );

    assert.equal(
      resolveApiBaseUrl("http://localhost:3000/api/v1", {
        protocol: "http:",
        origin: "http://localhost:5173",
      }),
      "http://localhost:3000/api/v1"
    );

    assert.equal(resolveApiBaseUrl("", undefined), "/api/v1");
  });

  test("hydrates missing CSRF before mutating calls and retries once on CSRF 403", async () => {
    const origFetch = globalThis.fetch;
    const origDoc = globalThis.document;
    const calls = [];
    let csrfMode = "missing";

    globalThis.document = { cookie: "" };
    setCsrfToken("");

    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url, method: init.method || "GET", headers: init.headers || {} });

      if (String(url).endsWith("/admin/auth/me")) {
        const issued = csrfMode === "missing" ? "hydrated-csrf-1" : "rotated-csrf-2";
        globalThis.document.cookie = `shabadsetu_csrf=${issued}`;
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { csrfToken: issued } }),
        };
      }

      const sentCsrf = init.headers?.["X-CSRF-Token"];
      if (csrfMode === "stale" && sentCsrf === "old-stale-csrf") {
        return {
          ok: false,
          status: 403,
          json: async () => ({
            success: false,
            message: "Invalid or missing CSRF security token.",
          }),
        };
      }

      return {
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          data: { notification: { id: "notif-1" } },
        }),
      };
    };

    try {
      // Scenario A: empty CSRF before POST -> auto-hydrates via /admin/auth/me first
      const created = await apiRequest("/admin/notifications", {
        method: "POST",
        body: { title: "Test", body: "Message" },
      });
      assert.equal(created.notification.id, "notif-1");
      assert.equal(calls[0].method, "GET");
      assert.ok(calls[0].url.endsWith("/admin/auth/me"));
      assert.equal(calls[1].headers["X-CSRF-Token"], "hydrated-csrf-1");

      // Scenario B: stale CSRF fails with 403 -> clears, fetches fresh token, retries once
      calls.length = 0;
      csrfMode = "stale";
      globalThis.document.cookie = "";
      setCsrfToken("old-stale-csrf");

      const retried = await apiRequest("/admin/notifications", {
        method: "POST",
        body: { title: "Retry", body: "Message" },
      });
      assert.equal(retried.notification.id, "notif-1");
      assert.equal(calls.length, 3);
      assert.equal(calls[0].headers["X-CSRF-Token"], "old-stale-csrf");
      assert.ok(calls[1].url.endsWith("/admin/auth/me"));
      assert.equal(calls[2].headers["X-CSRF-Token"], "rotated-csrf-2");
      assert.equal(getCsrfToken(), "rotated-csrf-2");
    } finally {
      setCsrfToken("");
      globalThis.fetch = origFetch;
      globalThis.document = origDoc;
    }
  });
});
