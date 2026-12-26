import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  bootstrapSuperAdmin,
  getAdminAuthStatus,
  getCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  resetAdminPassword,
  updateMyTestDeviceToken,
} from "../controllers/adminAuth.controller.js";
import {
  bulkUpdateSupportTickets,
  cancelAdminNotification,
  cancelBulkNotifications,
  clearDeviceFcmToken,
  createAdminAccount,
  createAdminNotification,
  createContent,
  createDistribution,
  deleteAdminAccount,
  deleteContent,
  exportAuditLogsCsv,
  exportPaymentsCsv,
  getAccessControlOverview,
  getDashboardOverview,
  getLiveUsersCount,
  getPaymentById,
  getDistributionsSummary,
  getReportsOverview,
  getSettingsAndReports,
  getUserDetail,
  initiateAdminPasswordReset,
  listAdminNotifications,
  listAuditLogs,
  listContent,
  listDevices,
  listPayments,
  listSupportTickets,
  listUsers,
  reconcilePayment,
  refundPayment,
  revokeAdminSessions,
  triggerDailyHukamnamaCheck,
  updateAdminAccount,
  updateAppSetting,
  updateContent,
  updateSupportTicket,
  updateUserStatus,
  verifyDistribution,
} from "../controllers/adminPortal.controller.js";
import {
  createAdminStream,
  deleteAdminStream,
  endAdminStream,
  listAdminStreams,
  syncAdminStreams,
  updateAdminStream,
  uploadStreamThumbnail,
} from "../controllers/liveStream.controller.js";
import {
  requireAdmin,
  requireModule,
  requireRole,
} from "../middleware/adminAuth.js";
import { adminHasModuleAccess } from "../constants/adminModules.js";
import { getAdminAnalytics } from "../controllers/analytics.controller.js";
import {
  createAdPlacement,
  deleteAdPlacement,
  exportAdsReportsCsv,
  getAdControls,
  getAdMobSettings,
  getAdsCompliance,
  getAdsOverview,
  getAdsReports,
  listAdPlacements,
  testAdMobConnection,
  triggerAdMobSync,
  updateAdControls,
  updateAdMobSettings,
  updateAdPlacement,
  verifyAdsCompliance,
} from "../controllers/adsManagement.controller.js";
import AppError from "../utils/app-error.js";

const router = Router();

const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many admin authentication attempts. Please try again later.",
  },
});

const requireAnyModule = (...moduleKeys) => (req, res, next) => {
  if (!req.admin) {
    return next(new AppError("Administrator authentication required.", 401));
  }
  if (moduleKeys.some((k) => adminHasModuleAccess(req.admin, k))) {
    return next();
  }
  return next(
    new AppError("Access denied: insufficient module permissions.", 403)
  );
};

// Public / initial auth endpoints
router.get("/auth/status", getAdminAuthStatus);
router.post("/auth/bootstrap", adminAuthLimiter, bootstrapSuperAdmin);
router.post("/auth/login", adminAuthLimiter, loginAdmin);
router.post("/auth/reset-password", adminAuthLimiter, resetAdminPassword);

// Protected admin session routes
router.use(requireAdmin);

router.post("/auth/logout", logoutAdmin);
router.get("/auth/me", getCurrentAdmin);
router.patch("/auth/me/test-device", updateMyTestDeviceToken);
router.get("/live-users", getLiveUsersCount);

// Dashboard overview & analytics
router.get("/dashboard", requireModule("dashboard"), getDashboardOverview);
router.get("/analytics", requireModule("analytics"), getAdminAnalytics);

// Seva & Razorpay payments
router.get("/payments", requireModule("payments"), listPayments);
router.get("/payments/export", requireModule("payments"), exportPaymentsCsv);
router.get("/payments/:id", requireModule("payments"), getPaymentById);
router.post(
  "/payments/:id/reconcile",
  requireModule("payments"),
  reconcilePayment
);
router.post(
  "/payments/:id/refund",
  requireModule("payments"),
  requireRole("super_admin"),
  refundPayment
);

// Seva distribution ledger
router.get(
  "/distributions",
  requireModule("distributions"),
  getDistributionsSummary
);
router.post(
  "/distributions",
  requireModule("distributions"),
  createDistribution
);
router.patch(
  "/distributions/:id/verify",
  requireModule("distributions"),
  requireRole("super_admin"),
  verifyDistribution
);

// Ads Management (Google AdMob & Remote Mobile Config)
router.get("/ads/overview", requireModule("ads_management"), getAdsOverview);
router.post("/ads/sync", requireModule("ads_management"), triggerAdMobSync);
router.get("/ads/placements", requireModule("ads_management"), listAdPlacements);
router.post("/ads/placements", requireModule("ads_management"), createAdPlacement);
router.patch(
  "/ads/placements/:id",
  requireModule("ads_management"),
  updateAdPlacement
);
router.delete(
  "/ads/placements/:id",
  requireModule("ads_management"),
  deleteAdPlacement
);
router.get("/ads/controls", requireModule("ads_management"), getAdControls);
router.put("/ads/controls", requireModule("ads_management"), updateAdControls);
router.get("/ads/reports", requireModule("ads_management"), getAdsReports);
router.get(
  "/ads/reports/export",
  requireModule("ads_management"),
  exportAdsReportsCsv
);
router.get("/ads/settings", requireModule("ads_management"), getAdMobSettings);
router.put("/ads/settings", requireModule("ads_management"), updateAdMobSettings);
router.post(
  "/ads/settings/test-connection",
  requireModule("ads_management"),
  testAdMobConnection
);
router.get("/ads/compliance", requireModule("ads_management"), getAdsCompliance);
router.post(
  "/ads/compliance/verify-app-ads",
  requireModule("ads_management"),
  verifyAdsCompliance
);

// Live Stream Management
router.get("/live-streams", requireModule("live_streams"), listAdminStreams);
router.post("/live-streams", requireModule("live_streams"), createAdminStream);
router.post("/live-streams/sync", requireModule("live_streams"), syncAdminStreams);
router.post(
  "/live-streams/thumbnail",
  requireModule("live_streams"),
  uploadStreamThumbnail
);
router.patch(
  "/live-streams/:id",
  requireModule("live_streams"),
  updateAdminStream
);
router.post(
  "/live-streams/:id/end",
  requireModule("live_streams"),
  endAdminStream
);
router.delete(
  "/live-streams/:id",
  requireModule("live_streams"),
  deleteAdminStream
);

// Notifications & Daily Hukamnama automation
router.get(
  "/notifications",
  requireModule("notifications"),
  listAdminNotifications
);
router.post(
  "/notifications",
  requireModule("notifications"),
  createAdminNotification
);
router.post(
  "/notifications/:id/cancel",
  requireModule("notifications"),
  cancelAdminNotification
);
router.post(
  "/notifications/cancel-bulk",
  requireModule("notifications"),
  cancelBulkNotifications
);
router.get(
  "/devices",
  requireAnyModule("notifications", "users"),
  listDevices
);
router.post(
  "/devices/:deviceId/clear-token",
  requireModule("notifications"),
  clearDeviceFcmToken
);
router.post(
  "/notifications/hukamnama/check",
  requireModule("notifications"),
  triggerDailyHukamnamaCheck
);

// App Content Management
router.get("/content", requireModule("content"), listContent);
router.post("/content", requireModule("content"), createContent);
router.patch("/content/:id", requireModule("content"), updateContent);
router.delete("/content/:id", requireModule("content"), deleteContent);

// Users
router.get("/users", requireModule("users"), listUsers);
router.get("/users/:id", requireModule("users"), getUserDetail);
router.patch("/users/:id/status", requireModule("users"), updateUserStatus);

// Feedback & Support Tickets
router.get("/feedback", requireModule("feedback"), listSupportTickets);
router.post("/feedback/bulk", requireModule("feedback"), bulkUpdateSupportTickets);
router.patch("/feedback/:id", requireModule("feedback"), updateSupportTicket);

// Settings & Reports (audit logs and accounts restricted to super_admin in service)
router.get("/reports", requireModule("reports"), getReportsOverview);
router.get(
  "/settings",
  requireAnyModule("reports", "settings"),
  getSettingsAndReports
);
router.put(
  "/settings/:key",
  (req, res, next) => {
    const key = req.params.key;
    if (key === "live_kirtan") {
      return requireAnyModule("live_streams", "content", "settings")(
        req,
        res,
        next
      );
    }
    if (key === "hukamnama_scheduler") {
      return requireAnyModule("notifications", "settings")(req, res, next);
    }
    if (key === "maintenance_banner") {
      return requireAnyModule("content", "settings")(req, res, next);
    }
    return requireModule("settings")(req, res, next);
  },
  updateAppSetting
);

// Super Admin Access Control, Admin Accounts & Audit Logs
router.get(
  "/access-control",
  requireRole("super_admin"),
  getAccessControlOverview
);
router.get("/audit-logs", requireRole("super_admin"), listAuditLogs);
router.get("/audit-logs/export", requireRole("super_admin"), exportAuditLogsCsv);
router.post("/accounts", requireRole("super_admin"), createAdminAccount);
router.patch("/accounts/:id", requireRole("super_admin"), updateAdminAccount);
router.post(
  "/accounts/:id/reset-password",
  requireRole("super_admin"),
  initiateAdminPasswordReset
);
router.post(
  "/accounts/:id/revoke-sessions",
  requireRole("super_admin"),
  revokeAdminSessions
);
router.delete("/accounts/:id", requireRole("super_admin"), deleteAdminAccount);

export default router;
