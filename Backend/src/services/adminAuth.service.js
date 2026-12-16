import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import env from "../config/env.js";
import db from "../config/db.js";
import AppError from "../utils/app-error.js";
import {
  hashSessionToken,
  recordAdminAudit,
} from "../middleware/adminAuth.js";

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const timingSafeStringEqual = (provided, expected) => {
  const a = Buffer.from(String(provided || ""), "utf8");
  const b = Buffer.from(String(expected || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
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
    const token = jwt.sign(
      {
        sub: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        tokenType: "admin",
        jti,
      },
      env.ADMIN_JWT_SECRET,
      { expiresIn: env.ADMIN_TOKEN_EXPIRES_IN }
    );

    const decoded = jwt.decode(token);
    const expiresAt = new Date(decoded.exp * 1000);
    const tokenHash = hashSessionToken(token);

    await db.query(
      `
      INSERT INTO admin_sessions (admin_id, token_hash, ip_address, user_agent, expires_at)
      VALUES ($1, $2, $3, $4, $5)
      `,
      [admin.id, tokenHash, ipAddress || null, userAgent || null, expiresAt]
    );

    return { token, expiresAt: expiresAt.toISOString() };
  },

  async bootstrapSuperAdmin({
    name,
    email,
    password,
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
      !timingSafeStringEqual(String(bootstrapSecret || "").trim(), configuredSecret)
    ) {
      throw new AppError("Invalid bootstrap secret.", 403);
    }

    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").toLowerCase().trim();
    const rawPassword = String(password || "");
    const hasLetter = /[A-Za-z]/.test(rawPassword);
    const hasDigit = /\d/.test(rawPassword);
    if (
      !cleanName ||
      !EMAIL_REGEX.test(cleanEmail) ||
      rawPassword.length < 10 ||
      !hasLetter ||
      !hasDigit
    ) {
      throw new AppError(
        "Name, valid email, and password (10+ characters with letters and numbers) are required.",
        400
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);
    const { rows } = await db.query(
      `
      INSERT INTO admin_users (name, email, password_hash, role, is_active, last_login_at)
      VALUES ($1, $2, $3, 'super_admin', TRUE, CURRENT_TIMESTAMP)
      RETURNING id, name, email, role, is_active, last_login_at, created_at
      `,
      [cleanName, cleanEmail, passwordHash]
    );

    const admin = rows[0];
    const session = await this.issueSession({ admin, ipAddress, userAgent });

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "admin.bootstrap_super_admin",
      targetType: "admin_user",
      targetId: admin.id,
      ipAddress,
    });

    return { admin, ...session };
  },

  async login({ email, password, ipAddress = null, userAgent = null }) {
    const cleanEmail = String(email || "").toLowerCase().trim();
    const rawPassword = String(password || "");

    if (!cleanEmail || !rawPassword) {
      throw new AppError("Email and password are required.", 400);
    }

    const { rows } = await db.query(
      `SELECT * FROM admin_users WHERE email = $1 LIMIT 1`,
      [cleanEmail]
    );
    const admin = rows[0];

    if (!admin) {
      throw new AppError("Invalid administrator credentials.", 401);
    }

    if (!admin.is_active) {
      throw new AppError(
        "This administrator account is currently deactivated.",
        403
      );
    }

    const validPassword = await bcrypt.compare(rawPassword, admin.password_hash);
    if (!validPassword) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "admin.login_failed",
        targetType: "admin_user",
        targetId: admin.id,
        ipAddress,
      });
      throw new AppError("Invalid administrator credentials.", 401);
    }

    await db.query(
      `UPDATE admin_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [admin.id]
    );

    const safeAdmin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      is_active: admin.is_active,
      test_fcm_token: admin.test_fcm_token,
      last_login_at: new Date().toISOString(),
    };

    const session = await this.issueSession({
      admin: safeAdmin,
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

  async getMe(adminId) {
    const { rows } = await db.query(
      `SELECT id, name, email, role, is_active, test_fcm_token, last_login_at, created_at FROM admin_users WHERE id = $1 LIMIT 1`,
      [adminId]
    );
    if (!rows[0]) {
      throw new AppError("Administrator account not found.", 404);
    }
    return rows[0];
  },

  async updateOwnTestFcmToken({ adminId, testFcmToken }) {
    const { rows } = await db.query(
      `
      UPDATE admin_users
      SET test_fcm_token = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, name, email, role, test_fcm_token
      `,
      [adminId, testFcmToken ? String(testFcmToken).trim() : null]
    );
    return rows[0];
  },
};

export default adminAuthService;
