import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";

function withServer(fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      const addr = server.address();
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      try {
        await fn(baseUrl);
        server.close(() => resolve());
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

describe("Custom Domain CORS Configuration", () => {
  it("allows www.shabadsetu.in, shabadsetu.in, and admin.shabadsetu.in while rejecting arbitrary origins", async () => {
    await withServer(async (baseUrl) => {
      const allowed = [
        "https://www.shabadsetu.in",
        "https://shabadsetu.in",
        "https://admin.shabadsetu.in",
      ];

      for (const origin of allowed) {
        const res = await fetch(`${baseUrl}/api/v1/health`, {
          method: "OPTIONS",
          headers: {
            Origin: origin,
            "Access-Control-Request-Method": "GET",
          },
        });

        assert.equal(
          res.headers.get("access-control-allow-origin"),
          origin,
          `Expected CORS allow-origin for ${origin}`
        );
        assert.equal(res.headers.get("access-control-allow-credentials"), "true");
      }

      const rejected = await fetch(`${baseUrl}/api/v1/health`, {
        method: "OPTIONS",
        headers: {
          Origin: "https://evil-example.vercel.app",
          "Access-Control-Request-Method": "GET",
        },
      });

      assert.equal(rejected.headers.get("access-control-allow-origin"), null);
    });
  });
});
