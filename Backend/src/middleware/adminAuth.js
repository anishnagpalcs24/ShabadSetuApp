import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import db from "../config/db.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";
import {
  adminHasModuleAccess,
  normalizeAllowedModules,
} from "../constants/adminModules.js";

export const ADMIN_SESSION_COOKIE = "shabadsetu_admin_session";
export const ADMIN_CSRF_COOKIE = "shabadsetu_csrf";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const hashSessionToken = (rawToken) =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

const timingSafeEqualText = (a, b) => {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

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
    const bearerToken =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice("Bearer ".length).trim()
        : "";
    const cookieToken = String(req.cookies?.[ADMIN_SESSION_COOKIE] || "").trim();

    const usingCookieAuth = Boolean(!bearerToken && cookieToken);
    const token = bearerToken || cookieToken;

    if (!token) {
      throw new AppError("Administrator authentication required.", 401);
    }

    if (usingCookieAuth && MUTATING_METHODS.has(req.method.toUpperCase())) {
      const csrfCookie = String(req.cookies?.[ADMIN_CSRF_COOKIE] || "").trim();
      const csrfHeader = String(req.get("x-csrf-token") || "").trim();
      if (!csrfCookie || !csrfHeader || !timingSafeEqualText(csrfHeader, csrfCookie)) {
        throw new AppError("Invalid or missing CSRF security token.", 403);
      }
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
             a.id, a.username, a.email, a.name, a.role,
             a.allowed_modules, a.is_active, a.locked_until, a.token_version
      FROM admin_sessions s
      JOIN admin_users a ON a.id = s.admin_id
      WHERE s.token_hash = $1 AND a.id = $2
      LIMIT 1
      `,
      [tokenHash, decoded.sub]
    );

    const record = rows[0];
    if (!record || record.is_revoked || new Date(record.expires_at) <= new Date()) {
      throw new AppError(
        "Admin session is no longer active. Please sign in again.",
        401
      );
    }

    if (
      typeof decoded.ver === "number" &&
      typeof record.token_version === "number" &&
      decoded.ver !== record.token_version
    ) {
      throw new AppError(
        "Admin session has been revoked. Please sign in again.",
        401
      );
    }

    if (!record.is_active) {
      throw new AppError("This administrator account is disabled.", 403);
    }

    if (record.locked_until && new Date(record.locked_until) > new Date()) {
      throw new AppError(
        "This administrator account is temporarily locked due to failed sign-in attempts.",
        403
      );
    }

    const allowedModules = normalizeAllowedModules(
      record.allowed_modules,
      record.role
    );

    req.admin = {
      id: record.id,
      username: record.username || null,
      email: record.email,
      name: record.name,
      role: record.role,
      allowedModules,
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
    void recordAdminAudit({
      adminId: req.admin.id,
      adminEmail: req.admin.email,
      adminRole: req.admin.role,
      action: "admin.access_denied",
      targetType: "route",
      targetId: req.originalUrl,
      details: { requiredRoles: allowedRoles },
      ipAddress: req.ip,
    });
    return next(
      new AppError("You do not have permission to perform this action.", 403)
    );
  }
  return next();
};

export const requireModule = (moduleKey) => (req, res, next) => {
  if (!req.admin) {
    return next(new AppError("Administrator authentication required.", 401));
  }
  if (adminHasModuleAccess(req.admin, moduleKey)) {
    return next();
  }
  void recordAdminAudit({
    adminId: req.admin.id,
    adminEmail: req.admin.email,
    adminRole: req.admin.role,
    action: "admin.module_access_denied",
    targetType: "module",
    targetId: moduleKey,
    details: { path: req.originalUrl },
    ipAddress: req.ip,
  });
  return next(
    new AppError(
      `Access denied: your account does not have permission for the "${moduleKey}" module.`,
      403
    )
  );
};

export default {
  requireAdmin,
  requireRole,
  requireModule,
  recordAdminAudit,
  hashSessionToken,
  ADMIN_SESSION_COOKIE,
  ADMIN_CSRF_COOKIE,
};
