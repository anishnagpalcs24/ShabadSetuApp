import { describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import db, { pool } from "../src/config/db.js";
import adsManagementService from "../src/services/adsManagement.service.js";
import admobService from "../src/services/admob.service.js";
import errorHandler from "../src/middleware/error-handler.js";
import AppError from "../src/utils/app-error.js";
import { requireModule } from "../src/middleware/adminAuth.js";

function withTestServer(fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      const address = server.address();
      const baseUrl = `http://127.0.0.1:${address.port}`;
      try {
        await fn(baseUrl);
        server.closeAllConnections?.();
        server.close(resolve);
      } catch (err) {
        server.closeAllConnections?.();
        server.close(() => reject(err));
      }
    });
  });
}

describe("Ads Management Module, AdMob API & Remote Mobile Config", () => {
  test("1. RBAC enforces ads_management module permission and routes require admin auth", async () => {
    const guard = requireModule("ads_management");
    const origQuery = db.query.bind(db);
    db.query = async () => ({ rows: [] });

    let deniedErr = null;
    try {
      guard(
        {
          admin: { id: "a1", email: "a@s.org", role: "admin", allowedModules: ["live_streams"] },
          originalUrl: "/api/v1/admin/ads/overview",
          ip: "127.0.0.1",
        },
        {},
        (err) => {
          deniedErr = err || null;
        }
      );
      assert.equal(deniedErr?.statusCode, 403);

      let allowedErr = "unset";
      guard(
        {
          admin: { id: "a2", email: "b@s.org", role: "admin", allowedModules: ["ads_management"] },
          originalUrl: "/api/v1/admin/ads/overview",
          ip: "127.0.0.1",
        },
        {},
        (err) => {
          allowedErr = err || null;
        }
      );
      assert.equal(allowedErr, null);

      await withTestServer(async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/v1/admin/ads/overview`);
        assert.equal(res.status, 401);

        const resTestConn = await fetch(
          `${baseUrl}/api/v1/admin/ads/settings/test-connection`,
          { method: "POST" }
        );
        assert.equal(resTestConn.status, 401);
      });
    } finally {
      db.query = origQuery;
    }
  });

  test("2. Placement creation validates AdMob Unit ID format, blocks duplicates (409), and logs audit + config version", async () => {
    await assert.rejects(
      () =>
        adsManagementService.createPlacement(
          {
            placementKey: "bad_unit",
            name: "Bad Unit",
            screenLocation: "Home",
            adFormat: "adaptive_banner",
            androidAdUnitId: "not-a-valid-unit",
            platform: "android",
            environmentMode: "production",
            enabled: true,
          },
          { admin: { id: "11111111-1111-4111-8111-111111111111", email: "sa@test.org", role: "super_admin" } }
        ),
      (err) => err?.statusCode === 400
    );

    const origConnect = pool.connect.bind(pool);
    const origQuery = db.query.bind(db);
    db.query = async () => ({ rows: [] });
    const executed = [];
    const mockClient = {
      query: async (sql, params) => {
        const s = String(sql);
        executed.push({ sql: s, params });
        if (s.includes("SELECT id FROM ad_placements WHERE placement_key")) {
          return { rows: params[0] === "dup_banner" ? [{ id: "existing-id" }] : [] };
        }
        if (s.includes("INSERT INTO ad_placements")) {
          return {
            rows: [
              {
                id: "22222222-2222-4222-8222-222222222222",
                placement_key: params[0],
                name: params[1],
                screen_location: params[2],
                ad_format: params[4],
                android_ad_unit_id: params[5],
                enabled: params[9],
              },
            ],
          };
        }
        if (s.includes("UPDATE ad_configuration") && s.includes("config_version = config_version + 1")) {
          return { rows: [{ id: 1, config_version: 2, global_ads_enabled: true }] };
        }
        if (s.includes("SELECT placement_key")) {
          return { rows: [{ placement_key: "new_banner", enabled: true }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    pool.connect = async () => mockClient;

    try {
      await assert.rejects(
        () =>
          adsManagementService.createPlacement(
            {
              placementKey: "dup_banner",
              name: "Duplicate",
              screenLocation: "Home",
              adFormat: "adaptive_banner",
            },
            { admin: { id: "11111111-1111-4111-8111-111111111111", email: "sa@test.org", role: "super_admin" } }
          ),
        (err) => err?.statusCode === 409
      );

      const created = await adsManagementService.createPlacement(
        {
          placementKey: "new_banner",
          name: "New Banner",
          screenLocation: "HomeScreen",
          adFormat: "adaptive_banner",
          androidAdUnitId: "ca-app-pub-1322817830606512/1111111111",
          platform: "android",
          environmentMode: "production",
          enabled: true,
        },
        { admin: { id: "11111111-1111-4111-8111-111111111111", email: "sa@test.org", role: "super_admin" } }
      );
      assert.equal(created.placement_key, "new_banner");
      assert.ok(executed.some((q) => q.sql.includes("INSERT INTO ad_configuration_history")));
      assert.ok(executed.some((q) => q.sql.includes("INSERT INTO ad_management_audit_logs")));
    } finally {
      pool.connect = origConnect;
      db.query = origQuery;
    }
  });

  test("3. Frequency controls validation & global/placement toggles reflect accurately in public mobile config", async () => {
    await assert.rejects(
      () => adsManagementService.updateControls({ allowForcedRewarded: true }),
      (err) => err?.statusCode === 400
    );

    const origConnect = pool.connect.bind(pool);
    const mockClient = {
      query: async (sql) => {
        const s = String(sql);
        if (s.includes("SELECT * FROM ad_configuration")) {
          return {
            rows: [
              {
                id: 1,
                global_ads_enabled: true,
                maintenance_pause: false,
                max_interstitials_per_session: 3,
                min_interstitial_interval_seconds: 120,
                max_daily_impressions_per_user: 20,
                app_open_cooldown_minutes: 30,
                restricted_routes: ["Reader"],
              },
            ],
          };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    pool.connect = async () => mockClient;

    try {
      await assert.rejects(
        () => adsManagementService.updateControls({ minInterstitialIntervalSeconds: 5 }),
        (err) => err?.statusCode === 400
      );
      await assert.rejects(
        () => adsManagementService.updateControls({ maxInterstitialsPerSession: 99 }),
        (err) => err?.statusCode === 400
      );
    } finally {
      pool.connect = origConnect;
    }

    const origQuery = db.query.bind(db);
    try {
      // Missing tables safely return fallback defaults for mobile
      db.query = async () => {
        const err = new Error('relation "ad_configuration" does not exist');
        err.code = "42P01";
        throw err;
      };
      const fallback = await adsManagementService.getPublicMobileAdConfig({ platform: "android" });
      assert.equal(fallback.source, "fallback_defaults");
      assert.equal(fallback.globalAdsEnabled, true);
      assert.ok(fallback.enabledPlacementKeys.includes("home_banner"));

      // Global disable disables all enabledPlacementKeys cleanly
      db.query = async (sql) => {
        const s = String(sql);
        if (s.includes("FROM ad_configuration")) {
          return {
            rows: [
              {
                id: 1,
                global_ads_enabled: false,
                maintenance_pause: false,
                max_interstitials_per_session: 2,
                min_interstitial_interval_seconds: 180,
                max_daily_impressions_per_user: 10,
                app_open_cooldown_minutes: 45,
                restricted_routes: ["Reader", "Audio"],
                config_version: 5,
                updated_at: "2026-12-26T00:00:00.000Z",
              },
            ],
          };
        }
        if (s.includes("FROM ad_placements")) {
          return {
            rows: [
              {
                placement_key: "home_banner",
                name: "Home Banner",
                ad_format: "adaptive_banner",
                android_ad_unit_id: "ca-app-pub-1322817830606512/3685256148",
                platform: "android",
                environment_mode: "production",
                enabled: true,
                implementation_status: "implemented",
                settings: {},
              },
            ],
          };
        }
        return { rows: [] };
      };
      const disabledCfg = await adsManagementService.getPublicMobileAdConfig({ platform: "android" });
      assert.equal(disabledCfg.globalAdsEnabled, false);
      assert.deepEqual(disabledCfg.enabledPlacementKeys, []);
      assert.equal(disabledCfg.placements.home_banner.enabled, false);
      assert.equal(disabledCfg.configVersion, 5);
    } finally {
      db.query = origQuery;
    }
  });

  test("4. AdMob service handles missing credentials, parses real API reports, masks API errors, and verifies app-ads.txt", async () => {
    const noCreds = await admobService.fetchNetworkReport({
      envConfig: { ADMOB_PUBLISHER_ID: "pub-1322817830606512" },
    });
    assert.equal(noCreds.configured, false);
    assert.equal(noCreds.metrics, null);
    assert.ok(noCreds.missingCredentials.includes("ADMOB_CLIENT_ID"));

    const mockAdMobClient = {
      accounts: {
        networkReport: {
          generate: async () => ({
            data: [
              { header: {} },
              {
                row: {
                  dimensionValues: {
                    DATE: { value: "20261225" },
                    FORMAT: { value: "BANNER" },
                    AD_UNIT: { value: "ca-app-pub-1322817830606512/3685256148", displayLabel: "Home Banner" },
                    PLATFORM: { value: "ANDROID" },
                    APP: { value: "ca-app-pub-1322817830606512~8447015275", displayLabel: "ShabadSetu" },
                    COUNTRY: { value: "IN" },
                  },
                  metricValues: {
                    ESTIMATED_EARNINGS: { microsValue: "2500000" },
                    IMPRESSIONS: { integerValue: "1000" },
                    CLICKS: { integerValue: "25" },
                    AD_REQUESTS: { integerValue: "1250" },
                    MATCHED_REQUESTS: { integerValue: "1100" },
                    MATCH_RATE: { doubleValue: 0.88 },
                    SHOW_RATE: { doubleValue: 0.909 },
                    IMPRESSION_RPM: { microsValue: "2500000" },
                  },
                },
              },
            ],
          }),
        },
      },
    };

    const parsed = await admobService.fetchNetworkReport({
      envConfig: {
        ADMOB_CLIENT_ID: "cid",
        ADMOB_CLIENT_SECRET: "sec",
        ADMOB_REFRESH_TOKEN: "ref",
        ADMOB_PUBLISHER_ID: "pub-1322817830606512",
      },
      admobClientOverride: mockAdMobClient,
    });
    assert.equal(parsed.configured, true);
    assert.equal(parsed.connectionStatus, "connected");
    assert.equal(parsed.metrics.estimatedEarnings, 2.5);
    assert.equal(parsed.metrics.impressions, 1000);
    assert.equal(parsed.metrics.matchRate, 88);

    const errReport = await admobService.fetchNetworkReport({
      envConfig: {
        ADMOB_CLIENT_ID: "cid",
        ADMOB_CLIENT_SECRET: "sec",
        ADMOB_REFRESH_TOKEN: "ref",
        ADMOB_PUBLISHER_ID: "pub-1322817830606512",
      },
      admobClientOverride: {
        accounts: {
          networkReport: {
            generate: async () => {
              throw new Error("OAuth error with Bearer secret_token_123");
            },
          },
        },
      },
    });
    assert.equal(errReport.connectionStatus, "error");
    assert.equal(errReport.errorMessage.includes("secret_token_123"), false);

    const verifiedAppAds = await admobService.verifyAppAdsTxt({
      appAdsUrl: "https://shabadsetu.vercel.app/app-ads.txt",
      publisherId: "pub-1322817830606512",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => "google.com, pub-1322817830606512, DIRECT, f08c47fec0942fa0\n",
      }),
    });
    assert.equal(verifiedAppAds.verified, true);
    assert.equal(verifiedAppAds.status, "verified");

    const missingPub = await admobService.verifyAppAdsTxt({
      appAdsUrl: "https://shabadsetu.vercel.app/app-ads.txt",
      publisherId: "pub-9999999999999999",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => "google.com, pub-1322817830606512, DIRECT, f08c47fec0942fa0\n",
      }),
    });
    assert.equal(missingPub.verified, false);
    assert.equal(missingPub.status, "publisher_missing");
  });

  test("5. errorHandler in Vercel/production preserves operational 503 AppError messages while masking 500s", () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = "1";
    const req = { method: "GET", originalUrl: "/api/v1/admin/ads/overview" };

    const capture = (err) => {
      let status = 0;
      let payload = null;
      const res = {
        status(code) {
          status = code;
          return this;
        },
        json(body) {
          payload = body;
          return this;
        },
      };
      errorHandler(err, req, res, () => {});
      return { status, payload };
    };

    try {
      const op503 = capture(
        new AppError(
          "Ads Management database tables are not initialized. Please apply migration 011_create_ads_management_tables.",
          503
        )
      );
      assert.equal(op503.status, 503);
      assert.ok(op503.payload.message.includes("migration 011"));

      const raw500 = capture(new Error("relation password_hash leaked"));
      assert.equal(raw500.status, 500);
      assert.equal(
        raw500.payload.message,
        "An internal server error occurred. Please try again later."
      );

      const nonOp503 = capture(Object.assign(new Error("raw pg fail"), { statusCode: 503 }));
      assert.equal(nonOp503.status, 503);
      assert.equal(
        nonOp503.payload.message,
        "An internal server error occurred. Please try again later."
      );
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  test("6. Read endpoints gracefully fall back with migrationPending when ad_* tables return 42P01, while writes throw 503", async () => {
    const origQuery = db.query.bind(db);
    const origConnect = pool.connect.bind(pool);
    const missingTableErr = Object.assign(
      new Error('relation "ad_configuration" does not exist'),
      { code: "42P01" }
    );

    db.query = async () => {
      throw missingTableErr;
    };
    pool.connect = async () => ({
      query: async () => {
        throw missingTableErr;
      },
      release: () => {},
    });

    try {
      const placements = await adsManagementService.listPlacements();
      assert.equal(placements.length, 7);
      assert.equal(placements.migrationPending, true);

      const controls = await adsManagementService.getControls();
      assert.equal(controls.migrationPending, true);
      assert.equal(controls.config.globalAdsEnabled, true);
      assert.equal(controls.placements.length, 7);

      const overview = await adsManagementService.getOverview();
      assert.equal(overview.migrationPending, true);
      assert.equal(overview.placementSummary.total, 7);
      assert.equal(overview.placementSummary.enabled, 3);

      const settings = await adsManagementService.getSettings();
      assert.equal(settings.migrationPending, true);
      assert.equal(settings.settings.admobPublisherId, "pub-1322817830606512");

      const compliance = await adsManagementService.getComplianceOverview({
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          text: async () => "google.com, pub-1322817830606512, DIRECT, f08c47fec0942fa0\n",
        }),
      });
      assert.equal(compliance.migrationPending, true);
      assert.equal(compliance.appAdsTxt.verified, true);

      await assert.rejects(
        () =>
          adsManagementService.updateControls(
            { globalAdsEnabled: false },
            { admin: { id: "a1", email: "a@s.org", role: "super_admin" } }
          ),
        (err) => err?.statusCode === 503 && /migration 011/i.test(err.message)
      );
    } finally {
      db.query = origQuery;
      pool.connect = origConnect;
    }
  });

  test("7. AdMob Settings detects test vs production IDs, exposes detected codebase inventory, and tests real API connections safely", async () => {
    assert.equal(
      admobService.classifyAdMobIdentifier("ca-app-pub-1322817830606512~8447015275").mode,
      "production"
    );
    assert.equal(
      admobService.classifyAdMobIdentifier("ca-app-pub-3940256099942544~1458002511").mode,
      "test"
    );
    assert.equal(
      admobService.classifyAdMobIdentifier("").mode,
      "not_configured"
    );

    const unconfiguredTest = await admobService.testConnection({
      envConfig: {},
      publisherIdOverride: "pub-1322817830606512",
    });
    assert.equal(unconfiguredTest.configured, false);
    assert.equal(unconfiguredTest.authenticated, false);
    assert.equal(unconfiguredTest.connectionStatus, "not_configured");
    assert.ok(unconfiguredTest.missingCredentials.includes("ADMOB_CLIENT_ID"));

    const okTest = await admobService.testConnection({
      envConfig: {
        ADMOB_CLIENT_ID: "cid",
        ADMOB_CLIENT_SECRET: "csec",
        ADMOB_REFRESH_TOKEN: "rtok",
        ADMOB_PUBLISHER_ID: "pub-1322817830606512",
      },
      admobClientOverride: {
        accounts: {
          get: async ({ name }) => ({
            data: {
              name,
              currencyCode: "INR",
              reportingTimeZone: "Asia/Kolkata",
            },
          }),
          apps: {
            list: async () => ({
              data: {
                apps: [
                  {
                    name: "accounts/pub-1322817830606512/apps/8447015275",
                    appId: "ca-app-pub-1322817830606512~8447015275",
                    platform: "ANDROID",
                    appApprovalState: "APPROVED",
                    linkedAppInfo: { displayName: "ShabadSetu" },
                  },
                ],
              },
            }),
          },
        },
      },
    });
    assert.equal(okTest.configured, true);
    assert.equal(okTest.authenticated, true);
    assert.equal(okTest.connectionStatus, "connected");
    assert.equal(okTest.currencyCode, "INR");
    assert.equal(okTest.appsCount, 1);

    const origQuery = db.query.bind(db);
    const origConnect = pool.connect.bind(pool);
    const missingErr = Object.assign(new Error('relation "ad_configuration" does not exist'), {
      code: "42P01",
    });
    db.query = async () => {
      throw missingErr;
    };
    pool.connect = async () => ({
      query: async () => {
        throw missingErr;
      },
      release: () => {},
    });
    try {
      const settingsRes = await adsManagementService.getSettings();
      assert.equal(
        settingsRes.detectedProjectConfig.android.packageName,
        "com.shabadsetumobile"
      );
      assert.equal(
        settingsRes.detectedProjectConfig.android.appId,
        "ca-app-pub-1322817830606512~8447015275"
      );
      assert.equal(
        settingsRes.detectedProjectConfig.ios.configuredForProduction,
        false
      );
    } finally {
      db.query = origQuery;
      pool.connect = origConnect;
    }
  });

  test("8. Authenticated admin endpoints auto-initialize missing Ads Management schema on 42P01 using advisory lock and pgmigrations registration", async () => {
    const origQuery = db.query.bind(db);
    const origConnect = pool.connect.bind(pool);
    let schemaReady = false;
    let initTxCount = 0;
    const executedSql = [];

    db.query = async (sql) => {
      if (!schemaReady) {
        throw Object.assign(new Error('relation "ad_configuration" does not exist'), {
          code: "42P01",
        });
      }
      if (String(sql).includes("FROM ad_configuration")) {
        return {
          rows: [
            {
              id: 1,
              global_ads_enabled: true,
              maintenance_pause: false,
              pause_reason: null,
              max_interstitials_per_session: 3,
              min_interstitial_interval_seconds: 120,
              max_daily_impressions_per_user: 20,
              app_open_cooldown_minutes: 30,
              restricted_routes: ["Reader"],
              allow_forced_rewarded: false,
              admob_publisher_id: "pub-1322817830606512",
              admob_android_app_id: "ca-app-pub-1322817830606512~8447015275",
              admob_ios_app_id: null,
              admob_settings: {
                appAdsTxtUrl: "https://shabadsetu.vercel.app/app-ads.txt",
              },
              config_version: 1,
              updated_at: new Date().toISOString(),
            },
          ],
        };
      }
      return { rows: [] };
    };

    pool.connect = async () => ({
      query: async (sql, params) => {
        const text = String(sql);
        executedSql.push({ text, params });
        if (text === "BEGIN") {
          return { rows: [] };
        }
        if (text.includes("CREATE TABLE IF NOT EXISTS ad_placements")) {
          initTxCount += 1;
          return { rows: [] };
        }
        if (text.includes("to_regclass('public.pgmigrations')")) {
          return { rows: [{ tbl: "pgmigrations" }] };
        }
        if (text === "COMMIT") {
          schemaReady = true;
          return { rows: [] };
        }
        return { rows: [] };
      },
      release: () => {},
    });

    try {
      const settingsRes = await adsManagementService.getSettings();
      assert.equal(initTxCount, 1);
      assert.equal(settingsRes.migrationPending, undefined);
      assert.equal(settingsRes.settings.admobPublisherId, "pub-1322817830606512");
      assert.ok(
        executedSql.some((q) => q.text.includes("pg_advisory_xact_lock(811011)"))
      );
      assert.ok(
        executedSql.some(
          (q) =>
            q.text.includes("INSERT INTO pgmigrations") &&
            Array.isArray(q.params) &&
            q.params[0] === "011_create_ads_management_tables"
        )
      );
    } finally {
      db.query = origQuery;
      pool.connect = origConnect;
    }
  });
});
