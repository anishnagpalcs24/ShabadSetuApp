import analyticsService from "../services/analytics.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const trackMobileActivity = async (req, res, next) => {
  try {
    const event = await analyticsService.trackActivity({
      userId: req.user?.id || null,
      deviceId: req.body?.deviceId,
      eventType: req.body?.eventType || "app_open",
      featureName: req.body?.featureName || null,
      sessionId: req.body?.sessionId || null,
      platform: req.body?.platform || "android",
      appVersion: req.body?.appVersion || null,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: "Activity recorded",
      data: { event },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAnalytics = async (req, res, next) => {
  try {
    const analytics = await analyticsService.getDetailedAnalytics({
      range: req.query.range || "last_30_days",
      startDate: req.query.startDate || "",
      endDate: req.query.endDate || "",
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: "User analytics fetched",
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
};
