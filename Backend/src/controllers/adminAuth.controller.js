import adminAuthService from "../services/adminAuth.service.js";
import { sendSuccess } from "../utils/api-response.js";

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
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      bootstrapSecret: req.body?.bootstrapSecret || req.get("x-admin-bootstrap-secret"),
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: "Super Admin account initialized successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const loginAdmin = async (req, res, next) => {
  try {
    const result = await adminAuthService.login({
      email: req.body?.email,
      password: req.body?.password,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin login successful",
      data: result,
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

    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin session ended",
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentAdmin = async (req, res, next) => {
  try {
    const profile = await adminAuthService.getMe(req.admin.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin profile fetched",
      data: { admin: profile },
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
