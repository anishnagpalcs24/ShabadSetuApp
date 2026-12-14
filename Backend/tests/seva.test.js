import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import sevaService from "../src/services/seva.service.js";
import {
  createOrderSchema,
  verifyPaymentSchema,
} from "../src/validators/seva.validator.js";

const originalKeyId = process.env.RAZORPAY_KEY_ID;
const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;

afterEach(() => {
  if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
  else process.env.RAZORPAY_KEY_ID = originalKeyId;

  if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
  else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
});

describe("Seva & Razorpay Integration Service", () => {
  test("1. getConfig marks configured=false and exposes no secret when env vars are unset", () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const cfg = sevaService.getConfig();
    assert.equal(cfg.configured, false);
    assert.equal(cfg.keyId, null);
    assert.deepEqual(cfg.presetAmounts, [100, 500, 1000]);
    assert.deepEqual(cfg.frequencies, ["monthly", "one_time"]);
    assert.equal(Object.prototype.hasOwnProperty.call(cfg, "keySecret"), false);
  });

  test("2. createOrder rejects cleanly with 503 when Razorpay keys are missing", async () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    await assert.rejects(
      async () => {
        await sevaService.createOrder({
          amountRupees: 500,
          frequency: "monthly",
        });
      },
      (err) => err.statusCode === 503 && err.errors.includes("RAZORPAY_NOT_CONFIGURED")
    );
  });

  test("3. createOrder sends paise & Basic auth to Razorpay Orders API and returns public keyId only", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_sampleKeyId";
    process.env.RAZORPAY_KEY_SECRET = "sample_test_secret_value";

    let capturedUrl = "";
    let capturedHeaders = null;
    let capturedBody = null;

    const mockFetch = async (url, options) => {
      capturedUrl = url;
      capturedHeaders = options.headers;
      capturedBody = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "order_Test12345",
          amount: 100000,
          currency: "INR",
          receipt: capturedBody.receipt,
        }),
      };
    };

    const order = await sevaService.createOrder(
      { amountRupees: 1000, frequency: "one_time" },
      { fetchImpl: mockFetch }
    );

    assert.equal(capturedUrl, "https://api.razorpay.com/v1/orders");
    assert.equal(capturedBody.amount, 100000);
    assert.equal(capturedBody.currency, "INR");
    assert.equal(capturedBody.notes.frequency, "one_time");
    assert.ok(capturedHeaders.Authorization.startsWith("Basic "));
    assert.equal(order.orderId, "order_Test12345");
    assert.equal(order.keyId, "rzp_test_sampleKeyId");
    assert.equal(Object.prototype.hasOwnProperty.call(order, "keySecret"), false);
  });

  test("4. verifyPayment validates genuine HMAC-SHA256 signature and rejects tampered signatures", () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_sampleKeyId";
    process.env.RAZORPAY_KEY_SECRET = "sample_test_secret_value";

    const orderId = "order_Test12345";
    const paymentId = "pay_Test98765";
    const validSignature = crypto
      .createHmac("sha256", "sample_test_secret_value")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const verified = sevaService.verifyPayment({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: validSignature,
    });
    assert.deepEqual(verified, {
      verified: true,
      orderId,
      paymentId,
    });

    assert.throws(
      () => {
        sevaService.verifyPayment({
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: "0".repeat(validSignature.length),
        });
      },
      (err) => err.statusCode === 400 && err.errors.includes("INVALID_SIGNATURE")
    );
  });

  test("5. Request validators reject invalid amounts, frequencies, and missing verification fields", () => {
    assert.ok(createOrderSchema.body({ amountRupees: 0, frequency: "monthly" }).length > 0);
    assert.ok(createOrderSchema.body({ amountRupees: 100.5, frequency: "monthly" }).length > 0);
    assert.ok(createOrderSchema.body({ amountRupees: 100, frequency: "weekly" }).length > 0);
    assert.equal(createOrderSchema.body({ amountRupees: 500, frequency: "one_time" }).length, 0);

    assert.ok(verifyPaymentSchema.body({}).length === 3);
    assert.equal(
      verifyPaymentSchema.body({
        razorpay_order_id: "order_1",
        razorpay_payment_id: "pay_1",
        razorpay_signature: "sig_1",
      }).length,
      0
    );
  });
});
