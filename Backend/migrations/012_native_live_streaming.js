/**
 * Migration 012: Native Live Streaming Schema (WebRTC/WHIP, RTMP/OBS, HLS)
 *
 * Numbered 012 because 011_create_ads_management_tables is already applied in Neon.
 * Strictly additive and preserves all existing YouTube live_streams records.
 */

export const up = (pgm) => {
  pgm.sql(`
    -- 1. Extend live_streams with native streaming columns (safe/additive)
    ALTER TABLE live_streams
      ADD COLUMN IF NOT EXISTS source_type VARCHAR(32) NOT NULL DEFAULT 'youtube',
      ADD COLUMN IF NOT EXISTS media_path VARCHAR(255),
      ADD COLUMN IF NOT EXISTS playback_url TEXT,
      ADD COLUMN IF NOT EXISTS playback_protocol VARCHAR(32) NOT NULL DEFAULT 'youtube',
      ADD COLUMN IF NOT EXISTS last_publisher_seen_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS error_reason TEXT,
      ADD COLUMN IF NOT EXISTS active_session_id UUID;

    -- 2. Backfill existing legacy records idempotently without modifying YouTube fields
    UPDATE live_streams
    SET
      source_type = CASE
        WHEN youtube_video_id IS NOT NULL AND BTRIM(youtube_video_id) <> '' THEN 'youtube'
        WHEN stream_url IS NOT NULL AND BTRIM(stream_url) <> '' THEN 'rtmp'
        ELSE 'youtube'
      END,
      playback_protocol = CASE
        WHEN youtube_video_id IS NOT NULL AND BTRIM(youtube_video_id) <> '' THEN 'youtube'
        WHEN stream_url IS NOT NULL AND BTRIM(stream_url) <> '' THEN 'audio'
        ELSE 'youtube'
      END,
      playback_url = CASE
        WHEN (playback_url IS NULL OR BTRIM(playback_url) = '')
             AND youtube_url IS NOT NULL AND BTRIM(youtube_url) <> ''
        THEN youtube_url
        WHEN (playback_url IS NULL OR BTRIM(playback_url) = '')
             AND stream_url IS NOT NULL AND BTRIM(stream_url) <> ''
        THEN stream_url
        ELSE playback_url
      END
    WHERE playback_url IS NULL
       OR BTRIM(playback_url) = ''
       OR source_type IS NULL
       OR BTRIM(source_type) = '';

    -- 3. Create live_stream_sessions table for hashed, expiring publish credentials
    CREATE TABLE IF NOT EXISTS live_stream_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      stream_id UUID NOT NULL REFERENCES live_streams(id) ON DELETE CASCADE,
      source_type VARCHAR(32) NOT NULL
        CHECK (source_type IN ('webrtc', 'rtmp')),
      media_path VARCHAR(255) NOT NULL,
      credential_hash VARCHAR(128) NOT NULL,
      credential_prefix VARCHAR(24),
      session_status VARCHAR(32) NOT NULL DEFAULT 'created'
        CHECK (session_status IN ('created', 'starting', 'publishing', 'reconnecting', 'ended', 'revoked', 'expired', 'failed')),
      publisher_ip VARCHAR(64),
      publisher_user_agent TEXT,
      created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      connected_at TIMESTAMPTZ,
      last_heartbeat_at TIMESTAMPTZ,
      ended_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- 4. Add CHECK constraints & active_session_id foreign key safely (idempotent)
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_live_streams_source_type'
      ) THEN
        ALTER TABLE live_streams
          ADD CONSTRAINT chk_live_streams_source_type
          CHECK (source_type IN ('webrtc', 'rtmp', 'youtube'));
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_live_streams_playback_protocol'
      ) THEN
        ALTER TABLE live_streams
          ADD CONSTRAINT chk_live_streams_playback_protocol
          CHECK (playback_protocol IN ('hls', 'youtube', 'audio'));
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_live_streams_status'
      ) THEN
        ALTER TABLE live_streams
          ADD CONSTRAINT chk_live_streams_status
          CHECK (status IN ('scheduled', 'starting', 'live', 'reconnecting', 'offline', 'ended', 'failed'));
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_live_streams_active_session'
      ) THEN
        ALTER TABLE live_streams
          ADD CONSTRAINT fk_live_streams_active_session
          FOREIGN KEY (active_session_id)
          REFERENCES live_stream_sessions(id)
          ON DELETE SET NULL;
      END IF;
    END $$;

    -- 5. Indexes for media path uniqueness, public discovery, and session lifecycle
    CREATE UNIQUE INDEX IF NOT EXISTS idx_live_streams_media_path
      ON live_streams (media_path)
      WHERE media_path IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_live_streams_source_status
      ON live_streams (source_type, status);

    CREATE INDEX IF NOT EXISTS idx_live_streams_public_active
      ON live_streams (status, started_at, scheduled_start_at)
      WHERE status IN ('live', 'reconnecting', 'scheduled');

    CREATE UNIQUE INDEX IF NOT EXISTS idx_live_stream_sessions_one_active
      ON live_stream_sessions (stream_id)
      WHERE session_status IN ('created', 'starting', 'publishing', 'reconnecting');

    CREATE INDEX IF NOT EXISTS idx_live_stream_sessions_stream_status
      ON live_stream_sessions (stream_id, session_status);

    CREATE INDEX IF NOT EXISTS idx_live_stream_sessions_media_path
      ON live_stream_sessions (media_path, session_status);

    CREATE INDEX IF NOT EXISTS idx_live_stream_sessions_expires_at
      ON live_stream_sessions (expires_at);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    ALTER TABLE live_streams
      DROP CONSTRAINT IF EXISTS fk_live_streams_active_session,
      DROP CONSTRAINT IF EXISTS chk_live_streams_status,
      DROP CONSTRAINT IF EXISTS chk_live_streams_playback_protocol,
      DROP CONSTRAINT IF EXISTS chk_live_streams_source_type;

    DROP INDEX IF EXISTS idx_live_stream_sessions_expires_at;
    DROP INDEX IF EXISTS idx_live_stream_sessions_media_path;
    DROP INDEX IF EXISTS idx_live_stream_sessions_stream_status;
    DROP INDEX IF EXISTS idx_live_stream_sessions_one_active;
    DROP TABLE IF EXISTS live_stream_sessions CASCADE;

    DROP INDEX IF EXISTS idx_live_streams_public_active;
    DROP INDEX IF EXISTS idx_live_streams_source_status;
    DROP INDEX IF EXISTS idx_live_streams_media_path;

    ALTER TABLE live_streams
      DROP COLUMN IF EXISTS active_session_id,
      DROP COLUMN IF EXISTS error_reason,
      DROP COLUMN IF EXISTS last_publisher_seen_at,
      DROP COLUMN IF EXISTS playback_protocol,
      DROP COLUMN IF EXISTS playback_url,
      DROP COLUMN IF EXISTS media_path,
      DROP COLUMN IF EXISTS source_type;
  `);
};
