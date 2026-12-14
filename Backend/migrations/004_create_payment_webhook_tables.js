export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
      id SERIAL PRIMARY KEY,
      event_id VARCHAR(128) NOT NULL UNIQUE,
      event_type VARCHAR(64) NOT NULL,
      payment_id VARCHAR(128),
      order_id VARCHAR(128),
      payload_hash VARCHAR(64) NOT NULL,
      processing_status VARCHAR(32) NOT NULL DEFAULT 'processed',
      processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_rzp_webhook_events_type
      ON razorpay_webhook_events(event_type);
    CREATE INDEX IF NOT EXISTS idx_rzp_webhook_events_payment_id
      ON razorpay_webhook_events(payment_id);
    CREATE INDEX IF NOT EXISTS idx_rzp_webhook_events_order_id
      ON razorpay_webhook_events(order_id);

    CREATE TABLE IF NOT EXISTS seva_payments (
      id SERIAL PRIMARY KEY,
      record_key VARCHAR(160) NOT NULL UNIQUE,
      order_id VARCHAR(128) UNIQUE,
      payment_id VARCHAR(128),
      status VARCHAR(32) NOT NULL,
      amount_paise INTEGER,
      currency VARCHAR(16) NOT NULL DEFAULT 'INR',
      frequency VARCHAR(32),
      method VARCHAR(64),
      failure_reason TEXT,
      last_event_id VARCHAR(128),
      last_event_type VARCHAR(64) NOT NULL,
      verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_seva_payments_payment_id
      ON seva_payments(payment_id);
    CREATE INDEX IF NOT EXISTS idx_seva_payments_status
      ON seva_payments(status);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS seva_payments CASCADE;
    DROP TABLE IF EXISTS razorpay_webhook_events CASCADE;
  `);
};
