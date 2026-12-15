import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import db from "../config/db.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

export const hashSessionToken = (rawToken) =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

export const recordAdminAudit = async ({
  adminId = null,
  adminEmail = null,
  adminRole = null,
  action,
  targetType = null,
  targetId = null,
  details = {},
  ipAddress = null,
}) => {
  try {
    await db.query(
      `
      INSERT INTO admin_audit_logs (
        admin_id, admin_email, admin_role, action, resource_type, resource_id, details, ip_address
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
      `,
      [
        adminId,
        adminEmail,
        adminRole,
        action,
        targetType,
        targetId ? String(targetId) : null,
        JSON.stringify(details || {}),
        ipAddress || null,
      ]
    );
  } catch (err) {
    logger.warn("Admin audit log insert failed:", err.message);
  }
};

export const requireAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError("Administrator authentication required.", 401);
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new AppError("Administrator session token is missing.", 401);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.ADMIN_JWT_SECRET);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        throw new AppError("Admin session expired. Please sign in again.", 401);
      }
      throw new AppError("Invalid administrator token.", 401);
    }

    if (decoded.tokenType !== "admin") {
      throw new AppError("Administrator privileges required.", 403);
    }

    const tokenHash = hashSessionToken(token);
    const { rows } = await db.query(
      `
      SELECT s.id AS session_id, s.is_revoked, s.expires_at,
             a.id, a.email, a.name, a.role, a.is_active
      FROM admin_sessions s
      JOIN admin_users a ON a.id = s.admin_id
      WHERE s.token_hash = $1 AND a.id = $2
      LIMIT 1
      `,
      [tokenHash, decoded.sub]
    );

    const record = rows[0];
    if (!record || record.is_revoked || new Date(record.expires_at) <= new Date()) {
      throw new AppError("Admin session is no longer active. Please sign in again.", 401);
    }

    if (!record.is_active) {
      throw new AppError("This administrator account is disabled.", 403);
    }

    req.admin = {
      id: record.id,
      email: record.email,
      name: record.name,
      role: record.role,
      sessionId: record.session_id,
    };
    req.adminToken = token;

    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.admin) {
    return next(new AppError("Administrator authentication required.", 401));
  }
  if (!allowedRoles.includes(req.admin.role)) {
    return next(
      new AppError("You do not have permission to perform this action.", 403)
    );
  }
  return next();
};

export default {
  requireAdmin,
  requireRole,
  recordAdminAudit,
  hashSessionToken,
};
