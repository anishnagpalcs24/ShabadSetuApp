import { ADS_MANAGEMENT_SCHEMA_SQL } from "../src/db/adsManagementSchema.js";

export const up = (pgm) => {
  pgm.sql(ADS_MANAGEMENT_SCHEMA_SQL);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS ad_management_audit_logs CASCADE;
    DROP TABLE IF EXISTS admob_sync_history CASCADE;
    DROP TABLE IF EXISTS ad_configuration_history CASCADE;
    DROP TABLE IF EXISTS ad_placements CASCADE;
    DROP TABLE IF EXISTS ad_configuration CASCADE;
  `);
};
