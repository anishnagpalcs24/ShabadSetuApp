export const up = async (pgm) => {
  pgm.sql(`
    ALTER TABLE notifications
      ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

    CREATE INDEX IF NOT EXISTS idx_notifications_active_feed
      ON notifications(status, expires_at, sent_at DESC);
  `);
};

export const down = async (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_notifications_active_feed;
    ALTER TABLE notifications DROP COLUMN IF EXISTS expires_at;
  `);
};
