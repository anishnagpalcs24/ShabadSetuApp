import logger from "../utils/logger.js";

export const ADS_MANAGEMENT_MIGRATION_NAME = "011_create_ads_management_tables";

export const ADS_MANAGEMENT_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS ad_placements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    placement_key VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    screen_location VARCHAR(120) NOT NULL,
    description TEXT,
    ad_format VARCHAR(32) NOT NULL CHECK (
      ad_format IN ('adaptive_banner', 'native', 'interstitial', 'rewarded', 'app_open')
    ),
    android_ad_unit_id VARCHAR(128),
    ios_ad_unit_id VARCHAR(128),
    platform VARCHAR(16) NOT NULL DEFAULT 'both' CHECK (
      platform IN ('android', 'ios', 'both')
    ),
    environment_mode VARCHAR(16) NOT NULL DEFAULT 'production' CHECK (
      environment_mode IN ('test', 'production')
    ),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    implementation_status VARCHAR(24) NOT NULL DEFAULT 'planned' CHECK (
      implementation_status IN ('implemented', 'planned', 'deprecated')
    ),
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_ad_placements_enabled_format
    ON ad_placements (enabled, ad_format, implementation_status);

  CREATE INDEX IF NOT EXISTS idx_ad_placements_updated_at
    ON ad_placements (updated_at DESC);

  CREATE TABLE IF NOT EXISTS ad_configuration (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    global_ads_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    maintenance_pause BOOLEAN NOT NULL DEFAULT FALSE,
    pause_reason VARCHAR(255),
    max_interstitials_per_session INTEGER NOT NULL DEFAULT 3 CHECK (
      max_interstitials_per_session >= 0 AND max_interstitials_per_session <= 20
    ),
    min_interstitial_interval_seconds INTEGER NOT NULL DEFAULT 120 CHECK (
      min_interstitial_interval_seconds >= 30 AND min_interstitial_interval_seconds <= 3600
    ),
    max_daily_impressions_per_user INTEGER NOT NULL DEFAULT 20 CHECK (
      max_daily_impressions_per_user >= 0 AND max_daily_impressions_per_user <= 200
    ),
    app_open_cooldown_minutes INTEGER NOT NULL DEFAULT 30 CHECK (
      app_open_cooldown_minutes >= 5 AND app_open_cooldown_minutes <= 1440
    ),
    restricted_routes JSONB NOT NULL DEFAULT '["Reader","GurbaniReader","BaniReader","Nitnem","SundarGutka","Audio","AudioPlayer","LiveKirtan","LiveStreamPlayer","Hukamnama"]'::jsonb,
    allow_forced_rewarded BOOLEAN NOT NULL DEFAULT FALSE,
    admob_publisher_id VARCHAR(64),
    admob_android_app_id VARCHAR(128),
    admob_ios_app_id VARCHAR(128),
    admob_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    config_version INTEGER NOT NULL DEFAULT 1,
    updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ad_configuration_history (
    id BIGSERIAL PRIMARY KEY,
    config_version INTEGER NOT NULL,
    snapshot JSONB NOT NULL,
    change_summary VARCHAR(255),
    changed_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    changed_by_email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_ad_configuration_history_version
    ON ad_configuration_history (config_version DESC, created_at DESC);

  CREATE TABLE IF NOT EXISTS admob_sync_history (
    id BIGSERIAL PRIMARY KEY,
    sync_type VARCHAR(48) NOT NULL DEFAULT 'network_report',
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    date_from DATE,
    date_to DATE,
    row_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    report_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    triggered_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_admob_sync_history_created
    ON admob_sync_history (created_at DESC);

  CREATE TABLE IF NOT EXISTS ad_management_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
    admin_email VARCHAR(255),
    admin_role VARCHAR(32),
    action VARCHAR(120) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(160),
    previous_state JSONB,
    new_state JSONB,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_ad_management_audit_created
    ON ad_management_audit_logs (created_at DESC);

  CREATE INDEX IF NOT EXISTS idx_ad_management_audit_target
    ON ad_management_audit_logs (target_type, target_id);

  INSERT INTO ad_configuration (
    id,
    global_ads_enabled,
    maintenance_pause,
    pause_reason,
    max_interstitials_per_session,
    min_interstitial_interval_seconds,
    max_daily_impressions_per_user,
    app_open_cooldown_minutes,
    admob_publisher_id,
    admob_android_app_id,
    admob_ios_app_id,
    admob_settings,
    config_version
  )
  VALUES (
    1,
    TRUE,
    FALSE,
    NULL,
    3,
    120,
    20,
    30,
    'pub-1322817830606512',
    'ca-app-pub-1322817830606512~8447015275',
    NULL,
    '{"appAdsTxtUrl":"https://shabadsetu.vercel.app/app-ads.txt","umpConsentEnabled":true,"blockSpiritualInterruptions":true}'::jsonb,
    1
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO ad_placements (
    placement_key,
    name,
    screen_location,
    description,
    ad_format,
    android_ad_unit_id,
    ios_ad_unit_id,
    platform,
    environment_mode,
    enabled,
    implementation_status,
    settings
  )
  VALUES
    (
      'home_banner',
      'Home Screen Banner',
      'HomeScreen (pinned bottom)',
      'Existing inline adaptive banner pinned cleanly above the bottom navigation bar on HomeScreen.',
      'adaptive_banner',
      'ca-app-pub-1322817830606512/3685256148',
      NULL,
      'android',
      'production',
      TRUE,
      'implemented',
      '{"pinned":true,"maxHeight":70}'::jsonb
    ),
    (
      'interstitial_nav',
      'Interstitial Ad',
      'HomeScreen tool & utility navigation transitions',
      'Existing preloaded interstitial shown between eligible non-spiritual navigation transitions with cooldown enforcement.',
      'interstitial',
      'ca-app-pub-1322817830606512/7348937470',
      NULL,
      'android',
      'production',
      TRUE,
      'implemented',
      '{"respectSpiritualRoutes":true,"respectActiveAudio":true}'::jsonb
    ),
    (
      'app_open',
      'App Open Ad',
      'App launch & foreground resume (non-spiritual screens)',
      'Existing App Open ad shown on startup/resume outside Gurbani reading, Paath, Audio, Live Kirtan, and Hukamnama.',
      'app_open',
      'ca-app-pub-1322817830606512/1742006127',
      NULL,
      'android',
      'production',
      TRUE,
      'implemented',
      '{"maxAdAgeHours":4,"respectSpiritualRoutes":true}'::jsonb
    ),
    (
      'gurbani_banner',
      'Gurbani Screen Banner',
      'Gurbani Reader screen (planned)',
      'Suggested future placement; currently unimplemented to keep scripture reading distraction-free.',
      'adaptive_banner',
      NULL,
      NULL,
      'android',
      'test',
      FALSE,
      'planned',
      '{}'::jsonb
    ),
    (
      'search_native',
      'Search Screen Native Ad',
      'Search screen results footer (planned)',
      'Suggested future native placement; currently unimplemented in ShabadSetu Mobile.',
      'native',
      NULL,
      NULL,
      'android',
      'test',
      FALSE,
      'planned',
      '{}'::jsonb
    ),
    (
      'audio_banner',
      'Audio Section Banner',
      'Audio library list bottom (planned)',
      'Suggested future placement; currently unimplemented to keep Kirtan listening clean.',
      'adaptive_banner',
      NULL,
      NULL,
      'android',
      'test',
      FALSE,
      'planned',
      '{}'::jsonb
    ),
    (
      'rewarded_general',
      'Rewarded Ad',
      'Optional future Seva/feature support (planned)',
      'Suggested optional rewarded placement; never forced in ShabadSetu Mobile.',
      'rewarded',
      NULL,
      NULL,
      'android',
      'test',
      FALSE,
      'planned',
      '{"voluntaryOnly":true}'::jsonb
    )
  ON CONFLICT (placement_key) DO NOTHING;

  UPDATE admin_users
  SET allowed_modules = (
    SELECT jsonb_agg(DISTINCT elem)
    FROM jsonb_array_elements_text(
      COALESCE(allowed_modules, '[]'::jsonb) || '["ads_management"]'::jsonb
    ) AS elem
  )
  WHERE role = 'super_admin';
`;

let inFlightSchemaInit = null;

/**
 * Idempotently creates Ads Management tables, default configuration/placements,
 * and records migration 011 in pgmigrations under an advisory lock so concurrent
 * requests on fresh environments initialize safely once.
 */
export async function ensureAdsSchemaReady({ withTransaction } = {}) {
  if (typeof withTransaction !== "function") {
    throw new Error("ensureAdsSchemaReady requires a withTransaction helper.");
  }

  if (inFlightSchemaInit) {
    return inFlightSchemaInit;
  }

  inFlightSchemaInit = (async () => {
    await withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(811011)");
      await client.query(ADS_MANAGEMENT_SCHEMA_SQL);

      const regRes = await client.query(
        `SELECT to_regclass('public.pgmigrations') AS tbl`
      );
      if (regRes.rows?.[0]?.tbl) {
        await client.query(
          `
          INSERT INTO pgmigrations (name, run_on)
          SELECT $1::varchar, CURRENT_TIMESTAMP
          WHERE NOT EXISTS (
            SELECT 1 FROM pgmigrations WHERE name = $1::varchar
          )
          `,
          [ADS_MANAGEMENT_MIGRATION_NAME]
        );
      }
    });
    logger.info(
      `[AdsManagement] Auto-initialized database schema (${ADS_MANAGEMENT_MIGRATION_NAME}).`
    );
    return true;
  })().finally(() => {
    inFlightSchemaInit = null;
  });

  return inFlightSchemaInit;
}
