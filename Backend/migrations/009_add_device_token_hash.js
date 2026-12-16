export const up = async (pgm) => {
  pgm.sql(`
    ALTER TABLE mobile_devices
      ADD COLUMN IF NOT EXISTS device_token_hash VARCHAR(64);
  `);
};

export const down = async (pgm) => {
  pgm.sql(`
    ALTER TABLE mobile_devices
      DROP COLUMN IF EXISTS device_token_hash;
  `);
};
