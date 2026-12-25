import liveStreamService from "../services/liveStream.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const listAdminStreams = async (req, res, next) => {
  try {
    const syncResult = await liveStreamService
      .syncEndedYouTubeStreams({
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
      data: { ...data, youtubeSync: syncResult },
    });
  } catch (error) {
    next(error);
  }
};

export const syncAdminStreams = async (req, res, next) => {
  try {
    const syncResult = await liveStreamService.syncEndedYouTubeStreams({
      force: true,
    });
    const data = await liveStreamService.listStreams({
      status: req.query.status,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message:
        syncResult.endedCount > 0
          ? `${syncResult.endedCount} ended YouTube stream(s) closed automatically`
          : "YouTube live status synced",
      data: { ...data, youtubeSync: syncResult },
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
      .syncEndedYouTubeStreams({ minIntervalMs: 25000 })
      .catch(() => null);
    const streams = await liveStreamService.getPublicActiveStreams();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Active live streams fetched",
      data: { streams },
    });
  } catch (error) {
    next(error);
  }
};
