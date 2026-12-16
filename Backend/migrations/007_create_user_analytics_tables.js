export const up = async (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS user_activity_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_key TEXT NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      device_id TEXT,
      is_anonymous BOOLEAN NOT NULL DEFAULT TRUE,
      event_type TEXT NOT NULL,
      feature_name TEXT,
      session_id TEXT,
      platform TEXT DEFAULT 'android',
      app_version TEXT,
      occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ist_date DATE NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date)
    );

    CREATE INDEX IF NOT EXISTS idx_uae_ist_date_actor
      ON user_activity_events(ist_date, actor_key);

    CREATE INDEX IF NOT EXISTS idx_uae_actor_first_seen
      ON user_activity_events(actor_key, ist_date);

    CREATE INDEX IF NOT EXISTS idx_uae_ist_date_anon
      ON user_activity_events(ist_date, is_anonymous);

    CREATE INDEX IF NOT EXISTS idx_uae_feature_ist_date
      ON user_activity_events(feature_name, ist_date)
      WHERE feature_name IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_uae_user_id_ist_date
      ON user_activity_events(user_id, ist_date)
      WHERE user_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_users_created_ist
      ON users(((created_at AT TIME ZONE 'Asia/Kolkata')::date));
  `);
};

export const down = async (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_users_created_ist;
    DROP INDEX IF EXISTS idx_uae_user_id_ist_date;
    DROP INDEX IF EXISTS idx_uae_feature_ist_date;
    DROP INDEX IF EXISTS idx_uae_ist_date_anon;
    DROP INDEX IF EXISTS idx_uae_actor_first_seen;
    DROP INDEX IF EXISTS idx_uae_ist_date_actor;
    DROP TABLE IF EXISTS user_activity_events;
  `);
};
