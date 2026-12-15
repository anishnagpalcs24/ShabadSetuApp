import { describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import hukamnamaScheduler from "../src/services/hukamnamaScheduler.service.js";
import { requireRole } from "../src/middleware/adminAuth.js";

function withTestServer(fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      const address = server.address();
      const baseUrl = `http://127.0.0.1:${address.port}`;
      try {
        await fn(baseUrl);
        server.close(resolve);
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

describe("Admin Portal, Hukamnama Date Guard & RBAC", () => {
  test("1. getIstDateParts computes Asia/Kolkata date accurately around midnight UTC", () => {
    // 2026-04-14T20:00:00Z is 2026-04-15 01:30:00 IST
    const parts = hukamnamaScheduler.getIstDateParts(
      new Date("2026-04-14T20:00:00.000Z")
    );
    assert.equal(parts.year, 2026);
    assert.equal(parts.month, 4);
    assert.equal(parts.day, 15);
    assert.equal(parts.hour, 1);
    assert.equal(parts.minute, 30);
    assert.equal(parts.dateStr, "2026-04-15");
  });

  test("2. fetchVerifiedTodayHukamnama rejects yesterday's Hukamnama and accepts exact IST date", async () => {
    const now = new Date("2026-04-15T06:00:00.000Z"); // 11:30 IST on 2026-04-15

    const yesterdayRes = await hukamnamaScheduler.fetchVerifiedTodayHukamnama({
      now,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          date: { gregorian: { year: 2026, month: 4, day: 14 } },
          hukamnamainfo: { page: 612 },
          hukamnama: [{ verse: { unicode: "ਸਲੋਕੁ ॥" } }],
        }),
      }),
    });
    assert.equal(yesterdayRes.available, false);

    const todayRes = await hukamnamaScheduler.fetchVerifiedTodayHukamnama({
      now,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          date: { gregorian: { year: 2026, month: 4, date: 15 } },
          shabadInfo: { pageNo: 705 },
          shabads: [{ verses: [{ verse: { unicode: "ਸੋਰਠਿ ਮਹਲਾ ੫ ॥" } }] }],
        }),
      }),
    });
    assert.equal(todayRes.available, true);
    assert.equal(todayRes.angNumber, 705);
    assert.equal(todayRes.dateStr, "2026-04-15");
  });

  test("3. requireRole blocks lower roles and permits authorized roles", () => {
    const middleware = requireRole("super_admin");
    let blockedErr = null;
    middleware(
      { admin: { id: "a1", role: "admin" } },
      {},
      (err) => {
        blockedErr = err || null;
      }
    );
    assert.ok(blockedErr);
    assert.equal(blockedErr.statusCode, 403);

    let allowedErr = "UNSET";
    middleware(
      { admin: { id: "a2", role: "super_admin" } },
      {},
      (err) => {
        allowedErr = err || null;
      }
    );
    assert.equal(allowedErr, null);
  });

  test("4. Protected admin, cron, notification and feedback routes enforce auth & validation over HTTP", async () => {
    await withTestServer(async (baseUrl) => {
      const adminRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`);
      assert.equal(adminRes.status, 401);

      const cronRes = await fetch(`${baseUrl}/api/v1/cron/daily-hukamnama`);
      assert.equal(cronRes.status, 401);

      const notifRes = await fetch(`${baseUrl}/api/v1/notifications`);
      assert.equal(notifRes.status, 400);

      const fbRes = await fetch(`${baseUrl}/api/v1/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "bug", subject: "", message: "" }),
      });
      assert.equal(fbRes.status, 400);
    });
  });
});
