import adminPortalService from "../services/adminPortal.service.js";
import notificationService from "../services/notification.service.js";
import hukamnamaScheduler from "../services/hukamnamaScheduler.service.js";
import { sendSuccess } from "../utils/api-response.js";

// Dashboard
export const getDashboardOverview = async (req, res, next) => {
  try {
    const data = await adminPortalService.getDashboardOverview({
      days: req.query.days,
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
    const items = await notificationService.listAdminNotifications({
      status: req.query.status,
      type: req.query.type,
      limit: req.query.limit,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Notifications fetched",
      data: { items },
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminNotification = async (req, res, next) => {
  try {
    const outcome = await notificationService.createAndDispatch({
      title: req.body?.title,
      body: req.body?.body,
      imageUrl: req.body?.imageUrl,
      notificationType: req.body?.notificationType || req.body?.type || "announcement",
      targetAudience: req.body?.targetAudience || "all",
      targetFilter: req.body?.targetFilter || {},
      actionRoute: req.body?.actionRoute || "Notifications",
      actionParams: req.body?.actionParams || {},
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
    const items = await adminPortalService.listContent({
      contentType: req.query.contentType,
      status: req.query.status,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "App content fetched",
      data: { items },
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
    const tickets = await adminPortalService.listSupportTickets(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Support tickets fetched",
      data: { tickets },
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
