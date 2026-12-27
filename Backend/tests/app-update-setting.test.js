import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import db from "../src/config/db.js";
import adminPortalService from "../src/services/adminPortal.service.js";

const origQuery = db.query.bind(db);

afterEach(() => {
  db.query = origQuery;
});

describe("Admin App Update Policy Settings (Mocked DB)", () => {
  test("1. updateSetting persists app_update_policy cleanly and records audit", async () => {
    const calls = [];
    db.query = async (sql, params) => {
      const s = String(sql);
      calls.push({ sql: s, params });
      if (s.includes("INSERT INTO app_settings")) {
        return {
          rows: [
            {
              setting_key: params[0],
              setting_value: JSON.parse(params[1]),
            },
          ],
        };
      }
      return { rows: [] };
    };

    const row = await adminPortalService.updateSetting(
      "app_update_policy",
      { enabled: true, updateType: "flexible", message: "Update now!" },
      { admin: { id: "a1", email: "admin@shabadsetu.org", role: "super_admin" } }
    );

    assert.equal(row.setting_key, "app_update_policy");
    assert.equal(row.setting_value.enabled, true);
    assert.equal(row.setting_value.updateType, "flexible");
    assert.ok(calls.some((c) => c.sql.includes("INSERT INTO admin_audit_logs")));
  });

  test("2. listPublishedContentForMobile exposes runtimeConfig.app_update_policy", async () => {
    db.query = async (sql) => {
      const s = String(sql);
      if (s.includes("FROM app_contents")) {
        return { rows: [] };
      }
      if (s.includes("FROM app_settings")) {
        return {
          rows: [
            {
              setting_key: "app_update_policy",
              setting_value: { enabled: true, updateType: "immediate", message: "Critical fix" },
            },
          ],
        };
      }
      return { rows: [] };
    };

    const res = await adminPortalService.listPublishedContentForMobile();
    assert.equal(res.runtimeConfig.app_update_policy.enabled, true);
    assert.equal(res.runtimeConfig.app_update_policy.updateType, "immediate");
    assert.equal(res.runtimeConfig.app_update_policy.message, "Critical fix");
  });
});
