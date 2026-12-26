import db, { withTransaction } from "../config/db.js";
import env from "../config/env.js";
import { ensureAdsSchemaReady } from "../db/adsManagementSchema.js";
import { recordAdminAudit } from "../middleware/adminAuth.js";
import admobService, { classifyAdMobIdentifier } from "./admob.service.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const PLACEMENT_KEY_RE = /^[a-z][a-z0-9_]{2,63}$/;
const ADMOB_UNIT_RE = /^ca-app-pub-\d{16}\/\d{10}$/;
const ADMOB_APP_ID_RE = /^ca-app-pub-\d{16}~\d{10}$/;
const ADMOB_PUBLISHER_RE = /^(?:ca-app-)?pub-\d{16}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_FORMATS = new Set([
  "adaptive_banner",
  "native",
  "interstitial",
  "rewarded",
  "app_open",
]);
const ALLOWED_PLATFORMS = new Set(["android", "ios", "both"]);
const ALLOWED_MODES = new Set(["test", "production"]);
const ALLOWED_IMPL_STATUSES = new Set(["implemented", "planned", "deprecated"]);

export const DEFAULT_RESTRICTED_ROUTES = [
  "Reader",
  "GurbaniReader",
  "BaniReader",
  "Nitnem",
  "SundarGutka",
  "Audio",
  "AudioPlayer",
  "LiveKirtan",
  "LiveStreamPlayer",
  "Hukamnama",
];

const FALLBACK_PUBLIC_CONFIG = {
  globalAdsEnabled: true,
  maintenancePause: false,
  pauseReason: null,
  enabledPlacementKeys: ["home_banner", "interstitial_nav", "app_open"],
  placements: {
    home_banner: {
      placementKey: "home_banner",
      name: "Home Screen Banner",
      adFormat: "adaptive_banner",
      adUnitId: "ca-app-pub-1322817830606512/3685256148",
      environmentMode: "production",
      enabled: true,
      implementationStatus: "implemented",
      settings: { pinned: true, maxHeight: 70 },
    },
    interstitial_nav: {
      placementKey: "interstitial_nav",
      name: "Interstitial Ad",
      adFormat: "interstitial",
      adUnitId: "ca-app-pub-1322817830606512/7348937470",
      environmentMode: "production",
      enabled: true,
      implementationStatus: "implemented",
      settings: { respectSpiritualRoutes: true, respectActiveAudio: true },
    },
    app_open: {
      placementKey: "app_open",
      name: "App Open Ad",
      adFormat: "app_open",
      adUnitId: "ca-app-pub-1322817830606512/1742006127",
      environmentMode: "production",
      enabled: true,
      implementationStatus: "implemented",
      settings: { maxAdAgeHours: 4, respectSpiritualRoutes: true },
    },
  },
  frequencyControls: {
    maxInterstitialsPerSession: 3,
    minInterstitialIntervalSeconds: 120,
    maxDailyImpressionsPerUser: 20,
    appOpenCooldownMinutes: 30,
  },
  restrictedRoutes: DEFAULT_RESTRICTED_ROUTES,
  allowForcedRewarded: false,
  configVersion: 1,
  lastUpdatedAt: null,
  source: "fallback_defaults",
};

const isMissingTableError = (err) => err?.code === "42P01";

const buildDetectedProjectConfig = () => ({
  publisherId: "pub-1322817830606512",
  publisherSource: "app-ads.txt & AdMob App ID",
  appAdsTxtLine: "google.com, pub-1322817830606512, DIRECT, f08c47fec0942fa0",
  android: {
    appName: "ShabadSetu",
    displayName: "Shabad Setu",
    packageName: "com.shabadsetumobile",
    appId: "ca-app-pub-1322817830606512~8447015275",
    appIdInfo: classifyAdMobIdentifier("ca-app-pub-1322817830606512~8447015275"),
    implementedPlacements: [
      {
        placementKey: "home_banner",
        name: "Home Screen Banner",
        adFormat: "adaptive_banner",
        adUnitId: "ca-app-pub-1322817830606512/3685256148",
        mode: classifyAdMobIdentifier("ca-app-pub-1322817830606512/3685256148").mode,
      },
      {
        placementKey: "interstitial_nav",
        name: "Interstitial Ad",
        adFormat: "interstitial",
        adUnitId: "ca-app-pub-1322817830606512/7348937470",
        mode: classifyAdMobIdentifier("ca-app-pub-1322817830606512/7348937470").mode,
      },
      {
        placementKey: "app_open",
        name: "App Open Ad",
        adFormat: "app_open",
        adUnitId: "ca-app-pub-1322817830606512/1742006127",
        mode: classifyAdMobIdentifier("ca-app-pub-1322817830606512/1742006127").mode,
      },
    ],
  },
  ios: {
    configuredForProduction: false,
    sampleTestAppIdInCodebase: "ca-app-pub-3940256099942544~1458002511",
    sampleTestInfo: classifyAdMobIdentifier("ca-app-pub-3940256099942544~1458002511"),
    note: "Optional future iOS configuration. Codebase contains Google's sample test iOS App ID only (ca-app-pub-3940256099942544~1458002511) with no production iOS ad units.",
  },
});

const buildFallbackAdminConfig = () => ({
  id: 1,
  globalAdsEnabled: true,
  maintenancePause: false,
  pauseReason: "",
  maxInterstitialsPerSession: 3,
  minInterstitialIntervalSeconds: 120,
  maxDailyImpressionsPerUser: 20,
  appOpenCooldownMinutes: 30,
  restrictedRoutes: [...DEFAULT_RESTRICTED_ROUTES],
  allowForcedRewarded: false,
  admobPublisherId: env.ADMOB_PUBLISHER_ID || "pub-1322817830606512",
  admobAndroidAppId:
    env.ADMOB_ANDROID_APP_ID || "ca-app-pub-1322817830606512~8447015275",
  admobIosAppId: env.ADMOB_IOS_APP_ID || "",
  admobSettings: {
    appAdsTxtUrl: env.APP_ADS_TXT_URL || "https://shabadsetu.vercel.app/app-ads.txt",
    umpConsentEnabled: true,
    blockSpiritualInterruptions: true,
  },
  configVersion: 1,
  updatedAt: null,
});

const FALLBACK_PLACEMENT_ROWS = [
  {
    id: "fallback-home_banner",
    placement_key: "home_banner",
    name: "Home Screen Banner",
    screen_location: "HomeScreen (pinned bottom)",
    description:
      "Existing inline adaptive banner pinned cleanly above the bottom navigation bar on HomeScreen.",
    ad_format: "adaptive_banner",
    android_ad_unit_id: "ca-app-pub-1322817830606512/3685256148",
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "production",
    enabled: true,
    implementation_status: "implemented",
    settings: { pinned: true, maxHeight: 70 },
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-interstitial_nav",
    placement_key: "interstitial_nav",
    name: "Interstitial Ad",
    screen_location: "HomeScreen tool & utility navigation transitions",
    description:
      "Existing preloaded interstitial shown between eligible non-spiritual navigation transitions with cooldown enforcement.",
    ad_format: "interstitial",
    android_ad_unit_id: "ca-app-pub-1322817830606512/7348937470",
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "production",
    enabled: true,
    implementation_status: "implemented",
    settings: { respectSpiritualRoutes: true, respectActiveAudio: true },
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-app_open",
    placement_key: "app_open",
    name: "App Open Ad",
    screen_location: "App launch & foreground resume (non-spiritual screens)",
    description:
      "Existing App Open ad shown on startup/resume outside Gurbani reading, Paath, Audio, Live Kirtan, and Hukamnama.",
    ad_format: "app_open",
    android_ad_unit_id: "ca-app-pub-1322817830606512/1742006127",
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "production",
    enabled: true,
    implementation_status: "implemented",
    settings: { maxAdAgeHours: 4, respectSpiritualRoutes: true },
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-gurbani_banner",
    placement_key: "gurbani_banner",
    name: "Gurbani Screen Banner",
    screen_location: "Gurbani Reader screen (planned)",
    description:
      "Suggested future placement; currently unimplemented to keep scripture reading distraction-free.",
    ad_format: "adaptive_banner",
    android_ad_unit_id: null,
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "test",
    enabled: false,
    implementation_status: "planned",
    settings: {},
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-search_native",
    placement_key: "search_native",
    name: "Search Screen Native Ad",
    screen_location: "Search screen results footer (planned)",
    description:
      "Suggested future native placement; currently unimplemented in ShabadSetu Mobile.",
    ad_format: "native",
    android_ad_unit_id: null,
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "test",
    enabled: false,
    implementation_status: "planned",
    settings: {},
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-audio_banner",
    placement_key: "audio_banner",
    name: "Audio Section Banner",
    screen_location: "Audio library list bottom (planned)",
    description:
      "Suggested future placement; currently unimplemented to keep Kirtan listening clean.",
    ad_format: "adaptive_banner",
    android_ad_unit_id: null,
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "test",
    enabled: false,
    implementation_status: "planned",
    settings: {},
    created_at: null,
    updated_at: null,
  },
  {
    id: "fallback-rewarded_general",
    placement_key: "rewarded_general",
    name: "Rewarded Ad",
    screen_location: "Optional future Seva/feature support (planned)",
    description:
      "Suggested optional rewarded placement; never forced in ShabadSetu Mobile.",
    ad_format: "rewarded",
    android_ad_unit_id: null,
    ios_ad_unit_id: null,
    platform: "android",
    environment_mode: "test",
    enabled: false,
    implementation_status: "planned",
    settings: { voluntaryOnly: true },
    created_at: null,
    updated_at: null,
  },
];

const buildFallbackPlacements = ({
  search = "",
  adFormat = "",
  platform = "",
  enabled = "",
  implementationStatus = "",
} = {}) => {
  const q = String(search || "").trim().toLowerCase();
  const rows = FALLBACK_PLACEMENT_ROWS.filter((p) => {
    if (
      q &&
      !p.placement_key.toLowerCase().includes(q) &&
      !p.name.toLowerCase().includes(q) &&
      !p.screen_location.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (adFormat && adFormat !== "all" && p.ad_format !== String(adFormat).trim()) {
      return false;
    }
    if (platform && platform !== "all" && p.platform !== String(platform).trim()) {
      return false;
    }
    if (
      (enabled === "true" || enabled === true || enabled === "false" || enabled === false) &&
      p.enabled !== (enabled === true || enabled === "true")
    ) {
      return false;
    }
    if (
      implementationStatus &&
      implementationStatus !== "all" &&
      p.implementation_status !== String(implementationStatus).trim()
    ) {
      return false;
    }
    return true;
  }).map((row) => ({ ...row }));
  Object.defineProperty(rows, "migrationPending", {
    value: true,
    enumerable: false,
  });
  return rows;
};

const ensureTablesReadyError = (err) => {
  if (isMissingTableError(err)) {
    throw new AppError(
      "Ads Management database tables are not initialized. Please apply migration 011_create_ads_management_tables.",
      503
    );
  }
  throw err;
};

/**
 * Retries an authenticated admin Ads Management DB operation once after
 * auto-initializing migration 011 tables when Postgres reports 42P01.
 * If initialization fails (e.g. mocked test failures or read-only DB role),
 * rethrows the original 42P01 error so callers keep their fallback/503 behavior.
 */
const withSchemaRetry = async (operation) => {
  try {
    return await operation();
  } catch (err) {
    if (!isMissingTableError(err)) {
      throw err;
    }
    let initialized = false;
    try {
      initialized = await ensureAdsSchemaReady({ withTransaction });
    } catch (initErr) {
      logger.warn(
        "[AdsManagement] Schema auto-initialization failed:",
        initErr?.message || initErr
      );
      throw err;
    }
    if (!initialized) {
      throw err;
    }
    return await operation();
  }
};

const csvCell = (val) => {
  let str = val === null || val === undefined ? "" : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const validateAdUnitOptional = (raw, label) => {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return null;
  }
  const clean = String(raw).trim();
  if (!ADMOB_UNIT_RE.test(clean)) {
    throw new AppError(
      `${label} must match AdMob unit format ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY.`,
      400
    );
  }
  return clean;
};

const validateRestrictedRoutes = (routes) => {
  if (!Array.isArray(routes)) {
    throw new AppError("restrictedRoutes must be an array of route names.", 400);
  }
  const normalized = Array.from(
    new Set(
      routes
        .map((r) => String(r || "").trim())
        .filter((r) => r.length > 0 && r.length <= 80)
    )
  );
  // Core spiritual screens remain permanently protected from intrusive interruptions
  for (const coreRoute of DEFAULT_RESTRICTED_ROUTES) {
    if (!normalized.includes(coreRoute)) {
      normalized.push(coreRoute);
    }
  }
  return normalized;
};

async function insertAuditRecord(
  client,
  {
    admin = null,
    action,
    targetType,
    targetId = null,
    previousState = null,
    newState = null,
    ipAddress = null,
  }
) {
  await client.query(
    `
    INSERT INTO ad_management_audit_logs (
      admin_id, admin_email, admin_role, action, target_type, target_id,
      previous_state, new_state, ip_address
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)
    `,
    [
      admin?.id || null,
      admin?.email || null,
      admin?.role || null,
      action,
      targetType,
      targetId ? String(targetId) : null,
      previousState ? JSON.stringify(previousState) : null,
      newState ? JSON.stringify(newState) : null,
      ipAddress,
    ]
  );

  await recordAdminAudit({
    adminId: admin?.id || null,
    adminEmail: admin?.email || null,
    adminRole: admin?.role || null,
    action,
    targetType,
    targetId: targetId ? String(targetId) : null,
    details: { newState },
    ipAddress,
  });
}

async function bumpConfigVersion(client, { admin, changeSummary }) {
  const cfgRes = await client.query(
    `
    UPDATE ad_configuration
    SET
      config_version = config_version + 1,
      updated_by = COALESCE($1, updated_by),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
    RETURNING *
    `,
    [admin?.id || null]
  );
  const cfg = cfgRes.rows[0];
  if (cfg) {
    const { rows: placementRows } = await client.query(
      `SELECT placement_key, enabled, ad_format, platform, environment_mode, android_ad_unit_id, ios_ad_unit_id, implementation_status FROM ad_placements ORDER BY placement_key ASC`
    );
    await client.query(
      `
      INSERT INTO ad_configuration_history (
        config_version, snapshot, change_summary, changed_by, changed_by_email
      )
      VALUES ($1, $2::jsonb, $3, $4, $5)
      `,
      [
        cfg.config_version,
        JSON.stringify({
          globalAdsEnabled: cfg.global_ads_enabled,
          maintenancePause: cfg.maintenance_pause,
          maxInterstitialsPerSession: cfg.max_interstitials_per_session,
          minInterstitialIntervalSeconds: cfg.min_interstitial_interval_seconds,
          maxDailyImpressionsPerUser: cfg.max_daily_impressions_per_user,
          appOpenCooldownMinutes: cfg.app_open_cooldown_minutes,
          placements: placementRows,
        }),
        changeSummary || "Ad configuration updated",
        admin?.id || null,
        admin?.email || null,
      ]
    );
  }
  return cfg;
}

const mapConfigRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    globalAdsEnabled: Boolean(row.global_ads_enabled),
    maintenancePause: Boolean(row.maintenance_pause),
    pauseReason: row.pause_reason || "",
    maxInterstitialsPerSession: Number(row.max_interstitials_per_session ?? 3),
    minInterstitialIntervalSeconds: Number(row.min_interstitial_interval_seconds ?? 120),
    maxDailyImpressionsPerUser: Number(row.max_daily_impressions_per_user ?? 20),
    appOpenCooldownMinutes: Number(row.app_open_cooldown_minutes ?? 30),
    restrictedRoutes: Array.isArray(row.restricted_routes)
      ? row.restricted_routes
      : DEFAULT_RESTRICTED_ROUTES,
    allowForcedRewarded: Boolean(row.allow_forced_rewarded),
    admobPublisherId: row.admob_publisher_id || env.ADMOB_PUBLISHER_ID || "",
    admobAndroidAppId: row.admob_android_app_id || env.ADMOB_ANDROID_APP_ID || "",
    admobIosAppId: row.admob_ios_app_id || env.ADMOB_IOS_APP_ID || "",
    admobSettings: row.admob_settings || {},
    configVersion: Number(row.config_version ?? 1),
    updatedAt: row.updated_at,
  };
};

export const adsManagementService = {
  // ============================================
  // PLACEMENTS CRUD
  // ============================================
  async listPlacements({
    search = "",
    adFormat = "",
    platform = "",
    enabled = "",
    implementationStatus = "",
  } = {}) {
    try {
      return await withSchemaRetry(async () => {
        const conditions = [];
        const params = [];

        if (search) {
          params.push(`%${String(search).trim()}%`);
          conditions.push(
            `(placement_key ILIKE $${params.length} OR name ILIKE $${params.length} OR screen_location ILIKE $${params.length})`
          );
        }
        if (adFormat && adFormat !== "all") {
          params.push(String(adFormat).trim());
          conditions.push(`ad_format = $${params.length}`);
        }
        if (platform && platform !== "all") {
          params.push(String(platform).trim());
          conditions.push(`platform = $${params.length}`);
        }
        if (enabled === "true" || enabled === true || enabled === "false" || enabled === false) {
          params.push(enabled === true || enabled === "true");
          conditions.push(`enabled = $${params.length}`);
        }
        if (implementationStatus && implementationStatus !== "all") {
          params.push(String(implementationStatus).trim());
          conditions.push(`implementation_status = $${params.length}`);
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        const { rows } = await db.query(
          `
          SELECT id, placement_key, name, screen_location, description, ad_format,
                 android_ad_unit_id, ios_ad_unit_id, platform, environment_mode,
                 enabled, implementation_status, settings, created_at, updated_at
          FROM ad_placements
          ${whereSql}
          ORDER BY CASE implementation_status WHEN 'implemented' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END,
                   name ASC
          `,
          params
        );
        return rows;
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        return buildFallbackPlacements({
          search,
          adFormat,
          platform,
          enabled,
          implementationStatus,
        });
      }
      ensureTablesReadyError(err);
    }
  },

  async createPlacement(payload = {}, { admin = null, ipAddress = null } = {}) {
    const placementKey = String(payload.placementKey || payload.placement_key || "")
      .trim()
      .toLowerCase();
    const name = String(payload.name || "").trim();
    const screenLocation = String(
      payload.screenLocation || payload.screen_location || ""
    ).trim();
    const description = String(payload.description || "").trim() || null;
    const adFormat = String(payload.adFormat || payload.ad_format || "")
      .trim()
      .toLowerCase();
    const platform = String(payload.platform || "android")
      .trim()
      .toLowerCase();
    const environmentMode = String(
      payload.environmentMode || payload.environment_mode || "test"
    )
      .trim()
      .toLowerCase();
    const implementationStatus = String(
      payload.implementationStatus || payload.implementation_status || "planned"
    )
      .trim()
      .toLowerCase();
    const enabled = payload.enabled !== undefined ? Boolean(payload.enabled) : false;

    if (!PLACEMENT_KEY_RE.test(placementKey)) {
      throw new AppError(
        "Placement key must start with a lowercase letter and contain 3-64 lowercase letters, numbers, or underscores.",
        400
      );
    }
    if (!name || name.length > 160) {
      throw new AppError("Placement name is required (max 160 characters).", 400);
    }
    if (!screenLocation || screenLocation.length > 120) {
      throw new AppError(
        "Screen/location is required (max 120 characters).",
        400
      );
    }
    if (!ALLOWED_FORMATS.has(adFormat)) {
      throw new AppError(
        "Ad format must be one of adaptive_banner, native, interstitial, rewarded, or app_open.",
        400
      );
    }
    if (!ALLOWED_PLATFORMS.has(platform)) {
      throw new AppError("Platform must be android, ios, or both.", 400);
    }
    if (!ALLOWED_MODES.has(environmentMode)) {
      throw new AppError("Environment mode must be test or production.", 400);
    }
    if (!ALLOWED_IMPL_STATUSES.has(implementationStatus)) {
      throw new AppError(
        "Implementation status must be implemented, planned, or deprecated.",
        400
      );
    }

    const androidAdUnitId = validateAdUnitOptional(
      payload.androidAdUnitId ?? payload.android_ad_unit_id,
      "Android Ad Unit ID"
    );
    const iosAdUnitId = validateAdUnitOptional(
      payload.iosAdUnitId ?? payload.ios_ad_unit_id,
      "iOS Ad Unit ID"
    );

    if (
      enabled &&
      environmentMode === "production" &&
      ((platform === "android" && !androidAdUnitId) ||
        (platform === "ios" && !iosAdUnitId) ||
        (platform === "both" && !androidAdUnitId && !iosAdUnitId))
    ) {
      throw new AppError(
        "Enabling a production placement requires a valid AdMob Ad Unit ID for the target platform.",
        400
      );
    }

    const settings =
      payload.settings && typeof payload.settings === "object" ? payload.settings : {};

    try {
      return await withSchemaRetry(() =>
        withTransaction(async (client) => {
          const dup = await client.query(
            `SELECT id FROM ad_placements WHERE placement_key = $1 LIMIT 1`,
            [placementKey]
          );
          if (dup.rows[0]) {
            throw new AppError(
              `Placement key "${placementKey}" already exists.`,
              409
            );
          }

          const insertRes = await client.query(
            `
            INSERT INTO ad_placements (
              placement_key, name, screen_location, description, ad_format,
              android_ad_unit_id, ios_ad_unit_id, platform, environment_mode,
              enabled, implementation_status, settings, created_by, updated_by
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $13)
            RETURNING *
            `,
            [
              placementKey,
              name,
              screenLocation,
              description,
              adFormat,
              androidAdUnitId,
              iosAdUnitId,
              platform,
              environmentMode,
              enabled,
              implementationStatus,
              JSON.stringify(settings),
              admin?.id || null,
            ]
          );

          const created = insertRes.rows[0];
          await bumpConfigVersion(client, {
            admin,
            changeSummary: `Created ad placement ${placementKey}`,
          });
          await insertAuditRecord(client, {
            admin,
            action: "ads.placement_created",
            targetType: "ad_placement",
            targetId: created.id,
            newState: created,
            ipAddress,
          });
          return created;
        })
      );
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError(
          `Placement key "${placementKey}" already exists.`,
          409
        );
      }
      ensureTablesReadyError(err);
    }
  },

  async updatePlacement(id, payload = {}, { admin = null, ipAddress = null } = {}) {
    if (!UUID_RE.test(String(id || ""))) {
      throw new AppError("Invalid placement ID.", 400);
    }

    try {
      return await withSchemaRetry(() =>
        withTransaction(async (client) => {
        const existingRes = await client.query(
          `SELECT * FROM ad_placements WHERE id = $1 LIMIT 1`,
          [id]
        );
        const existing = existingRes.rows[0];
        if (!existing) {
          throw new AppError("Ad placement not found.", 404);
        }

        const nextName =
          payload.name !== undefined ? String(payload.name || "").trim() : existing.name;
        if (!nextName || nextName.length > 160) {
          throw new AppError("Placement name must be 1-160 characters.", 400);
        }

        const nextLocation =
          payload.screenLocation !== undefined || payload.screen_location !== undefined
            ? String(payload.screenLocation ?? payload.screen_location ?? "").trim()
            : existing.screen_location;
        if (!nextLocation || nextLocation.length > 120) {
          throw new AppError("Screen/location must be 1-120 characters.", 400);
        }

        const nextDescription =
          payload.description !== undefined
            ? String(payload.description || "").trim() || null
            : existing.description;

        const nextFormat =
          payload.adFormat !== undefined || payload.ad_format !== undefined
            ? String(payload.adFormat ?? payload.ad_format).trim().toLowerCase()
            : existing.ad_format;
        if (!ALLOWED_FORMATS.has(nextFormat)) {
          throw new AppError("Invalid ad format.", 400);
        }

        const nextPlatform =
          payload.platform !== undefined
            ? String(payload.platform).trim().toLowerCase()
            : existing.platform;
        if (!ALLOWED_PLATFORMS.has(nextPlatform)) {
          throw new AppError("Invalid platform.", 400);
        }

        const nextMode =
          payload.environmentMode !== undefined || payload.environment_mode !== undefined
            ? String(payload.environmentMode ?? payload.environment_mode).trim().toLowerCase()
            : existing.environment_mode;
        if (!ALLOWED_MODES.has(nextMode)) {
          throw new AppError("Environment mode must be test or production.", 400);
        }

        const nextImplStatus =
          payload.implementationStatus !== undefined ||
          payload.implementation_status !== undefined
            ? String(
                payload.implementationStatus ?? payload.implementation_status
              )
                .trim()
                .toLowerCase()
            : existing.implementation_status;
        if (!ALLOWED_IMPL_STATUSES.has(nextImplStatus)) {
          throw new AppError("Invalid implementation status.", 400);
        }

        const nextAndroidUnit =
          payload.androidAdUnitId !== undefined || payload.android_ad_unit_id !== undefined
            ? validateAdUnitOptional(
                payload.androidAdUnitId ?? payload.android_ad_unit_id,
                "Android Ad Unit ID"
              )
            : existing.android_ad_unit_id;

        const nextIosUnit =
          payload.iosAdUnitId !== undefined || payload.ios_ad_unit_id !== undefined
            ? validateAdUnitOptional(
                payload.iosAdUnitId ?? payload.ios_ad_unit_id,
                "iOS Ad Unit ID"
              )
            : existing.ios_ad_unit_id;

        const nextEnabled =
          payload.enabled !== undefined ? Boolean(payload.enabled) : existing.enabled;

        if (
          nextEnabled &&
          nextMode === "production" &&
          ((nextPlatform === "android" && !nextAndroidUnit) ||
            (nextPlatform === "ios" && !nextIosUnit) ||
            (nextPlatform === "both" && !nextAndroidUnit && !nextIosUnit))
        ) {
          throw new AppError(
            "Enabling a production placement requires a valid AdMob Ad Unit ID.",
            400
          );
        }

        const nextSettings =
          payload.settings !== undefined && typeof payload.settings === "object"
            ? payload.settings
            : existing.settings;

        const updateRes = await client.query(
          `
          UPDATE ad_placements
          SET
            name = $2,
            screen_location = $3,
            description = $4,
            ad_format = $5,
            android_ad_unit_id = $6,
            ios_ad_unit_id = $7,
            platform = $8,
            environment_mode = $9,
            enabled = $10,
            implementation_status = $11,
            settings = $12::jsonb,
            updated_by = $13,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING *
          `,
          [
            id,
            nextName,
            nextLocation,
            nextDescription,
            nextFormat,
            nextAndroidUnit,
            nextIosUnit,
            nextPlatform,
            nextMode,
            nextEnabled,
            nextImplStatus,
            JSON.stringify(nextSettings || {}),
            admin?.id || null,
          ]
        );

        const updated = updateRes.rows[0];
        await bumpConfigVersion(client, {
          admin,
          changeSummary: `Updated placement ${updated.placement_key}`,
        });
        await insertAuditRecord(client, {
          admin,
          action: "ads.placement_updated",
          targetType: "ad_placement",
          targetId: id,
          previousState: existing,
          newState: updated,
          ipAddress,
        });
        return updated;
        })
      );
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },

  async deletePlacement(id, { admin = null, ipAddress = null } = {}) {
    if (!UUID_RE.test(String(id || ""))) {
      throw new AppError("Invalid placement ID.", 400);
    }

    try {
      return await withSchemaRetry(() =>
        withTransaction(async (client) => {
          const res = await client.query(
            `DELETE FROM ad_placements WHERE id = $1 RETURNING *`,
            [id]
          );
          const deleted = res.rows[0];
          if (!deleted) {
            throw new AppError("Ad placement not found.", 404);
          }

          await bumpConfigVersion(client, {
            admin,
            changeSummary: `Deleted placement ${deleted.placement_key}`,
          });
          await insertAuditRecord(client, {
            admin,
            action: "ads.placement_deleted",
            targetType: "ad_placement",
            targetId: id,
            previousState: deleted,
            ipAddress,
          });
          return deleted;
        })
      );
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },

  // ============================================
  // GLOBAL & FREQUENCY CONTROLS
  // ============================================
  async getControls() {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const placements = await this.listPlacements();
        const { rows: history } = await db.query(
          `
          SELECT id, config_version, change_summary, changed_by_email, created_at
          FROM ad_configuration_history
          ORDER BY config_version DESC, created_at DESC
          LIMIT 25
          `
        );
        const { rows: auditLogs } = await db.query(
          `
          SELECT id, admin_email, admin_role, action, target_type, target_id, created_at
          FROM ad_management_audit_logs
          ORDER BY created_at DESC
          LIMIT 50
          `
        );

        return {
          config: mapConfigRow(cfgRes.rows[0]),
          placements,
          history,
          auditLogs,
        };
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        return {
          config: buildFallbackAdminConfig(),
          placements: Array.from(buildFallbackPlacements()),
          history: [],
          auditLogs: [],
          migrationPending: true,
        };
      }
      ensureTablesReadyError(err);
    }
  },

  async updateControls(payload = {}, { admin = null, ipAddress = null } = {}) {
    if (payload.allowForcedRewarded === true) {
      throw new AppError(
        "Forced rewarded advertisements are strictly prohibited and cannot be enabled.",
        400
      );
    }

    try {
      return await withSchemaRetry(() =>
        withTransaction(async (client) => {
        const curRes = await client.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cur = curRes.rows[0];
        if (!cur) {
          throw new AppError("Ad configuration row is missing.", 404);
        }

        const globalAdsEnabled =
          payload.globalAdsEnabled !== undefined
            ? Boolean(payload.globalAdsEnabled)
            : cur.global_ads_enabled;
        const maintenancePause =
          payload.maintenancePause !== undefined
            ? Boolean(payload.maintenancePause)
            : cur.maintenance_pause;
        const pauseReason =
          payload.pauseReason !== undefined
            ? String(payload.pauseReason || "").trim().slice(0, 255) || null
            : cur.pause_reason;

        const maxInterstitialsPerSession =
          payload.maxInterstitialsPerSession !== undefined
            ? Number(payload.maxInterstitialsPerSession)
            : cur.max_interstitials_per_session;
        if (
          !Number.isInteger(maxInterstitialsPerSession) ||
          maxInterstitialsPerSession < 0 ||
          maxInterstitialsPerSession > 20
        ) {
          throw new AppError(
            "Maximum interstitials per session must be an integer between 0 and 20.",
            400
          );
        }

        const minInterstitialIntervalSeconds =
          payload.minInterstitialIntervalSeconds !== undefined
            ? Number(payload.minInterstitialIntervalSeconds)
            : cur.min_interstitial_interval_seconds;
        if (
          !Number.isInteger(minInterstitialIntervalSeconds) ||
          minInterstitialIntervalSeconds < 30 ||
          minInterstitialIntervalSeconds > 3600
        ) {
          throw new AppError(
            "Minimum interval between interstitial ads must be 30 to 3600 seconds.",
            400
          );
        }

        const maxDailyImpressionsPerUser =
          payload.maxDailyImpressionsPerUser !== undefined
            ? Number(payload.maxDailyImpressionsPerUser)
            : cur.max_daily_impressions_per_user;
        if (
          !Number.isInteger(maxDailyImpressionsPerUser) ||
          maxDailyImpressionsPerUser < 0 ||
          maxDailyImpressionsPerUser > 200
        ) {
          throw new AppError(
            "Maximum daily impressions per user must be 0 to 200.",
            400
          );
        }

        const appOpenCooldownMinutes =
          payload.appOpenCooldownMinutes !== undefined
            ? Number(payload.appOpenCooldownMinutes)
            : cur.app_open_cooldown_minutes;
        if (
          !Number.isInteger(appOpenCooldownMinutes) ||
          appOpenCooldownMinutes < 5 ||
          appOpenCooldownMinutes > 1440
        ) {
          throw new AppError(
            "App Open cooldown must be 5 to 1440 minutes.",
            400
          );
        }

        const restrictedRoutes =
          payload.restrictedRoutes !== undefined
            ? validateRestrictedRoutes(payload.restrictedRoutes)
            : cur.restricted_routes;

        const updateRes = await client.query(
          `
          UPDATE ad_configuration
          SET
            global_ads_enabled = $1,
            maintenance_pause = $2,
            pause_reason = $3,
            max_interstitials_per_session = $4,
            min_interstitial_interval_seconds = $5,
            max_daily_impressions_per_user = $6,
            app_open_cooldown_minutes = $7,
            restricted_routes = $8::jsonb,
            allow_forced_rewarded = FALSE,
            updated_by = $9,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = 1
          RETURNING *
          `,
          [
            globalAdsEnabled,
            maintenancePause,
            pauseReason,
            maxInterstitialsPerSession,
            minInterstitialIntervalSeconds,
            maxDailyImpressionsPerUser,
            appOpenCooldownMinutes,
            JSON.stringify(restrictedRoutes),
            admin?.id || null,
          ]
        );

        const nextRow = updateRes.rows[0];
        const summaryParts = [];
        if (cur.global_ads_enabled !== nextRow.global_ads_enabled) {
          summaryParts.push(
            nextRow.global_ads_enabled ? "Global ads enabled" : "Global ads disabled"
          );
        }
        if (cur.maintenance_pause !== nextRow.maintenance_pause) {
          summaryParts.push(
            nextRow.maintenance_pause
              ? "Maintenance ad pause activated"
              : "Maintenance ad pause lifted"
          );
        }
        if (summaryParts.length === 0) {
          summaryParts.push("Updated frequency & guardrail controls");
        }

        const bumped = await bumpConfigVersion(client, {
          admin,
          changeSummary: summaryParts.join("; "),
        });

        await insertAuditRecord(client, {
          admin,
          action: "ads.controls_updated",
          targetType: "ad_configuration",
          targetId: "1",
          previousState: mapConfigRow(cur),
          newState: mapConfigRow(bumped),
          ipAddress,
        });

        return mapConfigRow(bumped);
        })
      );
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },

  // ============================================
  // MOBILE PUBLIC REMOTE CONFIG ENDPOINT
  // ============================================
  async getPublicMobileAdConfig({ platform = "android" } = {}) {
    const cleanPlatform =
      String(platform || "android").trim().toLowerCase() === "ios"
        ? "ios"
        : "android";

    try {
      const cfgRes = await db.query(
        `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
      );
      const placementRes = await db.query(
        `
        SELECT placement_key, name, ad_format, android_ad_unit_id, ios_ad_unit_id,
               platform, environment_mode, enabled, implementation_status, settings
        FROM ad_placements
        ORDER BY placement_key ASC
        `
      );

      const cfg = cfgRes.rows[0];
      if (!cfg) {
        return { ...FALLBACK_PUBLIC_CONFIG };
      }

      const effectivelyEnabled =
        Boolean(cfg.global_ads_enabled) && !Boolean(cfg.maintenance_pause);

      const placementsMap = {};
      const enabledKeys = [];

      for (const p of placementRes.rows) {
        const supportsPlatform =
          p.platform === "both" || p.platform === cleanPlatform;
        const unitId =
          cleanPlatform === "ios" ? p.ios_ad_unit_id : p.android_ad_unit_id;
        const isActive =
          effectivelyEnabled &&
          Boolean(p.enabled) &&
          supportsPlatform &&
          p.implementation_status !== "deprecated";

        if (isActive) {
          enabledKeys.push(p.placement_key);
        }

        placementsMap[p.placement_key] = {
          placementKey: p.placement_key,
          name: p.name,
          adFormat: p.ad_format,
          adUnitId: unitId || null,
          environmentMode: p.environment_mode || "production",
          enabled: isActive,
          implementationStatus: p.implementation_status,
          settings: p.settings || {},
        };
      }

      return {
        globalAdsEnabled: Boolean(cfg.global_ads_enabled),
        maintenancePause: Boolean(cfg.maintenance_pause),
        pauseReason: cfg.maintenance_pause ? cfg.pause_reason || null : null,
        enabledPlacementKeys: enabledKeys,
        placements: placementsMap,
        frequencyControls: {
          maxInterstitialsPerSession: Number(cfg.max_interstitials_per_session ?? 3),
          minInterstitialIntervalSeconds: Number(
            cfg.min_interstitial_interval_seconds ?? 120
          ),
          maxDailyImpressionsPerUser: Number(
            cfg.max_daily_impressions_per_user ?? 20
          ),
          appOpenCooldownMinutes: Number(cfg.app_open_cooldown_minutes ?? 30),
        },
        restrictedRoutes: Array.isArray(cfg.restricted_routes)
          ? cfg.restricted_routes
          : DEFAULT_RESTRICTED_ROUTES,
        allowForcedRewarded: false,
        configVersion: Number(cfg.config_version ?? 1),
        lastUpdatedAt: cfg.updated_at,
        source: "remote_db",
      };
    } catch (err) {
      if (isMissingTableError(err)) {
        return { ...FALLBACK_PUBLIC_CONFIG };
      }
      throw err;
    }
  },

  // ============================================
  // OVERVIEW, REPORTING & ADMOB SYNC
  // ============================================
  async getOverview({
    range = "7d",
    startDate = "",
    endDate = "",
    admobClientOverride = null,
  } = {}) {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cfg = mapConfigRow(cfgRes.rows[0]);
        const placements = await this.listPlacements();
        const { rows: syncRows } = await db.query(
          `SELECT * FROM admob_sync_history ORDER BY created_at DESC LIMIT 10`
        );
        const lastSuccessSync =
          syncRows.find((s) => s.status === "success") || null;

        const report = await admobService.fetchNetworkReport({
          range,
          startDate,
          endDate,
          publisherIdOverride: cfg?.admobPublisherId || "",
          admobClientOverride,
        });

        const byPlacement =
          report.configured && Array.isArray(report.byAdUnit)
            ? report.byAdUnit.map((u) => {
                const matchedPlacement = placements.find(
                  (p) =>
                    p.android_ad_unit_id === u.adUnitId ||
                    p.ios_ad_unit_id === u.adUnitId
                );
                return {
                  ...u,
                  placementName: matchedPlacement?.name || u.adUnitName,
                  placementKey: matchedPlacement?.placement_key || null,
                };
              })
            : [];

        return {
          config: cfg,
          placementSummary: {
            total: placements.length,
            implemented: placements.filter(
              (p) => p.implementation_status === "implemented"
            ).length,
            planned: placements.filter((p) => p.implementation_status === "planned")
              .length,
            enabled: placements.filter((p) => p.enabled).length,
          },
          lastSuccessfulSyncAt:
            lastSuccessSync?.created_at || cfg?.admobSettings?.lastSyncedAt || null,
          syncHistory: syncRows,
          reporting: {
            ...report,
            byPlacement,
          },
        };
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        const cfg = buildFallbackAdminConfig();
        const placements = Array.from(buildFallbackPlacements());
        const report = await admobService.fetchNetworkReport({
          range,
          startDate,
          endDate,
          publisherIdOverride: cfg.admobPublisherId,
          admobClientOverride,
        });
        return {
          config: cfg,
          placementSummary: {
            total: placements.length,
            implemented: placements.filter(
              (p) => p.implementation_status === "implemented"
            ).length,
            planned: placements.filter((p) => p.implementation_status === "planned")
              .length,
            enabled: placements.filter((p) => p.enabled).length,
          },
          lastSuccessfulSyncAt: null,
          syncHistory: [],
          reporting: {
            ...report,
            byPlacement: [],
          },
          migrationPending: true,
        };
      }
      ensureTablesReadyError(err);
    }
  },

  async syncAdMobReports(
    { range = "7d", startDate = "", endDate = "", admobClientOverride = null } = {},
    { admin = null, ipAddress = null } = {}
  ) {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cfg = mapConfigRow(cfgRes.rows[0]);
        const report = await admobService.fetchNetworkReport({
          range,
          startDate,
          endDate,
          publisherIdOverride: cfg?.admobPublisherId || "",
          admobClientOverride,
        });

        const syncStatus = !report.configured
          ? "not_configured"
          : report.connectionStatus === "connected"
          ? "success"
          : "failed";

        const syncRes = await withTransaction(async (client) => {
          const ins = await client.query(
            `
            INSERT INTO admob_sync_history (
              sync_type, status, date_from, date_to, row_count, error_message, report_summary, triggered_by
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
            RETURNING *
            `,
            [
              "network_report",
              syncStatus,
              report.dateRange?.startDate || null,
              report.dateRange?.endDate || null,
              Array.isArray(report.rows) ? report.rows.length : 0,
              report.errorMessage || null,
              JSON.stringify(report.metrics || {}),
              admin?.id || null,
            ]
          );

          if (syncStatus === "success") {
            await client.query(
              `
              UPDATE ad_configuration
              SET admob_settings = COALESCE(admob_settings, '{}'::jsonb) || jsonb_build_object('lastSyncedAt', $1::text),
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = 1
              `,
              [new Date().toISOString()]
            );
          }

          await insertAuditRecord(client, {
            admin,
            action: "ads.admob_sync_triggered",
            targetType: "admob_sync",
            targetId: String(ins.rows[0].id),
            newState: { status: syncStatus, dateRange: report.dateRange },
            ipAddress,
          });

          return ins.rows[0];
        });

        return { syncRecord: syncRes, report };
      });
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },

  async getReports({
    range = "7d",
    startDate = "",
    endDate = "",
    appId = "",
    platform = "",
    format = "",
    adUnitId = "",
    country = "",
    admobClientOverride = null,
  } = {}) {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT admob_publisher_id FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const pubId = cfgRes.rows[0]?.admob_publisher_id || "";
        return admobService.fetchNetworkReport({
          range,
          startDate,
          endDate,
          appId,
          platform,
          format,
          adUnitId,
          country,
          publisherIdOverride: pubId,
          admobClientOverride,
        });
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        const report = await admobService.fetchNetworkReport({
          range,
          startDate,
          endDate,
          appId,
          platform,
          format,
          adUnitId,
          country,
          publisherIdOverride: buildFallbackAdminConfig().admobPublisherId,
          admobClientOverride,
        });
        return { ...report, migrationPending: true };
      }
      ensureTablesReadyError(err);
    }
  },

  async exportReportsCsv(filters = {}) {
    const report = await this.getReports(filters);
    const headers = [
      "Date",
      "App",
      "Platform",
      "Format",
      "Ad Unit",
      "Ad Unit ID",
      "Country",
      "Estimated Earnings (INR)",
      "Impressions",
      "Clicks",
      "Ad Requests",
      "Matched Requests",
      "Match Rate (%)",
      "Show Rate (%)",
      "eCPM",
    ];
    const rows = (report.rows || []).map((r) => [
      r.date,
      r.appName,
      r.platform,
      r.format,
      r.adUnitName,
      r.adUnitId,
      r.country,
      r.estimatedEarnings,
      r.impressions,
      r.clicks,
      r.adRequests,
      r.matchedRequests,
      r.matchRate,
      r.showRate,
      r.eCpm,
    ]);
    const csvLines = [
      headers.map(csvCell).join(","),
      ...rows.map((row) => row.map(csvCell).join(",")),
    ];
    return csvLines.join("\n");
  },

  // ============================================
  // ADMOB SETTINGS & POLICY COMPLIANCE
  // ============================================
  async getSettings() {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cfg = mapConfigRow(cfgRes.rows[0]);
        const { rows: syncHistory } = await db.query(
          `SELECT * FROM admob_sync_history ORDER BY created_at DESC LIMIT 15`
        );

        const settingsObj = cfg || buildFallbackAdminConfig();
        const diagnostics = admobService.getConnectionDiagnostics({
          publisherIdOverride: settingsObj.admobPublisherId || "",
          androidAppIdOverride: settingsObj.admobAndroidAppId || "",
          iosAppIdOverride: settingsObj.admobIosAppId || "",
        });

        return {
          settings: settingsObj,
          diagnostics,
          detectedProjectConfig: buildDetectedProjectConfig(),
          syncHistory,
          lastSuccessfulSyncAt:
            syncHistory.find((s) => s.status === "success")?.created_at ||
            settingsObj.admobSettings?.lastSyncedAt ||
            null,
        };
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        const cfg = buildFallbackAdminConfig();
        const diagnostics = admobService.getConnectionDiagnostics({
          publisherIdOverride: cfg.admobPublisherId,
          androidAppIdOverride: cfg.admobAndroidAppId,
          iosAppIdOverride: cfg.admobIosAppId,
        });
        return {
          settings: cfg,
          diagnostics,
          detectedProjectConfig: buildDetectedProjectConfig(),
          syncHistory: [],
          lastSuccessfulSyncAt: null,
          migrationPending: true,
        };
      }
      ensureTablesReadyError(err);
    }
  },

  async testSettingsConnection(
    { admobClientOverride = null } = {},
    { admin = null, ipAddress = null } = {}
  ) {
    let cfg = null;
    let tablesReady = true;
    try {
      const cfgRes = await withSchemaRetry(() =>
        db.query(`SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`)
      );
      cfg = mapConfigRow(cfgRes.rows[0]);
    } catch (err) {
      if (isMissingTableError(err)) {
        tablesReady = false;
      } else {
        throw err;
      }
    }

    const effective = cfg || buildFallbackAdminConfig();
    const diagnostics = admobService.getConnectionDiagnostics({
      publisherIdOverride: effective.admobPublisherId || "",
      androidAppIdOverride: effective.admobAndroidAppId || "",
      iosAppIdOverride: effective.admobIosAppId || "",
    });
    const result = await admobService.testConnection({
      publisherIdOverride: effective.admobPublisherId || "",
      androidAppIdOverride: effective.admobAndroidAppId || "",
      iosAppIdOverride: effective.admobIosAppId || "",
      admobClientOverride,
    });

    if (tablesReady && result.configured) {
      try {
        await withTransaction(async (client) => {
          await client.query(
            `
            INSERT INTO admob_sync_history (
              sync_type, status, row_count, error_message, report_summary, triggered_by
            )
            VALUES ($1, $2, $3, $4, $5::jsonb, $6)
            `,
            [
              "connection_test",
              result.connectionStatus === "connected" ? "success" : "failed",
              result.appsCount || 0,
              result.errorMessage || null,
              JSON.stringify({
                accountName: result.accountName || null,
                currencyCode: result.currencyCode || null,
              }),
              admin?.id || null,
            ]
          );
          if (result.connectionStatus === "connected") {
            await client.query(
              `
              UPDATE ad_configuration
              SET admob_settings = COALESCE(admob_settings, '{}'::jsonb) || jsonb_build_object(
                    'lastSyncedAt', $1::text,
                    'lastAccountName', $2::text
                  ),
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = 1
              `,
              [result.checkedAt, result.accountName || ""]
            );
          }
        });
      } catch {
        // Non-fatal connection test telemetry guard
      }
      if (admin) {
        await recordAdminAudit({
          adminId: admin.id,
          adminEmail: admin.email,
          adminRole: admin.role,
          action: "ads.admob_connection_tested",
          targetType: "ad_configuration",
          targetId: "1",
          details: {
            connectionStatus: result.connectionStatus,
            authenticated: result.authenticated,
          },
          ipAddress,
        });
      }
    }

    return {
      ...result,
      diagnostics,
      migrationPending: !tablesReady,
    };
  },

  async updateSettings(payload = {}, { admin = null, ipAddress = null } = {}) {
    const publisherId =
      payload.admobPublisherId !== undefined
        ? String(payload.admobPublisherId || "").trim()
        : undefined;
    const androidAppId =
      payload.admobAndroidAppId !== undefined
        ? String(payload.admobAndroidAppId || "").trim()
        : undefined;
    const iosAppId =
      payload.admobIosAppId !== undefined
        ? String(payload.admobIosAppId || "").trim()
        : undefined;

    if (publisherId && !ADMOB_PUBLISHER_RE.test(publisherId)) {
      throw new AppError(
        "AdMob Publisher ID must match pub-XXXXXXXXXXXXXXXX.",
        400
      );
    }
    if (androidAppId && !ADMOB_APP_ID_RE.test(androidAppId)) {
      throw new AppError(
        "Android AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY.",
        400
      );
    }
    if (iosAppId && !ADMOB_APP_ID_RE.test(iosAppId)) {
      throw new AppError(
        "iOS AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY.",
        400
      );
    }

    try {
      return await withSchemaRetry(() =>
        withTransaction(async (client) => {
        const curRes = await client.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cur = curRes.rows[0];
        if (!cur) {
          throw new AppError("Ad configuration row is missing.", 404);
        }

        const nextMeta = { ...(cur.admob_settings || {}) };
        if (payload.appAdsTxtUrl !== undefined) {
          nextMeta.appAdsTxtUrl = String(payload.appAdsTxtUrl || "").trim();
        }
        if (payload.umpConsentEnabled !== undefined) {
          nextMeta.umpConsentEnabled = Boolean(payload.umpConsentEnabled);
        }

        const updRes = await client.query(
          `
          UPDATE ad_configuration
          SET
            admob_publisher_id = $1,
            admob_android_app_id = $2,
            admob_ios_app_id = $3,
            admob_settings = $4::jsonb,
            updated_by = $5,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = 1
          RETURNING *
          `,
          [
            publisherId !== undefined ? publisherId || null : cur.admob_publisher_id,
            androidAppId !== undefined ? androidAppId || null : cur.admob_android_app_id,
            iosAppId !== undefined ? iosAppId || null : cur.admob_ios_app_id,
            JSON.stringify(nextMeta),
            admin?.id || null,
          ]
        );

        await insertAuditRecord(client, {
          admin,
          action: "ads.admob_settings_updated",
          targetType: "ad_configuration",
          targetId: "1",
          previousState: {
            admobPublisherId: cur.admob_publisher_id,
            admobAndroidAppId: cur.admob_android_app_id,
            admobIosAppId: cur.admob_ios_app_id,
          },
          newState: {
            admobPublisherId: updRes.rows[0].admob_publisher_id,
            admobAndroidAppId: updRes.rows[0].admob_android_app_id,
            admobIosAppId: updRes.rows[0].admob_ios_app_id,
          },
          ipAddress,
        });

        return mapConfigRow(updRes.rows[0]);
        })
      );
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },

  async getComplianceOverview({
    admobClientOverride = null,
    fetchImpl = fetch,
  } = {}) {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cfg = mapConfigRow(cfgRes.rows[0]);
        const appsState = await admobService.fetchAccountAppsStatus({
          publisherIdOverride: cfg?.admobPublisherId || "",
          admobClientOverride,
        });

        const appAdsUrl =
          cfg?.admobSettings?.appAdsTxtUrl ||
          env.APP_ADS_TXT_URL ||
          "https://shabadsetu.vercel.app/app-ads.txt";

        const cachedAppAds = cfg?.admobSettings?.lastAppAdsVerification || null;
        const appAdsResult =
          cachedAppAds ||
          (await admobService.verifyAppAdsTxt({
            appAdsUrl,
            publisherId: cfg?.admobPublisherId || env.ADMOB_PUBLISHER_ID || "",
            fetchImpl,
          }));

        return {
          publisherId: cfg?.admobPublisherId || env.ADMOB_PUBLISHER_ID || null,
          androidAppId: cfg?.admobAndroidAppId || env.ADMOB_ANDROID_APP_ID || null,
          iosAppId: cfg?.admobIosAppId || env.ADMOB_IOS_APP_ID || null,
          admobApiApps: appsState,
          appAdsTxt: appAdsResult,
          consentAndPolicy: {
            umpConsentConfiguredInApp: true,
            emulatorTestAdGuardEnabled: true,
            spiritualScreensProtected: (cfg?.restrictedRoutes || DEFAULT_RESTRICTED_ROUTES).length,
            forcedRewardedBlocked: true,
          },
          admobConsoleUrl: "https://apps.admob.com",
          lastVerifiedAt:
            appAdsResult?.checkedAt || cfg?.admobSettings?.lastComplianceCheckedAt || null,
        };
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        const cfg = buildFallbackAdminConfig();
        const appsState = await admobService.fetchAccountAppsStatus({
          publisherIdOverride: cfg.admobPublisherId,
          admobClientOverride,
        });
        const appAdsResult = await admobService.verifyAppAdsTxt({
          appAdsUrl:
            cfg.admobSettings?.appAdsTxtUrl ||
            env.APP_ADS_TXT_URL ||
            "https://shabadsetu.vercel.app/app-ads.txt",
          publisherId: cfg.admobPublisherId,
          fetchImpl,
        });
        return {
          publisherId: cfg.admobPublisherId,
          androidAppId: cfg.admobAndroidAppId,
          iosAppId: cfg.admobIosAppId || null,
          admobApiApps: appsState,
          appAdsTxt: appAdsResult,
          consentAndPolicy: {
            umpConsentConfiguredInApp: true,
            emulatorTestAdGuardEnabled: true,
            spiritualScreensProtected: DEFAULT_RESTRICTED_ROUTES.length,
            forcedRewardedBlocked: true,
          },
          admobConsoleUrl: "https://apps.admob.com",
          lastVerifiedAt: appAdsResult?.checkedAt || null,
          migrationPending: true,
        };
      }
      ensureTablesReadyError(err);
    }
  },

  async verifyAndRecordCompliance(
    { admobClientOverride = null, fetchImpl = fetch } = {},
    { admin = null, ipAddress = null } = {}
  ) {
    try {
      return await withSchemaRetry(async () => {
        const cfgRes = await db.query(
          `SELECT * FROM ad_configuration WHERE id = 1 LIMIT 1`
        );
        const cfg = mapConfigRow(cfgRes.rows[0]);
        const appAdsUrl =
          cfg?.admobSettings?.appAdsTxtUrl ||
          env.APP_ADS_TXT_URL ||
          "https://shabadsetu.vercel.app/app-ads.txt";

        const appAdsResult = await admobService.verifyAppAdsTxt({
          appAdsUrl,
          publisherId: cfg?.admobPublisherId || env.ADMOB_PUBLISHER_ID || "",
          fetchImpl,
        });

        const appsState = await admobService.fetchAccountAppsStatus({
          publisherIdOverride: cfg?.admobPublisherId || "",
          admobClientOverride,
        });

        const checkedAt = new Date().toISOString();

        await withTransaction(async (client) => {
          await client.query(
            `
            UPDATE ad_configuration
            SET admob_settings = COALESCE(admob_settings, '{}'::jsonb) || jsonb_build_object(
              'lastComplianceCheckedAt', $1::text,
              'lastAppAdsVerification', $2::jsonb
            ),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
            `,
            [checkedAt, JSON.stringify(appAdsResult)]
          );

          await client.query(
            `
            INSERT INTO admob_sync_history (
              sync_type, status, row_count, error_message, report_summary, triggered_by
            )
            VALUES ($1, $2, $3, $4, $5::jsonb, $6)
            `,
            [
              "compliance_check",
              appAdsResult.verified ? "success" : "failed",
              appsState.apps?.length || 0,
              appAdsResult.error || null,
              JSON.stringify({ appAdsTxt: appAdsResult, appsCount: appsState.apps?.length || 0 }),
              admin?.id || null,
            ]
          );

          await insertAuditRecord(client, {
            admin,
            action: "ads.compliance_verified",
            targetType: "compliance",
            targetId: appAdsUrl,
            newState: { verified: appAdsResult.verified, status: appAdsResult.status },
            ipAddress,
          });
        });

        return this.getComplianceOverview({ admobClientOverride, fetchImpl });
      });
    } catch (err) {
      ensureTablesReadyError(err);
    }
  },
};

export default adsManagementService;
