export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      admin_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      token_hash VARCHAR(255) NOT NULL UNIQUE,
      is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
      ip_address VARCHAR(64),
      user_agent VARCHAR(500),
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON admin_sessions(admin_id);
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);

    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

    ALTER TABLE seva_payments
      ADD COLUMN IF NOT EXISTS reconciled_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS admin_notes TEXT;

    ALTER TABLE notifications
      ADD COLUMN IF NOT EXISTS hukamnama_date DATE,
      ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(160);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe_key
      ON notifications(dedupe_key) WHERE dedupe_key IS NOT NULL;
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_notifications_dedupe_key;
    DROP TABLE IF EXISTS admin_sessions CASCADE;
  `);
};
