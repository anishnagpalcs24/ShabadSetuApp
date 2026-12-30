import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import db from "../src/config/db.js";
import gurbaniService from "../src/services/gurbani.service.js";
import igranthService from "../src/services/igranth.service.js";
import gurbanisoulService from "../src/services/gurbanisoul.service.js";
import hukamnamaCache from "../src/services/hukamnamaCache.service.js";
import hukamnamaScheduler from "../src/services/hukamnamaScheduler.service.js";
import notificationService from "../src/services/notification.service.js";
import adminPortalService from "../src/services/adminPortal.service.js";

function makeMockHukamnama(year, month, day, ang = 678, line = "ਧਨਾਸਰੀ ਮਹਲਾ ੫ ॥") {
  return {
    date: {
      gregorian: { year, monthno: month, date: day },
    },
    hukamnamainfo: { pageno: ang, source: "G" },
    hukamnama: [
      {
        line: {
          id: 1,
          pageno: ang,
          gurmukhi: { unicode: line },
        },
      },
    ],
  };
}

function createInMemoryAppSettingsDb() {
  const settings = new Map();
  const dispatchLogs = new Map();
  const queries = [];

  const mockQuery = async (sql, params = []) => {
    const q = String(sql).trim();
    queries.push({ sql: q, params });

    if (q.includes("SELECT setting_value FROM app_settings WHERE setting_key = $1")) {
      const val = settings.get(params[0]);
      return { rows: val ? [{ setting_value: val }] : [] };
    }

    if (q.includes("INSERT INTO app_settings") && q.includes("ON CONFLICT (setting_key) DO NOTHING")) {
      const key = params[0];
      if (!settings.has(key)) {
        settings.set(key, JSON.parse(params[1]));
      }
      return { rows: [] };
    }

    if (q.includes("INSERT INTO app_settings") && q.includes("ON CONFLICT (setting_key) DO UPDATE")) {
      settings.set(params[0], JSON.parse(params[1]));
      return { rows: [] };
    }

    if (q.includes("SELECT setting_key, setting_value, updated_at FROM app_settings")) {
      const rows = [];
      for (const [k, v] of settings.entries()) {
        if (q.includes("NOT LIKE 'hukamnama_cache:%'") && k.startsWith("hukamnama_cache:")) {
          continue;
        }
        rows.push({ setting_key: k, setting_value: v, updated_at: new Date().toISOString() });
      }
      return { rows };
    }

    if (q.includes("SELECT * FROM hukamnama_dispatch_logs WHERE hukamnama_date = $1")) {
      const row = dispatchLogs.get(params[0]);
      return { rows: row ? [row] : [] };
    }

    if (q.includes("INSERT INTO hukamnama_dispatch_logs") && q.includes("'unavailable'")) {
      const dateStr = params[0];
      const existing = dispatchLogs.get(dateStr);
      dispatchLogs.set(dateStr, {
        hukamnama_date: dateStr,
        status: existing?.status === "sent" ? "sent" : "unavailable",
        attempts: (existing?.attempts || 0) + 1,
        last_error: params[1],
      });
      return { rows: [] };
    }

    if (q.includes("INSERT INTO hukamnama_dispatch_logs") && q.includes("'pending'")) {
      const dateStr = params[0];
      const existing = dispatchLogs.get(dateStr);
      dispatchLogs.set(dateStr, {
        hukamnama_date: dateStr,
        ang_number: params[1],
        source_provider: params[2],
        status: existing?.status === "sent" ? "sent" : "pending",
        payload_preview: params[3],
        attempts: (existing?.attempts || 0) + 1,
      });
      return { rows: [] };
    }

    if (q.includes("UPDATE hukamnama_dispatch_logs")) {
      const dateStr = params[0];
      const existing = dispatchLogs.get(dateStr) || {};
      const updated = { ...existing, status: "sent", notification_id: params[1], last_error: null };
      dispatchLogs.set(dateStr, updated);
      return { rows: [updated] };
    }

    if (q.includes("SELECT 1 AS healthy")) {
      return { rows: [{ healthy: 1 }] };
    }

    return { rows: [] };
  };

  return { settings, dispatchLogs, queries, mockQuery };
}

function withTestServer(fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      const { port } = server.address();
      try {
        await fn(`http://127.0.0.1:${port}`);
        server.close(resolve);
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

describe("Hukamnama Synchronization & External API Deduplication", () => {
  let origDbQuery;
  let origPoolConnect;
  let origPoolQuery;
  let origIgranthToday;
  let origIgranthByDate;
  let origSoulToday;
  let origSoulByDate;
  let origEnsureSynced;
  let origListForMobile;
  let origCreateAndDispatch;

  beforeEach(() => {
    hukamnamaCache.clearHukamnamaMemoryCache();
    origDbQuery = db.query.bind(db);
    origPoolConnect = db.pool.connect.bind(db.pool);
    origPoolQuery = db.pool.query.bind(db.pool);
    db.pool.query = async () => ({ rows: [{ healthy: 1 }] });
    origIgranthToday = igranthService.getHukamnamaToday;
    origIgranthByDate = igranthService.getHukamnamaByDate;
    origSoulToday = gurbanisoulService.getHukamnamaToday;
    origSoulByDate = gurbanisoulService.getHukamnamaByDate;
    origEnsureSynced = hukamnamaScheduler.ensureTodayHukamnamaSynced;
    origListForMobile = notificationService.listForMobileDevice;
    origCreateAndDispatch = notificationService.createAndDispatch;
  });

  afterEach(() => {
    db.query = origDbQuery;
    db.pool.connect = origPoolConnect;
    db.pool.query = origPoolQuery;
    igranthService.getHukamnamaToday = origIgranthToday;
    igranthService.getHukamnamaByDate = origIgranthByDate;
    gurbanisoulService.getHukamnamaToday = origSoulToday;
    gurbanisoulService.getHukamnamaByDate = origSoulByDate;
    hukamnamaScheduler.ensureTodayHukamnamaSynced = origEnsureSynced;
    notificationService.listForMobileDevice = origListForMobile;
    notificationService.createAndDispatch = origCreateAndDispatch;
    hukamnamaCache.clearHukamnamaMemoryCache();
  });

  test("Scenario 1: First request fetches external API once, persists to DB, and repeat requests skip external API", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;

    let externalCalls = 0;
    const now = new Date("2026-12-28T06:00:00.000Z"); // 11:30 IST
    igranthService.getHukamnamaToday = async () => {
      externalCalls += 1;
      return makeMockHukamnama(2026, 12, 28, 678);
    };

    const first = await gurbaniService.getHukamnamaToday({ now });
    assert.equal(externalCalls, 1);
    assert.equal(first.hukamnamainfo.pageno, 678);
    assert.ok(store.settings.has("hukamnama_cache:2026-12-28"));
    assert.ok(store.settings.has("hukamnama_cache:latest"));

    // Repeat requests should hit memory cache -> 0 extra external calls
    const second = await gurbaniService.getHukamnamaToday({ now });
    const third = await gurbaniService.getHukamnamaToday({ now });
    assert.equal(externalCalls, 1);
    assert.equal(second.hukamnamainfo.pageno, 678);
    assert.equal(third.hukamnamainfo.pageno, 678);
  });

  test("Scenario 2: 50 simultaneous users trigger exactly ONE external API call (single-flight deduplication)", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;

    let externalCalls = 0;
    const now = new Date("2026-12-28T06:30:00.000Z");
    igranthService.getHukamnamaToday = async () => {
      externalCalls += 1;
      await new Promise((r) => setTimeout(r, 40));
      return makeMockHukamnama(2026, 12, 28, 701);
    };

    const results = await Promise.all(
      Array.from({ length: 50 }, () => gurbaniService.getHukamnamaToday({ now }))
    );

    assert.equal(externalCalls, 1);
    assert.equal(results.length, 50);
    for (const r of results) {
      assert.equal(r.hukamnamainfo.pageno, 701);
    }
  });

  test("Scenario 3: GET /api/v1/notifications never triggers ensureTodayHukamnamaSynced or external API calls", async () => {
    let syncCalled = 0;
    let externalCalls = 0;
    hukamnamaScheduler.ensureTodayHukamnamaSynced = async () => {
      syncCalled += 1;
      return { status: "unexpected" };
    };
    igranthService.getHukamnamaToday = async () => {
      externalCalls += 1;
      return makeMockHukamnama(2026, 12, 28, 678);
    };
    notificationService.listForMobileDevice = async () => ({
      notifications: [],
      unreadCount: 0,
    });

    await withTestServer(async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const res = await fetch(`${baseUrl}/api/v1/notifications?deviceId=dev-${i}`);
        assert.equal(res.status, 200);
      }
    });

    assert.equal(syncCalled, 0);
    assert.equal(externalCalls, 0);
  });

  test("Scenario 4: Tapping an old Hukamnama notification serves cached historical date and does not overwrite latest", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;

    // Seed today's latest first
    const todayNow = new Date("2026-12-28T06:00:00.000Z");
    igranthService.getHukamnamaToday = async () => makeMockHukamnama(2026, 12, 28, 678, "TODAY");
    await gurbaniService.getHukamnamaToday({ now: todayNow });

    let histExternalCalls = 0;
    igranthService.getHukamnamaByDate = async (y, m, d) => {
      histExternalCalls += 1;
      return makeMockHukamnama(Number(y), Number(m), Number(d), 512, "HISTORICAL");
    };

    const h1 = await gurbaniService.getHukamnamaByDate(2026, 12, 20);
    assert.equal(histExternalCalls, 1);
    assert.equal(h1.hukamnamainfo.pageno, 512);

    // Simulate server restart -> must read historical date from DB with 0 extra external calls
    hukamnamaCache.clearHukamnamaMemoryCache();
    const h2 = await gurbaniService.getHukamnamaByDate(2026, 12, 20);
    assert.equal(histExternalCalls, 1);
    assert.equal(h2.hukamnamainfo.pageno, 512);

    // Latest must still be today's Hukamnama
    assert.equal(store.settings.get("hukamnama_cache:latest").dateStr, "2026-12-28");
  });

  test("Scenario 5: External API outage returns latest valid stored Hukamnama without overwriting it", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;

    // Seed yesterday's valid Hukamnama in DB
    await hukamnamaCache.saveStoredHukamnama({
      dateStr: "2026-12-27",
      payload: makeMockHukamnama(2026, 12, 27, 622, "VALID STORED"),
      provider: "igranth",
      updateLatest: true,
    });
    hukamnamaCache.clearHukamnamaMemoryCache();

    // Both external providers fail on 2026-12-28
    igranthService.getHukamnamaToday = async () => {
      throw new Error("iGranth down");
    };
    gurbanisoulService.getHukamnamaToday = async () => {
      throw new Error("Gurbani Soul down");
    };

    const fallback = await gurbaniService.getHukamnamaToday({
      now: new Date("2026-12-28T06:00:00.000Z"),
    });
    assert.equal(fallback.hukamnamainfo.pageno, 622);
    // Stored valid data must remain untouched and today must NOT be poisoned
    assert.equal(store.settings.get("hukamnama_cache:latest").dateStr, "2026-12-27");
    assert.equal(store.settings.has("hukamnama_cache:2026-12-28"), false);
  });

  test("Scenario 6: Temporary database failure does not crash requests and falls back to external API", async () => {
    db.query = async () => {
      throw new Error("ECONNREFUSED simulated DB outage");
    };
    igranthService.getHukamnamaToday = async () => makeMockHukamnama(2026, 12, 28, 709);

    const res = await gurbaniService.getHukamnamaToday({
      now: new Date("2026-12-28T06:00:00.000Z"),
    });
    assert.equal(res.hukamnamainfo.pageno, 709);
  });

  test("Scenario 7: New day's Hukamnama (Asia/Kolkata rollover) fetches new date and updates latest", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;

    const day1 = new Date("2026-12-28T18:20:00.000Z"); // 2026-12-28 23:50 IST
    const day2 = new Date("2026-12-28T19:00:00.000Z"); // 2026-12-29 00:30 IST

    let call = 0;
    igranthService.getHukamnamaToday = async () => {
      call += 1;
      return call === 1
        ? makeMockHukamnama(2026, 12, 28, 600)
        : makeMockHukamnama(2026, 12, 29, 601);
    };

    const r1 = await gurbaniService.getHukamnamaToday({ now: day1 });
    assert.equal(r1.hukamnamainfo.pageno, 600);
    assert.equal(store.settings.get("hukamnama_cache:latest").dateStr, "2026-12-28");

    const r2 = await gurbaniService.getHukamnamaToday({ now: day2 });
    assert.equal(r2.hukamnamainfo.pageno, 601);
    assert.equal(store.settings.get("hukamnama_cache:latest").dateStr, "2026-12-29");
    assert.equal(call, 2);
  });

  test("Scenario 8: Server restart reads from DB with 0 external calls; scheduler skips already_sent and deduplicates parallel ticks", async () => {
    const store = createInMemoryAppSettingsDb();
    db.query = store.mockQuery;
    db.pool.connect = async () => ({
      query: async (sql, params) => {
        if (String(sql).includes("FOR UPDATE")) {
          const row = store.dispatchLogs.get(params[0]);
          return { rows: row ? [row] : [] };
        }
        return store.mockQuery(sql, params);
      },
      release: () => {},
    });

    let apiCalls = 0;
    const now = new Date("2026-12-28T06:00:00.000Z"); // 11:30 IST
    igranthService.getHukamnamaToday = async () => {
      apiCalls += 1;
      return makeMockHukamnama(2026, 12, 28, 680);
    };

    // Initial fetch saves to DB
    await gurbaniService.getHukamnamaToday({ now });
    assert.equal(apiCalls, 1);

    // Simulate server restart by clearing memory cache
    hukamnamaCache.clearHukamnamaMemoryCache();
    const afterRestart = await gurbaniService.getHukamnamaToday({ now });
    assert.equal(afterRestart.hukamnamainfo.pageno, 680);
    assert.equal(apiCalls, 1); // Served straight from DB!

    // Parallel scheduled daily checks -> only 1 external fetch & 1 dispatch
    let schedFetchCalls = 0;
    let dispatches = 0;
    notificationService.createAndDispatch = async () => {
      dispatches += 1;
      return { duplicate: false, notification: { id: "notif-2026-12-28" }, fcm: {} };
    };
    const mockFetch = async () => {
      schedFetchCalls += 1;
      await new Promise((r) => setTimeout(r, 30));
      return {
        ok: true,
        json: async () => ({
          date: { gregorian: { year: 2026, month: 12, date: 28 } },
          shabadInfo: { pageNo: 680 },
          shabads: [{ verses: [{ verse: { unicode: "ਧਨਾਸਰੀ ਮਹਲਾ ੫ ॥" } }] }],
        }),
      };
    };

    const [c1, c2] = await Promise.all([
      hukamnamaScheduler.runDailyHukamnamaCheck({ now, fetchImpl: mockFetch, forceWindow: true }),
      hukamnamaScheduler.runDailyHukamnamaCheck({ now, fetchImpl: mockFetch, forceWindow: true }),
    ]);

    assert.equal(schedFetchCalls, 1);
    assert.equal(dispatches, 1);
    assert.equal(c1.status, "sent");
    assert.equal(c2.status, "sent");

    // Subsequent tick skips completely (0 external fetch calls)
    const c3 = await hukamnamaScheduler.runDailyHukamnamaCheck({
      now,
      fetchImpl: mockFetch,
      forceWindow: true,
    });
    assert.equal(c3.status, "already_sent");
    assert.equal(schedFetchCalls, 1);

    // Admin settings report must exclude internal hukamnama_cache:* keys
    store.settings.set("hukamnama_scheduler", { enabled: true });
    const adminReport = await adminPortalService.getSettingsAndReports({ requesterRole: "admin" });
    const keys = Object.keys(adminReport.settings);
    assert.ok(keys.includes("hukamnama_scheduler"));
    assert.ok(!keys.some((k) => k.startsWith("hukamnama_cache:")));
  });
});
