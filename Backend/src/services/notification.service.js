import crypto from "node:crypto";
import db, { withTransaction } from "../config/db.js";
import fcmService from "./fcm.service.js";
import { recordAdminAudit } from "../middleware/adminAuth.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const hashDeviceToken = (token) =>
  crypto.createHash("sha256").update(String(token || "")).digest("hex");

const matchesDeviceToken = (providedToken, storedHash) => {
  if (!providedToken || !storedHash) return false;
  const computed = Buffer.from(hashDeviceToken(String(providedToken).trim()), "utf8");
  const expected = Buffer.from(String(storedHash), "utf8");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
};

const normalizeDeliveryMethod = (raw) => {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "in_app" || value === "in-app" || value === "inapp") {
    return "in_app";
  }
  if (value === "push" || value === "fcm") {
    return "push";
  }
  if (value === "both") {
    return "both";
  }
  return "both";
};

const buildAudienceDevicesQuery = ({
  targetAudience,
  targetUserId,
  targetDeviceId,
  notificationType,
  requirePushEnabled = true,
}) => {
  const conditions = [];
  if (requirePushEnabled) {
    conditions.push("notifications_enabled = TRUE");
  }
  const params = [];

  if (requirePushEnabled) {
    if (notificationType === "hukamnama") {
      conditions.push("hukamnama_enabled = TRUE");
    } else {
      conditions.push("announcements_enabled = TRUE");
    }
  }

  if (targetAudience === "registered") {
    conditions.push("user_id IS NOT NULL");
  } else if (targetAudience === "hukamnama_opted_in") {
    conditions.push("hukamnama_enabled = TRUE");
  } else if (targetAudience === "announcements_opted_in") {
    conditions.push("announcements_enabled = TRUE");
  } else if (targetAudience === "user" && targetUserId) {
    params.push(targetUserId);
    conditions.push(`user_id = $${params.length}`);
  } else if (targetAudience === "admin_test" && targetDeviceId) {
    params.push(targetDeviceId);
    conditions.push(`device_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return {
    sql: `SELECT device_id, user_id, fcm_token FROM mobile_devices ${whereClause}`.trim(),
    params,
  };
};

export const notificationService = {
  async dispatchPersistedNotification(notificationRow) {
    const deliveryMethod = normalizeDeliveryMethod(
      notificationRow.action_params?.deliveryMethod
    );
    const wantsPush = deliveryMethod === "push" || deliveryMethod === "both";
    const wantsInApp = deliveryMethod === "in_app" || deliveryMethod === "both";

    let devices = [];

    if (notificationRow.target_audience === "admin_test") {
      const explicitToken = String(
        notificationRow.action_params?.testFcmToken || ""
      ).trim();
      if (explicitToken) {
        devices = [
          {
            device_id: notificationRow.target_device_id || null,
            fcm_token: explicitToken,
          },
        ];
      } else if (notificationRow.target_device_id) {
        const res = await db.query(
          `SELECT device_id, fcm_token FROM mobile_devices WHERE device_id = $1`,
          [notificationRow.target_device_id]
        );
        devices = res.rows;
      }
    } else {
      const { sql, params } = buildAudienceDevicesQuery({
        targetAudience: notificationRow.target_audience,
        targetUserId: notificationRow.target_user_id,
        targetDeviceId: notificationRow.target_device_id,
        notificationType: notificationRow.type,
        requirePushEnabled: wantsPush,
      });
      const res = await db.query(sql, params);
      devices = res.rows;
    }

    const fcmTokens = wantsPush
      ? devices.map((d) => d.fcm_token).filter(Boolean)
      : [];
    const fcmResult = wantsPush
      ? await fcmService.sendMulticast({
          tokens: fcmTokens,
          title: notificationRow.title,
          body: notificationRow.body,
          imageUrl: notificationRow.image_url,
          data: {
            notificationId: String(notificationRow.id),
            type: notificationRow.type,
            actionRoute: notificationRow.action_route || "Notifications",
            actionParams: notificationRow.action_params || {},
          },
        })
      : {
          configured: fcmService.isConfigured(),
          attempted: 0,
          successCount: 0,
          failureCount: 0,
        };

    const deviceIds = devices.map((d) => d.device_id).filter(Boolean);
    let inAppCount = 0;

    if (wantsInApp && deviceIds.length > 0) {
      const fcmDeliveredFlag =
        wantsPush && fcmResult.configured && fcmResult.successCount > 0;
      const insertRes = await db.query(
        `
        INSERT INTO user_notifications (notification_id, device_id, is_read, delivered_via_fcm)
        SELECT $1::uuid, d_id, FALSE, $3::boolean
        FROM unnest($2::text[]) AS d_id
        ON CONFLICT (notification_id, device_id) DO NOTHING
        `,
        [notificationRow.id, deviceIds, fcmDeliveredFlag]
      );
      inAppCount = insertRes.rowCount || 0;
    }

    const finalStatus =
      wantsPush &&
      !wantsInApp &&
      fcmResult.attempted > 0 &&
      fcmResult.configured &&
      fcmResult.successCount === 0
        ? "failed"
        : "sent";

    const updatedRes = await db.query(
      `
      UPDATE notifications
      SET
        status = $2,
        sent_at = COALESCE(sent_at, CURRENT_TIMESTAMP),
        total_targeted = $3,
        fcm_success_count = $4,
        fcm_failure_count = $5,
        in_app_count = $6,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [
        notificationRow.id,
        finalStatus,
        devices.length,
        fcmResult.successCount,
        fcmResult.failureCount,
        inAppCount,
      ]
    );

    if (notificationRow.type === "hukamnama" && finalStatus === "sent") {
      await db.query(
        `
        DELETE FROM notifications
        WHERE type = 'hukamnama'
          AND id <> $1
        `,
        [notificationRow.id]
      );
    }

    return {
      notification: updatedRes.rows[0],
      fcm: fcmResult,
      inAppDelivered: inAppCount,
    };
  },

  async createAndDispatch({
    title,
    body,
    imageUrl = null,
    type = null,
    notificationType = null,
    targetAudience = "all",
    targetFilter = {},
    targetUserId = null,
    targetDeviceId = null,
    actionRoute = "Notifications",
    actionParams = {},
    scheduledFor = null,
    expiresAt = null,
    dedupeKey = null,
    hukamnamaDate = null,
    isTest = false,
    testFcmToken = null,
    createdBy = null,
  }) {
    const cleanTitle = String(title || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanTitle || !cleanBody) {
      throw new AppError("Notification title and message body are required.", 400);
    }

    const resolvedType = String(type || notificationType || "announcement").trim();

    let normalizedAudience = String(targetAudience || "all").trim();
    if (normalizedAudience === "android") {
      normalizedAudience = "all";
    } else if (normalizedAudience === "hukamnama_subscribers") {
      normalizedAudience = "hukamnama_opted_in";
    } else if (normalizedAudience === "specific_user") {
      normalizedAudience = "user";
    }
    if (isTest) {
      normalizedAudience = "admin_test";
    }

    let resolvedUserId = targetUserId || targetFilter?.userId || null;
    if (normalizedAudience === "user" && !resolvedUserId && targetFilter?.email) {
      const userRes = await db.query(
        `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [String(targetFilter.email).toLowerCase().trim()]
      );
      resolvedUserId = userRes.rows[0]?.id || null;
      if (!resolvedUserId) {
        throw new AppError("Target user email not found.", 404);
      }
    }

    let resolvedDeviceId = targetDeviceId || targetFilter?.deviceId || null;
    if (isTest && !resolvedDeviceId && !testFcmToken) {
      const devRes = await db.query(
        `
        SELECT device_id
        FROM mobile_devices
        WHERE notifications_enabled = TRUE
          AND fcm_token IS NOT NULL
          AND BTRIM(fcm_token) <> ''
        ORDER BY last_seen_at DESC
        LIMIT 1
        `
      );
      resolvedDeviceId = devRes.rows[0]?.device_id || null;
    }

    if (isTest && !testFcmToken && !resolvedDeviceId) {
      throw new AppError(
        "Provide an FCM test device token or register an Android device with notifications enabled first.",
        400
      );
    }

    let cleanImageUrl = imageUrl ? String(imageUrl).trim() : null;
    if (cleanImageUrl) {
      let parsedImg;
      try {
        parsedImg = new URL(cleanImageUrl);
      } catch {
        throw new AppError("Notification image URL must be a valid https:// URL.", 400);
      }
      if (!["http:", "https:"].includes(parsedImg.protocol)) {
        throw new AppError("Notification image URL must use http:// or https://.", 400);
      }
      cleanImageUrl = parsedImg.toString();
    }

    const schedDate = scheduledFor ? new Date(scheduledFor) : null;
    const isScheduledFuture = Boolean(
      schedDate && !Number.isNaN(schedDate.getTime()) && schedDate.getTime() > Date.now() + 5000
    );

    let parsedExpiresAt = null;
    if (expiresAt !== null && expiresAt !== undefined && String(expiresAt).trim() !== "") {
      const expDate = new Date(expiresAt);
      if (Number.isNaN(expDate.getTime())) {
        throw new AppError("Invalid expiry date/time provided.", 400);
      }
      const referenceMs = isScheduledFuture ? schedDate.getTime() : Date.now();
      if (expDate.getTime() <= referenceMs) {
        throw new AppError(
          isScheduledFuture
            ? "Notification expiry time must be after scheduled send time."
            : "Notification expiry time must be in the future.",
          400
        );
      }
      parsedExpiresAt = expDate.toISOString();
    }

    const initialStatus = isScheduledFuture ? "scheduled" : "sending";
    const resolvedDeliveryMethod = normalizeDeliveryMethod(
      actionParams?.deliveryMethod
    );
    const mergedParams = {
      ...(actionParams || {}),
      deliveryMethod: resolvedDeliveryMethod,
      ...(testFcmToken ? { testFcmToken: String(testFcmToken).trim() } : {}),
    };

    const insertSql = dedupeKey
      ? `
        INSERT INTO notifications (
          title, body, image_url, type, target_audience, target_user_id, target_device_id,
          action_route, action_params, status, scheduled_for, expires_at, hukamnama_date, dedupe_key, created_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
        RETURNING *
      `
      : `
        INSERT INTO notifications (
          title, body, image_url, type, target_audience, target_user_id, target_device_id,
          action_route, action_params, status, scheduled_for, expires_at, hukamnama_date, dedupe_key, created_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15)
        RETURNING *
      `;

    const { rows } = await db.query(insertSql, [
      cleanTitle,
      cleanBody,
      cleanImageUrl,
      resolvedType,
      normalizedAudience,
      resolvedUserId,
      resolvedDeviceId,
      actionRoute || "Notifications",
      JSON.stringify(mergedParams),
      initialStatus,
      isScheduledFuture ? schedDate.toISOString() : null,
      parsedExpiresAt,
      hukamnamaDate || null,
      dedupeKey || null,
      createdBy || null,
    ]);

    if (rows.length === 0) {
      return { duplicate: true, notification: null };
    }

    const created = rows[0];
    if (isScheduledFuture) {
      return { duplicate: false, scheduled: true, notification: created };
    }

    const dispatchResult = await this.dispatchPersistedNotification(created);
    return {
      duplicate: false,
      scheduled: false,
      ...dispatchResult,
    };
  },

  async processScheduledNotifications() {
    const claimed = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `
        UPDATE notifications
        SET status = 'sending', updated_at = CURRENT_TIMESTAMP
        WHERE id IN (
          SELECT id FROM notifications
          WHERE status = 'scheduled' AND scheduled_for <= CURRENT_TIMESTAMP
          ORDER BY scheduled_for ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 20
        )
        RETURNING *
        `
      );
      return rows;
    });

    const results = [];
    for (const item of claimed) {
      try {
        results.push(await this.dispatchPersistedNotification(item));
      } catch (err) {
        logger.error(`Scheduled notification ${item.id} dispatch error:`, err.message);
        await db.query(
          `UPDATE notifications SET status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [item.id]
        );
      }
    }
    return results;
  },

  async cancelNotification(id, { admin = null, ipAddress = null } = {}) {
    const { rows } = await db.query(
      `
      UPDATE notifications
      SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status IN ('draft', 'scheduled')
      RETURNING *
      `,
      [id]
    );
    if (!rows[0]) {
      throw new AppError(
        "Notification not found or already sent/cancelled.",
        404
      );
    }
    if (admin) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "notification.cancelled",
        targetType: "notification",
        targetId: id,
        details: { title: rows[0].title },
        ipAddress,
      });
    }
    return rows[0];
  },

  async cancelBulkNotifications(ids = [], { admin = null, ipAddress = null } = {}) {
    const cleanIds = Array.from(
      new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || "").trim()).filter(Boolean))
    );
    if (cleanIds.length === 0) {
      throw new AppError("Select at least one scheduled notification.", 400);
    }

    const { rows } = await db.query(
      `
      UPDATE notifications
      SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE id = ANY($1::uuid[]) AND status IN ('draft', 'scheduled')
      RETURNING id, title
      `,
      [cleanIds]
    );

    if (admin && rows.length > 0) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "notification.bulk_cancelled",
        targetType: "notification",
        targetId: `${rows.length}_items`,
        details: { ids: rows.map((r) => r.id) },
        ipAddress,
      });
    }

    return { cancelledCount: rows.length, cancelledIds: rows.map((r) => r.id) };
  },

  async deleteNotification(id, { admin = null, ipAddress = null } = {}) {
    const { rows } = await db.query(
      `
      DELETE FROM notifications
      WHERE id = $1
      RETURNING id, title, status
      `,
      [id]
    );
    if (!rows[0]) {
      throw new AppError("Notification not found.", 404);
    }
    if (admin) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "notification.deleted",
        targetType: "notification",
        targetId: id,
        details: { title: rows[0].title, previousStatus: rows[0].status },
        ipAddress,
      });
    }
    return rows[0];
  },

  async deleteBulkNotifications(ids = [], { admin = null, ipAddress = null } = {}) {
    const cleanIds = Array.from(
      new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || "").trim()).filter(Boolean))
    );
    if (cleanIds.length === 0) {
      throw new AppError("Select at least one notification to delete.", 400);
    }

    const { rows } = await db.query(
      `
      DELETE FROM notifications
      WHERE id = ANY($1::uuid[])
      RETURNING id, title
      `,
      [cleanIds]
    );

    if (admin && rows.length > 0) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "notification.bulk_deleted",
        targetType: "notification",
        targetId: `${rows.length}_items`,
        details: { ids: rows.map((r) => r.id) },
        ipAddress,
      });
    }

    return { deletedCount: rows.length, deletedIds: rows.map((r) => r.id) };
  },

  async getAdminNotificationContext() {
    const [settingsRes, logsRes] = await Promise.all([
      db.query(
        `SELECT setting_value FROM app_settings WHERE setting_key = 'hukamnama_scheduler' LIMIT 1`
      ),
      db.query(
        `SELECT * FROM hukamnama_dispatch_logs ORDER BY hukamnama_date DESC LIMIT 20`
      ),
    ]);

    return {
      hukamnamaConfig: settingsRes.rows[0]?.setting_value || null,
      hukamnamaLogs: logsRes.rows,
      firebaseConfigured: fcmService.isConfigured(),
    };
  },

  async listAdminNotifications({ limit = 50, offset = 0, status = "", type = "" } = {}) {
    const params = [];
    const where = [];
    if (status) {
      params.push(status);
      where.push(`n.status = $${params.length}`);
    }
    if (type) {
      params.push(type);
      where.push(`n.type = $${params.length}`);
    }
    const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    params.push(Math.min(Math.max(Number(limit) || 50, 1), 100));
    params.push(Math.max(Number(offset) || 0, 0));

    const { rows } = await db.query(
      `
      SELECT n.*, a.name AS created_by_name, a.email AS created_by_email,
             (SELECT COUNT(*)::int FROM user_notifications un WHERE un.notification_id = n.id AND un.is_read = TRUE) AS read_count
      FROM notifications n
      LEFT JOIN admin_users a ON a.id = n.created_by
      ${whereClause}
      ORDER BY COALESCE(n.sent_at, n.scheduled_for, n.created_at) DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
      `,
      params
    );
    return rows;
  },

  // Mobile-facing device registration & notification feed
  async registerDevice({
    deviceId,
    deviceToken = null,
    fcmToken = null,
    platform = "android",
    appVersion = null,
    notificationsEnabled = true,
    hukamnamaEnabled = true,
    announcementsEnabled = true,
    userId = null,
    requireRegistered = false,
  }) {
    const cleanDeviceId = String(deviceId || "").trim();
    if (!cleanDeviceId) {
      throw new AppError("deviceId is required.", 400);
    }

    const existingRes = await db.query(
      `SELECT device_id, user_id, device_token_hash FROM mobile_devices WHERE device_id = $1 LIMIT 1`,
      [cleanDeviceId]
    );
    const existing = existingRes.rows[0] || null;

    if (requireRegistered && !existing) {
      throw new AppError("Invalid or missing device authentication token.", 401);
    }

    let issuedDeviceToken = null;
    let nextTokenHash = existing?.device_token_hash || null;

    if (existing?.device_token_hash) {
      const authorizedByUser = Boolean(
        userId && existing.user_id && String(existing.user_id) === String(userId)
      );
      if (
        !authorizedByUser &&
        !matchesDeviceToken(deviceToken, existing.device_token_hash)
      ) {
        throw new AppError("Invalid or missing device authentication token.", 401);
      }
    } else if (requireRegistered) {
      throw new AppError("Invalid or missing device authentication token.", 401);
    } else {
      issuedDeviceToken = crypto.randomBytes(32).toString("hex");
      nextTokenHash = hashDeviceToken(issuedDeviceToken);
    }

    const { rows } = await db.query(
      `
      INSERT INTO mobile_devices (
        device_id, user_id, fcm_token, device_token_hash, platform, app_version,
        notifications_enabled, hukamnama_enabled, announcements_enabled, last_seen_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (device_id) DO UPDATE SET
        user_id = COALESCE(EXCLUDED.user_id, mobile_devices.user_id),
        fcm_token = COALESCE(EXCLUDED.fcm_token, mobile_devices.fcm_token),
        device_token_hash = COALESCE(mobile_devices.device_token_hash, EXCLUDED.device_token_hash),
        platform = EXCLUDED.platform,
        app_version = COALESCE(EXCLUDED.app_version, mobile_devices.app_version),
        notifications_enabled = EXCLUDED.notifications_enabled,
        hukamnama_enabled = EXCLUDED.hukamnama_enabled,
        announcements_enabled = EXCLUDED.announcements_enabled,
        last_seen_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, device_id, platform, notifications_enabled, hukamnama_enabled, announcements_enabled, last_seen_at
      `,
      [
        cleanDeviceId,
        userId || null,
        fcmToken ? String(fcmToken).trim() : null,
        nextTokenHash,
        platform || "android",
        appVersion || null,
        Boolean(notificationsEnabled),
        Boolean(hukamnamaEnabled),
        Boolean(announcementsEnabled),
      ]
    );

    return {
      device: rows[0],
      deviceToken: issuedDeviceToken,
    };
  },

  async verifyDeviceAccess({ deviceId, deviceToken = null, userId = null }) {
    const cleanDeviceId = String(deviceId || "").trim();
    if (!cleanDeviceId) {
      throw new AppError("deviceId is required.", 400);
    }

    const { rows } = await db.query(
      `SELECT device_id, user_id, device_token_hash FROM mobile_devices WHERE device_id = $1 LIMIT 1`,
      [cleanDeviceId]
    );
    const deviceRow = rows[0] || null;
    if (!deviceRow) {
      throw new AppError("Device is not registered.", 401);
    }

    const authorizedByUser = Boolean(
      userId && deviceRow.user_id && String(deviceRow.user_id) === String(userId)
    );
    if (!authorizedByUser) {
      if (
        !deviceRow.device_token_hash ||
        !matchesDeviceToken(deviceToken, deviceRow.device_token_hash)
      ) {
        throw new AppError("Invalid or missing device authentication token.", 401);
      }
    }

    return cleanDeviceId;
  },

  async listForMobileDevice({
    deviceId,
    deviceToken = null,
    userId = null,
    limit = 50,
  }) {
    const cleanDeviceId = await this.verifyDeviceAccess({
      deviceId,
      deviceToken,
      userId,
    });

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const { rows } = await db.query(
      `
      SELECT
        n.id,
        n.title,
        n.body AS message,
        n.image_url,
        n.type,
        n.action_route,
        n.action_params,
        n.hukamnama_date,
        n.expires_at,
        COALESCE(n.sent_at, n.created_at) AS created_at,
        COALESCE(un.is_read, FALSE) AS is_read,
        un.read_at
      FROM notifications n
      LEFT JOIN user_notifications un
        ON un.notification_id = n.id AND un.device_id = $1
      WHERE n.status = 'sent'
        AND COALESCE(n.action_params->>'deliveryMethod', 'both') <> 'push'
        AND (n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)
        AND (
          n.target_audience IN ('all', 'android', 'hukamnama_opted_in', 'hukamnama_subscribers', 'announcements_opted_in')
          OR (n.target_audience = 'registered' AND $2::uuid IS NOT NULL)
          OR (n.target_audience IN ('user', 'specific_user') AND n.target_user_id = $2::uuid)
          OR (n.target_audience = 'admin_test' AND n.target_device_id = $1)
        )
      ORDER BY COALESCE(n.sent_at, n.created_at) DESC
      LIMIT LEAST($3, 50)
      `,
      [cleanDeviceId, userId || null, safeLimit]
    );

    const unreadCount = rows.filter((item) => !item.is_read).length;
    return {
      notifications: rows,
      unreadCount,
    };
  },

  async markAsRead({ notificationId, deviceId, deviceToken = null, userId = null }) {
    if (!UUID_REGEX.test(String(notificationId || "").trim())) {
      throw new AppError("Valid notificationId UUID is required.", 400);
    }
    const cleanDeviceId = await this.verifyDeviceAccess({
      deviceId,
      deviceToken,
      userId,
    });
    await db.query(
      `
      INSERT INTO user_notifications (notification_id, device_id, is_read, read_at)
      VALUES ($1::uuid, $2, TRUE, CURRENT_TIMESTAMP)
      ON CONFLICT (notification_id, device_id) DO UPDATE SET
        is_read = TRUE,
        read_at = COALESCE(user_notifications.read_at, CURRENT_TIMESTAMP)
      `,
      [notificationId, cleanDeviceId]
    );
    return { notificationId, isRead: true };
  },

  async markAllAsRead({ deviceId, deviceToken = null, userId = null }) {
    const cleanDeviceId = await this.verifyDeviceAccess({
      deviceId,
      deviceToken,
      userId,
    });
    const { notifications } = await this.listForMobileDevice({
      deviceId: cleanDeviceId,
      deviceToken,
      userId,
      limit: 100,
    });
    const ids = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (ids.length > 0) {
      await db.query(
        `
        INSERT INTO user_notifications (notification_id, device_id, is_read, read_at)
        SELECT n_id, $2, TRUE, CURRENT_TIMESTAMP
        FROM unnest($1::uuid[]) AS n_id
        ON CONFLICT (notification_id, device_id) DO UPDATE SET
          is_read = TRUE,
          read_at = COALESCE(user_notifications.read_at, CURRENT_TIMESTAMP)
        `,
        [ids, cleanDeviceId]
      );
    }
    return { markedCount: ids.length };
  },
};

export default notificationService;
