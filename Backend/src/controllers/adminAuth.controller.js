import crypto from "node:crypto";
import adminAuthService, {
  ADMIN_CSRF_COOKIE,
  ADMIN_SESSION_COOKIE,
  getAdminCookieOptions,
} from "../services/adminAuth.service.js";
import { sendSuccess } from "../utils/api-response.js";

const setSessionCookies = (req, res, { token, csrfToken, maxAgeMs }) => {
  res.cookie(
    ADMIN_SESSION_COOKIE,
    token,
    getAdminCookieOptions({ httpOnly: true, maxAgeMs, req })
  );
  res.cookie(
    ADMIN_CSRF_COOKIE,
    csrfToken,
    getAdminCookieOptions({ httpOnly: false, maxAgeMs, req })
  );
};

const clearSessionCookies = (req, res) => {
  const clearHttpOnly = getAdminCookieOptions({ httpOnly: true, maxAgeMs: 0, req });
  const clearCsrf = getAdminCookieOptions({ httpOnly: false, maxAgeMs: 0, req });
  delete clearHttpOnly.maxAge;
  delete clearCsrf.maxAge;
  res.clearCookie(ADMIN_SESSION_COOKIE, clearHttpOnly);
  res.clearCookie(ADMIN_CSRF_COOKIE, clearCsrf);
};

export const getAdminAuthStatus = async (req, res, next) => {
  try {
    const hasAdmin = await adminAuthService.hasAnyAdmin();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin auth status fetched",
      data: { hasAdmin },
    });
  } catch (error) {
    next(error);
  }
};

export const bootstrapSuperAdmin = async (req, res, next) => {
  try {
    const result = await adminAuthService.bootstrapSuperAdmin({
      username: req.body?.username,
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      confirmPassword: req.body?.confirmPassword,
      bootstrapSecret:
        req.body?.bootstrapSecret || req.get("x-admin-bootstrap-secret"),
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    setSessionCookies(req, res, result);

    return sendSuccess(res, {
      statusCode: 201,
      message: "Super Admin account initialized successfully",
      data: {
        admin: result.admin,
        expiresAt: result.expiresAt,
        csrfToken: result.csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const loginAdmin = async (req, res, next) => {
  try {
    const result = await adminAuthService.login({
      identifier: req.body?.identifier || req.body?.username || req.body?.email,
      email: req.body?.email,
      password: req.body?.password,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    setSessionCookies(req, res, result);

    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin login successful",
      data: {
        admin: result.admin,
        expiresAt: result.expiresAt,
        csrfToken: result.csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAdmin = async (req, res, next) => {
  try {
    await adminAuthService.logout({
      token: req.adminToken,
      admin: req.admin,
      ipAddress: req.ip,
    });
    clearSessionCookies(req, res);

    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin session ended",
    });
  } catch (error) {
    next(error);
  }
};

export const resetAdminPassword = async (req, res, next) => {
  try {
    const result = await adminAuthService.resetPasswordWithToken({
      token: req.body?.token,
      password: req.body?.password,
      confirmPassword: req.body?.confirmPassword,
      ipAddress: req.ip,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: "Administrator password updated successfully. Please sign in.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentAdmin = async (req, res, next) => {
  try {
    const profile = await adminAuthService.getMe(req.admin.id);
    let csrfToken = String(req.cookies?.[ADMIN_CSRF_COOKIE] || "").trim();
    if (!csrfToken) {
      csrfToken = crypto.randomBytes(32).toString("hex");
      res.cookie(
        ADMIN_CSRF_COOKIE,
        csrfToken,
        getAdminCookieOptions({
          httpOnly: false,
          maxAgeMs: 24 * 60 * 60 * 1000,
          req,
        })
      );
    }
    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin profile fetched",
      data: {
        admin: profile,
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyTestDeviceToken = async (req, res, next) => {
  try {
    const updated = await adminAuthService.updateOwnTestFcmToken({
      adminId: req.admin.id,
      testFcmToken: req.body?.testFcmToken,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Test FCM device token updated",
      data: { admin: updated },
    });
  } catch (error) {
    next(error);
  }
};
