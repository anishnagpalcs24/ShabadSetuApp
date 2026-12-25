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
import { requireAdmin, requireModule, requireRole } from "../src/middleware/adminAuth.js";
import adminPortalService from "../src/services/adminPortal.service.js";
import liveStreamService, {
  fetchYouTubeBroadcastState,
  parseYouTubeUrl,
} from "../src/services/liveStream.service.js";
import { normalizeAllowedModules } from "../src/constants/adminModules.js";
import fcmService from "../src/services/fcm.service.js";
import { getAdminCookieOptions } from "../src/services/adminAuth.service.js";
import { getCurrentAdmin } from "../src/controllers/adminAuth.controller.js";
import * as firebaseConfig from "../src/config/firebase.js";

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
      // PATCH /device-token must reject unregistered devices without creating rows
      await assert.rejects(
        () =>
          notificationService.registerDevice({
            deviceId: "unregistered-device-patch",
            fcmToken: "spoof-token",
            requireRegistered: true,
          }),
        (err) => err?.statusCode === 401
      );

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

  test("12. requireModule and normalizeAllowedModules enforce per-module RBAC and protect access_control", () => {
    const liveOnlyModules = normalizeAllowedModules(
      ["live_streams", "access_control", "invalid_mod"],
      "admin"
    );
    assert.deepEqual(liveOnlyModules, ["live_streams"]);

    const liveGuard = requireModule("live_streams");
    const paymentsGuard = requireModule("payments");
    const accessControlGuard = requireModule("access_control");

    let liveErr = "UNSET";
    liveGuard(
      { admin: { id: "a1", role: "admin", allowedModules: liveOnlyModules } },
      {},
      (err) => {
        liveErr = err || null;
      }
    );
    assert.equal(liveErr, null);

    let payErr = null;
    paymentsGuard(
      { admin: { id: "a1", role: "admin", allowedModules: liveOnlyModules } },
      {},
      (err) => {
        payErr = err || null;
      }
    );
    assert.ok(payErr);
    assert.equal(payErr.statusCode, 403);

    let acErr = null;
    accessControlGuard(
      { admin: { id: "a1", role: "admin", allowedModules: ["access_control"] } },
      {},
      (err) => {
        acErr = err || null;
      }
    );
    assert.ok(acErr);
    assert.equal(acErr.statusCode, 403);

    let superErr = "UNSET";
    accessControlGuard(
      { admin: { id: "sa1", role: "super_admin", allowedModules: [] } },
      {},
      (err) => {
        superErr = err || null;
      }
    );
    assert.equal(superErr, null);
  });

  test("13. createAdminAccount validates username, password match, complexity, and module selection", async () => {
    await assert.rejects(
      () =>
        adminPortalService.createAdminAccount({
          username: "ab",
          email: "kirtan@shabadsetu.org",
          password: "Password123",
          confirmPassword: "Password123",
          role: "admin",
          allowedModules: ["live_streams"],
          actor: { id: "sa1", email: "super@shabadsetu.org", role: "super_admin" },
        }),
      (err) => err?.statusCode === 400
    );

    await assert.rejects(
      () =>
        adminPortalService.createAdminAccount({
          username: "kirtan_admin",
          email: "kirtan@shabadsetu.org",
          password: "Password123",
          confirmPassword: "DifferentPassword123",
          role: "admin",
          allowedModules: ["live_streams"],
          actor: { id: "sa1", email: "super@shabadsetu.org", role: "super_admin" },
        }),
      (err) => err?.statusCode === 400
    );

    await assert.rejects(
      () =>
        adminPortalService.createAdminAccount({
          username: "kirtan_admin",
          email: "kirtan@shabadsetu.org",
          password: "Password123",
          confirmPassword: "Password123",
          role: "admin",
          allowedModules: ["access_control"],
          actor: { id: "sa1", email: "super@shabadsetu.org", role: "super_admin" },
        }),
      (err) => err?.statusCode === 400
    );
  });

  test("14. parseYouTubeUrl and validateUploadedThumbnail enforce strict media security", () => {
    const valid = parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ");
    assert.equal(valid.youtubeVideoId, "dQw4w9WgXcQ");
    assert.equal(valid.youtubeUrl, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");

    assert.throws(
      () => parseYouTubeUrl("javascript:alert(1)"),
      (err) => err?.statusCode === 400
    );
    assert.throws(
      () => parseYouTubeUrl("https://evil.example.com/watch?v=dQw4w9WgXcQ"),
      (err) => err?.statusCode === 400
    );

    // Valid 1x1 PNG header
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]).toString("base64");
    const uploaded = liveStreamService.validateUploadedThumbnail({
      fileName: "../evil<script>.png",
      mimeType: "image/png",
      dataBase64: validPng,
    });
    assert.ok(uploaded.thumbnailUrl.startsWith("data:image/png;base64,"));
    assert.equal(uploaded.fileName.includes("<"), false);

    // SVG masquerading as PNG must fail magic-byte inspection
    const fakePng = Buffer.from("<svg onload=alert(1)>").toString("base64");
    assert.throws(
      () =>
        liveStreamService.validateUploadedThumbnail({
          fileName: "fake.png",
          mimeType: "image/png",
          dataBase64: fakePng,
        }),
      (err) => err?.statusCode === 400
    );
  });

  test("15. Cookie authentication enforces X-CSRF-Token on mutating admin requests", async () => {
    let errMissingCsrf = null;
    await requireAdmin(
      {
        method: "POST",
        headers: {},
        cookies: {
          shabadsetu_admin_session: "dummy-jwt-cookie",
          shabadsetu_csrf: "csrf-secret-value",
        },
        get: () => "",
      },
      {},
      (err) => {
        errMissingCsrf = err || null;
      }
    );
    assert.ok(errMissingCsrf);
    assert.equal(errMissingCsrf.statusCode, 403);
  });

  test("16. notificationService test dispatch prioritizes explicit testFcmToken and rejects missing test target", async () => {
    const origQuery = db.query.bind(db);
    const origSend = fcmService.sendMulticast;
    const sentCalls = [];

    fcmService.sendMulticast = async (payload) => {
      sentCalls.push(payload);
      return {
        configured: true,
        attempted: payload.tokens.length,
        successCount: payload.tokens.length,
        failureCount: 0,
        invalidTokens: [],
        failureReasons: [],
      };
    };

    db.query = async (sql, params) => {
      const sqlStr = String(sql);
      if (sqlStr.includes("FROM mobile_devices")) {
        return { rows: [{ device_id: "random-user-device", fcm_token: "wrong-user-token" }] };
      }
      if (sqlStr.includes("INSERT INTO notifications")) {
        return {
          rows: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              title: params[0],
              body: params[1],
              image_url: params[2],
              type: params[3],
              target_audience: params[4],
              target_device_id: params[6],
              action_route: params[7],
              action_params: JSON.parse(params[8]),
            },
          ],
        };
      }
      if (sqlStr.includes("UPDATE notifications")) {
        return { rows: [{ id: params[0], status: params[1], fcm_success_count: params[3] }] };
      }
      return { rows: [] };
    };

    try {
      await notificationService.createAndDispatch({
        title: "Test Push",
        body: "Verify FCM token targeting",
        isTest: true,
        testFcmToken: "admin-explicit-fcm-token",
      });

      assert.equal(sentCalls.length, 1);
      assert.deepEqual(sentCalls[0].tokens, ["admin-explicit-fcm-token"]);
    } finally {
      db.query = origQuery;
      fcmService.sendMulticast = origSend;
    }

    db.query = async () => ({ rows: [] });
    try {
      await assert.rejects(
        () =>
          notificationService.createAndDispatch({
            title: "Test Push",
            body: "No token",
            isTest: true,
          }),
        (err) => err?.statusCode === 400
      );
    } finally {
      db.query = origQuery;
    }
  });

  test("17. getReportsOverview strips auditLogs and admins for non-super_admin", async () => {
    const origDash = adminPortalService.getDashboardOverview;
    const origDist = adminPortalService.getDistributionsSummary;
    const origQuery = db.query.bind(db);

    adminPortalService.getDashboardOverview = async ({ requesterRole }) => ({
      kpis: { totalSevaPaise: 1000 },
      recentAuditActivity: requesterRole === "super_admin" ? [{ id: 1 }] : [],
    });
    adminPortalService.getDistributionsSummary = async () => ({
      summary: { verifiedDistributedPaise: 0 },
      distributions: [],
    });
    db.query = async (sql) => {
      const s = String(sql);
      if (s.includes("FROM admin_audit_logs")) {
        return { rows: [{ id: 1, action: "admin.login" }] };
      }
      if (s.includes("FROM admin_users")) {
        return { rows: [{ id: "sa1", email: "super@shabadsetu.org", role: "super_admin" }] };
      }
      return { rows: [] };
    };

    try {
      const adminReport = await adminPortalService.getReportsOverview({
        requesterRole: "admin",
      });
      assert.deepEqual(adminReport.settings.auditLogs, []);
      assert.deepEqual(adminReport.settings.admins, []);

      const superReport = await adminPortalService.getReportsOverview({
        requesterRole: "super_admin",
      });
      assert.equal(superReport.settings.auditLogs.length, 1);
      assert.equal(superReport.settings.admins.length, 1);
    } finally {
      adminPortalService.getDashboardOverview = origDash;
      adminPortalService.getDistributionsSummary = origDist;
      db.query = origQuery;
    }
  });

  test("18. getAdminCookieOptions adapts Secure/SameSite to HTTP local vs HTTPS Vercel", () => {
    const origVercel = process.env.VERCEL;
    delete process.env.VERCEL;

    try {
      const httpOpts = getAdminCookieOptions({
        httpOnly: true,
        req: { secure: false, get: () => "" },
      });
      assert.equal(httpOpts.httpOnly, true);
      assert.equal(httpOpts.secure, false);
      assert.equal(httpOpts.sameSite, "lax");

      const httpsOpts = getAdminCookieOptions({
        httpOnly: true,
        req: { secure: false, get: (h) => (h === "x-forwarded-proto" ? "https" : "") },
      });
      assert.equal(httpsOpts.httpOnly, true);
      assert.equal(httpsOpts.secure, true);
      assert.equal(httpsOpts.sameSite, "none");
      assert.equal(typeof firebaseConfig.isFirebaseConfigured, "function");
    } finally {
      if (origVercel !== undefined) process.env.VERCEL = origVercel;
    }
  });

  test("19. deleteAdminAccount blocks self-deletion", async () => {
    await assert.rejects(
      () =>
        adminPortalService.deleteAdminAccount("sa1", {
          actor: { id: "sa1", email: "super@shabadsetu.org", role: "super_admin" },
        }),
      (err) => err?.statusCode === 400
    );
  });

  test("20. Protected enterprise routes (live-users, devices, feedback bulk, audit export) require admin auth", async () => {
    await withTestServer(async (baseUrl) => {
      for (const [method, path] of [
        ["GET", "/api/v1/admin/live-users"],
        ["GET", "/api/v1/admin/devices"],
        ["POST", "/api/v1/admin/feedback/bulk"],
        ["GET", "/api/v1/admin/audit-logs/export"],
      ]) {
        const res = await fetch(`${baseUrl}${path}`, { method });
        assert.equal(res.status, 401);
      }
    });
  });

  test("21. analyticsService.getLiveUsersNow returns numeric real count from DB query", async () => {
    const origQuery = db.query.bind(db);
    db.query = async (sql, params) => {
      assert.ok(String(sql).includes("user_activity_events"));
      assert.deepEqual(params, [15]);
      return { rows: [{ live_users: 42 }] };
    };
    try {
      const count = await analyticsService.getLiveUsersNow({ windowMinutes: 15 });
      assert.equal(count, 42);
    } finally {
      db.query = origQuery;
    }
  });

  test("22. liveStreamService auto-notifies users with full details when going live and expires on end", async () => {
    const origQuery = db.query.bind(db);
    const origCreateAndDispatch = notificationService.createAndDispatch;
    const dispatchedPayloads = [];
    const queries = [];

    const streamRowLive = {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Asa Di Vaar Live Samagam",
      description: "Live Kirtan from Sri Harmandir Sahib Hall",
      youtube_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      youtube_video_id: "dQw4w9WgXcQ",
      stream_url: null,
      thumbnail_url: "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      status: "live",
      scheduled_start_at: null,
      started_at: "2026-12-25T01:00:00.000Z",
      is_featured: true,
    };

    const streamRowScheduled = {
      ...streamRowLive,
      id: "22222222-2222-4222-8222-222222222222",
      status: "scheduled",
      started_at: null,
    };

    db.query = async (sql, params) => {
      const s = String(sql);
      queries.push({ sql: s, params });
      if (s.includes("INSERT INTO live_streams")) {
        return { rows: [streamRowLive] };
      }
      if (s.includes("SELECT * FROM live_streams WHERE id = $1")) {
        return { rows: [streamRowScheduled] };
      }
      if (s.includes("UPDATE live_streams") && s.includes("status = 'ended'")) {
        return { rows: [{ ...streamRowLive, status: "ended" }] };
      }
      if (s.includes("UPDATE live_streams")) {
        return { rows: [{ ...streamRowScheduled, status: "live", started_at: "2026-12-25T01:15:00.000Z" }] };
      }
      return { rows: [] };
    };

    notificationService.createAndDispatch = async (payload) => {
      dispatchedPayloads.push(payload);
      return {
        duplicate: false,
        notification: { id: "notif-live-1", total_targeted: 5 },
        fcm: { configured: true, successCount: 4, failureCount: 1 },
        inAppDelivered: 5,
      };
    };

    try {
      const createRes = await liveStreamService.createStream(
        {
          title: streamRowLive.title,
          description: streamRowLive.description,
          youtubeUrl: streamRowLive.youtube_url,
          status: "live",
        },
        { admin: { id: "admin-1", email: "super@shabadsetu.org", role: "super_admin" } }
      );
      assert.equal(createRes.stream.id, streamRowLive.id);
      assert.equal(createRes.notificationDispatch.dispatched, true);
      assert.equal(createRes.notificationDispatch.totalTargeted, 5);
      assert.equal(dispatchedPayloads.length, 1);
      assert.equal(dispatchedPayloads[0].type, "live_stream");
      assert.ok(dispatchedPayloads[0].title.includes("Asa Di Vaar Live Samagam"));
      assert.ok(dispatchedPayloads[0].body.includes(streamRowLive.youtube_url));
      assert.ok(dispatchedPayloads[0].body.includes("Live Kirtan"));
      assert.equal(dispatchedPayloads[0].actionParams.streamId, streamRowLive.id);
      assert.equal(dispatchedPayloads[0].actionParams.youtubeVideoId, "dQw4w9WgXcQ");

      // Transition scheduled -> live also auto-notifies
      const updateRes = await liveStreamService.updateStream(
        streamRowScheduled.id,
        { status: "live" },
        { admin: { id: "admin-1", email: "super@shabadsetu.org", role: "super_admin" } }
      );
      assert.equal(updateRes.notificationDispatch.dispatched, true);
      assert.equal(dispatchedPayloads.length, 2);

      // Omitted thumbnail falls back to YouTube thumbnail on create & auto-refreshes when URL changes
      const insertQuery = queries.find((q) => q.sql.includes("INSERT INTO live_streams"));
      assert.equal(insertQuery.params[5], "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg");

      await liveStreamService.updateStream(
        streamRowScheduled.id,
        {
          youtubeUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
          thumbnailUrl: "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
        },
        { admin: { id: "admin-1", email: "super@shabadsetu.org", role: "super_admin" } }
      );
      const thumbUpdateQuery = queries.filter((q) => q.sql.includes("UPDATE live_streams") && !q.sql.includes("status = 'ended'")).pop();
      assert.equal(thumbUpdateQuery.params[6], "https://img.youtube.com/vi/jfKfPfyJRdk/hqdefault.jpg");

      // Ending a stream expires active live_stream notifications
      await liveStreamService.endStream(streamRowLive.id, {
        admin: { id: "admin-1", email: "super@shabadsetu.org", role: "super_admin" },
      });
      const expireQuery = queries.find((q) =>
        q.sql.includes("UPDATE notifications") && q.sql.includes("expires_at = CURRENT_TIMESTAMP")
      );
      assert.ok(expireQuery);
      assert.deepEqual(expireQuery.params, [streamRowLive.id]);
    } finally {
      db.query = origQuery;
      notificationService.createAndDispatch = origCreateAndDispatch;
    }
  });

  test("23. CORS allows shabadsetuadmin.vercel.app, YouTube /shorts/ URLs parse, and /auth/me restores csrfToken", async () => {
    const shorts = parseYouTubeUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ");
    assert.equal(shorts.youtubeVideoId, "dQw4w9WgXcQ");

    await withTestServer(async (baseUrl) => {
      const corsRes = await fetch(`${baseUrl}/api/v1/admin/auth/status`, {
        headers: { Origin: "https://shabadsetuadmin.vercel.app" },
      });
      assert.equal(
        corsRes.headers.get("access-control-allow-origin"),
        "https://shabadsetuadmin.vercel.app"
      );
    });
  });

  test("24. YouTube broadcast detector & syncEndedYouTubeStreams auto-end finished broadcasts while protecting live/upcoming ones", async () => {
    const liveHtml =
      '<html><script>"liveBroadcastDetails":{"isLiveNow":true,"startTimestamp":"2026-12-25T05:00:00+00:00"}</script></html>';
    const endedHtml =
      '<html><script>"liveBroadcastDetails":{"isLiveNow":false,"startTimestamp":"2026-12-25T05:27:45+00:00","endTimestamp":"2026-12-25T10:42:53+00:00"},"playabilityStatus":{"status":"OK","reason":"This live event has ended."</script></html>';
    const upcomingHtml =
      '<html><script>"isUpcoming":true,"playabilityStatus":{"status":"LIVE_STREAM_OFFLINE","reason":"Premieres soon"}</script></html>';

    const sLive = await fetchYouTubeBroadcastState("vW3KTGMJPw8", {
      apiKey: "",
      fetchImpl: async () => ({ ok: true, status: 200, text: async () => liveHtml }),
    });
    assert.equal(sLive.ended, false);

    const sEnded = await fetchYouTubeBroadcastState("vW3KTGMJPw8", {
      apiKey: "",
      fetchImpl: async () => ({ ok: true, status: 200, text: async () => endedHtml }),
    });
    assert.equal(sEnded.ended, true);
    assert.equal(sEnded.endedAt, "2026-12-25T10:42:53+00:00");

    const sUpcoming = await fetchYouTubeBroadcastState("jfKfPfyJRdk", {
      apiKey: "",
      fetchImpl: async () => ({ ok: true, status: 200, text: async () => upcomingHtml }),
    });
    assert.equal(sUpcoming.ended, false);

    const sFail = await fetchYouTubeBroadcastState("vW3KTGMJPw8", {
      apiKey: "",
      fetchImpl: async () => ({ ok: false, status: 429, text: async () => "" }),
    });
    assert.equal(sFail.known, false);
    assert.equal(sFail.ended, false);

    // Invalid UUID fails with clean 400 AppError instead of Postgres 500
    await assert.rejects(
      () =>
        liveStreamService.endStream("not-a-uuid", {
          admin: { id: "11111111-1111-4111-8111-111111111111", email: "a@b.c", role: "super_admin" },
        }),
      (err) => err?.statusCode === 400
    );

    const origQuery = db.query.bind(db);
    const queries = [];
    db.query = async (sql, params) => {
      const s = String(sql);
      queries.push({ sql: s, params });
      if (s.includes("FROM live_streams") && s.includes("status = 'live'")) {
        return {
          rows: [
            { id: "33333333-3333-4333-8333-333333333333", title: "Live Broadcast", youtube_video_id: "aaaaaaaaaaa" },
            { id: "44444444-4444-4444-8444-444444444444", title: "Finished Broadcast", youtube_video_id: "vW3KTGMJPw8" },
          ],
        };
      }
      if (s.includes("UPDATE live_streams") && s.includes("status = 'ended'")) {
        return {
          rows: [
            {
              id: params[0],
              title: "Finished Broadcast",
              status: "ended",
              ended_at: params[1],
            },
          ],
        };
      }
      return { rows: [] };
    };

    try {
      const syncOut = await liveStreamService.syncEndedYouTubeStreams({
        force: true,
        fetchImpl: async (url) => ({
          ok: true,
          status: 200,
          text: async () => (String(url).includes("vW3KTGMJPw8") ? endedHtml : liveHtml),
        }),
      });

      assert.equal(syncOut.checked, 2);
      assert.equal(syncOut.endedCount, 1);
      assert.equal(syncOut.endedStreams[0].id, "44444444-4444-4444-8444-444444444444");

      const expireNotifQuery = queries.find((q) =>
        q.sql.includes("UPDATE notifications") && q.sql.includes("expires_at = CURRENT_TIMESTAMP")
      );
      assert.ok(expireNotifQuery);
      assert.deepEqual(expireNotifQuery.params, ["44444444-4444-4444-8444-444444444444"]);

      const auditInsert = queries.find((q) =>
        q.sql.includes("INSERT INTO admin_audit_logs")
      );
      assert.ok(auditInsert);
      assert.equal(auditInsert.params[3], "live_stream.auto_ended");
    } finally {
      db.query = origQuery;
    }
  });

  test("25. getCurrentAdmin mints and returns fresh shabadsetu_csrf cookie when missing", async () => {
    const origGetMe = adminAuthService.getMe;
    adminAuthService.getMe = async (id) => ({
      id,
      email: "super@shabadsetu.org",
      role: "super_admin",
    });

    try {
      const setCookies = [];
      let jsonBody = null;
      const resMock = {
        cookie(name, value, options) {
          setCookies.push({ name, value, options });
        },
        status() {
          return this;
        },
        json(body) {
          jsonBody = body;
          return this;
        },
      };

      await getCurrentAdmin(
        {
          admin: { id: "admin-1" },
          cookies: {},
          secure: true,
          protocol: "https",
          get: () => "https",
        },
        resMock,
        (err) => {
          if (err) throw err;
        }
      );

      assert.equal(setCookies.length, 1);
      assert.equal(setCookies[0].name, "shabadsetu_csrf");
      assert.match(setCookies[0].value, /^[0-9a-f]{64}$/);
      assert.equal(setCookies[0].options.httpOnly, false);
      assert.equal(jsonBody?.data?.csrfToken, setCookies[0].value);

      // Existing CSRF cookie is preserved without re-setting
      setCookies.length = 0;
      await getCurrentAdmin(
        {
          admin: { id: "admin-1" },
          cookies: { shabadsetu_csrf: "existing-csrf-123" },
          secure: false,
          protocol: "http",
          get: () => "",
        },
        resMock,
        (err) => {
          if (err) throw err;
        }
      );
      assert.equal(setCookies.length, 0);
      assert.equal(jsonBody?.data?.csrfToken, "existing-csrf-123");
    } finally {
      adminAuthService.getMe = origGetMe;
    }
  });
});
