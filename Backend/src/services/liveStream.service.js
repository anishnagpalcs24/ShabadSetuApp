import db from "../config/db.js";
import notificationService from "./notification.service.js";
import { recordAdminAudit } from "../middleware/adminAuth.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_STREAM_STATUSES = new Set(["scheduled", "live", "ended"]);
const MAX_THUMBNAIL_BYTES = 1_500_000; // 1.5 MB

let ytSyncPromise = null;
let lastYtSyncAt = 0;

export async function fetchYouTubeBroadcastState(
  videoId,
  {
    fetchImpl = fetch,
    apiKey = process.env.YOUTUBE_API_KEY || "",
    timeoutMs = 5000,
  } = {}
) {
  const cleanId = String(videoId || "").trim();
  if (!YOUTUBE_VIDEO_ID_REGEX.test(cleanId)) {
    return { known: false, ended: false, endedAt: null, reason: "invalid_video_id" };
  }

  // Optional YouTube Data API v3 check when configured
  if (apiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const apiRes = await fetchImpl(
        `https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,snippet&id=${encodeURIComponent(
          cleanId
        )}&key=${encodeURIComponent(apiKey)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (apiRes.ok) {
        const apiJson = await apiRes.json();
        const item = apiJson?.items?.[0];
        if (!item) {
          return {
            known: true,
            ended: true,
            endedAt: null,
            reason: "YouTube broadcast unavailable or removed",
          };
        }
        const liveContent = item?.snippet?.liveBroadcastContent;
        const actualEndTime = item?.liveStreamingDetails?.actualEndTime || null;
        if (actualEndTime || (liveContent === "none" && item?.liveStreamingDetails)) {
          return {
            known: true,
            ended: true,
            endedAt: actualEndTime,
            reason: "YouTube live broadcast ended",
          };
        }
        if (liveContent === "live" || liveContent === "upcoming") {
          return { known: true, ended: false, endedAt: null, reason: liveContent };
        }
      }
    } catch {
      // Fall through to watch-page check below
    }
  }

  // Zero-key YouTube watch page check
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetchImpl(
      `https://www.youtube.com/watch?v=${encodeURIComponent(cleanId)}&hl=en&bpctr=9999999999`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return {
        known: false,
        ended: false,
        endedAt: null,
        reason: `youtube_http_${res.status}`,
      };
    }

    const html = await res.text();
    if (!html || html.includes("consent.youtube.com")) {
      return { known: false, ended: false, endedAt: null, reason: "youtube_consent_gate" };
    }

    const broadcastMatch = /"liveBroadcastDetails"\s*:\s*\{([^}]+)\}/.exec(html);
    if (broadcastMatch) {
      const block = broadcastMatch[1];
      const liveNowMatch = /"isLiveNow"\s*:\s*(true|false)/.exec(block);
      const endTsMatch = /"endTimestamp"\s*:\s*"([^"]+)"/.exec(block);

      if (liveNowMatch?.[1] === "true") {
        return { known: true, ended: false, endedAt: null, reason: "live" };
      }
      if (liveNowMatch?.[1] === "false" && endTsMatch?.[1]) {
        return {
          known: true,
          ended: true,
          endedAt: endTsMatch[1],
          reason: "YouTube broadcast endTimestamp recorded",
        };
      }
    }

    // Never auto-end scheduled/upcoming streams before going live
    if (/"isUpcoming"\s*:\s*true/.test(html)) {
      return { known: true, ended: false, endedAt: null, reason: "upcoming" };
    }

    const playabilityMatch =
      /"playabilityStatus"\s*:\s*\{\s*"status"\s*:\s*"([^"]+)"(?:[^}]*"reason"\s*:\s*"([^"]*)")?/.exec(
        html
      );
    if (playabilityMatch) {
      const pStatus = String(playabilityMatch[1] || "").trim();
      const pReason = String(playabilityMatch[2] || "").trim();
      if (
        pStatus === "LIVE_STREAM_OFFLINE" ||
        /this live event has ended|live stream offline|video is unavailable|video has been removed|private video/i.test(
          pReason
        )
      ) {
        return {
          known: true,
          ended: true,
          endedAt: null,
          reason: pReason || `YouTube status: ${pStatus}`,
        };
      }
    }

    return { known: false, ended: false, endedAt: null, reason: "indeterminate" };
  } catch (err) {
    return {
      known: false,
      ended: false,
      endedAt: null,
      reason: err?.name === "AbortError" ? "youtube_timeout" : err?.message || "fetch_failed",
    };
  }
}

const ALLOWED_IMAGE_SIGNATURES = {
  "image/jpeg": (buf) =>
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  "image/png": (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a,
  "image/webp": (buf) =>
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP",
};

export const parseYouTubeUrl = (rawUrl) => {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { youtubeUrl: null, youtubeVideoId: null };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("Enter a valid YouTube URL (e.g. https://youtube.com/watch?v=...).", 400);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new AppError("Only http/https YouTube URLs are permitted.", 400);
  }

  const host = parsed.hostname.toLowerCase();
  let videoId = null;

  if (host === "youtu.be") {
    videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
  } else if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "m.youtube.com" ||
    host === "www.youtube-nocookie.com"
  ) {
    if (parsed.pathname === "/watch") {
      videoId = parsed.searchParams.get("v");
    } else if (parsed.pathname.startsWith("/live/")) {
      videoId = parsed.pathname.slice("/live/".length).split("/")[0];
    } else if (parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.slice("/embed/".length).split("/")[0];
    } else if (parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.slice("/shorts/".length).split("/")[0];
    } else if (parsed.pathname.startsWith("/v/")) {
      videoId = parsed.pathname.slice("/v/".length).split("/")[0];
    }
  } else {
    throw new AppError("URL must belong to youtube.com or youtu.be.", 400);
  }

  if (!videoId || !YOUTUBE_VIDEO_ID_REGEX.test(videoId)) {
    throw new AppError(
      "Could not extract a valid 11-character YouTube video ID from the URL.",
      400
    );
  }

  return {
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    youtubeVideoId: videoId,
  };
};

export const sanitizeThumbnailUrl = (rawThumb) => {
  const trimmed = String(rawThumb || "").trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:image/")) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
      trimmed
    );
    if (!match) {
      throw new AppError("Uploaded thumbnail must be a valid JPEG, PNG, or WebP image.", 400);
    }
    const mime = match[1].toLowerCase();
    const buf = Buffer.from(match[2], "base64");
    if (buf.length === 0 || buf.length > MAX_THUMBNAIL_BYTES) {
      throw new AppError("Thumbnail image must be 1.5 MB or smaller.", 400);
    }
    if (!ALLOWED_IMAGE_SIGNATURES[mime]?.(buf)) {
      throw new AppError("Thumbnail file content does not match declared image type.", 400);
    }
    return `data:${mime};base64,${buf.toString("base64")}`;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("Thumbnail URL must be a valid https:// URL or uploaded image.", 400);
  }
  if (parsed.protocol !== "https:") {
    throw new AppError("External thumbnail URLs must use https://.", 400);
  }
  return parsed.toString();
};

const validateDirectStreamUrl = (rawUrl) => {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("Audio fallback stream URL must be a valid URL.", 400);
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new AppError("Only http/https stream URLs are allowed.", 400);
  }
  return parsed.toString();
};

const resolveStreamHttpsImage = (streamRow) => {
  const rawThumb = String(streamRow?.thumbnail_url || "").trim();
  if (rawThumb.startsWith("https://")) {
    try {
      return new URL(rawThumb).toString();
    } catch {
      // Fall back to YouTube thumbnail below
    }
  }
  if (streamRow?.youtube_video_id) {
    return `https://img.youtube.com/vi/${streamRow.youtube_video_id}/hqdefault.jpg`;
  }
  return null;
};

const formatIstTimeLabel = (isoValue) => {
  const date = isoValue ? new Date(isoValue) : new Date();
  if (Number.isNaN(date.getTime())) return "Now";
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(date) + " IST"
    );
  } catch {
    return date.toISOString();
  }
};

async function notifyLiveStreamStarted(streamRow, { admin } = {}) {
  try {
    const startedIso = streamRow.started_at
      ? new Date(streamRow.started_at).toISOString()
      : new Date().toISOString();
    const httpsImageUrl = resolveStreamHttpsImage(streamRow);
    const streamLink = streamRow.youtube_url || streamRow.stream_url || "";
    const rawDesc = String(streamRow.description || "").trim();
    const shortDesc =
      rawDesc.length > 160 ? `${rawDesc.slice(0, 157)}...` : rawDesc;

    const detailParts = [];
    if (shortDesc) detailParts.push(shortDesc);
    detailParts.push(`Started: ${formatIstTimeLabel(startedIso)}`);
    if (streamLink) detailParts.push(`Watch Live: ${streamLink}`);

    const result = await notificationService.createAndDispatch({
      title: `🔴 Live Now: ${streamRow.title}`,
      body: detailParts.join("\n"),
      imageUrl: httpsImageUrl,
      type: "live_stream",
      targetAudience: "all",
      actionRoute: "Home",
      actionParams: {
        streamId: streamRow.id,
        title: streamRow.title,
        description: rawDesc || null,
        youtubeUrl: streamRow.youtube_url || null,
        youtubeVideoId: streamRow.youtube_video_id || null,
        streamUrl: streamRow.stream_url || null,
        thumbnailUrl: httpsImageUrl,
        status: streamRow.status,
        startedAt: startedIso,
        scheduledStartAt: streamRow.scheduled_start_at || null,
        isFeatured: Boolean(streamRow.is_featured),
      },
      dedupeKey: `live_stream_started:${streamRow.id}:${startedIso}`,
      createdBy: admin?.id || null,
    });

    return {
      dispatched: !result.duplicate,
      duplicate: Boolean(result.duplicate),
      notificationId: result.notification?.id || null,
      totalTargeted: Number(result.notification?.total_targeted ?? 0),
      fcmSuccessCount: Number(result.fcm?.successCount ?? 0),
      fcmFailureCount: Number(result.fcm?.failureCount ?? 0),
      inAppCount: Number(result.inAppDelivered ?? 0),
      fcmConfigured: Boolean(result.fcm?.configured),
    };
  } catch (err) {
    logger.warn(
      `Automated live stream start notification failed for stream ${streamRow?.id}: ${err.message}`
    );
    return {
      dispatched: false,
      error: err.message || "Failed to dispatch live stream notification.",
    };
  }
}

async function expireLiveStreamNotifications(streamId) {
  if (!streamId) return;
  try {
    await db.query(
      `
      UPDATE notifications
      SET expires_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE type = 'live_stream'
        AND action_params->>'streamId' = $1
        AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
      `,
      [String(streamId)]
    );
  } catch (err) {
    logger.warn(
      `Could not expire live stream notifications for ${streamId}: ${err.message}`
    );
  }
}

export const liveStreamService = {
  validateUploadedThumbnail({ fileName = "", mimeType = "", dataBase64 = "" }) {
    const normalizedMime = String(mimeType || "").toLowerCase().trim();
    const validator = ALLOWED_IMAGE_SIGNATURES[normalizedMime];
    if (!validator) {
      throw new AppError(
        "Unsupported thumbnail format. Allowed formats: JPEG, PNG, WebP.",
        400
      );
    }

    const strippedBase64 = String(dataBase64 || "").replace(
      /^data:image\/[a-z+.-]+;base64,/i,
      ""
    );
    if (!strippedBase64) {
      throw new AppError("Image payload is empty.", 400);
    }

    const buffer = Buffer.from(strippedBase64, "base64");
    if (buffer.length === 0 || buffer.length > MAX_THUMBNAIL_BYTES) {
      throw new AppError("Thumbnail image must be 1.5 MB or smaller.", 400);
    }

    if (!validator(buffer)) {
      throw new AppError(
        "Invalid image file signature. Upload a genuine JPEG, PNG, or WebP file.",
        400
      );
    }

    const safeFileName = String(fileName || "thumbnail")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 80);

    return {
      fileName: safeFileName,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      thumbnailUrl: `data:${normalizedMime};base64,${buffer.toString("base64")}`,
    };
  },

  async listStreams({ status = "" } = {}) {
    const where = [];
    const params = [];
    if (status && ALLOWED_STREAM_STATUSES.has(status)) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [streamsRes, kirtanSettingRes] = await Promise.all([
      db.query(
        `
        SELECT *
        FROM live_streams
        ${whereSql}
        ORDER BY
          CASE status WHEN 'live' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END,
          COALESCE(started_at, scheduled_start_at, created_at) DESC
        LIMIT 100
        `,
        params
      ),
      db.query(
        `SELECT setting_value FROM app_settings WHERE setting_key = 'live_kirtan' LIMIT 1`
      ),
    ]);

    return {
      streams: streamsRes.rows,
      liveKirtanAudio: kirtanSettingRes.rows[0]?.setting_value || null,
    };
  },

  async getPublicActiveStreams() {
    const { rows } = await db.query(
      `
      SELECT
        id, title, description, youtube_url, youtube_video_id,
        stream_url,
        COALESCE(
          NULLIF(BTRIM(thumbnail_url), ''),
          CASE
            WHEN youtube_video_id IS NOT NULL AND BTRIM(youtube_video_id) <> ''
            THEN 'https://img.youtube.com/vi/' || youtube_video_id || '/hqdefault.jpg'
            ELSE NULL
          END
        ) AS thumbnail_url,
        status, scheduled_start_at,
        started_at, is_featured
      FROM live_streams
      WHERE status IN ('live', 'scheduled')
      ORDER BY CASE status WHEN 'live' THEN 0 ELSE 1 END,
               COALESCE(started_at, scheduled_start_at, created_at) ASC
      LIMIT 10
      `
    );
    return rows;
  },

  async createStream(payload, { admin, ipAddress = null }) {
    const title = String(payload.title || "").trim();
    if (!title || title.length > 255) {
      throw new AppError("Live stream title is required (max 255 characters).", 400);
    }

    const description = payload.description
      ? String(payload.description).trim().slice(0, 2000)
      : null;

    const status = String(payload.status || "scheduled").trim();
    if (!ALLOWED_STREAM_STATUSES.has(status)) {
      throw new AppError("Status must be 'scheduled', 'live', or 'ended'.", 400);
    }

    const { youtubeUrl, youtubeVideoId } = parseYouTubeUrl(payload.youtubeUrl);
    const streamUrl = validateDirectStreamUrl(payload.streamUrl);
    if (!youtubeUrl && !streamUrl) {
      throw new AppError(
        "Provide either a valid YouTube Live URL or an audio/stream URL.",
        400
      );
    }

    const defaultThumb = youtubeVideoId
      ? `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`
      : null;
    const thumbnailUrl = payload.thumbnailUrl
      ? sanitizeThumbnailUrl(payload.thumbnailUrl)
      : defaultThumb;

    let scheduledStartAt = null;
    if (payload.scheduledStartAt) {
      const parsedDate = new Date(payload.scheduledStartAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new AppError("Invalid scheduled start date/time.", 400);
      }
      scheduledStartAt = parsedDate.toISOString();
    } else if (status === "scheduled") {
      scheduledStartAt = new Date().toISOString();
    }

    const startedAt = status === "live" ? new Date().toISOString() : null;
    const endedAt = status === "ended" ? new Date().toISOString() : null;

    const { rows } = await db.query(
      `
      INSERT INTO live_streams (
        title, description, youtube_url, youtube_video_id, stream_url,
        thumbnail_url, status, scheduled_start_at, started_at, ended_at,
        is_featured, created_by, updated_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
      RETURNING *
      `,
      [
        title,
        description,
        youtubeUrl,
        youtubeVideoId,
        streamUrl,
        thumbnailUrl,
        status,
        scheduledStartAt,
        startedAt,
        endedAt,
        payload.isFeatured !== false,
        admin.id,
      ]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: status === "live" ? "live_stream.started" : "live_stream.created",
      targetType: "live_stream",
      targetId: rows[0].id,
      details: {
        title: rows[0].title,
        status: rows[0].status,
        youtubeVideoId: rows[0].youtube_video_id,
      },
      ipAddress,
    });

    const notificationDispatch =
      rows[0].status === "live"
        ? await notifyLiveStreamStarted(rows[0], { admin })
        : null;

    return { stream: rows[0], notificationDispatch };
  },

  async updateStream(id, payload, { admin, ipAddress = null }) {
    if (!UUID_REGEX.test(String(id || "").trim())) {
      throw new AppError("Valid live stream ID is required.", 400);
    }
    const existingRes = await db.query(
      `SELECT * FROM live_streams WHERE id = $1 LIMIT 1`,
      [id]
    );
    const current = existingRes.rows[0];
    if (!current) {
      throw new AppError("Live stream record not found.", 404);
    }

    const nextTitle =
      payload.title !== undefined ? String(payload.title || "").trim() : current.title;
    if (!nextTitle) {
      throw new AppError("Live stream title cannot be empty.", 400);
    }

    const nextDescription =
      payload.description !== undefined
        ? String(payload.description || "").trim().slice(0, 2000) || null
        : current.description;

    const nextStatus =
      payload.status !== undefined ? String(payload.status).trim() : current.status;
    if (!ALLOWED_STREAM_STATUSES.has(nextStatus)) {
      throw new AppError("Status must be 'scheduled', 'live', or 'ended'.", 400);
    }

    const yt =
      payload.youtubeUrl !== undefined
        ? parseYouTubeUrl(payload.youtubeUrl)
        : {
            youtubeUrl: current.youtube_url,
            youtubeVideoId: current.youtube_video_id,
          };

    const nextStreamUrl =
      payload.streamUrl !== undefined
        ? validateDirectStreamUrl(payload.streamUrl)
        : current.stream_url;

    const youtubeDefaultThumb = yt.youtubeVideoId
      ? `https://img.youtube.com/vi/${yt.youtubeVideoId}/hqdefault.jpg`
      : null;
    const isPreviousAutoYtThumb =
      typeof current.thumbnail_url === "string" &&
      current.thumbnail_url.startsWith("https://img.youtube.com/vi/");

    const nextThumb =
      payload.thumbnailUrl !== undefined
        ? payload.thumbnailUrl
          ? isPreviousAutoYtThumb &&
            yt.youtubeVideoId !== current.youtube_video_id &&
            payload.thumbnailUrl === current.thumbnail_url
            ? youtubeDefaultThumb
            : sanitizeThumbnailUrl(payload.thumbnailUrl)
          : youtubeDefaultThumb
        : isPreviousAutoYtThumb || !current.thumbnail_url
        ? youtubeDefaultThumb
        : current.thumbnail_url;

    let nextScheduled = current.scheduled_start_at;
    if (payload.scheduledStartAt !== undefined) {
      if (!payload.scheduledStartAt) {
        nextScheduled = null;
      } else {
        const parsed = new Date(payload.scheduledStartAt);
        if (Number.isNaN(parsed.getTime())) {
          throw new AppError("Invalid scheduled start date/time.", 400);
        }
        nextScheduled = parsed.toISOString();
      }
    }

    const nextStarted =
      nextStatus === "live" && current.status !== "live"
        ? new Date().toISOString()
        : current.started_at;
    const nextEnded =
      nextStatus === "ended" && current.status !== "ended"
        ? new Date().toISOString()
        : nextStatus !== "ended"
        ? null
        : current.ended_at;

    const { rows } = await db.query(
      `
      UPDATE live_streams
      SET
        title = $2,
        description = $3,
        youtube_url = $4,
        youtube_video_id = $5,
        stream_url = $6,
        thumbnail_url = $7,
        status = $8,
        scheduled_start_at = $9,
        started_at = $10,
        ended_at = $11,
        is_featured = $12,
        updated_by = $13,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [
        id,
        nextTitle,
        nextDescription,
        yt.youtubeUrl,
        yt.youtubeVideoId,
        nextStreamUrl,
        nextThumb,
        nextStatus,
        nextScheduled,
        nextStarted,
        nextEnded,
        payload.isFeatured !== undefined ? Boolean(payload.isFeatured) : current.is_featured,
        admin.id,
      ]
    );

    const transitionedToLive =
      nextStatus === "live" && current.status !== "live";
    const transitionedToEnded =
      nextStatus === "ended" && current.status !== "ended";

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: transitionedToEnded
        ? "live_stream.ended"
        : transitionedToLive
        ? "live_stream.started"
        : "live_stream.updated",
      targetType: "live_stream",
      targetId: id,
      details: { title: rows[0].title, status: rows[0].status },
      ipAddress,
    });

    let notificationDispatch = null;
    if (transitionedToLive) {
      notificationDispatch = await notifyLiveStreamStarted(rows[0], { admin });
    } else if (transitionedToEnded) {
      await expireLiveStreamNotifications(id);
    }

    return { stream: rows[0], notificationDispatch };
  },

  async syncEndedYouTubeStreams({
    force = false,
    minIntervalMs = 25000,
    fetchImpl = fetch,
  } = {}) {
    const nowMs = Date.now();
    if (!force && lastYtSyncAt > 0 && nowMs - lastYtSyncAt < minIntervalMs) {
      return { skipped: true, checked: 0, endedCount: 0, endedStreams: [] };
    }
    if (ytSyncPromise) {
      return ytSyncPromise;
    }

    ytSyncPromise = (async () => {
      try {
        const { rows: liveRows } = await db.query(
          `
          SELECT id, title, youtube_video_id, started_at
          FROM live_streams
          WHERE status = 'live'
            AND youtube_video_id IS NOT NULL
            AND BTRIM(youtube_video_id) <> ''
          `
        );

        lastYtSyncAt = Date.now();

        if (!liveRows || liveRows.length === 0) {
          return { skipped: false, checked: 0, endedCount: 0, endedStreams: [] };
        }

        const checks = await Promise.allSettled(
          liveRows.map(async (row) => {
            const state = await fetchYouTubeBroadcastState(row.youtube_video_id, {
              fetchImpl,
            });
            return { row, state };
          })
        );

        const endedStreams = [];
        for (const outcome of checks) {
          if (outcome.status !== "fulfilled") continue;
          const { row, state } = outcome.value;
          if (!state?.ended) continue;

          const parsedEndDate = state.endedAt ? new Date(state.endedAt) : null;
          const endedIso =
            parsedEndDate && !Number.isNaN(parsedEndDate.getTime())
              ? parsedEndDate.toISOString()
              : null;

          const { rows: updatedRows } = await db.query(
            `
            UPDATE live_streams
            SET
              status = 'ended',
              ended_at = COALESCE($2::timestamptz, CURRENT_TIMESTAMP),
              updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND status = 'live'
            RETURNING *
            `,
            [row.id, endedIso]
          );

          if (updatedRows[0]) {
            endedStreams.push(updatedRows[0]);
            await expireLiveStreamNotifications(row.id);
            await recordAdminAudit({
              adminId: null,
              adminEmail: "system@shabadsetu.org",
              adminRole: "system",
              action: "live_stream.auto_ended",
              targetType: "live_stream",
              targetId: row.id,
              details: {
                title: updatedRows[0].title,
                youtubeVideoId: row.youtube_video_id,
                reason: state.reason,
                endedAt: updatedRows[0].ended_at,
              },
              ipAddress: null,
            });
            logger.info(
              `Auto-ended YouTube stream ${updatedRows[0].title} (${row.youtube_video_id}): ${state.reason}`
            );
          }
        }

        return {
          skipped: false,
          checked: liveRows.length,
          endedCount: endedStreams.length,
          endedStreams,
        };
      } finally {
        ytSyncPromise = null;
      }
    })();

    return ytSyncPromise;
  },

  async endStream(id, { admin, ipAddress = null }) {
    if (!UUID_REGEX.test(String(id || "").trim())) {
      throw new AppError("Valid live stream ID is required.", 400);
    }

    const { rows } = await db.query(
      `
      UPDATE live_streams
      SET
        status = 'ended',
        ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP),
        updated_by = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [id, admin?.id || null]
    );
    if (!rows[0]) {
      throw new AppError("Live stream record not found.", 404);
    }

    await recordAdminAudit({
      adminId: admin?.id || null,
      adminEmail: admin?.email || null,
      adminRole: admin?.role || null,
      action: "live_stream.ended",
      targetType: "live_stream",
      targetId: id,
      details: { title: rows[0].title },
      ipAddress,
    });

    await expireLiveStreamNotifications(id);

    return rows[0];
  },

  async deleteStream(id, { admin, ipAddress = null }) {
    if (!UUID_REGEX.test(String(id || "").trim())) {
      throw new AppError("Valid live stream ID is required.", 400);
    }
    const existingRes = await db.query(
      `SELECT id, title, status FROM live_streams WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new AppError("Live stream record not found.", 404);
    }
    if (existing.status === "live") {
      throw new AppError("End an active live stream before deleting it.", 400);
    }

    await db.query(`DELETE FROM live_streams WHERE id = $1`, [id]);

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "live_stream.deleted",
      targetType: "live_stream",
      targetId: id,
      details: { title: existing.title },
      ipAddress,
    });

    return { deleted: true, id };
  },
};

export default liveStreamService;
