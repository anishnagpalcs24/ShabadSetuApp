import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  ASSIGNABLE_MODULES,
  PORTAL_MODULES,
  hasModuleAccess,
} from "../src/shared/constants/modules.js";
import adsService from "../src/features/adsManagement/services/adsService.js";
import { setCsrfToken } from "../src/shared/services/apiClient.js";

describe("Admin Dashboard Ads Management Module & API Service", () => {
  test("ads_management is registered under Monetization and enforces RBAC", () => {
    const mod = PORTAL_MODULES.find((m) => m.key === "ads_management");
    assert.ok(mod);
    assert.equal(mod.group, "Monetization");
    assert.equal(mod.route, "/ads-management");

    const assignableKeys = ASSIGNABLE_MODULES.map((m) => m.key);
    assert.equal(assignableKeys.includes("ads_management"), true);

    const adsAdmin = {
      id: "a1",
      role: "admin",
      allowedModules: ["ads_management"],
    };
    const otherAdmin = {
      id: "a2",
      role: "admin",
      allowedModules: ["live_streams"],
    };

    assert.equal(hasModuleAccess(adsAdmin, "ads_management"), true);
    assert.equal(hasModuleAccess(otherAdmin, "ads_management"), false);
  });

  test("adsService calls expected Admin Ads Management endpoints with CSRF", async () => {
    const origFetch = globalThis.fetch;
    const origDoc = globalThis.document;
    const requests = [];

    globalThis.document = { cookie: "shabadsetu_csrf=csrf-ads-test" };
    setCsrfToken("csrf-ads-test");

    globalThis.fetch = async (url, init = {}) => {
      requests.push({
        url: String(url),
        method: init.method || "GET",
        headers: init.headers || {},
        body: init.body ? JSON.parse(init.body) : null,
      });
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { placements: [] } }),
      };
    };

    try {
      await adsService.getOverview({ range: "30d" });
      assert.ok(requests[0].url.endsWith("/admin/ads/overview?range=30d"));

      await adsService.createPlacement({
        placementKey: "test_banner",
        name: "Test Banner",
        screenLocation: "Home",
        adFormat: "adaptive_banner",
      });
      assert.equal(requests[1].method, "POST");
      assert.equal(requests[1].headers["X-CSRF-Token"], "csrf-ads-test");
      assert.ok(requests[1].url.endsWith("/admin/ads/placements"));

      await adsService.updateControls({ globalAdsEnabled: false });
      assert.equal(requests[2].method, "PUT");
      assert.deepEqual(requests[2].body, { globalAdsEnabled: false });

      await adsService.testConnection();
      assert.equal(requests[3].method, "POST");
      assert.equal(requests[3].headers["X-CSRF-Token"], "csrf-ads-test");
      assert.ok(requests[3].url.endsWith("/admin/ads/settings/test-connection"));
    } finally {
      setCsrfToken("");
      globalThis.fetch = origFetch;
      globalThis.document = origDoc;
    }
  });
});
