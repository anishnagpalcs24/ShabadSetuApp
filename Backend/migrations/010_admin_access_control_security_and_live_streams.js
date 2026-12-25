export const up = (pgm) => {
  pgm.sql(`
    ALTER TABLE admin_users
      ADD COLUMN IF NOT EXISTS username VARCHAR(64),
      ADD COLUMN IF NOT EXISTS allowed_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS password_reset_token_hash VARCHAR(255),
      ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

    UPDATE admin_users
    SET username = LOWER(REGEXP_REPLACE(SPLIT_PART(email, '@', 1), '[^a-zA-Z0-9._-]', '', 'g')) || '_' || SUBSTRING(id::text, 1, 6)
    WHERE username IS NULL OR BTRIM(username) = '';

    UPDATE admin_users
    SET allowed_modules = '["dashboard","analytics","payments","distributions","live_streams","notifications","content","users","feedback","reports","settings","access_control"]'::jsonb
    WHERE role = 'super_admin' AND (allowed_modules IS NULL OR allowed_modules = '[]'::jsonb);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_username_lower
      ON admin_users (LOWER(username))
      WHERE username IS NOT NULL;

    CREATE TABLE IF NOT EXISTS live_streams (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(255) NOT NULL,
      description TEXT,
      youtube_url TEXT,
      youtube_video_id VARCHAR(32),
      stream_url TEXT,
      thumbnail_url TEXT,
      status VARCHAR(32) NOT NULL DEFAULT 'scheduled',
      scheduled_start_at TIMESTAMPTZ,
      started_at TIMESTAMPTZ,
      ended_at TIMESTAMPTZ,
      is_featured BOOLEAN NOT NULL DEFAULT TRUE,
      created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_live_streams_status_sched
      ON live_streams (status, scheduled_start_at DESC);

    CREATE INDEX IF NOT EXISTS idx_live_streams_created_at
      ON live_streams (created_at DESC);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS live_streams CASCADE;
    DROP INDEX IF EXISTS idx_admin_users_username_lower;
  `);
};
