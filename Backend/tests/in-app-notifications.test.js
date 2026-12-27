import { describe, it } from "node:test";
import assert from "node:assert/strict";
import db from "../src/config/db.js";
import fcmService from "../src/services/fcm.service.js";
import notificationService from "../src/services/notification.service.js";

describe("In-App, Push Only, and Both Notification Delivery", () => {
  it("In-App Only skips FCM completely, targets devices without push permission, and saves in-app inbox rows", async () => {
    const originalQuery = db.query;
    const originalIsConfigured = fcmService.isConfigured;
    const originalSendMulticast = fcmService.sendMulticast;

    let fcmCalled = false;
    let userNotifInserts = 0;
    let deviceQuerySql = "";

    fcmService.isConfigured = () => true;
    fcmService.sendMulticast = async () => {
      fcmCalled = true;
      return { configured: true, attempted: 1, successCount: 1, failureCount: 0 };
    };

    db.query = async (sql, params = []) => {
      const q = String(sql);
      if (q.includes("INSERT INTO notifications")) {
        return {
          rows: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              title: params[0],
              body: params[1],
              image_url: params[2],
              type: params[3],
              target_audience: params[4],
              target_user_id: params[5],
              target_device_id: params[6],
              action_route: params[7],
              action_params: JSON.parse(params[8]),
              status: "sending",
            },
          ],
        };
      }
      if (q.includes("FROM mobile_devices")) {
        deviceQuerySql = q;
        return {
          rows: [{ device_id: "dev-no-push-perm", user_id: null, fcm_token: null }],
        };
      }
      if (q.includes("INSERT INTO user_notifications")) {
        userNotifInserts += params[1].length;
        return { rowCount: params[1].length };
      }
      if (q.includes("UPDATE notifications")) {
        return {
          rows: [
            {
              id: params[0],
              status: params[1],
              total_targeted: params[2],
              fcm_success_count: params[3],
              fcm_failure_count: params[4],
              in_app_count: params[5],
              action_params: { deliveryMethod: "in_app" },
            },
          ],
        };
      }
      return { rows: [] };
    };

    try {
      const res = await notificationService.createAndDispatch({
        title: "Maintenance Notice",
        body: "Scheduled update tonight",
        notificationType: "maintenance",
        actionParams: { deliveryMethod: "in_app" },
      });

      assert.equal(fcmCalled, false);
      assert.equal(deviceQuerySql.includes("notifications_enabled = TRUE"), false);
      assert.equal(userNotifInserts, 1);
      assert.equal(res.notification.status, "sent");
      assert.equal(res.notification.in_app_count, 1);
      assert.equal(res.notification.fcm_success_count, 0);
    } finally {
      db.query = originalQuery;
      fcmService.isConfigured = originalIsConfigured;
      fcmService.sendMulticast = originalSendMulticast;
    }
  });

  it("Push Only sends FCM push and does not insert into user_notifications", async () => {
    const originalQuery = db.query;
    const originalIsConfigured = fcmService.isConfigured;
    const originalSendMulticast = fcmService.sendMulticast;

    let fcmTokensSent = [];
    let userNotifInserts = 0;

    fcmService.isConfigured = () => true;
    fcmService.sendMulticast = async ({ tokens }) => {
      fcmTokensSent = tokens;
      return {
        configured: true,
        attempted: tokens.length,
        successCount: tokens.length,
        failureCount: 0,
      };
    };

    db.query = async (sql, params = []) => {
      const q = String(sql);
      if (q.includes("INSERT INTO notifications")) {
        return {
          rows: [
            {
              id: "22222222-2222-4222-8222-222222222222",
              title: params[0],
              body: params[1],
              image_url: params[2],
              type: params[3],
              target_audience: params[4],
              target_user_id: params[5],
              target_device_id: params[6],
              action_route: params[7],
              action_params: JSON.parse(params[8]),
              status: "sending",
            },
          ],
        };
      }
      if (q.includes("FROM mobile_devices")) {
        return {
          rows: [{ device_id: "dev-1", user_id: null, fcm_token: "fcm-tok-1" }],
        };
      }
      if (q.includes("INSERT INTO user_notifications")) {
        userNotifInserts += 1;
        return { rowCount: 1 };
      }
      if (q.includes("UPDATE notifications")) {
        return {
          rows: [
            {
              id: params[0],
              status: params[1],
              total_targeted: params[2],
              fcm_success_count: params[3],
              fcm_failure_count: params[4],
              in_app_count: params[5],
              action_params: { deliveryMethod: "push" },
            },
          ],
        };
      }
      return { rows: [] };
    };

    try {
      const res = await notificationService.createAndDispatch({
        title: "Push Alert",
        body: "Device notification only",
        notificationType: "announcement",
        actionParams: { deliveryMethod: "push" },
      });

      assert.deepEqual(fcmTokensSent, ["fcm-tok-1"]);
      assert.equal(userNotifInserts, 0);
      assert.equal(res.notification.status, "sent");
      assert.equal(res.notification.fcm_success_count, 1);
      assert.equal(res.notification.in_app_count, 0);
    } finally {
      db.query = originalQuery;
      fcmService.isConfigured = originalIsConfigured;
      fcmService.sendMulticast = originalSendMulticast;
    }
  });

  it("Both In-App and Push sends FCM and inserts into user_notifications, and listForMobileDevice excludes push-only", async () => {
    const originalQuery = db.query;
    const originalIsConfigured = fcmService.isConfigured;
    const originalSendMulticast = fcmService.sendMulticast;
    const originalVerify = notificationService.verifyDeviceAccess;

    let fcmCalled = false;
    let userNotifInserts = 0;
    let listSql = "";

    fcmService.isConfigured = () => true;
    fcmService.sendMulticast = async ({ tokens }) => {
      fcmCalled = true;
      return {
        configured: true,
        attempted: tokens.length,
        successCount: tokens.length,
        failureCount: 0,
      };
    };
    notificationService.verifyDeviceAccess = async ({ deviceId }) => deviceId;

    db.query = async (sql, params = []) => {
      const q = String(sql);
      if (q.includes("INSERT INTO notifications")) {
        return {
          rows: [
            {
              id: "33333333-3333-4333-8333-333333333333",
              title: params[0],
              body: params[1],
              image_url: params[2],
              type: params[3],
              target_audience: params[4],
              target_user_id: params[5],
              target_device_id: params[6],
              action_route: params[7],
              action_params: JSON.parse(params[8]),
              status: "sending",
            },
          ],
        };
      }
      if (q.includes("FROM mobile_devices")) {
        return {
          rows: [{ device_id: "dev-1", user_id: null, fcm_token: "fcm-tok-1" }],
        };
      }
      if (q.includes("INSERT INTO user_notifications")) {
        userNotifInserts += params[1].length;
        return { rowCount: params[1].length };
      }
      if (q.includes("UPDATE notifications")) {
        return {
          rows: [
            {
              id: params[0],
              status: params[1],
              total_targeted: params[2],
              fcm_success_count: params[3],
              fcm_failure_count: params[4],
              in_app_count: params[5],
              action_params: { deliveryMethod: "both" },
            },
          ],
        };
      }
      if (q.includes("FROM notifications n")) {
        listSql = q;
        return {
          rows: [
            { id: "n1", title: "Announcement", type: "announcement", is_read: false },
            { id: "n2", title: "App Update", type: "app_update", is_read: true },
          ],
        };
      }
      return { rows: [] };
    };

    try {
      const res = await notificationService.createAndDispatch({
        title: "Both Alert",
        body: "In-app and push",
        notificationType: "gurbani",
        actionParams: { deliveryMethod: "both" },
      });

      assert.equal(fcmCalled, true);
      assert.equal(userNotifInserts, 1);
      assert.equal(res.notification.fcm_success_count, 1);
      assert.equal(res.notification.in_app_count, 1);

      const feed = await notificationService.listForMobileDevice({
        deviceId: "dev-1",
      });
      assert.equal(
        listSql.includes("COALESCE(n.action_params->>'deliveryMethod', 'both') <> 'push'"),
        true
      );
      assert.equal(feed.notifications.length, 2);
      assert.equal(feed.unreadCount, 1);
    } finally {
      db.query = originalQuery;
      fcmService.isConfigured = originalIsConfigured;
      fcmService.sendMulticast = originalSendMulticast;
      notificationService.verifyDeviceAccess = originalVerify;
    }
  });
});
