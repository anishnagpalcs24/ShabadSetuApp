export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'admin',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      test_fcm_token TEXT,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id BIGSERIAL PRIMARY KEY,
      admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      admin_email VARCHAR(255),
      admin_role VARCHAR(32),
      action VARCHAR(120) NOT NULL,
      resource_type VARCHAR(80),
      resource_id VARCHAR(160),
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      ip_address VARCHAR(64),
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE;

    ALTER TABLE seva_payments
      ADD COLUMN IF NOT EXISTS refund_status VARCHAR(32),
      ADD COLUMN IF NOT EXISTS refund_id VARCHAR(128),
      ADD COLUMN IF NOT EXISTS refund_amount_paise INTEGER,
      ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS reconciled_at TIMESTAMPTZ;

    CREATE TABLE IF NOT EXISTS seva_distributions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      society_name VARCHAR(255) NOT NULL,
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      distribution_date DATE NOT NULL,
      transfer_reference VARCHAR(160) NOT NULL,
      verification_status VARCHAR(32) NOT NULL DEFAULT 'pending',
      notes TEXT,
      supporting_record TEXT,
      created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      verified_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mobile_devices (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      device_id VARCHAR(160) NOT NULL UNIQUE,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      fcm_token TEXT,
      platform VARCHAR(32) NOT NULL DEFAULT 'android',
      app_version VARCHAR(32),
      notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      hukamnama_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      announcements_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_mobile_devices_fcm_token ON mobile_devices(fcm_token);
    CREATE INDEX IF NOT EXISTS idx_mobile_devices_user_id ON mobile_devices(user_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      image_url TEXT,
      type VARCHAR(64) NOT NULL DEFAULT 'announcement',
      target_audience VARCHAR(64) NOT NULL DEFAULT 'all',
      target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      target_device_id VARCHAR(160),
      action_route VARCHAR(120) DEFAULT 'Notifications',
      action_params JSONB NOT NULL DEFAULT '{}'::jsonb,
      status VARCHAR(32) NOT NULL DEFAULT 'draft',
      scheduled_for TIMESTAMPTZ,
      sent_at TIMESTAMPTZ,
      total_targeted INTEGER NOT NULL DEFAULT 0,
      fcm_success_count INTEGER NOT NULL DEFAULT 0,
      fcm_failure_count INTEGER NOT NULL DEFAULT 0,
      in_app_count INTEGER NOT NULL DEFAULT 0,
      created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_status_sched ON notifications(status, scheduled_for);
    CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

    CREATE TABLE IF NOT EXISTS user_notifications (
      id BIGSERIAL PRIMARY KEY,
      notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
      device_id VARCHAR(160) NOT NULL,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at TIMESTAMPTZ,
      delivered_via_fcm BOOLEAN NOT NULL DEFAULT FALSE,
      delivered_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (notification_id, device_id)
    );
    CREATE INDEX IF NOT EXISTS idx_user_notifications_device_read
      ON user_notifications(device_id, is_read, delivered_at DESC);

    CREATE TABLE IF NOT EXISTS hukamnama_dispatch_logs (
      id BIGSERIAL PRIMARY KEY,
      hukamnama_date DATE NOT NULL UNIQUE,
      ang_number INTEGER,
      source_provider VARCHAR(64) NOT NULL,
      notification_id UUID REFERENCES notifications(id) ON DELETE SET NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 1,
      last_error TEXT,
      payload_preview TEXT,
      checked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      dispatched_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_hukamnama_dispatch_date ON hukamnama_dispatch_logs(hukamnama_date DESC);

    CREATE TABLE IF NOT EXISTS app_contents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      content_type VARCHAR(64) NOT NULL,
      title VARCHAR(255) NOT NULL,
      body TEXT,
      image_url TEXT,
      action_label VARCHAR(100),
      action_route VARCHAR(120),
      status VARCHAR(32) NOT NULL DEFAULT 'draft',
      priority INTEGER NOT NULL DEFAULT 0,
      scheduled_for TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      published_at TIMESTAMPTZ,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      device_id VARCHAR(160),
      contact_email VARCHAR(255),
      category VARCHAR(32) NOT NULL DEFAULT 'feedback',
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      app_version VARCHAR(32),
      status VARCHAR(32) NOT NULL DEFAULT 'open',
      admin_response TEXT,
      internal_notes TEXT,
      responded_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      responded_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key VARCHAR(120) PRIMARY KEY,
      setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
};

export const down = () => {};
