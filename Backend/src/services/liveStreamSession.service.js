import crypto from "node:crypto";
import db from "../config/db.js";
import env from "../config/env.js";
import { recordAdminAudit } from "../middleware/adminAuth.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NATIVE_SOURCE_TYPES = new Set(["webrtc", "rtmp"]);
const MEDIA_PATH_REGEX = /^shabadsetu\/live\/([0-9a-f-]{36})$/i;
const READ_AUTH_CACHE_TTL_MS = 15_000;
const readAuthCache = new Map();

const getCachedReadAuth = (streamId) => {
  const entry = readAuthCache.get(streamId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    readAuthCache.delete(streamId);
    return null;
  }
  return entry.result;
};

const setCachedReadAuth = (streamId, result) => {
  if (readAuthCache.size > 500) {
    readAuthCache.clear();
  }
  readAuthCache.set(streamId, {
    result,
    expiresAt: Date.now() + READ_AUTH_CACHE_TTL_MS,
  });
};

export const hashPublishCredential = (rawSecret) =>
  crypto.createHash("sha256").update(String(rawSecret || "")).digest("hex");

export const timingSafeEqualHex = (hexA, hexB) => {
  const a = String(hexA || "").trim().toLowerCase();
  const b = String(hexB || "").trim().toLowerCase();
  if (!a || a.length !== b.length || !/^[0-9a-f]+$/.test(a) || !/^[0-9a-f]+$/.test(b)) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
};

export const timingSafeEqualText = (a, b) => {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

export const buildMediaPath = (streamId) => `shabadsetu/live/${String(streamId).trim()}`;

export const buildPublicHlsUrl = (mediaPath) => {
  const base = String(env.MEDIAMTX_PUBLIC_HLS_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!base || !mediaPath) return null;
  return `${base}/${mediaPath}/index.m3u8`;
};

export const buildPublicWhipUrl = (mediaPath) => {
  const base = String(env.MEDIAMTX_PUBLIC_WHIP_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!base || !mediaPath) return null;
  return `${base}/${mediaPath}/whip`;
};

export const buildRtmpServerUrl = () => {
  const base = String(env.MEDIAMTX_PUBLIC_RTMP_INGEST_URL || "").trim().replace(/\/+$/, "");
  if (!base) return null;
  return `${base}/shabadsetu/live`;
};

export const buildIceServers = () => {
  const servers = [];
  const stunList = String(env.STUN_SERVER_URLS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (stunList.length > 0) {
    servers.push({ urls: stunList.length === 1 ? stunList[0] : stunList });
  }

  const turnList = String(env.TURN_SERVER_URLS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (turnList.length > 0) {
    const turnEntry = { urls: turnList.length === 1 ? turnList[0] : turnList };
    if (env.TURN_SERVER_USERNAME) turnEntry.username = env.TURN_SERVER_USERNAME;
    if (env.TURN_SERVER_CREDENTIAL) turnEntry.credential = env.TURN_SERVER_CREDENTIAL;
    servers.push(turnEntry);
  }
  return servers;
};

export const getStreamingInfraConfigSummary = () => ({
  configured: Boolean(
    env.MEDIAMTX_PUBLIC_HLS_BASE_URL &&
      (env.MEDIAMTX_PUBLIC_WHIP_BASE_URL || env.MEDIAMTX_PUBLIC_RTMP_INGEST_URL)
  ),
  hlsReady: Boolean(env.MEDIAMTX_PUBLIC_HLS_BASE_URL),
  whipReady: Boolean(env.MEDIAMTX_PUBLIC_WHIP_BASE_URL),
  rtmpReady: Boolean(env.MEDIAMTX_PUBLIC_RTMP_INGEST_URL),
  turnConfigured: Boolean(env.TURN_SERVER_URLS),
  controlApiConfigured: Boolean(env.MEDIAMTX_INTERNAL_API_URL),
  webhookSecretConfigured: Boolean(env.MEDIAMTX_WEBHOOK_SECRET),
});

export function toPublicStreamDto(row) {
  if (!row) return null;
  const sourceType = row.source_type || (row.youtube_video_id ? "youtube" : "rtmp");
  const isNative = sourceType === "webrtc" || sourceType === "rtmp";
  const playbackProtocol =
    row.playback_protocol || (isNative ? "hls" : row.youtube_video_id ? "youtube" : "audio");
  const playbackUrl = isNative
    ? row.playback_url || (row.media_path ? buildPublicHlsUrl(row.media_path) : null)
    : row.youtube_url || row.stream_url || null;

  const thumbnailUrl =
    row.thumbnail_url && String(row.thumbnail_url).trim()
      ? row.thumbnail_url
      : row.youtube_video_id
      ? `https://img.youtube.com/vi/${row.youtube_video_id}/hqdefault.jpg`
      : null;

  // Never expose media_path credentials, stream keys, session secrets, or internal URLs
  return {
    id: row.id,
    title: row.title,
    description: row.description || null,
    source_type: sourceType,
    playback_protocol: playbackProtocol,
    playback_url: playbackUrl,
    youtube_url: row.youtube_url || null,
    youtube_video_id: row.youtube_video_id || null,
    stream_url: row.stream_url || null,
    thumbnail_url: thumbnailUrl,
    status: row.status,
    scheduled_start_at: row.scheduled_start_at || null,
    started_at: row.started_at || null,
    ended_at: row.ended_at || null,
    is_featured: Boolean(row.is_featured),
  };
}

export function sanitizeSessionForAdmin(sessionRow) {
  if (!sessionRow) return null;
  return {
    id: sessionRow.id,
    stream_id: sessionRow.stream_id,
    source_type: sessionRow.source_type,
    media_path: sessionRow.media_path,
    credential_prefix: sessionRow.credential_prefix || null,
    session_status: sessionRow.session_status,
    publisher_ip: sessionRow.publisher_ip || null,
    connected_at: sessionRow.connected_at || null,
    last_heartbeat_at: sessionRow.last_heartbeat_at || null,
    ended_at: sessionRow.ended_at || null,
    expires_at: sessionRow.expires_at,
    created_at: sessionRow.created_at,
  };
}

function generatePublishCredential(sourceType) {
  const prefix = sourceType === "webrtc" ? "ss_whip_" : "ss_rtmp_";
  const secret = `${prefix}${crypto.randomBytes(24).toString("base64url")}`;
  return {
    rawCredential: secret,
    credentialHash: hashPublishCredential(secret),
    credentialPrefix: `${secret.slice(0, 12)}...`,
  };
}

function extractCredentialFromAuthPayload(payload = {}) {
  const password = String(payload.password || "").trim();
  if (password) return password;

  const user = String(payload.user || "").trim();
  if (user.startsWith("ss_whip_") || user.startsWith("ss_rtmp_")) {
    return user;
  }

  const rawQuery = String(payload.query || "").trim();
  if (rawQuery) {
    const cleanQuery = rawQuery.startsWith("?") ? rawQuery.slice(1) : rawQuery;
    const params = new URLSearchParams(cleanQuery);
    const qToken = params.get("token") || params.get("key") || params.get("streamKey");
    if (qToken) return qToken.trim();
  }

  return "";
}

function getMediaMtxInternalHeaders() {
  const headers = { Accept: "application/json" };
  if (env.MEDIAMTX_INTERNAL_API_USER && env.MEDIAMTX_INTERNAL_API_PASS) {
    const creds = Buffer.from(
      `${env.MEDIAMTX_INTERNAL_API_USER}:${env.MEDIAMTX_INTERNAL_API_PASS}`
    ).toString("base64");
    headers.Authorization = `Basic ${creds}`;
  }
  return headers;
}

export async function kickMediaMtxPath(mediaPath, { fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  const apiBase = String(env.MEDIAMTX_INTERNAL_API_URL || "").trim().replace(/\/+$/, "");
  if (!apiBase || !mediaPath) return { kicked: false, reason: "api_not_configured" };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetchImpl(`${apiBase}/v3/paths/kick/${encodeURIComponent(mediaPath)}`, {
      method: "POST",
      headers: getMediaMtxInternalHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { kicked: false, reason: `mediamtx_http_${res.status}` };
    }
    return { kicked: true };
  } catch (err) {
    logger.warn(`MediaMTX kick failed for ${mediaPath}: ${err.message}`);
    return { kicked: false, reason: err.message || "kick_failed" };
  }
}

export async function fetchMediaMtxActivePaths({ fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  const apiBase = String(env.MEDIAMTX_INTERNAL_API_URL || "").trim().replace(/\/+$/, "");
  if (!apiBase) return { available: false, paths: new Map() };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetchImpl(`${apiBase}/v3/paths/list`, {
      method: "GET",
      headers: getMediaMtxInternalHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { available: false, paths: new Map() };
    const data = await res.json();
    const map = new Map();
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      if (item?.name) {
        map.set(item.name, {
          ready: Boolean(item.ready),
          readyTime: item.readyTime || null,
          bytesReceived: Number(item.bytesReceived || 0),
          readers: Array.isArray(item.readers) ? item.readers.length : 0,
        });
      }
    }
    return { available: true, paths: map };
  } catch (err) {
    logger.warn(`MediaMTX paths check unavailable: ${err.message}`);
    return { available: false, paths: new Map() };
  }
}

export const liveStreamSessionService = {
  async issuePublishingSession(streamId, { admin, ipAddress = null, requestedSourceType = null } = {}) {
    if (!UUID_REGEX.test(String(streamId || "").trim())) {
      throw new AppError("Valid live stream ID is required.", 400);
    }

    const streamRes = await db.query(
      `SELECT * FROM live_streams WHERE id = $1 LIMIT 1`,
      [streamId]
    );
    const stream = streamRes.rows[0];
    if (!stream) {
      throw new AppError("Live stream record not found.", 404);
    }

    const sourceType = String(requestedSourceType || stream.source_type || "")
      .trim()
      .toLowerCase();
    if (!NATIVE_SOURCE_TYPES.has(sourceType)) {
      throw new AppError(
        "Publishing sessions can only be issued for 'webrtc' or 'rtmp' native broadcasts.",
        400
      );
    }

    const mediaPath = stream.media_path || buildMediaPath(stream.id);
    const playbackUrl = buildPublicHlsUrl(mediaPath);
    const ttlMinutes = Math.max(15, Math.min(1440, Number(env.LIVE_STREAM_SESSION_TTL_MINUTES) || 240));
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
    const { rawCredential, credentialHash, credentialPrefix } = generatePublishCredential(sourceType);

    // Atomically revoke prior active sessions, create the new session, and point active_session_id
    const { session, updatedStream } = await db.withTransaction(async (client) => {
      await client.query(
        `
        UPDATE live_stream_sessions
        SET session_status = 'revoked', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE stream_id = $1
          AND session_status IN ('created', 'starting', 'publishing', 'reconnecting')
        `,
        [stream.id]
      );

      const sessionRes = await client.query(
        `
        INSERT INTO live_stream_sessions (
          stream_id, source_type, media_path, credential_hash,
          credential_prefix, session_status, created_by, expires_at
        )
        VALUES ($1, $2, $3, $4, $5, 'starting', $6, $7)
        RETURNING *
        `,
        [stream.id, sourceType, mediaPath, credentialHash, credentialPrefix, admin?.id || null, expiresAt]
      );
      const createdSession = sessionRes.rows[0];

      // Transition native stream to 'starting' (never blindly 'live' before MediaMTX confirms!)
      const updatedStreamRes = await client.query(
        `
        UPDATE live_streams
        SET
          source_type = $2,
          media_path = $3,
          playback_protocol = 'hls',
          playback_url = COALESCE($4, playback_url),
          status = CASE WHEN status = 'live' THEN 'live' ELSE 'starting' END,
          active_session_id = $5,
          error_reason = NULL,
          ended_at = NULL,
          updated_by = $6,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        `,
        [stream.id, sourceType, mediaPath, playbackUrl, createdSession.id, admin?.id || null]
      );

      return { session: createdSession, updatedStream: updatedStreamRes.rows[0] };
    });

    // Clear read-auth cache so restarting a previously ended stream works immediately
    readAuthCache.delete(stream.id);

    await recordAdminAudit({
      adminId: admin?.id || null,
      adminEmail: admin?.email || null,
      adminRole: admin?.role || null,
      action: "live_stream.session_issued",
      targetType: "live_stream",
      targetId: stream.id,
      details: {
        sessionId: session.id,
        sourceType,
        mediaPath,
        credentialPrefix,
        expiresAt,
      },
      ipAddress,
    });

    const whipBase = buildPublicWhipUrl(mediaPath);
    const rtmpServerUrl = buildRtmpServerUrl();

    // Return plaintext credential ONCE to authenticated Admin over HTTPS; never persisted or re-exposed
    const publishConfig =
      sourceType === "webrtc"
        ? {
            protocol: "whip",
            whipUrl: whipBase,
            publishToken: rawCredential,
            iceServers: buildIceServers(),
            mediaPath,
            expiresAt,
            infraConfigured: Boolean(whipBase),
          }
        : {
            protocol: "rtmp",
            rtmpServerUrl,
            streamKey: `${stream.id}?token=${rawCredential}`,
            rawTokenHint: credentialPrefix,
            mediaPath,
            expiresAt,
            infraConfigured: Boolean(rtmpServerUrl),
            obsInstructions: [
              "Open OBS Studio → Settings → Stream.",
              "Set Service to 'Custom...'.",
              "Paste the RTMP Server URL into the 'Server' field.",
              "Paste the private Stream Key into the 'Stream Key' field.",
              "Under Output → Streaming, set Keyframe Interval to 2s and Rate Control to CBR (2500–4500 kbps video, 128–160 kbps AAC audio).",
              "Click 'Start Streaming'. ShabadSetu will switch to LIVE automatically once MediaMTX confirms your stream.",
            ],
          };

    return {
      stream: updatedStream,
      session: sanitizeSessionForAdmin(session),
      publishConfig,
      infraStatus: getStreamingInfraConfigSummary(),
    };
  },

  async stopPublishingSession(streamId, { admin, ipAddress = null } = {}) {
    if (!UUID_REGEX.test(String(streamId || "").trim())) {
      throw new AppError("Valid live stream ID is required.", 400);
    }

    const streamRes = await db.query(
      `SELECT * FROM live_streams WHERE id = $1 LIMIT 1`,
      [streamId]
    );
    const stream = streamRes.rows[0];
    if (!stream) {
      throw new AppError("Live stream record not found.", 404);
    }

    if (stream.media_path) {
      await kickMediaMtxPath(stream.media_path);
    }

    await db.query(
      `
      UPDATE live_stream_sessions
      SET session_status = 'revoked', ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
      WHERE stream_id = $1
        AND session_status IN ('created', 'starting', 'publishing', 'reconnecting')
      `,
      [stream.id]
    );

    const updatedRes = await db.query(
      `
      UPDATE live_streams
      SET
        status = 'ended',
        ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP),
        active_session_id = NULL,
        updated_by = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [stream.id, admin?.id || null]
    );

    // Clear read-auth cache immediately on explicit stop
    readAuthCache.delete(stream.id);

    await recordAdminAudit({
      adminId: admin?.id || null,
      adminEmail: admin?.email || null,
      adminRole: admin?.role || null,
      action: "live_stream.session_stopped",
      targetType: "live_stream",
      targetId: stream.id,
      details: { title: stream.title, sourceType: stream.source_type },
      ipAddress,
    });

    return updatedRes.rows[0];
  },

  async getLatestSessionForStream(streamId) {
    if (!UUID_REGEX.test(String(streamId || "").trim())) return null;
    const { rows } = await db.query(
      `
      SELECT *
      FROM live_stream_sessions
      WHERE stream_id = $1
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [streamId]
    );
    return sanitizeSessionForAdmin(rows[0] || null);
  },

  async verifyMediaMtxAuth(payload = {}) {
    const action = String(payload.action || "").trim().toLowerCase();
    const mediaPath = String(payload.path || "").trim().replace(/^\/+|\/+$/g, "");

    // Never allow public access to MediaMTX internal API / metrics / pprof
    if (["api", "metrics", "pprof", "playback"].includes(action)) {
      return { allowed: false, statusCode: 403, reason: "forbidden_action" };
    }

    const pathMatch = MEDIA_PATH_REGEX.exec(mediaPath);
    if (!pathMatch) {
      return { allowed: false, statusCode: 403, reason: "invalid_media_path" };
    }
    const streamId = pathMatch[1];

    // Public HLS viewer reads are permitted for valid non-deleted native streams
    // (short 15s cache prevents LL-HLS part requests from hammering PostgreSQL)
    if (action === "read") {
      const cached = getCachedReadAuth(streamId);
      if (cached) {
        return cached;
      }
      const { rows } = await db.query(
        `SELECT id, status FROM live_streams WHERE id = $1 LIMIT 1`,
        [streamId]
      );
      const result =
        !rows[0] || rows[0].status === "ended" || rows[0].status === "failed"
          ? { allowed: false, statusCode: 403, reason: "stream_not_active" }
          : { allowed: true, statusCode: 200, reason: "public_read_allowed" };
      setCachedReadAuth(streamId, result);
      return result;
    }

    if (action !== "publish") {
      return { allowed: false, statusCode: 403, reason: "unsupported_action" };
    }

    const credential = extractCredentialFromAuthPayload(payload);
    if (!credential) {
      return { allowed: false, statusCode: 401, reason: "missing_publish_credential" };
    }

    const presentedHash = hashPublishCredential(credential);
    const { rows } = await db.query(
      `
      SELECT id, stream_id, credential_hash, session_status, expires_at
      FROM live_stream_sessions
      WHERE stream_id = $1
        AND media_path = $2
        AND session_status IN ('created', 'starting', 'publishing', 'reconnecting')
        AND expires_at > CURRENT_TIMESTAMP
      ORDER BY created_at DESC
      LIMIT 3
      `,
      [streamId, mediaPath]
    );

    const matchedSession = rows.find((s) =>
      timingSafeEqualHex(s.credential_hash, presentedHash)
    );
    if (!matchedSession) {
      return { allowed: false, statusCode: 401, reason: "invalid_or_expired_credential" };
    }

    await db.query(
      `
      UPDATE live_stream_sessions
      SET
        publisher_ip = COALESCE($2, publisher_ip),
        last_heartbeat_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      `,
      [matchedSession.id, payload.ip ? String(payload.ip).slice(0, 64) : null]
    );

    return {
      allowed: true,
      statusCode: 200,
      reason: "publish_authorized",
      sessionId: matchedSession.id,
      streamId,
    };
  },

  async handleMediaMtxEvent(payload = {}, { providedSecret = "", onStreamWentLive = null, onStreamEnded = null } = {}) {
    const expectedSecret = String(env.MEDIAMTX_WEBHOOK_SECRET || "").trim();
    if (!expectedSecret) {
      throw new AppError("MediaMTX webhook secret is not configured on backend.", 503);
    }
    if (!timingSafeEqualText(providedSecret, expectedSecret)) {
      throw new AppError("Unauthorized MediaMTX webhook request.", 401);
    }

    const event = String(payload.event || "").trim().toLowerCase();
    const mediaPath = String(payload.path || "").trim().replace(/^\/+|\/+$/g, "");
    const pathMatch = MEDIA_PATH_REGEX.exec(mediaPath);
    if (!pathMatch) {
      throw new AppError("Invalid MediaMTX stream path.", 400);
    }
    const streamId = pathMatch[1];

    const streamRes = await db.query(
      `SELECT * FROM live_streams WHERE id = $1 LIMIT 1`,
      [streamId]
    );
    const stream = streamRes.rows[0];
    if (!stream) {
      throw new AppError("Stream record not found for MediaMTX path.", 404);
    }

    if (event === "ready" || event === "publish_start") {
      const playbackUrl = stream.playback_url || buildPublicHlsUrl(mediaPath);
      const wasLive = stream.status === "live";

      const updatedRes = await db.query(
        `
        UPDATE live_streams
        SET
          status = 'live',
          media_path = $2,
          playback_protocol = 'hls',
          playback_url = COALESCE($3, playback_url),
          started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
          last_publisher_seen_at = CURRENT_TIMESTAMP,
          ended_at = NULL,
          error_reason = NULL,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        `,
        [stream.id, mediaPath, playbackUrl]
      );

      await db.query(
        `
        UPDATE live_stream_sessions
        SET
          session_status = 'publishing',
          connected_at = COALESCE(connected_at, CURRENT_TIMESTAMP),
          last_heartbeat_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        WHERE stream_id = $1
          AND session_status IN ('created', 'starting', 'publishing', 'reconnecting')
        `,
        [stream.id]
      );

      if (!wasLive && typeof onStreamWentLive === "function") {
        await onStreamWentLive(updatedRes.rows[0]);
      }

      return { handled: true, status: "live", stream: toPublicStreamDto(updatedRes.rows[0]) };
    }

    if (event === "heartbeat" || event === "still_live") {
      await db.query(
        `
        UPDATE live_streams
        SET last_publisher_seen_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND status IN ('live', 'reconnecting', 'starting')
        `,
        [stream.id]
      );
      await db.query(
        `
        UPDATE live_stream_sessions
        SET last_heartbeat_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE stream_id = $1 AND session_status IN ('publishing', 'reconnecting', 'starting')
        `,
        [stream.id]
      );
      return { handled: true, status: stream.status };
    }

    if (event === "not_ready" || event === "publish_end" || event === "disconnect") {
      // If admin already ended/revoked the stream, keep it ended
      if (stream.status === "ended") {
        return { handled: true, status: "ended" };
      }

      const activeSessRes = await db.query(
        `
        SELECT id FROM live_stream_sessions
        WHERE stream_id = $1
          AND session_status IN ('publishing', 'reconnecting', 'starting')
          AND expires_at > CURRENT_TIMESTAMP
        ORDER BY created_at DESC
        LIMIT 1
        `,
        [stream.id]
      );

      const nextStatus = activeSessRes.rows[0] ? "reconnecting" : "offline";
      const updatedRes = await db.query(
        `
        UPDATE live_streams
        SET status = $2, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        `,
        [stream.id, nextStatus]
      );

      if (activeSessRes.rows[0]) {
        await db.query(
          `
          UPDATE live_stream_sessions
          SET session_status = 'reconnecting', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [activeSessRes.rows[0].id]
        );
      }

      if (nextStatus === "offline" && typeof onStreamEnded === "function") {
        await onStreamEnded(stream.id);
      }

      return { handled: true, status: nextStatus, stream: toPublicStreamDto(updatedRes.rows[0]) };
    }

    if (event === "error" || event === "failed") {
      const safeReason = String(payload.reason || "Publisher connection failed.").slice(0, 300);
      await db.query(
        `
        UPDATE live_streams
        SET status = 'failed', error_reason = $2, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        `,
        [stream.id, safeReason]
      );
      await db.query(
        `
        UPDATE live_stream_sessions
        SET session_status = 'failed', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE stream_id = $1 AND session_status IN ('created', 'starting', 'publishing', 'reconnecting')
        `,
        [stream.id]
      );
      if (typeof onStreamEnded === "function") {
        await onStreamEnded(stream.id);
      }
      return { handled: true, status: "failed" };
    }

    throw new AppError(`Unsupported MediaMTX event: ${event}`, 400);
  },

  async reconcileNativeStreams({ fetchImpl = fetch, onStreamEnded = null } = {}) {
    const staleSec = Math.max(30, Number(env.LIVE_STREAM_STALE_SECONDS) || 90);
    const offlineSec = staleSec * 3;
    const startingTimeoutSec = Math.max(45, Number(env.LIVE_STREAM_STARTING_TIMEOUT_SECONDS) || 120);

    // 1. Mark expired publishing sessions
    await db.query(
      `
      UPDATE live_stream_sessions
      SET session_status = 'expired', ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
      WHERE session_status IN ('created', 'starting', 'publishing', 'reconnecting')
        AND expires_at <= CURRENT_TIMESTAMP
      `
    );

    // 2. Optionally check live MediaMTX internal API if configured
    const mtxState = await fetchMediaMtxActivePaths({ fetchImpl });

    const { rows: nativeRows } = await db.query(
      `
      SELECT id, title, status, media_path, last_publisher_seen_at, updated_at
      FROM live_streams
      WHERE source_type IN ('webrtc', 'rtmp')
        AND status IN ('starting', 'live', 'reconnecting')
      `
    );

    let updatedCount = 0;
    const now = Date.now();

    for (const row of nativeRows) {
      const pathStatus = row.media_path && mtxState.available
        ? mtxState.paths.get(row.media_path)
        : null;

      if (pathStatus?.ready) {
        await db.query(
          `
          UPDATE live_streams
          SET
            status = 'live',
            started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
            last_publisher_seen_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [row.id]
        );
        if (row.status !== "live") updatedCount += 1;
        continue;
      }

      // If MediaMTX API IS available and path is explicitly not ready, transition gracefully
      if (mtxState.available && row.status === "live") {
        await db.query(
          `
          UPDATE live_streams
          SET status = 'reconnecting', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [row.id]
        );
        updatedCount += 1;
        continue;
      }

      const lastSeenMs = new Date(row.last_publisher_seen_at || row.updated_at).getTime();
      const ageSec = (now - lastSeenMs) / 1000;

      if (row.status === "starting" && ageSec >= startingTimeoutSec) {
        await db.query(
          `
          UPDATE live_streams
          SET status = 'offline', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [row.id]
        );
        updatedCount += 1;
      } else if (row.status === "live" && ageSec >= staleSec) {
        await db.query(
          `
          UPDATE live_streams
          SET status = 'reconnecting', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [row.id]
        );
        updatedCount += 1;
      } else if (row.status === "reconnecting" && ageSec >= offlineSec) {
        await db.query(
          `
          UPDATE live_streams
          SET status = 'offline', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          `,
          [row.id]
        );
        if (typeof onStreamEnded === "function") {
          await onStreamEnded(row.id);
        }
        updatedCount += 1;
      }
    }

    return {
      checked: nativeRows.length,
      updatedCount,
      mediamtxApiAvailable: mtxState.available,
    };
  },
};

export default liveStreamSessionService;
