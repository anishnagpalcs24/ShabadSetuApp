import { test, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import env from "../src/config/env.js";

const withHttpServer = async (callback) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address();
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

describe("Shared Backend Consolidation & Compatibility", () => {
  test("1. env.NODE_ENV is always normalized lowercase", () => {
    assert.equal(env.NODE_ENV, env.NODE_ENV.toLowerCase());
    assert.ok(["development", "test", "production", "staging"].includes(env.NODE_ENV));
  });

  test("2. Shared backend exposes Website, Mobile, and Admin routes cleanly under /api/v1", async () => {
    await withHttpServer(async (baseUrl) => {
      // Unauthenticated protected routes should reach auth middleware (401), proving route mounting
      const websiteAuthMe = await fetch(`${baseUrl}/api/v1/auth/me`);
      assert.equal(websiteAuthMe.status, 401);

      const websiteProtected = await fetch(`${baseUrl}/api/v1/users/profile`);
      assert.equal(websiteProtected.status, 401);

      const adminProtected = await fetch(`${baseUrl}/api/v1/admin/overview`);
      assert.equal(adminProtected.status, 401);

      const mobileConfig = await fetch(`${baseUrl}/api/v1/seva/config`);
      assert.equal(mobileConfig.status, 200);

      const mobileFeedbackValidation = await fetch(`${baseUrl}/api/v1/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(mobileFeedbackValidation.status, 400);

      const notificationsValidation = await fetch(`${baseUrl}/api/v1/notifications`);
      assert.equal(notificationsValidation.status, 400);
    });
  });

  test("3. CORS preflight supports Website and Admin Portal with credentials", async () => {
    await withHttpServer(async (baseUrl) => {
      for (const origin of [
        "https://www.shabadsetu.in",
        "https://shabadsetu.in",
        "https://admin.shabadsetu.in",
      ]) {
        const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
          method: "OPTIONS",
          headers: {
            Origin: origin,
            "Access-Control-Request-Method": "POST",
          },
        });
        assert.ok(res.status === 200 || res.status === 204);
        assert.equal(res.headers.get("access-control-allow-origin"), origin);
        assert.equal(res.headers.get("access-control-allow-credentials"), "true");
      }
    });
  });

  test("4. Production env validation check rejects missing or duplicate JWT/Admin secrets cleanly", async () => {
    // Spawn isolated check verifying production validation fails cleanly without inventing secrets
    const { spawnSync } = await import("node:child_process");
    const check = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", "import './src/config/env.js';"],
      {
        cwd: new URL("..", import.meta.url),
        env: {
          ...process.env,
          NODE_ENV: "Production",
          JWT_ACCESS_SECRET: "",
          JWT_REFRESH_SECRET: "",
          ADMIN_JWT_SECRET: "",
          ADMIN_BOOTSTRAP_SECRET: "",
          DATABASE_URL: "postgresql://postgres:pass@localhost:5432/testdb",
        },
        encoding: "utf8",
      }
    );
    assert.notEqual(check.status, 0);
    assert.match(
      check.stderr,
      /CRITICAL: Production environment configuration error/i
    );
    assert.doesNotMatch(check.stderr, /Bearer|-----BEGIN/i);
  });
});
