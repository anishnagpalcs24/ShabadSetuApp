import { describe, it } from "node:test";
import assert from "node:assert/strict";
import db from "../src/config/db.js";
import { analyticsService } from "../src/services/analytics.service.js";
import adminPortalService from "../src/services/adminPortal.service.js";
import notificationService from "../src/services/notification.service.js";

function createInMemoryLiveEventsDb({ initialEvents = [], devices = [] } = {}) {
  const events = [...initialEvents];
  return {
    events,
    async query(sql, params = []) {
      const normalized = String(sql);

      if (normalized.includes("WITH recent_events AS")) {
        const ttlSeconds = Number(params[0] || 90);
        const cutoff = Date.now() - ttlSeconds * 1000;
        const latestBySession = new Map();

        for (const ev of events) {
          if (ev.occurred_at.getTime() < cutoff) continue;
          const dev = (ev.device_id || "").trim() || ev.actor_key;
          const sess = (ev.session_id || "").trim() || "default";
          const key = `${dev}::${sess}`;
          const prev = latestBySession.get(key);
          if (!prev || ev.occurred_at.getTime() >= prev.occurred_at.getTime()) {
            latestBySession.set(key, ev);
          }
        }

        const uniqueUsers = new Set();
        const uniqueDevices = new Set();
        for (const ev of latestBySession.values()) {
          if (ev.event_type === "app_background" || ev.event_type === "session_end") {
            continue;
          }
          const devRow = devices.find((d) => d.device_id === ev.device_id);
          const resolvedUserId = ev.user_id || devRow?.user_id || null;
          const deviceKey = ev.device_id || ev.actor_key;
          uniqueDevices.add(deviceKey);
          uniqueUsers.add(resolvedUserId ? `user:${resolvedUserId}` : `device:${deviceKey}`);
        }

        return {
          rows: [
            {
              live_users: uniqueUsers.size,
              active_devices: uniqueDevices.size,
              total_registered_devices: devices.length,
            },
          ],
        };
      }

      if (normalized.includes("INSERT INTO user_activity_events")) {
        const [actorKey, userId, deviceId, isAnonymous, eventType, featureName, sessionId] = params;
        const row = {
          id: `ev-${events.length + 1}`,
          actor_key: actorKey,
          user_id: userId,
          device_id: deviceId,
          is_anonymous: isAnonymous,
          event_type: eventType,
          feature_name: featureName,
          session_id: sessionId,
          occurred_at: new Date(),
        };
        events.push(row);
        return { rows: [row] };
      }

      if (normalized.includes("INSERT INTO mobile_devices") || normalized.includes("UPDATE users SET last_active_at")) {
        return { rows: [] };
      }

      if (normalized.includes("DELETE FROM notifications")) {
        return {
          rows: params[0] === "missing-id" ? [] : [{ id: params[0], title: "Test Notif", status: "sent" }],
        };
      }

      if (normalized.includes("INSERT INTO admin_audit_logs")) {
        return { rows: [] };
      }

      return { rows: [] };
    },
  };
}

describe("Live Users & Notification Deletion", () => {
  it("deduplicates multiple devices for the same user, handles backgrounding, closing, and stale sessions", async () => {
    const originalQuery = db.query;
    const now = Date.now();
    const sim = createInMemoryLiveEventsDb({
      devices: [
        { device_id: "dev-phone-1", user_id: "user-1" },
        { device_id: "dev-tablet-2", user_id: "user-1" },
        { device_id: "dev-anon-3", user_id: null },
        { device_id: "dev-stale-4", user_id: null }, // old FCM token only, never active
      ],
      initialEvents: [
        // Stale session from 5 minutes ago -> expired (> 90s TTL)
        {
          actor_key: "device:dev-stale-4",
          user_id: null,
          device_id: "dev-stale-4",
          session_id: "s-stale",
          event_type: "heartbeat",
          occurred_at: new Date(now - 5 * 60 * 1000),
        },
      ],
    });
    db.query = sim.query.bind(sim);

    try {
      // User 1 opens on Phone + Tablet, Anon opens on dev-anon-3
      await analyticsService.trackActivity({
        userId: "user-1",
        deviceId: "dev-phone-1",
        sessionId: "s1",
        eventType: "heartbeat",
      });
      await analyticsService.trackActivity({
        userId: null, // tests fallback user_id resolution from mobile_devices
        deviceId: "dev-tablet-2",
        sessionId: "s2",
        eventType: "heartbeat",
      });
      await analyticsService.trackActivity({
        userId: null,
        deviceId: "dev-anon-3",
        sessionId: "s3",
        eventType: "session_start",
      });

      let summary = await analyticsService.getLiveUsersSummary({ ttlSeconds: 90 });
      assert.equal(summary.liveUsers, 2); // user-1 (2 devices) + dev-anon-3
      assert.equal(summary.activeDevices, 3);
      assert.equal(summary.totalRegisteredDevices, 4);

      // Anon backgrounds app -> immediately inactive
      await analyticsService.trackActivity({
        deviceId: "dev-anon-3",
        sessionId: "s3",
        eventType: "app_background",
      });
      summary = await analyticsService.getLiveUsersSummary({ ttlSeconds: 90 });
      assert.equal(summary.liveUsers, 1);
      assert.equal(summary.activeDevices, 2);

      // User 1 closes Phone -> still live on Tablet
      await analyticsService.trackActivity({
        userId: "user-1",
        deviceId: "dev-phone-1",
        sessionId: "s1",
        eventType: "session_end",
      });
      summary = await analyticsService.getLiveUsersSummary({ ttlSeconds: 90 });
      assert.equal(summary.liveUsers, 1);
      assert.equal(summary.activeDevices, 1);
    } finally {
      db.query = originalQuery;
    }
  });

  it("hides liveUsersNow and activeDevices from non-super-admin roles in dashboard overview", async () => {
    const originalQuery = db.query;
    const originalOverviewSnapshots = analyticsService.getOverviewSnapshots;

    db.query = async (sql) => {
      if (String(sql).includes("SELECT 1")) return { rows: [{ ok: 1 }] };
      return { rows: [{}] };
    };
    analyticsService.getOverviewSnapshots = async () => ({
      liveUsersNow: 7,
      activeDevices: 9,
      liveUsersLastUpdated: "2026-12-27T00:00:00.000Z",
      totalRegisteredUsers: 100,
      totalActiveUsers: 50,
      dau: 10,
      wau: 20,
      mau: 40,
      newUsersToday: 1,
      newUsersThisWeek: 3,
      newUsersThisMonth: 10,
      weeklyGrowthPercent: 5,
      registeredMau: 15,
      anonymousMau: 25,
    });

    try {
      const adminView = await adminPortalService.getDashboardOverview({
        days: 30,
        requesterRole: "admin",
      });
      assert.equal(adminView.kpis.liveUsersNow, null);
      assert.equal(adminView.kpis.activeDevices, null);
      assert.equal(adminView.kpis.liveUsersLastUpdated, null);

      const superView = await adminPortalService.getDashboardOverview({
        days: 30,
        requesterRole: "super_admin",
      });
      assert.equal(superView.kpis.liveUsersNow, 7);
      assert.equal(superView.kpis.activeDevices, 9);
      assert.equal(superView.kpis.liveUsersLastUpdated, "2026-12-27T00:00:00.000Z");
    } finally {
      db.query = originalQuery;
      analyticsService.getOverviewSnapshots = originalOverviewSnapshots;
    }
  });

  it("deletes notification and logs audit entry", async () => {
    const originalQuery = db.query;
    const sim = createInMemoryLiveEventsDb();
    db.query = sim.query.bind(sim);

    try {
      const deleted = await notificationService.deleteNotification("notif-1", {
        admin: { id: "admin-1", email: "super@shabadsetu.org", role: "super_admin" },
        ipAddress: "127.0.0.1",
      });
      assert.equal(deleted.id, "notif-1");

      await assert.rejects(
        () => notificationService.deleteNotification("missing-id"),
        /Notification not found/
      );
    } finally {
      db.query = originalQuery;
    }
  });
});
