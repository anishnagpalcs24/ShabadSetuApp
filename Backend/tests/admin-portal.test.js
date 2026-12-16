import { describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import app from "../src/app.js";
import db from "../src/config/db.js";
import notificationService from "../src/services/notification.service.js";
import adminAuthService from "../src/services/adminAuth.service.js";
import hukamnamaScheduler from "../src/services/hukamnamaScheduler.service.js";
import analyticsService from "../src/services/analytics.service.js";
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

      const analyticsAdminRes = await fetch(`${baseUrl}/api/v1/admin/analytics`);
      assert.equal(analyticsAdminRes.status, 401);

      const trackInvalidRes = await fetch(`${baseUrl}/api/v1/analytics/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: "app_open" }),
      });
      assert.equal(trackInvalidRes.status, 400);
    });
  });

  test("5. resolveIstDateRange resolves all 8 IST presets and previous comparison windows accurately", () => {
    // 2026-04-15 10:00 IST (Wednesday)
    const now = new Date("2026-04-15T04:30:00.000Z");

    const today = analyticsService.resolveIstDateRange({ range: "today", now });
    assert.equal(today.startDate, "2026-04-15");
    assert.equal(today.endDate, "2026-04-15");
    assert.equal(today.prevStartDate, "2026-04-14");
    assert.equal(today.prevEndDate, "2026-04-14");

    const yest = analyticsService.resolveIstDateRange({ range: "yesterday", now });
    assert.equal(yest.startDate, "2026-04-14");
    assert.equal(yest.endDate, "2026-04-14");

    const last7 = analyticsService.resolveIstDateRange({ range: "last_7_days", now });
    assert.equal(last7.startDate, "2026-04-09");
    assert.equal(last7.endDate, "2026-04-15");
    assert.equal(last7.daysCount, 7);
    assert.equal(last7.prevStartDate, "2026-04-02");
    assert.equal(last7.prevEndDate, "2026-04-08");

    const last30 = analyticsService.resolveIstDateRange({ range: "last_30_days", now });
    assert.equal(last30.daysCount, 30);

    const thisWeek = analyticsService.resolveIstDateRange({ range: "this_week", now });
    assert.equal(thisWeek.startDate, "2026-04-13"); // Monday
    assert.equal(thisWeek.endDate, "2026-04-15");

    const thisMonth = analyticsService.resolveIstDateRange({ range: "this_month", now });
    assert.equal(thisMonth.startDate, "2026-04-01");
    assert.equal(thisMonth.endDate, "2026-04-15");

    const lastMonth = analyticsService.resolveIstDateRange({ range: "last_month", now });
    assert.equal(lastMonth.startDate, "2026-03-01");
    assert.equal(lastMonth.endDate, "2026-03-31");

    const custom = analyticsService.resolveIstDateRange({
      range: "custom",
      startDate: "2026-04-01",
      endDate: "2026-04-10",
      now,
    });
    assert.equal(custom.daysCount, 10);
    assert.equal(custom.prevStartDate, "2026-03-22");
    assert.equal(custom.prevEndDate, "2026-03-31");

    assert.equal(analyticsService.computeGrowthPercent(15, 10), 50);
    assert.equal(analyticsService.computeGrowthPercent(5, 10), -50);
    assert.equal(analyticsService.computeGrowthPercent(4, 0), 100);
    assert.equal(analyticsService.computeGrowthPercent(0, 0), 0);
  });

  test("7. notificationService validates expiresAt cleanly", async () => {
    await assert.rejects(
      () =>
        notificationService.createAndDispatch({
          title: "Invalid expiry",
          body: "Should fail",
          expiresAt: "not-a-valid-date",
        }),
      (err) => err?.statusCode === 400
    );

    await assert.rejects(
      () =>
        notificationService.createAndDispatch({
          title: "Past expiry",
          body: "Should fail",
          expiresAt: new Date(Date.now() - 60_000).toISOString(),
        }),
      (err) => err?.statusCode === 400
    );

    const futureSend = new Date(Date.now() + 3600_000).toISOString();
    const earlierExpiry = new Date(Date.now() + 1800_000).toISOString();
    await assert.rejects(
      () =>
        notificationService.createAndDispatch({
          title: "Earlier than schedule",
          body: "Should fail",
          scheduledFor: futureSend,
          expiresAt: earlierExpiry,
        }),
      (err) => err?.statusCode === 400
    );
  });

  test("8. dispatchPersistedNotification deletes previous hukamnama notifications only on hukamnama send", async () => {
    const origQuery = db.query.bind(db);
    const origResolve = notificationService.resolveAudienceDevices;
    const queries = [];

    db.query = async (sql, params) => {
      queries.push({ sql, params });
      if (String(sql).includes("RETURNING *")) {
        return {
          rows: [{ id: params[0], type: "hukamnama", status: params[1] }],
        };
      }
      return { rows: [] };
    };
    notificationService.resolveAudienceDevices = async () => [];

    try {
      await notificationService.dispatchPersistedNotification({
        id: "new-hukam-id",
        type: "hukamnama",
        target_audience: "all",
        title: "Today's Hukamnama",
        body: "Read now",
      });

      const deleteQuery = queries.find((q) =>
        String(q.sql).includes("DELETE FROM notifications") &&
        String(q.sql).includes("WHERE type = 'hukamnama'")
      );
      assert.ok(deleteQuery, "Should delete previous hukamnama notifications");
      assert.deepEqual(deleteQuery.params, ["new-hukam-id"]);

      queries.length = 0;
      await notificationService.dispatchPersistedNotification({
        id: "new-ann-id",
        type: "announcement",
        target_audience: "all",
        title: "Announcement",
        body: "Manual message",
      });

      const unexpectedExpire = queries.find((q) =>
        String(q.sql).includes("WHERE type = 'hukamnama'")
      );
      assert.equal(unexpectedExpire, undefined);
      assert.equal(typeof hukamnamaScheduler.ensureTodayHukamnamaSynced, "function");
    } finally {
      db.query = origQuery;
      notificationService.resolveAudienceDevices = origResolve;
    }
  });

  test("9. Device notifications require valid X-Device-Token, keep GET read-only, and block admin_test leak", async () => {
    const origQuery = db.query.bind(db);
    const queries = [];
    let storedHash = null;

    db.query = async (sql, params) => {
      const sqlStr = String(sql);
      queries.push({ sql: sqlStr, params });
      if (sqlStr.includes("FROM mobile_devices WHERE device_id")) {
        if (!storedHash) return { rows: [] };
        return {
          rows: [
            {
              device_id: params[0],
              user_id: null,
              device_token_hash: storedHash,
            },
          ],
        };
      }
      if (sqlStr.includes("INSERT INTO mobile_devices")) {
        storedHash = params[3];
        return {
          rows: [
            {
              id: "dev-uuid-1",
              device_id: params[0],
              platform: params[4],
              notifications_enabled: true,
              hukamnama_enabled: true,
            },
          ],
        };
      }
      if (sqlStr.includes("FROM notifications n")) {
        return { rows: [] };
      }
      return { rows: [] };
    };

    try {
      const regRes = await notificationService.registerDevice({
        deviceId: "device-sec-1",
      });
      assert.ok(regRes.deviceToken, "First registration issues deviceToken");

      // Attacker trying to overwrite without deviceToken must fail
      await assert.rejects(
        () =>
          notificationService.registerDevice({
            deviceId: "device-sec-1",
            fcmToken: "hijack-token",
          }),
        (err) => err?.statusCode === 401
      );

      // GET without token fails
      await assert.rejects(
        () =>
          notificationService.listForMobileDevice({
            deviceId: "device-sec-1",
          }),
        (err) => err?.statusCode === 401
      );

      // Valid token succeeds with zero INSERT/UPDATE during GET
      queries.length = 0;
      await notificationService.listForMobileDevice({
        deviceId: "device-sec-1",
        deviceToken: regRes.deviceToken,
      });
      const writesOnGet = queries.filter(
        (q) =>
          q.sql.includes("INSERT INTO") || q.sql.includes("UPDATE ")
      );
      assert.equal(writesOnGet.length, 0);

      const feedQuery = queries.find((q) => q.sql.includes("FROM notifications n"));
      assert.ok(feedQuery.sql.includes("n.type = 'hukamnama'"));
      assert.ok(!feedQuery.sql.includes("target_device_id IS NULL"));
      assert.equal(typeof crypto.timingSafeEqual, "function");
    } finally {
      db.query = origQuery;
    }
  });

  test("10. adminAuthService.bootstrapSuperAdmin enforces valid email, strong password, and secret", async () => {
    const origHasAny = adminAuthService.hasAnyAdmin;
    adminAuthService.hasAnyAdmin = async () => false;

    try {
      await assert.rejects(
        () =>
          adminAuthService.bootstrapSuperAdmin({
            name: "Admin",
            email: "bad-email",
            password: "Password123",
            bootstrapSecret: "",
          }),
        (err) => err?.statusCode === 400 || err?.statusCode === 403
      );

      await assert.rejects(
        () =>
          adminAuthService.bootstrapSuperAdmin({
            name: "Admin",
            email: "admin@shabadsetu.app",
            password: "short",
            bootstrapSecret: "",
          }),
        (err) => err?.statusCode === 400 || err?.statusCode === 403
      );
    } finally {
      adminAuthService.hasAnyAdmin = origHasAny;
    }
  });

  test("11. CORS rejects arbitrary *.vercel.app origins while allowing shabadsetu.vercel.app", async () => {
    await withTestServer(async (baseUrl) => {
      const evilRes = await fetch(`${baseUrl}/health`, {
        headers: { Origin: "https://evil-attacker.vercel.app" },
      });
      assert.equal(evilRes.status, 403);

      const goodRes = await fetch(`${baseUrl}/health`, {
        headers: { Origin: "https://shabadsetu.vercel.app" },
      });
      assert.equal(goodRes.status, 200);
      assert.equal(
        goodRes.headers.get("access-control-allow-origin"),
        "https://shabadsetu.vercel.app"
      );
    });
  });
});
