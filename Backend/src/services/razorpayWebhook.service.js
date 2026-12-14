import crypto from "node:crypto";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";
import { getRazorpayCredentials } from "../config/razorpay.js";
import paymentRepository from "../repositories/payment.repository.js";

export const HANDLED_WEBHOOK_EVENTS = new Set([
  "payment.captured",
  "payment.failed",
  "order.paid",
]);

const verifyWebhookSignature = ({ rawBody, signatureHeader, webhookSecret }) => {
  if (!webhookSecret) {
    throw new AppError(
      "Razorpay webhook secret is not configured.",
      503,
      ["RAZORPAY_WEBHOOK_NOT_CONFIGURED"]
    );
  }

  if (typeof signatureHeader !== "string" || !signatureHeader.trim()) {
    throw new AppError(
      "Missing Razorpay webhook signature header.",
      400,
      ["MISSING_WEBHOOK_SIGNATURE"]
    );
  }

  const rawBuffer = Buffer.isBuffer(rawBody)
    ? rawBody
    : typeof rawBody === "string"
      ? Buffer.from(rawBody, "utf8")
      : null;

  if (!rawBuffer || rawBuffer.length === 0) {
    throw new AppError(
      "Missing raw webhook request body.",
      400,
      ["MISSING_RAW_WEBHOOK_BODY"]
    );
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBuffer)
    .digest("hex");

  const providedSignature = signatureHeader.trim().toLowerCase();
  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const providedBuf = Buffer.from(providedSignature, "utf8");

  const isValid =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    throw new AppError(
      "Invalid Razorpay webhook signature.",
      400,
      ["INVALID_WEBHOOK_SIGNATURE"]
    );
  }

  return rawBuffer;
};

const extractPaymentUpdate = (eventType, payloadBody) => {
  const paymentEntity = payloadBody?.payload?.payment?.entity || null;
  const orderEntity = payloadBody?.payload?.order?.entity || null;

  const paymentId = paymentEntity?.id || null;
  const orderId = paymentEntity?.order_id || orderEntity?.id || null;

  const rawNotes =
    paymentEntity?.notes || orderEntity?.notes || {};
  const frequency =
    typeof rawNotes?.frequency === "string" ? rawNotes.frequency : null;

  if (eventType === "payment.captured") {
    return {
      orderId,
      paymentId,
      status: "captured",
      amountPaise:
        Number.isFinite(Number(paymentEntity?.amount))
          ? Number(paymentEntity.amount)
          : null,
      currency: paymentEntity?.currency || "INR",
      frequency,
      method: paymentEntity?.method || null,
      failureReason: null,
    };
  }

  if (eventType === "payment.failed") {
    const reasonParts = [
      paymentEntity?.error_code,
      paymentEntity?.error_reason,
      paymentEntity?.error_description,
    ].filter(Boolean);

    return {
      orderId,
      paymentId,
      status: "failed",
      amountPaise:
        Number.isFinite(Number(paymentEntity?.amount))
          ? Number(paymentEntity.amount)
          : null,
      currency: paymentEntity?.currency || "INR",
      frequency,
      method: paymentEntity?.method || null,
      failureReason: reasonParts.join(": ") || "Payment failed",
    };
  }

  if (eventType === "order.paid") {
    const amountSource =
      orderEntity?.amount_paid ?? orderEntity?.amount ?? paymentEntity?.amount;
    return {
      orderId,
      paymentId,
      status: "paid",
      amountPaise: Number.isFinite(Number(amountSource))
        ? Number(amountSource)
        : null,
      currency: orderEntity?.currency || paymentEntity?.currency || "INR",
      frequency,
      method: paymentEntity?.method || null,
      failureReason: null,
    };
  }

  return null;
};

export const createRazorpayWebhookService = (
  repository = paymentRepository
) => ({
  async processWebhook({ rawBody, signatureHeader, eventIdHeader, body }) {
    const { webhookSecret } = getRazorpayCredentials();

    const rawBuffer = verifyWebhookSignature({
      rawBody,
      signatureHeader,
      webhookSecret,
    });

    const payloadHash = crypto
      .createHash("sha256")
      .update(rawBuffer)
      .digest("hex");

    let parsedBody = body;
    if (!parsedBody || typeof parsedBody !== "object") {
      try {
        parsedBody = JSON.parse(rawBuffer.toString("utf8"));
      } catch {
        throw new AppError(
          "Malformed webhook JSON payload.",
          400,
          ["INVALID_WEBHOOK_JSON"]
        );
      }
    }

    const eventType = String(parsedBody?.event || "").trim();
    if (!eventType) {
      throw new AppError(
        "Missing Razorpay webhook event type.",
        400,
        ["MISSING_WEBHOOK_EVENT"]
      );
    }

    const paymentUpdate = extractPaymentUpdate(eventType, parsedBody);
    const paymentId =
      paymentUpdate?.paymentId ||
      parsedBody?.payload?.payment?.entity?.id ||
      null;
    const orderId =
      paymentUpdate?.orderId ||
      parsedBody?.payload?.order?.entity?.id ||
      null;

    // Prefer Razorpay's unique X-Razorpay-Event-Id header; fall back deterministically to payload digest
    const eventId =
      typeof eventIdHeader === "string" && eventIdHeader.trim()
        ? eventIdHeader.trim().slice(0, 128)
        : `${eventType}:${payloadHash.slice(0, 48)}`;

    let persisted;
    try {
      persisted = await repository.recordWebhookAndUpdatePayment({
        eventId,
        eventType,
        paymentId,
        orderId,
        payloadHash,
        paymentUpdate,
      });
    } catch (error) {
      logger.error(
        `Failed persisting Razorpay webhook event ${eventType} (${eventId}):`,
        error?.message
      );
      throw new AppError(
        "Unable to persist payment webhook status right now.",
        503,
        ["PAYMENT_PERSISTENCE_UNAVAILABLE"]
      );
    }

    if (persisted.duplicate) {
      logger.debug(`Duplicate Razorpay webhook skipped: ${eventId} (${eventType})`);
      return {
        received: true,
        duplicate: true,
        handled: HANDLED_WEBHOOK_EVENTS.has(eventType),
        eventId,
        eventType,
      };
    }

    logger.info(
      `Processed Razorpay webhook: ${eventType} | eventId=${eventId} | orderId=${orderId || "n/a"} | paymentId=${paymentId || "n/a"}`
    );

    return {
      received: true,
      duplicate: false,
      handled: HANDLED_WEBHOOK_EVENTS.has(eventType),
      eventId,
      eventType,
      payment: persisted.payment
        ? {
            orderId: persisted.payment.order_id,
            paymentId: persisted.payment.payment_id,
            status: persisted.payment.status,
            amountPaise: persisted.payment.amount_paise,
            currency: persisted.payment.currency,
          }
        : null,
    };
  },
});

export const razorpayWebhookService = createRazorpayWebhookService();

export default razorpayWebhookService;
