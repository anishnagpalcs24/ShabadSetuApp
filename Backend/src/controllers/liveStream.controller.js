import liveStreamService from "../services/liveStream.service.js";
import liveStreamSessionService from "../services/liveStreamSession.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const listAdminStreams = async (req, res, next) => {
  try {
    const syncResult = await liveStreamService
      .reconcileAllStreams({
        force: req.query.sync === "true",
        minIntervalMs: 15000,
      })
      .catch(() => null);
    const data = await liveStreamService.listStreams({
      status: req.query.status,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live streams fetched",
      data: {
        ...data,
        youtubeSync: syncResult?.youtubeSync || null,
        nativeSync: syncResult?.nativeSync || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminStreamById = async (req, res, next) => {
  try {
    const data = await liveStreamService.getStreamByIdForAdmin(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live stream fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const syncAdminStreams = async (req, res, next) => {
  try {
    const syncResult = await liveStreamService.reconcileAllStreams({
      force: true,
    });
    const data = await liveStreamService.listStreams({
      status: req.query.status,
    });
    const ytEnded = Number(syncResult?.youtubeSync?.endedCount || 0);
    const nativeUpdated = Number(syncResult?.nativeSync?.updatedCount || 0);
    return sendSuccess(res, {
      statusCode: 200,
      message:
        ytEnded > 0 || nativeUpdated > 0
          ? `Synced streams (${ytEnded} YouTube ended, ${nativeUpdated} native updated)`
          : "Live stream status synced",
      data: {
        ...data,
        youtubeSync: syncResult?.youtubeSync || null,
        nativeSync: syncResult?.nativeSync || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const issueAdminStreamSession = async (req, res, next) => {
  try {
    const data = await liveStreamSessionService.issuePublishingSession(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
      requestedSourceType: req.body?.sourceType || req.body?.source_type || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "Publishing session created. Copy or use credentials before closing.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const stopAdminStreamSession = async (req, res, next) => {
  try {
    const stream = await liveStreamSessionService.stopPublishingSession(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Publishing session stopped and revoked.",
      data: { stream },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminStreamStatus = async (req, res, next) => {
  try {
    await liveStreamService.reconcileAllStreams({ minIntervalMs: 15000 }).catch(() => null);
    const data = await liveStreamService.getStreamByIdForAdmin(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live stream status fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminStream = async (req, res, next) => {
  try {
    const { stream, notificationDispatch } = await liveStreamService.createStream(
      req.body || {},
      {
        admin: req.admin,
        ipAddress: req.ip,
      }
    );
    return sendSuccess(res, {
      statusCode: 201,
      message: notificationDispatch?.dispatched
        ? "Live stream started and automated notification sent"
        : "Live stream saved",
      data: { stream, notificationDispatch },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminStream = async (req, res, next) => {
  try {
    const { stream, notificationDispatch } = await liveStreamService.updateStream(
      req.params.id,
      req.body || {},
      {
        admin: req.admin,
        ipAddress: req.ip,
      }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: notificationDispatch?.dispatched
        ? "Live stream started and automated notification sent"
        : "Live stream updated",
      data: { stream, notificationDispatch },
    });
  } catch (error) {
    next(error);
  }
};

export const endAdminStream = async (req, res, next) => {
  try {
    const stream = await liveStreamService.endStream(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live stream ended cleanly",
      data: { stream },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminStream = async (req, res, next) => {
  try {
    const result = await liveStreamService.deleteStream(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Live stream removed",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadStreamThumbnail = async (req, res, next) => {
  try {
    const result = liveStreamService.validateUploadedThumbnail({
      fileName: req.body?.fileName,
      mimeType: req.body?.mimeType,
      dataBase64: req.body?.dataBase64,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Thumbnail validated",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicActiveLiveStreams = async (req, res, next) => {
  try {
    await liveStreamService
      .reconcileAllStreams({ minIntervalMs: 25000 })
      .catch(() => null);
    const streams = await liveStreamService.getPublicActiveStreams();
    const activeStream =
      streams.find((s) => s.status === "live") ||
      streams.find((s) => s.status === "reconnecting") ||
      null;
    const upcomingStreams = streams.filter((s) => s.status === "scheduled");
    return sendSuccess(res, {
      statusCode: 200,
      message: "Active live streams fetched",
      data: { streams, activeStream, upcomingStreams },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicStreamPlayback = async (req, res, next) => {
  try {
    const stream = await liveStreamService.getPublicStreamPlayback(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Stream playback info fetched",
      data: { stream },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicStreamStatus = async (req, res, next) => {
  try {
    const status = await liveStreamService.getPublicStreamStatus(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Stream status fetched",
      data: { status },
    });
  } catch (error) {
    next(error);
  }
};

export const handleMediaMtxAuth = async (req, res, next) => {
  try {
    const result = await liveStreamSessionService.verifyMediaMtxAuth(req.body || {});
    if (!result.allowed) {
      return res.status(result.statusCode || 401).json({
        success: false,
        message: "Publishing or read access denied",
        reason: result.reason,
      });
    }
    return res.status(200).json({
      success: true,
      allowed: true,
      reason: result.reason,
    });
  } catch (error) {
    next(error);
  }
};

export const handleMediaMtxEvent = async (req, res, next) => {
  try {
    const providedSecret =
      req.get("x-mediamtx-secret") ||
      (req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice("Bearer ".length).trim()
        : "");
    const result = await liveStreamService.handleMediaMtxEvent(req.body || {}, {
      providedSecret,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "MediaMTX event processed",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
