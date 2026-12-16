import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  bootstrapSuperAdmin,
  getAdminAuthStatus,
  getCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  updateMyTestDeviceToken,
} from "../controllers/adminAuth.controller.js";
import {
  cancelAdminNotification,
  createAdminAccount,
  createAdminNotification,
  createContent,
  createDistribution,
  deleteContent,
  exportPaymentsCsv,
  getDashboardOverview,
  getPaymentById,
  getDistributionsSummary,
  getSettingsAndReports,
  getUserDetail,
  listAdminNotifications,
  listContent,
  listPayments,
  listSupportTickets,
  listUsers,
  reconcilePayment,
  refundPayment,
  triggerDailyHukamnamaCheck,
  updateAdminAccount,
  updateAppSetting,
  updateContent,
  updateSupportTicket,
  updateUserStatus,
  verifyDistribution,
} from "../controllers/adminPortal.controller.js";
import { requireAdmin, requireRole } from "../middleware/adminAuth.js";
import { getAdminAnalytics } from "../controllers/analytics.controller.js";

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

// Public / initial auth endpoints
router.get("/auth/status", getAdminAuthStatus);
router.post("/auth/bootstrap", adminAuthLimiter, bootstrapSuperAdmin);
router.post("/auth/login", adminAuthLimiter, loginAdmin);

// Protected admin session routes
router.use(requireAdmin);

router.post("/auth/logout", logoutAdmin);
router.get("/auth/me", getCurrentAdmin);
router.patch("/auth/me/test-device", updateMyTestDeviceToken);

// Dashboard overview & analytics
router.get("/dashboard", getDashboardOverview);
router.get("/analytics", getAdminAnalytics);

// Seva & Razorpay payments
router.get("/payments", listPayments);
router.get("/payments/export", exportPaymentsCsv);
router.get("/payments/:id", getPaymentById);
router.post("/payments/:id/reconcile", reconcilePayment);
router.post("/payments/:id/refund", requireRole("super_admin"), refundPayment);

// Seva distribution ledger
router.get("/distributions", getDistributionsSummary);
router.post("/distributions", createDistribution);
router.patch(
  "/distributions/:id/verify",
  requireRole("super_admin"),
  verifyDistribution
);

// Notifications & Daily Hukamnama automation
router.get("/notifications", listAdminNotifications);
router.post("/notifications", createAdminNotification);
router.post("/notifications/:id/cancel", cancelAdminNotification);
router.post("/notifications/hukamnama/check", triggerDailyHukamnamaCheck);

// App Content Management
router.get("/content", listContent);
router.post("/content", createContent);
router.patch("/content/:id", updateContent);
router.delete("/content/:id", deleteContent);

// Users
router.get("/users", listUsers);
router.get("/users/:id", getUserDetail);
router.patch("/users/:id/status", updateUserStatus);

// Feedback & Support Tickets
router.get("/feedback", listSupportTickets);
router.patch("/feedback/:id", updateSupportTicket);

// Settings, Reports, Service Health & Admin Accounts
router.get("/settings", getSettingsAndReports);
router.put("/settings/:key", requireRole("super_admin", "admin"), updateAppSetting);
router.post("/accounts", requireRole("super_admin"), createAdminAccount);
router.patch("/accounts/:id", requireRole("super_admin"), updateAdminAccount);

export default router;
