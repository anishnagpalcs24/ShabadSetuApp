import bcrypt from "bcryptjs";
import db, { closePool } from "../config/db.js";
import logger from "../utils/logger.js";

/**
 * CLI helper to create or reset an initial Super Admin account:
 * Usage: node src/db/seed-admin.js <email> <password> [name]
 */
async function main() {
  const [, , emailArg, passwordArg, ...nameParts] = process.argv;
  const email = String(emailArg || process.env.ADMIN_SEED_EMAIL || "")
    .trim()
    .toLowerCase();
  const password = String(passwordArg || process.env.ADMIN_SEED_PASSWORD || "");
  const name = (nameParts.join(" ") || process.env.ADMIN_SEED_NAME || "Super Admin").trim();

  if (!email || !password || password.length < 10) {
    logger.error(
      "Usage: node src/db/seed-admin.js <email> <password(min 10 chars)> [name]"
    );
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const { rows } = await db.query(
    `
    INSERT INTO admin_users (name, email, password_hash, role, is_active)
    VALUES ($1, $2, $3, 'super_admin', TRUE)
    ON CONFLICT (email)
    DO UPDATE SET
      name = EXCLUDED.name,
      password_hash = EXCLUDED.password_hash,
      role = 'super_admin',
      is_active = TRUE,
      updated_at = CURRENT_TIMESTAMP
    RETURNING id, name, email, role, is_active
    `,
    [name, email, passwordHash]
  );

  logger.info("Super Admin seeded successfully:", rows[0]);
  await closePool();
}

main().catch(async (err) => {
  logger.error("Failed to seed admin account", err.message);
  await closePool().catch(() => {});
  process.exit(1);
});
