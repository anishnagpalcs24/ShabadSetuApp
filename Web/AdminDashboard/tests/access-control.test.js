import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  ASSIGNABLE_MODULES,
  PORTAL_MODULES,
  getDefaultRouteForAdmin,
  hasModuleAccess,
} from "../src/shared/constants/modules.js";

describe("Admin Dashboard Module RBAC & Routing Helpers", () => {
  test("Super Admin always has access to all modules including access_control", () => {
    const superAdmin = {
      id: "1",
      role: "super_admin",
      allowedModules: [],
    };
    for (const mod of PORTAL_MODULES) {
      assert.equal(hasModuleAccess(superAdmin, mod.key), true);
    }
    assert.equal(getDefaultRouteForAdmin(superAdmin), "/");
  });

  test("Admin only accesses explicitly granted modules and never access_control", () => {
    const streamAdmin = {
      id: "2",
      role: "admin",
      allowedModules: ["live_streams", "access_control"],
    };

    assert.equal(hasModuleAccess(streamAdmin, "live_streams"), true);
    assert.equal(hasModuleAccess(streamAdmin, "access_control"), false);
    assert.equal(hasModuleAccess(streamAdmin, "payments"), false);
    assert.equal(hasModuleAccess(streamAdmin, "dashboard"), false);
    assert.equal(getDefaultRouteForAdmin(streamAdmin), "/live-streams");
  });

  test("Assignable module list excludes access_control", () => {
    const keys = ASSIGNABLE_MODULES.map((m) => m.key);
    assert.equal(keys.includes("access_control"), false);
    assert.equal(keys.includes("live_streams"), true);
  });
});
