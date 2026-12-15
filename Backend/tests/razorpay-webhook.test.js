import { test, describe, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import http from "node:http";
import app from "../src/app.js";
import serverApp from "../server.js";
import { createRazorpayWebhookService } from "../src/services/razorpayWebhook.service.js";
import {
  resolvePaymentRecordKey,
  shouldApplyPaymentStatus,
} from "../src/repositories/payment.repository.js";
import { sendSuccess } from "../src/utils/api-response.js";
import errorHandler from "../src/middleware/error-handler.js";

const WEBHOOK_SECRET = "test_razorpay_webhook_secret_12345";
const originalWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

const signRawBody = (rawBody, secret = WEBHOOK_SECRET) =>
  crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

const createMockRepository = () => {
  const events = new Map();
  const payments = new Map();

  return {
    events,
    payments,
    async recordWebhookAndUpdatePayment({
      eventId,
      eventType,
      paymentId = null,
      orderId = null,
      payloadHash,
      paymentUpdate = null,
    }) {
      if (events.has(eventId)) {
        return {
          duplicate: true,
          eventId,
          eventType,
          payment: null,
        };
      }

      events.set(eventId, {
        eventId,
        eventType,
        paymentId,
        orderId,
        payloadHash,
      });

      let stored = null;
      if (paymentUpdate) {
        const key = resolvePaymentRecordKey({
          orderId: paymentUpdate.orderId || orderId,
          paymentId: paymentUpdate.paymentId || paymentId,
        });
        const existing = payments.get(key) || null;
        if (shouldApplyPaymentStatus(existing?.status, paymentUpdate.status)) {
          stored = {
            record_key: key,
            order_id: paymentUpdate.orderId || orderId,
            payment_id: paymentUpdate.paymentId || paymentId,
            status: paymentUpdate.status,
            amount_paise: paymentUpdate.amountPaise,
            currency: paymentUpdate.currency || "INR",
            frequency: paymentUpdate.frequency || existing?.frequency || null,
            method: paymentUpdate.method || existing?.method || null,
            failure_reason:
              paymentUpdate.status === "failed"
                ? paymentUpdate.failureReason
                : null,
            last_event_id: eventId,
            last_event_type: eventType,
          };
          payments.set(key, stored);
        } else {
          stored = existing;
        }
      }

      return {
        duplicate: false,
        eventId,
        eventType,
        payment: stored,
      };
    },
  };
};

beforeEach(() => {
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
});

afterEach(() => {
  if (originalWebhookSecret === undefined) {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  } else {
    process.env.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
  }
});

describe("Razorpay Webhook Signature, Events, and Idempotency", () => {
  test("1. Rejects with 503 when RAZORPAY_WEBHOOK_SECRET is not configured", async () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    const repo = createMockRepository();
    const service = createRazorpayWebhookService(repo);
    const raw = Buffer.from(JSON.stringify({ event: "payment.captured" }));

    await assert.rejects(
      async () => {
        await service.processWebhook({
          rawBody: raw,
          signatureHeader: signRawBody(raw),
          eventIdHeader: "evt_unconfigured",
        });
      },
      (err) =>
        err.statusCode === 503 &&
        err.errors.includes("RAZORPAY_WEBHOOK_NOT_CONFIGURED")
    );
  });

  test("2. Rejects tampered raw body or invalid signature with 400", async () => {
    const repo = createMockRepository();
    const service = createRazorpayWebhookService(repo);

    // Note extra whitespace inside raw JSON to confirm raw-byte HMAC check
    const raw = Buffer.from(
      '{"event":  "payment.captured", "payload": {"payment": {"entity": {"id": "pay_1"}}}}'
    );
    const sig = signRawBody(raw);

    const reserializedTampered = Buffer.from(JSON.stringify(JSON.parse(raw.toString())));
    await assert.rejects(
      async () => {
        await service.processWebhook({
          rawBody: reserializedTampered,
          signatureHeader: sig,
          eventIdHeader: "evt_tamper",
        });
      },
      (err) =>
        err.statusCode === 400 &&
        err.errors.includes("INVALID_WEBHOOK_SIGNATURE")
    );

    assert.equal(repo.events.size, 0);
  });

  test("3. Handles payment.captured, order.paid, and prevents duplicate event reprocessing", async () => {
    const repo = createMockRepository();
    const service = createRazorpayWebhookService(repo);

    const capturedPayload = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_Cap001",
              order_id: "order_Ord001",
              amount: 50000,
              currency: "INR",
              method: "upi",
              notes: { frequency: "monthly" },
            },
          },
        },
      })
    );

    const first = await service.processWebhook({
      rawBody: capturedPayload,
      signatureHeader: signRawBody(capturedPayload),
      eventIdHeader: "evt_cap_001",
    });

    assert.equal(first.received, true);
    assert.equal(first.duplicate, false);
    assert.equal(first.payment.status, "captured");
    assert.equal(first.payment.amountPaise, 50000);
    assert.equal(repo.payments.get("order:order_Ord001").method, "upi");

    // Duplicate delivery of the exact same event must be ignored cleanly
    const duplicate = await service.processWebhook({
      rawBody: capturedPayload,
      signatureHeader: signRawBody(capturedPayload),
      eventIdHeader: "evt_cap_001",
    });
    assert.equal(duplicate.received, true);
    assert.equal(duplicate.duplicate, true);
    assert.equal(repo.events.size, 1);

    // Subsequent order.paid transitions order cleanly to paid
    const orderPaidPayload = Buffer.from(
      JSON.stringify({
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: "order_Ord001",
              amount_paid: 50000,
              currency: "INR",
            },
          },
          payment: {
            entity: {
              id: "pay_Cap001",
              order_id: "order_Ord001",
            },
          },
        },
      })
    );

    const paidResult = await service.processWebhook({
      rawBody: orderPaidPayload,
      signatureHeader: signRawBody(orderPaidPayload),
      eventIdHeader: "evt_paid_001",
    });
    assert.equal(paidResult.payment.status, "paid");

    // Out-of-order payment.failed for the already-paid order does not downgrade paid status
    const lateFailurePayload = Buffer.from(
      JSON.stringify({
        event: "payment.failed",
        payload: {
          payment: {
            entity: {
              id: "pay_OldAttempt",
              order_id: "order_Ord001",
              amount: 50000,
              currency: "INR",
              error_code: "BAD_REQUEST_ERROR",
              error_description: "Payment cancelled",
            },
          },
        },
      })
    );
    const lateFail = await service.processWebhook({
      rawBody: lateFailurePayload,
      signatureHeader: signRawBody(lateFailurePayload),
      eventIdHeader: "evt_fail_late",
    });
    assert.equal(lateFail.payment.status, "paid");
  });

  test("4. Records payment.failed cleanly over HTTP using raw wire body middleware", async () => {
    const repo = createMockRepository();
    const service = createRazorpayWebhookService(repo);

    const testApp = express();
    testApp.use(
      express.json({
        verify: (req, _res, buf) => {
          req.rawBody = buf;
        },
      })
    );
    testApp.post("/api/v1/payments/razorpay/webhook", async (req, res, next) => {
      try {
        const result = await service.processWebhook({
          rawBody: req.rawBody,
          signatureHeader: req.get("x-razorpay-signature"),
          eventIdHeader: req.get("x-razorpay-event-id"),
          body: req.body,
        });
        return sendSuccess(res, {
          statusCode: 200,
          message: "Webhook handled",
          data: result,
        });
      } catch (err) {
        next(err);
      }
    });
    testApp.use(errorHandler);

    const server = await new Promise((resolve) => {
      const s = testApp.listen(0, "127.0.0.1", () => resolve(s));
    });

    try {
      const { port } = server.address();
      const url = `http://127.0.0.1:${port}/api/v1/payments/razorpay/webhook`;

      // Deliberate non-canonical formatting to prove middleware preserves raw wire bytes
      const wireJson =
        '{\n  "event": "payment.failed",\n  "payload": {\n    "payment": {\n      "entity": {\n        "id": "pay_Fail999",\n        "order_id": "order_Fail999",\n        "amount": 10000,\n        "currency": "INR",\n        "error_code": "GATEWAY_ERROR",\n        "error_description": "Bank declined transaction"\n      }\n    }\n  }\n}';

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": signRawBody(Buffer.from(wireJson, "utf8")),
          "X-Razorpay-Event-Id": "evt_http_fail_999",
        },
        body: wireJson,
      });

      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      assert.equal(body.data.payment.status, "failed");
      assert.equal(
        repo.payments.get("order:order_Fail999").failure_reason,
        "GATEWAY_ERROR: Bank declined transaction"
      );

      // Invalid signature over HTTP returns 400
      const badRes = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": "bad_signature_hex",
          "X-Razorpay-Event-Id": "evt_http_bad",
        },
        body: wireJson,
      });
      assert.equal(badRes.status, 400);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test("5. Real Backend app mounts POST /api/v1/payments/razorpay/webhook and preserves existing Seva routes", async () => {
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });

    try {
      const { port } = server.address();
      const base = `http://127.0.0.1:${port}`;

      // Existing Seva config endpoint remains healthy
      const cfgRes = await fetch(`${base}/api/v1/seva/config`);
      assert.equal(cfgRes.status, 200);
      const cfgJson = await cfgRes.json();
      assert.equal(cfgJson.success, true);

      // Mounted webhook route exists (not 404) and validates missing signature -> 400
      const whRes = await fetch(`${base}/api/v1/payments/razorpay/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "payment.captured" }),
      });
      assert.equal(whRes.status, 400);
      const whJson = await whRes.json();
      assert.equal(whJson.success, false);
      assert.ok(whJson.errors.includes("MISSING_WEBHOOK_SIGNATURE"));

      // Mounted webhook route with invalid signature -> 400 (proves rawBody capture ran through app.js)
      const badSigRes = await fetch(`${base}/api/v1/payments/razorpay/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": "deadbeef",
        },
        body: JSON.stringify({ event: "payment.captured" }),
      });
      assert.equal(badSigRes.status, 400);
      const badSigJson = await badSigRes.json();
      assert.ok(badSigJson.errors.includes("INVALID_WEBHOOK_SIGNATURE"));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test("6. Express app and server.js entrypoint restore /api/v1 path from __vercel_path rewrite query", async () => {
    const server = http.createServer(serverApp);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

    try {
      const { port } = server.address();
      const rewrittenGetUrl = `http://127.0.0.1:${port}/api?__vercel_path=%2Fapi%2Fv1%2Fseva%2Fconfig`;
      const res = await fetch(rewrittenGetUrl);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.deepEqual(body.data.presetAmounts, [100, 500, 1000]);

      const rewrittenPostUrl = `http://127.0.0.1:${port}/api?__vercel_path=%2Fapi%2Fv1%2Fpayments%2Frazorpay%2Fwebhook`;
      const whRes = await fetch(rewrittenPostUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": "deadbeef",
        },
        body: JSON.stringify({ event: "payment.captured" }),
      });
      assert.equal(whRes.status, 400);
      const whBody = await whRes.json();
      assert.ok(whBody.errors.includes("INVALID_WEBHOOK_SIGNATURE"));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
