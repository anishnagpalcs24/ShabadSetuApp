import env from "../config/env.js";
import hukamnamaScheduler from "../services/hukamnamaScheduler.service.js";
import notificationService from "../services/notification.service.js";
import liveStreamService from "../services/liveStream.service.js";
import AppError from "../utils/app-error.js";
import { sendSuccess } from "../utils/api-response.js";

function verifyCronAuthorization(req) {
  // Allow Vercel Cron header when running inside Vercel production
  const isVercelCron = req.get("x-vercel-cron") === "1" && Boolean(process.env.VERCEL);
  if (isVercelCron) {
    return;
  }

  const secret = env.CRON_SECRET;
  const authHeader = req.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerSecret = req.get("x-cron-secret") || "";

  if (!secret || (bearer !== secret && headerSecret !== secret)) {
    throw new AppError("Unauthorized cron invocation.", 401);
  }
}

export const runDailyHukamnamaCron = async (req, res, next) => {
  try {
    verifyCronAuthorization(req);

    const [hukamnamaResult, scheduledCount, youtubeSync] = await Promise.all([
      hukamnamaScheduler.runDailyHukamnamaCheck({
        forceWindow: req.query.forceWindow === "true",
      }),
      notificationService.processScheduledNotifications(),
      liveStreamService
        .syncEndedYouTubeStreams({ force: true })
        .catch(() => null),
    ]);

    return sendSuccess(res, {
      statusCode: 200,
      message: "Cron cycle completed",
      data: {
        hukamnama: hukamnamaResult,
        scheduledNotificationsProcessed: scheduledCount,
        youtubeSync,
      },
    });
  } catch (error) {
    next(error);
  }
};
