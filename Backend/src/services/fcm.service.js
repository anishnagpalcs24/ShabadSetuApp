import { getFirebaseMessaging, isFirebaseConfigured } from "../config/firebase.js";
import db from "../config/db.js";
import logger from "../utils/logger.js";

const CHUNK_SIZE = 500;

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
      };
    }

    let successCount = 0;
    let failureCount = 0;
    const invalidTokens = [];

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
            ...(imageUrl ? { imageUrl } : {}),
          },
          android: {
            priority: "high",
            notification: {
              channelId: "shabadsetu-general",
              sound: "default",
              ...(imageUrl ? { imageUrl } : {}),
            },
          },
          data: stringData,
        };

        const response = await messaging.sendEachForMulticast(message);
        successCount += response.successCount || 0;
        failureCount += response.failureCount || 0;

        response.responses?.forEach((resItem, idx) => {
          const code = resItem?.error?.code || "";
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
      }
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
    };
  },
};

export default fcmService;
