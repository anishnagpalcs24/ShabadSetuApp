export const up = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS ad_management_audit_logs CASCADE;
    DROP TABLE IF EXISTS admob_sync_history CASCADE;
    DROP TABLE IF EXISTS ad_configuration_history CASCADE;
    DROP TABLE IF EXISTS ad_placements CASCADE;
    DROP TABLE IF EXISTS ad_configuration CASCADE;

    UPDATE admin_users
    SET allowed_modules = COALESCE(allowed_modules, '[]'::jsonb) - 'ads_management'
    WHERE COALESCE(allowed_modules, '[]'::jsonb) ? 'ads_management';
  `);
};

export const down = (pgm) => {
  pgm.sql("SELECT 1;");
};
