import { getFirebaseMessaging, isFirebaseConfigured } from "../config/firebase.js";
import db from "../config/db.js";
import logger from "../utils/logger.js";

const CHUNK_SIZE = 500;

const sanitizeHttpsImageUrl = (rawUrl) => {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
};

export const fcmService = {
  isConfigured() {
    return isFirebaseConfigured();
  },

  async sendMulticast({
    tokens = [],
    title,
    body,
    imageUrl = null,
    data = {},
  }) {
    const cleanTokens = Array.from(
      new Set(
        (tokens || [])
          .filter((t) => typeof t === "string" && t.trim().length > 0)
          .map((t) => t.trim())
      )
    );

    if (cleanTokens.length === 0) {
      return {
        configured: isFirebaseConfigured(),
        attempted: 0,
        successCount: 0,
        failureCount: 0,
        invalidTokens: [],
        failureReasons: [],
      };
    }

    const messaging = getFirebaseMessaging();
    if (!messaging) {
      return {
        configured: false,
        attempted: cleanTokens.length,
        successCount: 0,
        failureCount: 0,
        invalidTokens: [],
        failureReasons: [],
      };
    }

    let successCount = 0;
    let failureCount = 0;
    const invalidTokens = [];
    const failureReasons = [];
    const seenErrors = new Set();

    const safeImageUrl = sanitizeHttpsImageUrl(imageUrl);

    const stringData = {};
    for (const [k, v] of Object.entries(data || {})) {
      if (v !== undefined && v !== null) {
        stringData[k] = typeof v === "string" ? v : JSON.stringify(v);
      }
    }

    for (let i = 0; i < cleanTokens.length; i += CHUNK_SIZE) {
      const batch = cleanTokens.slice(i, i + CHUNK_SIZE);
      try {
        const message = {
          tokens: batch,
          notification: {
            title: String(title || "ShabadSetu"),
            body: String(body || ""),
            ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
          },
          android: {
            priority: "high",
            notification: {
              channelId: "shabadsetu-general",
              sound: "default",
              ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
            },
          },
          data: stringData,
        };

        const response = await messaging.sendEachForMulticast(message);
        successCount += response.successCount || 0;
        failureCount += response.failureCount || 0;

        response.responses?.forEach((resItem, idx) => {
          if (resItem?.success) return;
          const code = resItem?.error?.code || "messaging/unknown";
          const msg = resItem?.error?.message || "Unknown FCM error";

          if (!seenErrors.has(code) && failureReasons.length < 5) {
            seenErrors.add(code);
            failureReasons.push({ code, message: msg });
          }

          if (
            code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token"
          ) {
            invalidTokens.push(batch[idx]);
          }
        });
      } catch (err) {
        logger.error("FCM batch send failed:", err.message);
        failureCount += batch.length;
        if (!seenErrors.has("batch_error") && failureReasons.length < 5) {
          seenErrors.add("batch_error");
          failureReasons.push({
            code: err?.code || "messaging/batch-error",
            message: err.message,
          });
        }
      }
    }

    if (failureReasons.length > 0) {
      logger.warn(
        `FCM multicast had ${failureCount} failure(s): ${failureReasons
          .map((r) => `${r.code}: ${r.message}`)
          .join(" | ")}`
      );
    }

    if (invalidTokens.length > 0) {
      try {
        await db.query(
          `UPDATE mobile_devices SET fcm_token = NULL, updated_at = CURRENT_TIMESTAMP WHERE fcm_token = ANY($1::text[])`,
          [invalidTokens]
        );
      } catch (cleanupErr) {
        logger.warn("Failed cleaning stale FCM tokens:", cleanupErr.message);
      }
    }

    return {
      configured: true,
      attempted: cleanTokens.length,
      successCount,
      failureCount,
      invalidTokens,
      failureReasons,
    };
  },
};

export default fcmService;
