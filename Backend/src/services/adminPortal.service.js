import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import db, { checkDbHealth } from "../config/db.js";
import {
  RAZORPAY_API_BASE_URL,
  getRazorpayCredentials,
  isRazorpayConfigured,
} from "../config/razorpay.js";
import { isFirebaseConfigured } from "../config/firebase.js";
import { hashSessionToken, recordAdminAudit } from "../middleware/adminAuth.js";
import {
  ADMIN_MODULES,
  normalizeAllowedModules,
} from "../constants/adminModules.js";
import {
  EMAIL_REGEX,
  USERNAME_REGEX,
  normalizeUsername,
  validateStrongPassword,
} from "./adminAuth.service.js";
import env from "../config/env.js";
import analyticsService from "./analytics.service.js";
import liveStreamService from "./liveStream.service.js";
import AppError from "../utils/app-error.js";

const BCRYPT_ROUNDS = 12;

const csvEscape = (value) => {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const adminPortalService = {
  // 1. DASHBOARD OVERVIEW
  async getDashboardOverview({ days = 30, requesterRole = "admin" } = {}) {
    const safeDays = Math.min(Math.max(Number(days) || 30, 1), 365);
    const isSuperAdmin = requesterRole === "super_admin";

    await liveStreamService
      .syncEndedYouTubeStreams({ minIntervalMs: 25000 })
      .catch(() => null);

    const [
      usersStatsRes,
      paymentsStatsRes,
      monthlyPaymentsRes,
      notifStatsRes,
      recentTxRes,
      recentAuditRes,
      dailySeriesRes,
      distributionTotalsRes,
      ticketCountsRes,
      analyticsSnapshots,
      devicesStatsRes,
      streamsStatsRes,
      dbHealthy,
    ] = await Promise.all([
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_users,
          COUNT(*) FILTER (WHERE is_suspended = FALSE)::int AS active_accounts,
          COUNT(*) FILTER (WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval)::int AS new_users
        FROM users
        `,
        [safeDays]
      ),
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_transactions,
          COALESCE(SUM(amount_paise) FILTER (WHERE status IN ('captured', 'paid')), 0)::bigint AS total_seva_paise,
          COUNT(*) FILTER (WHERE status IN ('captured', 'paid'))::int AS successful_payments,
          COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_payments,
          COUNT(*) FILTER (WHERE status NOT IN ('captured', 'paid', 'failed'))::int AS pending_payments,
          COUNT(*) FILTER (WHERE frequency = 'monthly' AND status IN ('captured', 'paid'))::int AS active_monthly_subscriptions,
          COALESCE(SUM(amount_paise) FILTER (
            WHERE status IN ('captured', 'paid')
              AND created_at >= date_trunc('month', CURRENT_TIMESTAMP)
          ), 0)::bigint AS current_month_seva_paise
        FROM seva_payments
        `
      ),
      db.query(
        `
        SELECT
          to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
          COUNT(*)::int AS count,
          COALESCE(SUM(amount_paise) FILTER (WHERE status IN ('captured', 'paid')), 0)::bigint AS total_paise
        FROM seva_payments
        GROUP BY 1
        ORDER BY 1 DESC
        LIMIT 6
        `
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status = 'sent')::int AS notifications_sent,
          COUNT(*) FILTER (WHERE status = 'scheduled')::int AS notifications_scheduled,
          COALESCE(SUM(fcm_success_count), 0)::int AS total_fcm_delivered,
          COALESCE(SUM(fcm_failure_count), 0)::int AS total_fcm_failed,
          COALESCE(SUM(in_app_count), 0)::int AS total_in_app_delivered,
          (SELECT COUNT(*)::int FROM mobile_devices WHERE notifications_enabled = TRUE) AS active_devices
        FROM notifications
        `
      ),
      db.query(
        `
        SELECT id, order_id, payment_id, status, amount_paise, currency, method, created_at
        FROM seva_payments
        ORDER BY created_at DESC
        LIMIT 8
        `
      ),
      isSuperAdmin
        ? db.query(
            `
            SELECT id, admin_email, admin_role, action, resource_type, resource_id, created_at
            FROM admin_audit_logs
            ORDER BY created_at DESC
            LIMIT 10
            `
          )
        : Promise.resolve({ rows: [] }),
      db.query(
        `
        WITH days_series AS (
          SELECT generate_series(
            CURRENT_DATE - ($1::int - 1),
            CURRENT_DATE,
            interval '1 day'
          )::date AS day
        )
        SELECT
          to_char(d.day, 'YYYY-MM-DD') AS date,
          COALESCE((
            SELECT SUM(amount_paise)::bigint
            FROM seva_payments sp
            WHERE sp.status IN ('captured', 'paid') AND sp.created_at::date = d.day
          ), 0) AS seva_paise,
          COALESCE((
            SELECT COUNT(*)::int
            FROM users u
            WHERE u.created_at::date = d.day
          ), 0) AS new_users
        FROM days_series d
        ORDER BY d.day ASC
        `,
        [Math.min(safeDays, 90)]
      ),
      db.query(
        `
        SELECT
          COALESCE(SUM(amount_paise) FILTER (WHERE verification_status = 'verified'), 0)::bigint AS verified_distributed_paise
        FROM seva_distributions
        `
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status = 'open')::int AS open_tickets,
          COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_tickets,
          COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_tickets
        FROM support_tickets
        `
      ),
      analyticsService.getOverviewSnapshots(),
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_devices,
          COUNT(*) FILTER (WHERE fcm_token IS NOT NULL AND BTRIM(fcm_token) <> '' AND notifications_enabled = TRUE)::int AS fcm_ready_devices,
          COUNT(*) FILTER (WHERE last_seen_at >= CURRENT_TIMESTAMP - interval '15 minutes')::int AS online_15m
        FROM mobile_devices
        `
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status = 'live')::int AS live_count,
          COUNT(*) FILTER (WHERE status = 'scheduled')::int AS scheduled_count,
          COUNT(*) FILTER (WHERE status = 'ended')::int AS ended_count
        FROM live_streams
        `
      ),
      checkDbHealth(),
    ]);

    const activeDevices = isSuperAdmin ? Number(analyticsSnapshots.activeDevices || 0) : null;
    const activeAccounts = usersStatsRes.rows[0]?.active_accounts || 0;
    const devRow = devicesStatsRes.rows[0] || {};
    const streamRow = streamsStatsRes.rows[0] || {};
    const ticketRow = ticketCountsRes.rows[0] || {};
    const liveUsersNow = isSuperAdmin ? Number(analyticsSnapshots.liveUsersNow || 0) : null;

    return {
      rangeDays: safeDays,
      kpis: {
        liveUsersNow,
        liveUsers: liveUsersNow,
        liveUsersLastUpdated: isSuperAdmin ? analyticsSnapshots.liveUsersLastUpdated : null,
        totalUsers: analyticsSnapshots.totalRegisteredUsers,
        totalRegisteredUsers: analyticsSnapshots.totalRegisteredUsers,
        totalActiveUsers: analyticsSnapshots.totalActiveUsers,
        activeUsers: Math.max(
          analyticsSnapshots.mau,
          activeAccounts,
          notifStatsRes.rows[0]?.active_devices || 0
        ),
        activeRegisteredUsers: activeAccounts,
        activeDevices,
        totalRegisteredDevices: Number(devRow.total_devices || 0),
        fcmReadyDevices: Number(devRow.fcm_ready_devices || 0),
        dau: analyticsSnapshots.dau,
        wau: analyticsSnapshots.wau,
        mau: analyticsSnapshots.mau,
        newUsersToday: analyticsSnapshots.newUsersToday,
        newUsersThisWeek: analyticsSnapshots.newUsersThisWeek,
        newUsersThisMonth: analyticsSnapshots.newUsersThisMonth,
        weeklyGrowthPercent: analyticsSnapshots.weeklyGrowthPercent,
        registeredMau: analyticsSnapshots.registeredMau,
        anonymousMau: analyticsSnapshots.anonymousMau,
        newUsers: usersStatsRes.rows[0]?.new_users || 0,
        totalSevaPaise: Number(paymentsStatsRes.rows[0]?.total_seva_paise || 0),
        currentMonthSevaPaise: Number(
          paymentsStatsRes.rows[0]?.current_month_seva_paise || 0
        ),
        successfulPayments: paymentsStatsRes.rows[0]?.successful_payments || 0,
        failedPayments: paymentsStatsRes.rows[0]?.failed_payments || 0,
        pendingPayments: paymentsStatsRes.rows[0]?.pending_payments || 0,
        activeMonthlySubscriptions:
          paymentsStatsRes.rows[0]?.active_monthly_subscriptions || 0,
        notificationsSent: notifStatsRes.rows[0]?.notifications_sent || 0,
        notificationsScheduled: notifStatsRes.rows[0]?.notifications_scheduled || 0,
        totalFcmDelivered: Number(notifStatsRes.rows[0]?.total_fcm_delivered || 0),
        totalFcmFailed: Number(notifStatsRes.rows[0]?.total_fcm_failed || 0),
        totalInAppDelivered: Number(notifStatsRes.rows[0]?.total_in_app_delivered || 0),
        liveStreamsActive: Number(streamRow.live_count || 0),
        liveStreamsScheduled: Number(streamRow.scheduled_count || 0),
        liveStreamsEnded: Number(streamRow.ended_count || 0),
        verifiedDistributedPaise: Number(
          distributionTotalsRes.rows[0]?.verified_distributed_paise || 0
        ),
        openSupportTickets: ticketRow.open_tickets || 0,
        inProgressSupportTickets: ticketRow.in_progress_tickets || 0,
        resolvedSupportTickets: ticketRow.resolved_tickets || 0,
      },
      apiHealth: {
        database: dbHealthy ? "connected" : "disconnected",
        firebaseConfigured: isFirebaseConfigured(),
        razorpayConfigured: isRazorpayConfigured(),
        serverTime: new Date().toISOString(),
      },
      breakdowns: {
        feedbackStatus: [
          { label: "Open", count: Number(ticketRow.open_tickets || 0) },
          { label: "In Progress", count: Number(ticketRow.in_progress_tickets || 0) },
          { label: "Resolved", count: Number(ticketRow.resolved_tickets || 0) },
        ],
        streamStatus: [
          { label: "Live", count: Number(streamRow.live_count || 0) },
          { label: "Scheduled", count: Number(streamRow.scheduled_count || 0) },
          { label: "Ended", count: Number(streamRow.ended_count || 0) },
        ],
        notificationDelivery: [
          { label: "FCM Sent", count: Number(notifStatsRes.rows[0]?.total_fcm_delivered || 0) },
          { label: "FCM Failed", count: Number(notifStatsRes.rows[0]?.total_fcm_failed || 0) },
          { label: "In-App", count: Number(notifStatsRes.rows[0]?.total_in_app_delivered || 0) },
        ],
      },
      monthlyStats: monthlyPaymentsRes.rows.reverse(),
      dailySeries: dailySeriesRes.rows,
      recentTransactions: recentTxRes.rows,
      recentAuditActivity: recentAuditRes.rows,
    };
  },

  // 2. SEVA & PAYMENT MANAGEMENT
  async listPayments({
    search = "",
    status = "",
    startDate = "",
    endDate = "",
    limit = 50,
    offset = 0,
  } = {}) {
    const where = [];
    const params = [];

    if (status) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(order_id ILIKE $${params.length} OR payment_id ILIKE $${params.length} OR record_key ILIKE $${params.length})`
      );
    }
    if (startDate) {
      params.push(startDate);
      where.push(`created_at::date >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      where.push(`created_at::date <= $${params.length}::date`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const [itemsRes, summaryRes] = await Promise.all([
      db.query(
        `
        SELECT * FROM seva_payments
        ${whereSql}
        ORDER BY created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, safeLimit, safeOffset]
      ),
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_count,
          COALESCE(SUM(amount_paise) FILTER (WHERE status IN ('captured', 'paid')), 0)::bigint AS verified_total_paise,
          COUNT(*) FILTER (WHERE status IN ('captured', 'paid'))::int AS success_count,
          COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count,
          COUNT(*) FILTER (WHERE reconciled_at IS NOT NULL)::int AS reconciled_count
        FROM seva_payments
        ${whereSql}
        `,
        params
      ),
    ]);

    return {
      payments: itemsRes.rows,
      summary: summaryRes.rows[0],
    };
  },

  async getPaymentById(id) {
    const { rows } = await db.query(
      `SELECT * FROM seva_payments WHERE id = $1 LIMIT 1`,
      [id]
    );
    if (!rows[0]) {
      throw new AppError("Payment transaction record not found.", 404);
    }
    return rows[0];
  },

  async reconcilePayment(id, { adminNotes = "", admin, ipAddress = null }) {
    const existing = await this.getPaymentById(id);
    const { rows } = await db.query(
      `
      UPDATE seva_payments
      SET
        reconciled_at = CURRENT_TIMESTAMP,
        reconciled_by = $2,
        admin_notes = COALESCE(NULLIF($3, ''), admin_notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [id, admin.id, adminNotes ? String(adminNotes).trim() : ""]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "payment.reconciled",
      targetType: "seva_payment",
      targetId: existing.order_id || existing.payment_id || existing.id,
      details: { notes: adminNotes || null },
      ipAddress,
    });

    return rows[0];
  },

  async refundPayment(
    id,
    { amountPaise = null, reason = "", admin, ipAddress = null },
    { fetchImpl = fetch } = {}
  ) {
    const payment = await this.getPaymentById(id);
    if (!["captured", "paid"].includes(payment.status)) {
      throw new AppError(
        "Only verified captured/paid transactions can be refunded.",
        400
      );
    }
    if (!payment.payment_id) {
      throw new AppError(
        "Razorpay payment_id is missing on this record.",
        400
      );
    }
    if (!isRazorpayConfigured()) {
      throw new AppError(
        "Razorpay credentials are not configured on the backend.",
        503
      );
    }

    const refundAmount =
      amountPaise && Number(amountPaise) > 0
        ? Math.min(Number(amountPaise), payment.amount_paise || Number(amountPaise))
        : payment.amount_paise;

    const { keyId, keySecret } = getRazorpayCredentials();
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

    const rzpRes = await fetchImpl(
      `${RAZORPAY_API_BASE_URL}/payments/${encodeURIComponent(payment.payment_id)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: refundAmount,
          notes: {
            reason: reason || "Admin initiated refund",
            adminEmail: admin.email,
          },
        }),
      }
    );

    const rzpPayload = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpPayload?.id) {
      throw new AppError(
        rzpPayload?.error?.description ||
          "Razorpay rejected the refund request.",
        502
      );
    }

    const { rows } = await db.query(
      `
      UPDATE seva_payments
      SET
        refund_status = $2,
        refund_id = $3,
        refund_amount_paise = $4,
        refunded_at = CURRENT_TIMESTAMP,
        admin_notes = COALESCE(NULLIF($5, ''), admin_notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [
        id,
        rzpPayload.status || "processed",
        rzpPayload.id,
        rzpPayload.amount || refundAmount,
        reason || "",
      ]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "payment.refunded",
      targetType: "seva_payment",
      targetId: payment.payment_id,
      details: {
        refundId: rzpPayload.id,
        refundAmountPaise: rzpPayload.amount || refundAmount,
      },
      ipAddress,
    });

    return rows[0];
  },

  async exportPaymentsCsv(filters = {}) {
    const { payments } = await this.listPayments({ ...filters, limit: 200, offset: 0 });
    const headers = [
      "ID",
      "Order ID",
      "Razorpay Payment ID",
      "Status",
      "Amount (INR)",
      "Currency",
      "Type",
      "Method",
      "Reconciled At",
      "Refund Status",
      "Refund ID",
      "Created At",
    ];
    const lines = [headers.join(",")];
    for (const p of payments) {
      lines.push(
        [
          p.id,
          p.order_id || "",
          p.payment_id || "",
          p.status,
          p.amount_paise ? (p.amount_paise / 100).toFixed(2) : "0.00",
          p.currency || "INR",
          p.frequency || "one_time",
          p.method || "",
          p.reconciled_at || "",
          p.refund_status || "",
          p.refund_id || "",
          p.created_at,
        ]
          .map(csvEscape)
          .join(",")
      );
    }
    return lines.join("\n");
  },

  // 3. SEVA DISTRIBUTION & TRANSPARENCY
  async getDistributionsSummary() {
    const [totalsRes, allocSettingRes, distTotalsRes, distRowsRes] =
      await Promise.all([
        db.query(
          `
          SELECT
            COALESCE(SUM(amount_paise) FILTER (WHERE status IN ('captured', 'paid')), 0)::bigint AS total_received_paise,
            COALESCE(SUM(refund_amount_paise) FILTER (WHERE refund_status IN ('processed', 'pending')), 0)::bigint AS total_refunded_paise
          FROM seva_payments
          `
        ),
        db.query(
          `SELECT setting_value FROM app_settings WHERE setting_key = 'seva_allocation' LIMIT 1`
        ),
        db.query(
          `
          SELECT
            COALESCE(SUM(amount_paise) FILTER (WHERE verification_status = 'verified'), 0)::bigint AS verified_distributed_paise,
            COALESCE(SUM(amount_paise) FILTER (WHERE verification_status = 'pending'), 0)::bigint AS pending_distribution_paise
          FROM seva_distributions
          `
        ),
        db.query(
          `
          SELECT d.*, c.name AS created_by_name, v.name AS verified_by_name
          FROM seva_distributions d
          LEFT JOIN admin_users c ON c.id = d.created_by
          LEFT JOIN admin_users v ON v.id = d.verified_by
          ORDER BY d.distribution_date DESC, d.created_at DESC
          `
        ),
      ]);

    const totalReceivedPaise = Math.max(
      0,
      Number(totalsRes.rows[0]?.total_received_paise || 0) -
        Number(totalsRes.rows[0]?.total_refunded_paise || 0)
    );
    const allocConfig = allocSettingRes.rows[0]?.setting_value || {
      developmentSharePercent: 30,
    };
    const devSharePct = Math.min(
      Math.max(Number(allocConfig.developmentSharePercent ?? 30), 0),
      100
    );
    const allocatedDevelopmentPaise = Math.round(
      (totalReceivedPaise * devSharePct) / 100
    );
    const distributablePoolPaise =
      totalReceivedPaise - allocatedDevelopmentPaise;
    const verifiedDistributedPaise = Number(
      distTotalsRes.rows[0]?.verified_distributed_paise || 0
    );
    const pendingDistributionPaise = Number(
      distTotalsRes.rows[0]?.pending_distribution_paise || 0
    );
    const availableForDistributionPaise = Math.max(
      0,
      distributablePoolPaise - verifiedDistributedPaise
    );

    return {
      summary: {
        totalReceivedPaise,
        developmentSharePercent: devSharePct,
        allocatedDevelopmentPaise,
        distributablePoolPaise,
        verifiedDistributedPaise,
        pendingDistributionPaise,
        availableForDistributionPaise,
      },
      distributions: distRowsRes.rows,
    };
  },

  async createDistribution({
    societyName,
    amountRupees,
    distributionDate,
    transferReference,
    notes = "",
    supportingRecord = "",
    admin,
    ipAddress = null,
  }) {
    const cleanSociety = String(societyName || "").trim();
    const cleanRef = String(transferReference || "").trim();
    const amountPaise = Math.round(Number(amountRupees) * 100);

    if (
      !cleanSociety ||
      !cleanRef ||
      !distributionDate ||
      !Number.isFinite(amountPaise) ||
      amountPaise <= 0
    ) {
      throw new AppError(
        "Gurdwara society name, positive amount, distribution date, and transfer reference are required.",
        400
      );
    }

    const { rows } = await db.query(
      `
      INSERT INTO seva_distributions (
        society_name, amount_paise, distribution_date, transfer_reference,
        verification_status, notes, supporting_record, created_by
      )
      VALUES ($1, $2, $3::date, $4, 'pending', $5, $6, $7)
      RETURNING *
      `,
      [
        cleanSociety,
        amountPaise,
        distributionDate,
        cleanRef,
        notes || null,
        supportingRecord || null,
        admin.id,
      ]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "distribution.created",
      targetType: "seva_distribution",
      targetId: rows[0].id,
      details: { societyName: cleanSociety, amountPaise, transferReference: cleanRef },
      ipAddress,
    });

    return rows[0];
  },

  async verifyDistribution(
    id,
    { verificationStatus, notes = "", admin, ipAddress = null }
  ) {
    if (!["verified", "rejected"].includes(verificationStatus)) {
      throw new AppError(
        "verificationStatus must be 'verified' or 'rejected'.",
        400
      );
    }

    const { rows } = await db.query(
      `
      UPDATE seva_distributions
      SET
        verification_status = $2,
        notes = COALESCE(NULLIF($3, ''), notes),
        verified_by = $4,
        verified_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [id, verificationStatus, notes ? String(notes).trim() : "", admin.id]
    );

    if (!rows[0]) {
      throw new AppError("Distribution record not found.", 404);
    }

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: `distribution.${verificationStatus}`,
      targetType: "seva_distribution",
      targetId: id,
      details: { notes: notes || null },
      ipAddress,
    });

    return rows[0];
  },

  // 4. APP CONTENT MANAGEMENT
  async listContent({ contentType = "", status = "" } = {}) {
    const where = [];
    const params = [];
    if (contentType) {
      params.push(contentType);
      where.push(`content_type = $${params.length}`);
    }
    if (status) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await db.query(
      `SELECT * FROM app_contents ${whereSql} ORDER BY priority DESC, updated_at DESC`,
      params
    );
    return rows;
  },

  async getContentRuntimeSettings() {
    const { rows } = await db.query(
      `
      SELECT setting_key, setting_value
      FROM app_settings
      WHERE setting_key IN ('live_kirtan', 'maintenance_banner', 'app_update_policy')
      `
    );
    const map = {};
    for (const row of rows) {
      map[row.setting_key] = row.setting_value;
    }
    return {
      liveKirtan: map.live_kirtan || null,
      maintenanceBanner: map.maintenance_banner || null,
      appUpdatePolicy: map.app_update_policy || null,
    };
  },

  async listPublishedContentForMobile() {
    const [itemsRes, settingsRes] = await Promise.all([
      db.query(
        `
        SELECT id, content_type, title, body, image_url, action_label, action_route, priority, metadata, published_at
        FROM app_contents
        WHERE (
          status = 'published'
          OR (status = 'scheduled' AND scheduled_for <= CURRENT_TIMESTAMP)
        )
        AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
        ORDER BY priority DESC, published_at DESC NULLS LAST, created_at DESC
        LIMIT 20
        `
      ),
      db.query(
        `
        SELECT setting_key, setting_value
        FROM app_settings
        WHERE setting_key IN ('live_kirtan', 'maintenance_banner', 'app_update_policy')
        `
      ),
    ]);

    const runtimeConfig = {};
    for (const s of settingsRes.rows) {
      runtimeConfig[s.setting_key] = s.setting_value;
    }

    return {
      items: itemsRes.rows,
      runtimeConfig,
    };
  },

  async createContent(payload, { admin, ipAddress = null }) {
    const title = String(payload.title || "").trim();
    const contentType = String(payload.contentType || "announcement").trim();
    const status = String(payload.status || "draft").trim();
    if (!title) {
      throw new AppError("Content title is required.", 400);
    }

    const { rows } = await db.query(
      `
      INSERT INTO app_contents (
        content_type, title, body, image_url, action_label, action_route,
        status, priority, scheduled_for, expires_at, published_at, metadata,
        created_by, updated_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$13)
      RETURNING *
      `,
      [
        contentType,
        title,
        payload.body || null,
        payload.imageUrl || null,
        payload.actionLabel || null,
        payload.actionRoute || null,
        status,
        Number(payload.priority) || 0,
        payload.scheduledFor || null,
        payload.expiresAt || null,
        status === "published" ? new Date().toISOString() : null,
        JSON.stringify(payload.metadata || {}),
        admin.id,
      ]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "content.created",
      targetType: "app_content",
      targetId: rows[0].id,
      details: { contentType, status, title },
      ipAddress,
    });

    return rows[0];
  },

  async updateContent(id, payload, { admin, ipAddress = null }) {
    const status = payload.status || null;
    const { rows } = await db.query(
      `
      UPDATE app_contents
      SET
        content_type = COALESCE($2, content_type),
        title = COALESCE($3, title),
        body = COALESCE($4, body),
        image_url = COALESCE($5, image_url),
        action_label = COALESCE($6, action_label),
        action_route = COALESCE($7, action_route),
        status = COALESCE($8, status),
        priority = COALESCE($9, priority),
        scheduled_for = COALESCE($10, scheduled_for),
        expires_at = COALESCE($11, expires_at),
        published_at = CASE
          WHEN $8 = 'published' AND published_at IS NULL THEN CURRENT_TIMESTAMP
          ELSE published_at
        END,
        metadata = COALESCE($12::jsonb, metadata),
        updated_by = $13,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [
        id,
        payload.contentType || null,
        payload.title || null,
        payload.body ?? null,
        payload.imageUrl ?? null,
        payload.actionLabel ?? null,
        payload.actionRoute ?? null,
        status,
        payload.priority !== undefined ? Number(payload.priority) : null,
        payload.scheduledFor ?? null,
        payload.expiresAt ?? null,
        payload.metadata ? JSON.stringify(payload.metadata) : null,
        admin.id,
      ]
    );
    if (!rows[0]) {
      throw new AppError("Content item not found.", 404);
    }

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "content.updated",
      targetType: "app_content",
      targetId: id,
      details: { status: rows[0].status },
      ipAddress,
    });

    return rows[0];
  },

  async deleteContent(id, { admin, ipAddress = null }) {
    const { rows } = await db.query(
      `DELETE FROM app_contents WHERE id = $1 RETURNING id, title`,
      [id]
    );
    if (!rows[0]) {
      throw new AppError("Content item not found.", 404);
    }
    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "content.deleted",
      targetType: "app_content",
      targetId: id,
      details: { title: rows[0].title },
      ipAddress,
    });
    return { deleted: true, id };
  },

  // 5. USER MANAGEMENT (privacy-minimized)
  async listUsers({ search = "", status = "", limit = 50, offset = 0 } = {}) {
    const where = [];
    const params = [];
    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`
      );
    }
    if (status === "active") {
      where.push("u.is_suspended = FALSE");
    } else if (status === "suspended") {
      where.push("u.is_suspended = TRUE");
    } else if (status === "verified") {
      where.push("u.is_verified = TRUE");
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const { rows } = await db.query(
      `
      SELECT
        u.id,
        u.name,
        u.email,
        u.is_verified,
        u.is_suspended,
        u.created_at,
        u.last_active_at,
        (SELECT COUNT(*)::int FROM bookmarks b WHERE b.user_id = u.id) AS bookmarks_count,
        (SELECT COUNT(*)::int FROM personal_notes pn WHERE pn.user_id = u.id) AS notes_count,
        (SELECT COUNT(*)::int FROM support_tickets st WHERE st.user_id = u.id) AS tickets_count,
        (SELECT COUNT(*)::int FROM mobile_devices md WHERE md.user_id = u.id) AS linked_devices_count
      FROM users u
      ${whereSql}
      ORDER BY u.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `,
      [...params, safeLimit, safeOffset]
    );
    return rows;
  },

  async getUserDetail(userId) {
    const [userRes, progressRes, ticketsRes, devicesRes] = await Promise.all([
      db.query(
        `SELECT id, name, email, is_verified, is_suspended, created_at, updated_at, last_active_at FROM users WHERE id = $1 LIMIT 1`,
        [userId]
      ),
      db.query(
        `SELECT source, current_page, total_pages, completed_cycles, last_read_at FROM reading_progress WHERE user_id = $1`,
        [userId]
      ),
      db.query(
        `SELECT id, category, subject, status, created_at, responded_at FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [userId]
      ),
      db.query(
        `SELECT device_id, platform, app_version, notifications_enabled, hukamnama_enabled, last_seen_at FROM mobile_devices WHERE user_id = $1`,
        [userId]
      ),
    ]);

    if (!userRes.rows[0]) {
      throw new AppError("User account not found.", 404);
    }

    return {
      user: userRes.rows[0],
      readingProgress: progressRes.rows,
      supportHistory: ticketsRes.rows,
      devices: devicesRes.rows,
    };
  },

  async updateUserStatus(userId, { isSuspended, admin, ipAddress = null }) {
    const { rows } = await db.query(
      `
      UPDATE users
      SET is_suspended = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, name, email, is_verified, is_suspended, created_at
      `,
      [userId, Boolean(isSuspended)]
    );
    if (!rows[0]) {
      throw new AppError("User account not found.", 404);
    }

    if (Boolean(isSuspended)) {
      await db.query(
        `UPDATE refresh_tokens SET is_revoked = TRUE WHERE user_id = $1`,
        [userId]
      );
    }

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: isSuspended ? "user.suspended" : "user.reactivated",
      targetType: "user",
      targetId: userId,
      details: { email: rows[0].email },
      ipAddress,
    });

    return rows[0];
  },

  // 6. FEEDBACK & SUPPORT
  async createMobileFeedbackTicket({
    userId = null,
    deviceId = null,
    contactEmail = null,
    category = "feedback",
    subject,
    message,
    appVersion = null,
  }) {
    const cleanSubject = String(subject || "").trim();
    const cleanMessage = String(message || "").trim();
    if (!cleanSubject || !cleanMessage) {
      throw new AppError("Subject and message are required.", 400);
    }
    const allowedCat = ["feedback", "bug", "feature", "support"].includes(category)
      ? category
      : "feedback";

    const { rows } = await db.query(
      `
      INSERT INTO support_tickets (
        user_id, device_id, contact_email, category, subject, message, app_version, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'open')
      RETURNING id, category, subject, status, created_at
      `,
      [
        userId || null,
        deviceId || null,
        contactEmail ? String(contactEmail).trim() : null,
        allowedCat,
        cleanSubject,
        cleanMessage,
        appVersion || null,
      ]
    );
    return rows[0];
  },

  async listSupportTickets({ status = "", category = "" } = {}) {
    const where = [];
    const params = [];
    if (status) {
      params.push(status);
      where.push(`t.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      where.push(`t.category = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const { rows } = await db.query(
      `
      SELECT t.*, u.name AS user_name, u.email AS user_email, r.name AS responded_by_name
      FROM support_tickets t
      LEFT JOIN users u ON u.id = t.user_id
      LEFT JOIN admin_users r ON r.id = t.responded_by
      ${whereSql}
      ORDER BY t.created_at DESC
      LIMIT 150
      `,
      params
    );
    return {
      tickets: rows,
      total: rows.length,
    };
  },

  async bulkUpdateSupportTickets({
    ticketIds = [],
    status,
    internalNotes = undefined,
    admin,
    ipAddress = null,
  }) {
    const validStatuses = ["open", "in_progress", "resolved"];
    if (!validStatuses.includes(status)) {
      throw new AppError("Status must be open, in_progress, or resolved.", 400);
    }
    const cleanIds = Array.from(
      new Set((Array.isArray(ticketIds) ? ticketIds : []).map((x) => String(x || "").trim()).filter(Boolean))
    );
    if (cleanIds.length === 0) {
      throw new AppError("Select at least one support ticket.", 400);
    }

    const { rows } = await db.query(
      `
      UPDATE support_tickets
      SET
        status = $2,
        internal_notes = COALESCE(NULLIF($3, ''), internal_notes),
        responded_by = $4,
        responded_at = COALESCE(responded_at, CURRENT_TIMESTAMP),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ANY($1::uuid[])
      RETURNING id, status
      `,
      [cleanIds, status, internalNotes ? String(internalNotes).trim() : "", admin.id]
    );

    if (rows.length > 0) {
      await recordAdminAudit({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "ticket.bulk_updated",
        targetType: "support_ticket",
        targetId: `${rows.length}_tickets`,
        details: { status, ids: rows.map((r) => r.id) },
        ipAddress,
      });
    }

    return { updatedCount: rows.length, status };
  },

  async listDevices({
    search = "",
    platform = "",
    pushState = "",
    limit = 50,
    offset = 0,
  } = {}) {
    const where = [];
    const params = [];
    if (platform) {
      params.push(String(platform).trim().toLowerCase());
      where.push(`LOWER(md.platform) = $${params.length}`);
    }
    if (pushState === "fcm_ready") {
      where.push(`md.fcm_token IS NOT NULL AND BTRIM(md.fcm_token) <> '' AND md.notifications_enabled = TRUE`);
    } else if (pushState === "missing_token") {
      where.push(`md.fcm_token IS NULL OR BTRIM(md.fcm_token) = ''`);
    } else if (pushState === "disabled") {
      where.push(`md.notifications_enabled = FALSE`);
    }
    if (search) {
      params.push(`%${String(search).trim()}%`);
      where.push(`(md.device_id ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const [rowsRes, countRes] = await Promise.all([
      db.query(
        `
        SELECT
          md.id,
          md.device_id,
          md.user_id,
          u.email AS user_email,
          md.platform,
          md.app_version,
          md.notifications_enabled,
          md.hukamnama_enabled,
          md.announcements_enabled,
          md.last_seen_at,
          md.created_at,
          (md.fcm_token IS NOT NULL AND BTRIM(md.fcm_token) <> '') AS has_fcm_token,
          CASE
            WHEN md.fcm_token IS NOT NULL AND LENGTH(BTRIM(md.fcm_token)) >= 8
            THEN '...' || RIGHT(BTRIM(md.fcm_token), 8)
            ELSE NULL
          END AS fcm_token_preview
        FROM mobile_devices md
        LEFT JOIN users u ON u.id = md.user_id
        ${whereSql}
        ORDER BY md.last_seen_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, safeLimit, safeOffset]
      ),
      db.query(
        `
        SELECT COUNT(*)::int AS total
        FROM mobile_devices md
        LEFT JOIN users u ON u.id = md.user_id
        ${whereSql}
        `,
        params
      ),
    ]);

    return {
      devices: rowsRes.rows,
      pagination: {
        total: Number(countRes.rows[0]?.total || 0),
        limit: safeLimit,
        offset: safeOffset,
      },
    };
  },

  async clearDeviceFcmToken(deviceId, { admin, ipAddress = null }) {
    const cleanId = String(deviceId || "").trim();
    if (!cleanId) {
      throw new AppError("deviceId is required.", 400);
    }
    const { rows } = await db.query(
      `
      UPDATE mobile_devices
      SET fcm_token = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE device_id = $1
      RETURNING id, device_id
      `,
      [cleanId]
    );
    if (!rows[0]) {
      throw new AppError("Device record not found.", 404);
    }

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "device.fcm_token_cleared",
      targetType: "mobile_device",
      targetId: cleanId,
      ipAddress,
    });

    return { cleared: true, deviceId: cleanId };
  },

  async updateSupportTicket(
    id,
    { status, adminResponse = "", internalNotes = "", admin, ipAddress = null }
  ) {
    const validStatuses = ["open", "in_progress", "resolved"];
    if (status && !validStatuses.includes(status)) {
      throw new AppError("Status must be open, in_progress, or resolved.", 400);
    }

    const { rows } = await db.query(
      `
      UPDATE support_tickets
      SET
        status = COALESCE($2, status),
        admin_response = COALESCE($3, admin_response),
        internal_notes = COALESCE($4, internal_notes),
        responded_by = CASE WHEN $3 IS NOT NULL AND $3 <> '' THEN $5 ELSE responded_by END,
        responded_at = CASE WHEN $3 IS NOT NULL AND $3 <> '' THEN CURRENT_TIMESTAMP ELSE responded_at END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
      `,
      [
        id,
        status || null,
        adminResponse !== undefined ? adminResponse : null,
        internalNotes !== undefined ? internalNotes : null,
        admin.id,
      ]
    );
    if (!rows[0]) {
      throw new AppError("Support ticket not found.", 404);
    }

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "ticket.updated",
      targetType: "support_ticket",
      targetId: id,
      details: { status: rows[0].status },
      ipAddress,
    });

    return rows[0];
  },

  // 7. SETTINGS, ADMIN ACCOUNTS, HEALTH, WEBHOOK LOGS, AUDIT LOGS & REPORTS
  async getSettingsAndReports({ requesterRole }) {
    const isSuperAdmin = requesterRole === "super_admin";
    const [
      settingsRes,
      webhooksRes,
      auditRes,
      hukamnamaLogsRes,
      dbHealthy,
      adminsRes,
    ] = await Promise.all([
      db.query(
        `SELECT setting_key, setting_value, updated_at FROM app_settings WHERE setting_key NOT LIKE 'hukamnama_cache:%' ORDER BY setting_key`
      ),
      db.query(
        `
        SELECT id, event_id, event_type, payment_id, order_id, processing_status, processed_at
        FROM razorpay_webhook_events
        ORDER BY processed_at DESC
        LIMIT 40
        `
      ),
      isSuperAdmin
        ? db.query(
            `
            SELECT id, admin_email, admin_role, action, resource_type, resource_id, details, ip_address, created_at
            FROM admin_audit_logs
            ORDER BY created_at DESC
            LIMIT 60
            `
          )
        : Promise.resolve({ rows: [] }),
      db.query(
        `SELECT * FROM hukamnama_dispatch_logs ORDER BY hukamnama_date DESC LIMIT 20`
      ),
      checkDbHealth(),
      isSuperAdmin
        ? db.query(
            `
            SELECT id, username, name, email, role, allowed_modules, is_active, locked_until, failed_login_attempts, last_login_at, created_at
            FROM admin_users
            ORDER BY created_at ASC
            `
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const settingsMap = {};
    for (const row of settingsRes.rows) {
      settingsMap[row.setting_key] = row.setting_value;
    }

    const formattedAdmins = adminsRes.rows.map((row) => ({
      ...row,
      allowedModules: normalizeAllowedModules(row.allowed_modules, row.role),
    }));

    return {
      settings: settingsMap,
      serviceHealth: {
        database: dbHealthy ? "connected" : "disconnected",
        razorpayConfigured: isRazorpayConfigured(),
        razorpayMode: String(process.env.RAZORPAY_KEY_ID || "").startsWith("rzp_live_")
          ? "live"
          : "test",
        firebaseConfigured: isFirebaseConfigured(),
        gurbaniProvider: env.GURBANI_PROVIDER || "igranth",
        emailDeliveryMode: env.OTP_DELIVERY_MODE || "console",
        hukamnamaTimezone: env.HUKAMNAMA_CHECK_TIMEZONE || "Asia/Kolkata",
        uptimeSeconds: Math.floor(process.uptime()),
        serverTime: new Date().toISOString(),
      },
      admins: formattedAdmins,
      webhookDeliveries: webhooksRes.rows,
      auditLogs: isSuperAdmin ? auditRes.rows : [],
      hukamnamaLogs: hukamnamaLogsRes.rows,
    };
  },

  async getReportsOverview({ requesterRole }) {
    const [dashboard, dist, notificationsCountRes, settingsReport] =
      await Promise.all([
        this.getDashboardOverview({ days: 90, requesterRole }),
        this.getDistributionsSummary(),
        db.query(
          `
          SELECT
            COUNT(*)::int AS total_notifications,
            COALESCE(SUM(fcm_success_count), 0)::bigint AS total_delivered_fcm
          FROM notifications
          `
        ),
        this.getSettingsAndReports({ requesterRole }),
      ]);

    return {
      dashboard,
      distributions: dist,
      notificationsSummary: {
        totalCount: Number(
          notificationsCountRes.rows[0]?.total_notifications || 0
        ),
        totalDeliveredFcm: Number(
          notificationsCountRes.rows[0]?.total_delivered_fcm || 0
        ),
      },
      settings: settingsReport,
    };
  },

  async getAccessControlOverview() {
    const [adminsRes, auditRes] = await Promise.all([
      db.query(
        `
        SELECT id, username, name, email, role, allowed_modules, is_active,
               failed_login_attempts, locked_until, last_login_at, created_at, updated_at
        FROM admin_users
        ORDER BY CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END, created_at ASC
        `
      ),
      db.query(
        `
        SELECT id, admin_email, admin_role, action, resource_type, resource_id, details, ip_address, created_at
        FROM admin_audit_logs
        ORDER BY created_at DESC
        LIMIT 80
        `
      ),
    ]);

    const admins = adminsRes.rows.map((row) => ({
      id: row.id,
      username: row.username || null,
      name: row.name,
      email: row.email,
      role: row.role,
      allowedModules: normalizeAllowedModules(row.allowed_modules, row.role),
      is_active: row.is_active,
      failed_login_attempts: Number(row.failed_login_attempts || 0),
      locked_until: row.locked_until,
      last_login_at: row.last_login_at,
      created_at: row.created_at,
    }));

    return {
      admins,
      modules: ADMIN_MODULES,
      auditLogs: auditRes.rows,
    };
  },

  async listAuditLogs({ action = "", adminEmail = "", limit = 100 } = {}) {
    const where = [];
    const params = [];
    if (action) {
      params.push(`%${String(action).trim()}%`);
      where.push(`action ILIKE $${params.length}`);
    }
    if (adminEmail) {
      params.push(`%${String(adminEmail).trim()}%`);
      where.push(`admin_email ILIKE $${params.length}`);
    }
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 250);
    params.push(safeLimit);
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await db.query(
      `
      SELECT id, admin_email, admin_role, action, resource_type, resource_id, details, ip_address, created_at
      FROM admin_audit_logs
      ${whereSql}
      ORDER BY created_at DESC
      LIMIT $${params.length}
      `,
      params
    );
    return rows;
  },

  async exportAuditLogsCsv({ action = "", adminEmail = "" } = {}) {
    const rows = await this.listAuditLogs({ action, adminEmail, limit: 250 });
    const headers = [
      "ID",
      "Time",
      "Admin Email",
      "Role",
      "Action",
      "Resource Type",
      "Resource ID",
      "IP Address",
    ];
    const lines = [headers.join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.created_at,
          r.admin_email || "",
          r.admin_role || "",
          r.action,
          r.resource_type || "",
          r.resource_id || "",
          r.ip_address || "",
        ]
          .map(csvEscape)
          .join(",")
      );
    }
    return lines.join("\n");
  },

  async updateSetting(key, value, { admin, ipAddress = null }) {
    const allowedKeys = [
      "hukamnama_scheduler",
      "live_kirtan",
      "maintenance_banner",
      "seva_allocation",
      "app_update_policy",
    ];
    if (!allowedKeys.includes(key)) {
      throw new AppError("Unsupported setting key.", 400);
    }

    const { rows } = await db.query(
      `
      INSERT INTO app_settings (setting_key, setting_value, updated_by, updated_at)
      VALUES ($1, $2::jsonb, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (setting_key) DO UPDATE SET
        setting_value = EXCLUDED.setting_value,
        updated_by = EXCLUDED.updated_by,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
      `,
      [key, JSON.stringify(value || {}), admin.id]
    );

    await recordAdminAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "settings.updated",
      targetType: "app_setting",
      targetId: key,
      details: value || {},
      ipAddress,
    });

    return rows[0];
  },

  async createAdminAccount({
    username,
    name,
    email,
    password,
    confirmPassword,
    role = "admin",
    allowedModules = [],
    actor,
    ipAddress = null,
  }) {
    const cleanUsername = normalizeUsername(username);
    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanName = String(name || cleanUsername || "").trim();
    const rawPassword = String(password || "");
    const cleanRole = String(role || "admin").trim();

    if (!USERNAME_REGEX.test(cleanUsername)) {
      throw new AppError(
        "Username must be 3-40 lowercase letters, numbers, dots, underscores, or hyphens.",
        400
      );
    }
    if (!cleanName || !EMAIL_REGEX.test(cleanEmail)) {
      throw new AppError("A valid name and email address are required.", 400);
    }
    if (!validateStrongPassword(rawPassword)) {
      throw new AppError(
        "Password must be at least 10 characters and contain both letters and numbers.",
        400
      );
    }
    if (confirmPassword !== undefined && rawPassword !== String(confirmPassword)) {
      throw new AppError("Password and Confirm Password do not match.", 400);
    }
    if (!["admin", "super_admin"].includes(cleanRole)) {
      throw new AppError("Role must be 'admin' or 'super_admin'.", 400);
    }

    const normalizedModules = normalizeAllowedModules(allowedModules, cleanRole);
    if (cleanRole === "admin" && normalizedModules.length === 0) {
      throw new AppError(
        "Select at least one module access permission for this administrator.",
        400
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

    const created = await db.withTransaction(async (client) => {
      const existing = await client.query(
        `
        SELECT id, email, username
        FROM admin_users
        WHERE LOWER(email) = $1 OR LOWER(username) = $2
        LIMIT 1
        `,
        [cleanEmail, cleanUsername]
      );

      if (existing.rows[0]) {
        if (String(existing.rows[0].email).toLowerCase() === cleanEmail) {
          throw new AppError("An administrator with this email already exists.", 409);
        }
        throw new AppError("An administrator with this username already exists.", 409);
      }

      const { rows } = await client.query(
        `
        INSERT INTO admin_users (username, name, email, password_hash, role, allowed_modules, is_active)
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, TRUE)
        RETURNING id, username, name, email, role, allowed_modules, is_active, created_at
        `,
        [
          cleanUsername,
          cleanName,
          cleanEmail,
          passwordHash,
          cleanRole,
          JSON.stringify(normalizedModules),
        ]
      );

      return rows[0];
    });

    await recordAdminAudit({
      adminId: actor.id,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "admin.account_created",
      targetType: "admin_user",
      targetId: created.id,
      details: {
        username: created.username,
        email: created.email,
        role: created.role,
        allowedModules: normalizedModules,
      },
      ipAddress,
    });

    return {
      ...created,
      allowedModules: normalizedModules,
    };
  },

  async updateAdminAccount(
    id,
    { username, name, role, isActive, allowedModules, actor, ipAddress = null }
  ) {
    if (id === actor.id && isActive === false) {
      throw new AppError("You cannot deactivate your own active account.", 400);
    }
    if (id === actor.id && role && role !== actor.role) {
      throw new AppError("You cannot change your own administrator role.", 400);
    }

    const updated = await db.withTransaction(async (client) => {
      const currentRes = await client.query(
        `SELECT id, username, name, email, role, allowed_modules, is_active FROM admin_users WHERE id = $1 LIMIT 1`,
        [id]
      );
      const current = currentRes.rows[0];
      if (!current) {
        throw new AppError("Administrator account not found.", 404);
      }

      const nextRole =
        role && ["admin", "super_admin"].includes(role) ? role : current.role;

      let nextUsername = current.username;
      if (username !== undefined) {
        const cleanU = normalizeUsername(username);
        if (!USERNAME_REGEX.test(cleanU)) {
          throw new AppError(
            "Username must be 3-40 lowercase letters, numbers, dots, underscores, or hyphens.",
            400
          );
        }
        if (cleanU !== String(current.username || "").toLowerCase()) {
          const dup = await client.query(
            `SELECT id FROM admin_users WHERE LOWER(username) = $1 AND id <> $2 LIMIT 1`,
            [cleanU, id]
          );
          if (dup.rows[0]) {
            throw new AppError("That username is already in use.", 409);
          }
        }
        nextUsername = cleanU;
      }

      const rawModules =
        allowedModules !== undefined ? allowedModules : current.allowed_modules;
      const nextModules = normalizeAllowedModules(rawModules, nextRole);

      if (nextRole === "admin" && nextModules.length === 0) {
        throw new AppError(
          "Select at least one module access permission for this administrator.",
          400
        );
      }

      const nextActive =
        typeof isActive === "boolean" ? isActive : current.is_active;
      const shouldInvalidateSessions =
        nextActive === false ||
        nextRole !== current.role ||
        allowedModules !== undefined;

      const { rows } = await client.query(
        `
        UPDATE admin_users
        SET
          username = $2,
          name = COALESCE($3, name),
          role = $4,
          allowed_modules = $5::jsonb,
          is_active = $6,
          failed_login_attempts = CASE WHEN $6 = TRUE THEN 0 ELSE failed_login_attempts END,
          locked_until = CASE WHEN $6 = TRUE THEN NULL ELSE locked_until END,
          token_version = CASE WHEN $7::boolean THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, username, name, email, role, allowed_modules, is_active, last_login_at
        `,
        [
          id,
          nextUsername,
          name ? String(name).trim() : null,
          nextRole,
          JSON.stringify(nextModules),
          nextActive,
          shouldInvalidateSessions,
        ]
      );

      if (shouldInvalidateSessions) {
        await client.query(
          `UPDATE admin_sessions SET is_revoked = TRUE WHERE admin_id = $1`,
          [id]
        );
      }

      return rows[0];
    });

    await recordAdminAudit({
      adminId: actor.id,
      adminEmail: actor.email,
      adminRole: actor.role,
      action:
        isActive === false
          ? "admin.account_deactivated"
          : allowedModules !== undefined
          ? "admin.permissions_updated"
          : "admin.account_updated",
      targetType: "admin_user",
      targetId: id,
      details: {
        username: updated.username,
        role: updated.role,
        isActive: updated.is_active,
        allowedModules: normalizeAllowedModules(
          updated.allowed_modules,
          updated.role
        ),
      },
      ipAddress,
    });

    return {
      ...updated,
      allowedModules: normalizeAllowedModules(
        updated.allowed_modules,
        updated.role
      ),
    };
  },

  async initiateAdminPasswordReset(id, { actor, ipAddress = null }) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    const { rows } = await db.query(
      `
      UPDATE admin_users
      SET
        password_reset_token_hash = $2,
        password_reset_expires_at = $3,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, username, name, email, role
      `,
      [id, tokenHash, expiresAt]
    );
    if (!rows[0]) {
      throw new AppError("Administrator account not found.", 404);
    }

    await recordAdminAudit({
      adminId: actor.id,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "admin.password_reset_initiated",
      targetType: "admin_user",
      targetId: id,
      details: { targetEmail: rows[0].email, expiresAt: expiresAt.toISOString() },
      ipAddress,
    });

    return {
      adminId: rows[0].id,
      username: rows[0].username,
      email: rows[0].email,
      expiresAt: expiresAt.toISOString(),
      resetToken: rawToken,
    };
  },

  async revokeAdminSessions(id, { actor, ipAddress = null }) {
    const result = await db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `
        UPDATE admin_users
        SET
          token_version = COALESCE(token_version, 1) + 1,
          locked_until = NULL,
          failed_login_attempts = 0,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, email, username
        `,
        [id]
      );
      if (!rows[0]) {
        throw new AppError("Administrator account not found.", 404);
      }
      await client.query(
        `UPDATE admin_sessions SET is_revoked = TRUE WHERE admin_id = $1`,
        [id]
      );
      return rows[0];
    });

    await recordAdminAudit({
      adminId: actor.id,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "admin.sessions_revoked",
      targetType: "admin_user",
      targetId: id,
      details: { targetEmail: result.email },
      ipAddress,
    });

    return { revoked: true, email: result.email };
  },

  async deleteAdminAccount(id, { actor, ipAddress = null }) {
    if (id === actor.id) {
      throw new AppError("You cannot delete your own active account.", 400);
    }

    const deleted = await db.withTransaction(async (client) => {
      const targetRes = await client.query(
        `SELECT id, username, email, role FROM admin_users WHERE id = $1 LIMIT 1`,
        [id]
      );
      const target = targetRes.rows[0];
      if (!target) {
        throw new AppError("Administrator account not found.", 404);
      }

      if (target.role === "super_admin") {
        const countRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM admin_users WHERE role = 'super_admin' AND is_active = TRUE AND id <> $1`,
          [id]
        );
        if ((countRes.rows[0]?.cnt || 0) < 1) {
          throw new AppError(
            "Cannot delete the only remaining active Super Admin account.",
            400
          );
        }
      }

      await client.query(`DELETE FROM admin_sessions WHERE admin_id = $1`, [id]);
      await client.query(`DELETE FROM admin_users WHERE id = $1`, [id]);
      return target;
    });

    await recordAdminAudit({
      adminId: actor.id,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "admin.account_deleted",
      targetType: "admin_user",
      targetId: id,
      details: {
        deletedEmail: deleted.email,
        deletedUsername: deleted.username,
        deletedRole: deleted.role,
      },
      ipAddress,
    });

    return { deleted: true, id: deleted.id, email: deleted.email };
  },
};

export default adminPortalService;
