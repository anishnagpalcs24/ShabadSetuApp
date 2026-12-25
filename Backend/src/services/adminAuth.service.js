import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import env from "../config/env.js";
import db from "../config/db.js";
import AppError from "../utils/app-error.js";
import {
  ADMIN_CSRF_COOKIE,
  ADMIN_SESSION_COOKIE,
  hashSessionToken,
  recordAdminAudit,
} from "../middleware/adminAuth.js";
import {
  ALL_MODULE_KEYS,
  normalizeAllowedModules,
} from "../constants/adminModules.js";

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,39}$/;

const timingSafeStringEqual = (provided, expected) => {
  const a = Buffer.from(String(provided || ""), "utf8");
  const b = Buffer.from(String(expected || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
};

export const normalizeUsername = (raw) =>
  String(raw || "")
    .toLowerCase()
    .trim();

export const validateStrongPassword = (password) => {
  const raw = String(password || "");
  return raw.length >= 10 && /[A-Za-z]/.test(raw) && /\d/.test(raw);
};

export const getAdminCookieOptions = ({
  httpOnly = true,
  maxAgeMs = 8 * 3600 * 1000,
  req = null,
} = {}) => {
  const forwardedProto = String(req?.get?.("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const isHttps = Boolean(
    req?.secure || forwardedProto === "https" || process.env.VERCEL
  );
  return {
    httpOnly,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    path: "/",
    maxAge: maxAgeMs,
  };
};

const formatSafeAdmin = (row) => {
  if (!row) return null;
  const role = row.role || "admin";
  return {
    id: row.id,
    username: row.username || null,
    name: row.name,
    email: row.email,
    role,
    allowedModules: normalizeAllowedModules(row.allowed_modules, role),
    is_active: Boolean(row.is_active),
    test_fcm_token: row.test_fcm_token || null,
    last_login_at: row.last_login_at || null,
    created_at: row.created_at || null,
  };
};

export const adminAuthService = {
  async hasAnyAdmin() {
    const { rows } = await db.query(
      `SELECT COUNT(*)::int AS count FROM admin_users`
    );
    return (rows[0]?.count || 0) > 0;
  },

  async issueSession({ admin, ipAddress = null, userAgent = null }) {
    const jti = crypto.randomUUID();
    const tokenVersion =
      typeof admin.token_version === "number" ? admin.token_version : 1;
    const token = jwt.sign(
      {
        sub: admin.id,
        email: admin.email,
        username: admin.username || null,
        name: admin.name,
        role: admin.role,
        ver: tokenVersion,
        tokenType: "admin",
        jti,
      },
      env.ADMIN_JWT_SECRET,
      { expiresIn: env.ADMIN_TOKEN_EXPIRES_IN }
    );

    const decoded = jwt.decode(token);
    const expiresAt = new Date(decoded.exp * 1000);
    const tokenHash = hashSessionToken(token);
    const csrfToken = crypto.randomBytes(24).toString("hex");

    await db.query(
      `
      INSERT INTO admin_sessions (admin_id, token_hash, ip_address, user_agent, expires_at)
      VALUES ($1, $2, $3, $4, $5)
      `,
      [admin.id, tokenHash, ipAddress || null, userAgent || null, expiresAt]
    );

    return {
      token,
      csrfToken,
      expiresAt: expiresAt.toISOString(),
      maxAgeMs: Math.max(60_000, expiresAt.getTime() - Date.now()),
    };
  },

  async bootstrapSuperAdmin({
    username,
    name,
    email,
    password,
    confirmPassword,
    bootstrapSecret = "",
    ipAddress = null,
    userAgent = null,
  }) {
    const anyAdmin = await this.hasAnyAdmin();
    if (anyAdmin) {
      throw new AppError(
        "Initial Super Admin already exists. Sign in instead.",
        403
      );
    }

    const isProd = env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
    const configuredSecret = String(env.ADMIN_BOOTSTRAP_SECRET || "").trim();
    if (isProd && !configuredSecret) {
      throw new AppError(
        "Admin bootstrap is disabled in production until ADMIN_BOOTSTRAP_SECRET is configured.",
        403
      );
    }

    if (
      configuredSecret &&
      !timingSafeStringEqual(
        String(bootstrapSecret || "").trim(),
        configuredSecret
      )
    ) {
      await recordAdminAudit({
        action: "admin.bootstrap_rejected",
        targetType: "admin_user",
        details: { reason: "invalid_bootstrap_secret" },
        ipAddress,
      });
      throw new AppError("Invalid bootstrap secret.", 403);
    }

    const cleanEmail = String(email || "").toLowerCase().trim();
    const derivedUsername = cleanEmail.includes("@")
      ? cleanEmail
          .split("@")[0]
          .replace(/[^a-z0-9._-]/g, "")
          .slice(0, 32)
      : "";
    const cleanUsername = normalizeUsername(username || derivedUsername);
    const cleanName = String(name || cleanUsername || "").trim();
    const rawPassword = String(password || "");

    if (!USERNAME_REGEX.test(cleanUsername)) {
      throw new AppError(
        "Username must be 3-40 lowercase letters, numbers, dots, underscores, or hyphens.",
        400
      );
    }
    if (
      !cleanName ||
      !EMAIL_REGEX.test(cleanEmail) ||
      !validateStrongPassword(rawPassword)
    ) {
      throw new AppError(
        "Valid username, email, and strong password (10+ characters with letters and numbers) are required.",
        400
      );
    }
    if (confirmPassword !== undefined && rawPassword !== String(confirmPassword)) {
      throw new AppError("Password and Confirm Password do not match.", 400);
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);
    const { rows } = await db.query(
      `
      INSERT INTO admin_users (
        username, name, email, password_hash, role, allowed_modules, is_active, last_login_at
      )
      SELECT $1, $2, $3, $4, 'super_admin', $5::jsonb, TRUE, CURRENT_TIMESTAMP
      WHERE NOT EXISTS (SELECT 1 FROM admin_users)
      RETURNING id, username, name, email, role, allowed_modules, is_active, token_version, last_login_at, created_at
      `,
      [
        cleanUsername,
        cleanName,
        cleanEmail,
        passwordHash,
        JSON.stringify(ALL_MODULE_KEYS),
      ]
    );

    if (!rows[0]) {
      throw new AppError(
        "Initial Super Admin already exists. Sign in instead.",
        403
      );
    }

    const adminRow = rows[0];
    const safeAdmin = formatSafeAdmin(adminRow);
    const session = await this.issueSession({
      admin: { ...safeAdmin, token_version: adminRow.token_version ?? 1 },
      ipAddress,
      userAgent,
    });

    await recordAdminAudit({
      adminId: safeAdmin.id,
      adminEmail: safeAdmin.email,
      adminRole: safeAdmin.role,
      action: "admin.bootstrap_super_admin",
      targetType: "admin_user",
      targetId: safeAdmin.id,
      details: { username: safeAdmin.username },
      ipAddress,
    });

    return { admin: safeAdmin, ...session };
  },

  async login({ identifier, email, password, ipAddress = null, userAgent = null }) {
    const rawLogin = String(identifier || email || "").toLowerCase().trim();
    const rawPassword = String(password || "");

    if (!rawLogin || !rawPassword) {
      throw new AppError("Username or email and password are required.", 400);
    }

    const { rows } = await db.query(
      `
      SELECT *
      FROM admin_users
      WHERE LOWER(email) = $1 OR LOWER(username) = $1
      LIMIT 1
      `,
      [rawLogin]
    );
    const admin = rows[0];

    if (!admin) {
      await recordAdminAudit({
        adminEmail: rawLogin,
        action: "admin.login_failed",
        targetType: "admin_user",
        details: { reason: "unknown_identifier" },
        ipAddress,
      });
      throw new AppError("Invalid administrator credentials.", 401);
    }

    if (!admin.is_active) {
      throw new AppError(
        "This administrator account is currently deactivated.",
        403
      );
    }

    if (admin.locked_until && new Date(admin.locked_until) > new Date()) {
      const remainingMins = Math.max(
        1,
        Math.ceil((new Date(admin.locked_until).getTime() - Date.now()) / 60000)
      );
      throw new AppError(
        `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMins} minute(s).`,
        423
      );
    }

    const validPassword = await bcrypt.compare(rawPassword, admin.password_hash);
    if (!validPassword) {
      const nextAttempts = Number(admin.failed_login_attempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await db.query(
        `
        UPDATE admin_users
        SET
          failed_login_attempts = $2,
          locked_until = CASE
            WHEN $3::boolean THEN CURRENT_TIMESTAMP + ($4 || ' minutes')::interval
            ELSE NULL
          END,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        `,
        [admin.id, nextAttempts, shouldLock, LOCKOUT_MINUTES]
      );

      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: shouldLock ? "admin.account_locked" : "admin.login_failed",
        targetType: "admin_user",
        targetId: admin.id,
        details: { attempts: nextAttempts, lockedMinutes: shouldLock ? LOCKOUT_MINUTES : 0 },
        ipAddress,
      });

      if (shouldLock) {
        throw new AppError(
          `Too many failed sign-in attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
          423
        );
      }

      throw new AppError("Invalid administrator credentials.", 401);
    }

    await db.query(
      `
      UPDATE admin_users
      SET
        failed_login_attempts = 0,
        locked_until = NULL,
        last_login_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      `,
      [admin.id]
    );

    const safeAdmin = formatSafeAdmin({
      ...admin,
      last_login_at: new Date().toISOString(),
    });

    const session = await this.issueSession({
      admin: {
        ...safeAdmin,
        token_version: typeof admin.token_version === "number" ? admin.token_version : 1,
      },
      ipAddress,
      userAgent,
    });

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "admin.login",
      targetType: "admin_user",
      targetId: admin.id,
      ipAddress,
    });

    return { admin: safeAdmin, ...session };
  },

  async logout({ token, admin, ipAddress = null }) {
    if (token) {
      await db.query(
        `UPDATE admin_sessions SET is_revoked = TRUE WHERE token_hash = $1`,
        [hashSessionToken(token)]
      );
    }
    if (admin) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "admin.logout",
        targetType: "admin_user",
        targetId: admin.id,
        ipAddress,
      });
    }
    return { loggedOut: true };
  },

  async resetPasswordWithToken({
    token,
    password,
    confirmPassword,
    ipAddress = null,
  }) {
    const rawToken = String(token || "").trim();
    const rawPassword = String(password || "");
    if (!rawToken) {
      throw new AppError("Password reset token is required.", 400);
    }
    if (!validateStrongPassword(rawPassword)) {
      throw new AppError(
        "Password must be at least 10 characters and include both letters and numbers.",
        400
      );
    }
    if (rawPassword !== String(confirmPassword || "")) {
      throw new AppError("Password and Confirm Password do not match.", 400);
    }

    const tokenHash = hashSessionToken(rawToken);
    const { rows } = await db.query(
      `
      SELECT id, email, role, is_active
      FROM admin_users
      WHERE password_reset_token_hash = $1
        AND password_reset_expires_at > CURRENT_TIMESTAMP
      LIMIT 1
      `,
      [tokenHash]
    );
    const admin = rows[0];
    if (!admin) {
      throw new AppError("Reset token is invalid or has expired.", 400);
    }
    if (!admin.is_active) {
      throw new AppError("This administrator account is deactivated.", 403);
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);
    await db.query(
      `
      UPDATE admin_users
      SET
        password_hash = $2,
        password_reset_token_hash = NULL,
        password_reset_expires_at = NULL,
        failed_login_attempts = 0,
        locked_until = NULL,
        token_version = COALESCE(token_version, 1) + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      `,
      [admin.id, passwordHash]
    );

    await db.query(
      `UPDATE admin_sessions SET is_revoked = TRUE WHERE admin_id = $1`,
      [admin.id]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "admin.password_reset_completed",
      targetType: "admin_user",
      targetId: admin.id,
      ipAddress,
    });

    return { reset: true, email: admin.email };
  },

  async getMe(adminId) {
    const { rows } = await db.query(
      `
      SELECT id, username, name, email, role, allowed_modules, is_active, test_fcm_token, last_login_at, created_at
      FROM admin_users
      WHERE id = $1
      LIMIT 1
      `,
      [adminId]
    );
    if (!rows[0]) {
      throw new AppError("Administrator account not found.", 404);
    }
    return formatSafeAdmin(rows[0]);
  },

  async updateOwnTestFcmToken({ adminId, testFcmToken }) {
    const { rows } = await db.query(
      `
      UPDATE admin_users
      SET test_fcm_token = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, username, name, email, role, allowed_modules, is_active, test_fcm_token
      `,
      [adminId, testFcmToken ? String(testFcmToken).trim() : null]
    );
    return formatSafeAdmin(rows[0]);
  },
};

export {
  ADMIN_CSRF_COOKIE,
  ADMIN_SESSION_COOKIE,
  USERNAME_REGEX,
  EMAIL_REGEX,
};

export default adminAuthService;
