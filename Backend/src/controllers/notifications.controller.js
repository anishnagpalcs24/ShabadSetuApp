import notificationService from "../services/notification.service.js";
import hukamnamaScheduler from "../services/hukamnamaScheduler.service.js";
import adminPortalService from "../services/adminPortal.service.js";
import { sendSuccess } from "../utils/api-response.js";

const readDeviceToken = (req) =>
  req.get("x-device-token") || req.body?.deviceToken || req.query?.deviceToken || null;

export const registerMobileDevice = async (req, res, next) => {
  try {
    const { device, deviceToken } = await notificationService.registerDevice({
      deviceId: req.body?.deviceId,
      deviceToken: readDeviceToken(req),
      userId: req.user?.id || null,
      fcmToken: req.body?.fcmToken,
      platform: req.body?.platform || "android",
      appVersion: req.body?.appVersion || null,
      notificationsEnabled: req.body?.notificationsEnabled,
      hukamnamaEnabled: req.body?.hukamnamaEnabled,
      requireRegistered: req.method === "PATCH",
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Device notification registration updated",
      data: { device, ...(deviceToken ? { deviceToken } : {}) },
    });
  } catch (error) {
    next(error);
  }
};

export const getMobileNotifications = async (req, res, next) => {
  try {
    await hukamnamaScheduler.ensureTodayHukamnamaSynced().catch(() => null);
    const data = await notificationService.listForMobileDevice({
      deviceId: req.query.deviceId,
      deviceToken: readDeviceToken(req),
      userId: req.user?.id || null,
      limit: req.query.limit,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Mobile notifications fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const markMobileNotificationRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAsRead({
      notificationId: req.params.id,
      deviceId: req.body?.deviceId || req.query?.deviceId,
      deviceToken: readDeviceToken(req),
      userId: req.user?.id || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Notification marked as read",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const markAllMobileNotificationsRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllAsRead({
      deviceId: req.body?.deviceId || req.query?.deviceId,
      deviceToken: readDeviceToken(req),
      userId: req.user?.id || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "All notifications marked as read",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublishedMobileContent = async (req, res, next) => {
  try {
    const data = await adminPortalService.listPublishedContentForMobile();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Published app content fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const submitMobileFeedback = async (req, res, next) => {
  try {
    const ticket = await adminPortalService.createMobileFeedbackTicket({
      userId: req.user?.id || null,
      deviceId: req.body?.deviceId || null,
      contactEmail: req.body?.contactEmail || null,
      category: req.body?.category || "feedback",
      subject: req.body?.subject,
      message: req.body?.message,
      appVersion: req.body?.appVersion || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "Thank you. Your feedback has been submitted.",
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};
