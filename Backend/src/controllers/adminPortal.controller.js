import adminPortalService from "../services/adminPortal.service.js";
import notificationService from "../services/notification.service.js";
import hukamnamaScheduler from "../services/hukamnamaScheduler.service.js";
import analyticsService from "../services/analytics.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const getLiveUsersCount = async (req, res, next) => {
  try {
    const summary = await analyticsService.getLiveUsersSummary();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live users count fetched",
      data: {
        liveUsers: summary.liveUsers,
        liveUsersNow: summary.liveUsers,
        activeDevices: summary.activeDevices,
        totalRegisteredDevices: summary.totalRegisteredDevices,
        ttlSeconds: summary.ttlSeconds,
        lastUpdated: summary.lastUpdated,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Dashboard
export const getDashboardOverview = async (req, res, next) => {
  try {
    const data = await adminPortalService.getDashboardOverview({
      days: req.query.days,
      requesterRole: req.admin?.role,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Dashboard overview fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

// Payments
export const listPayments = async (req, res, next) => {
  try {
    const data = await adminPortalService.listPayments(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Payments fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentById = async (req, res, next) => {
  try {
    const payment = await adminPortalService.getPaymentById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Payment detail fetched",
      data: { payment },
    });
  } catch (error) {
    next(error);
  }
};

export const reconcilePayment = async (req, res, next) => {
  try {
    const payment = await adminPortalService.reconcilePayment(req.params.id, {
      adminNotes: req.body?.adminNotes,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Payment reconciled successfully",
      data: { payment },
    });
  } catch (error) {
    next(error);
  }
};

export const refundPayment = async (req, res, next) => {
  try {
    const result = await adminPortalService.refundPayment(req.params.id, {
      amountPaise: req.body?.amountPaise,
      reason: req.body?.reason,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Refund processed via Razorpay",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const exportPaymentsCsv = async (req, res, next) => {
  try {
    const csv = await adminPortalService.exportPaymentsCsv(req.query);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="shabadsetu-seva-payments-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

// Seva Distributions
export const getDistributionsSummary = async (req, res, next) => {
  try {
    const data = await adminPortalService.getDistributionsSummary();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Seva distribution ledger fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const createDistribution = async (req, res, next) => {
  try {
    const record = await adminPortalService.createDistribution({
      ...req.body,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "Seva distribution entry recorded",
      data: { distribution: record },
    });
  } catch (error) {
    next(error);
  }
};

export const verifyDistribution = async (req, res, next) => {
  try {
    const record = await adminPortalService.verifyDistribution(req.params.id, {
      verificationStatus: req.body?.verificationStatus,
      transferReference: req.body?.transferReference,
      notes: req.body?.notes,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Distribution verification updated",
      data: { distribution: record },
    });
  } catch (error) {
    next(error);
  }
};

// Notifications (Admin)
export const listAdminNotifications = async (req, res, next) => {
  try {
    await notificationService.processScheduledNotifications().catch(() => null);
    const [items, context] = await Promise.all([
      notificationService.listAdminNotifications({
        status: req.query.status,
        type: req.query.type,
        limit: req.query.limit,
      }),
      notificationService.getAdminNotificationContext(),
    ]);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Notifications fetched",
      data: { items, ...context },
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminNotification = async (req, res, next) => {
  try {
    const actionParams = {
      ...(req.body?.actionParams && typeof req.body.actionParams === "object"
        ? req.body.actionParams
        : {}),
      ...(req.body?.deliveryMethod
        ? { deliveryMethod: req.body.deliveryMethod }
        : {}),
    };

    const outcome = await notificationService.createAndDispatch({
      title: req.body?.title,
      body: req.body?.body,
      imageUrl: req.body?.imageUrl,
      notificationType: req.body?.notificationType || req.body?.type || "announcement",
      targetAudience: req.body?.targetAudience || "all",
      targetFilter: req.body?.targetFilter || {},
      actionRoute: req.body?.actionRoute || "Notifications",
      actionParams,
      scheduledFor: req.body?.scheduledFor || null,
      expiresAt: req.body?.expiresAt ?? null,
      isTest: Boolean(req.body?.isTest),
      testFcmToken: req.body?.testFcmToken || null,
      createdBy: req.admin.id,
    });

    const notification = outcome?.notification || null;
    return sendSuccess(res, {
      statusCode: 201,
      message:
        notification?.status === "scheduled"
          ? "Notification scheduled"
          : req.body?.isTest
          ? "Test notification dispatched"
          : "Notification sent",
      data: {
        notification,
        fcm: outcome?.fcm || null,
        inAppDelivered: outcome?.inAppDelivered || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const cancelAdminNotification = async (req, res, next) => {
  try {
    const notification = await notificationService.cancelNotification(
      req.params.id,
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "Scheduled notification cancelled",
      data: { notification },
    });
  } catch (error) {
    next(error);
  }
};

export const cancelBulkNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.cancelBulkNotifications(
      req.body?.ids,
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `${result.cancelledCount} scheduled notification(s) cancelled`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminNotification = async (req, res, next) => {
  try {
    const deleted = await notificationService.deleteNotification(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Notification deleted",
      data: { notification: deleted },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteBulkNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.deleteBulkNotifications(
      req.body?.ids,
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `${result.deletedCount} notification(s) deleted`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const listDevices = async (req, res, next) => {
  try {
    const data = await adminPortalService.listDevices(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Registered mobile devices fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const clearDeviceFcmToken = async (req, res, next) => {
  try {
    const data = await adminPortalService.clearDeviceFcmToken(
      req.params.deviceId,
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "Device FCM token cleared",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const triggerDailyHukamnamaCheck = async (req, res, next) => {
  try {
    const result = await hukamnamaScheduler.runDailyHukamnamaCheck({
      forceWindow: Boolean(req.body?.forceWindow),
      triggeredByAdminId: req.admin.id,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `Hukamnama check status: ${result.status}`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// App Content
export const listContent = async (req, res, next) => {
  try {
    const [items, runtime] = await Promise.all([
      adminPortalService.listContent({
        contentType: req.query.contentType,
        status: req.query.status,
      }),
      adminPortalService.getContentRuntimeSettings(),
    ]);
    return sendSuccess(res, {
      statusCode: 200,
      message: "App content fetched",
      data: { items, ...runtime },
    });
  } catch (error) {
    next(error);
  }
};

export const createContent = async (req, res, next) => {
  try {
    const item = await adminPortalService.createContent(req.body || {}, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "App content created",
      data: { item },
    });
  } catch (error) {
    next(error);
  }
};

export const updateContent = async (req, res, next) => {
  try {
    const item = await adminPortalService.updateContent(
      req.params.id,
      req.body || {},
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "App content updated",
      data: { item },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteContent = async (req, res, next) => {
  try {
    const result = await adminPortalService.deleteContent(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "App content deleted",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// Users
export const listUsers = async (req, res, next) => {
  try {
    const users = await adminPortalService.listUsers(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Users fetched",
      data: { users },
    });
  } catch (error) {
    next(error);
  }
};

export const getUserDetail = async (req, res, next) => {
  try {
    const detail = await adminPortalService.getUserDetail(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "User details fetched",
      data: detail,
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserStatus = async (req, res, next) => {
  try {
    const user = await adminPortalService.updateUserStatus(req.params.id, {
      isSuspended: req.body?.isSuspended,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: user.is_suspended ? "User suspended" : "User reactivated",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// Support & Feedback
export const listSupportTickets = async (req, res, next) => {
  try {
    const result = await adminPortalService.listSupportTickets(req.query);
    const tickets = Array.isArray(result) ? result : result.tickets || [];
    return sendSuccess(res, {
      statusCode: 200,
      message: "Support tickets fetched",
      data: { tickets, total: result.total ?? tickets.length },
    });
  } catch (error) {
    next(error);
  }
};

export const bulkUpdateSupportTickets = async (req, res, next) => {
  try {
    const result = await adminPortalService.bulkUpdateSupportTickets({
      ticketIds: req.body?.ids,
      status: req.body?.status,
      internalNotes: req.body?.internalNotes,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `${result.updatedCount} ticket(s) updated`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSupportTicket = async (req, res, next) => {
  try {
    const ticket = await adminPortalService.updateSupportTicket(req.params.id, {
      status: req.body?.status,
      adminResponse: req.body?.adminResponse,
      internalNotes: req.body?.internalNotes,
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Support ticket updated",
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};

// Settings, Health, Reports & Admin Accounts
export const getSettingsAndReports = async (req, res, next) => {
  try {
    const data = await adminPortalService.getSettingsAndReports({
      requesterRole: req.admin.role,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Settings and reports fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getReportsOverview = async (req, res, next) => {
  try {
    const data = await adminPortalService.getReportsOverview({
      requesterRole: req.admin.role,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Operational reports fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAppSetting = async (req, res, next) => {
  try {
    const setting = await adminPortalService.updateSetting(
      req.params.key,
      req.body?.value,
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "Configuration updated",
      data: { setting },
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminAccount = async (req, res, next) => {
  try {
    const account = await adminPortalService.createAdminAccount({
      ...req.body,
      actor: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "Admin account created",
      data: { account },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminAccount = async (req, res, next) => {
  try {
    const account = await adminPortalService.updateAdminAccount(req.params.id, {
      ...req.body,
      actor: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Admin account updated",
      data: { account },
    });
  } catch (error) {
    next(error);
  }
};

export const getAccessControlOverview = async (req, res, next) => {
  try {
    const data = await adminPortalService.getAccessControlOverview();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Access control overview fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const listAuditLogs = async (req, res, next) => {
  try {
    const auditLogs = await adminPortalService.listAuditLogs(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Audit logs fetched",
      data: { auditLogs },
    });
  } catch (error) {
    next(error);
  }
};

export const exportAuditLogsCsv = async (req, res, next) => {
  try {
    const csv = await adminPortalService.exportAuditLogsCsv(req.query);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="shabadsetu-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

export const initiateAdminPasswordReset = async (req, res, next) => {
  try {
    const result = await adminPortalService.initiateAdminPasswordReset(
      req.params.id,
      {
        actor: req.admin,
        ipAddress: req.ip,
      }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "One-time password reset token generated",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const revokeAdminSessions = async (req, res, next) => {
  try {
    const result = await adminPortalService.revokeAdminSessions(req.params.id, {
      actor: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Administrator sessions revoked",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminAccount = async (req, res, next) => {
  try {
    const result = await adminPortalService.deleteAdminAccount(req.params.id, {
      actor: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Administrator account deleted",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
