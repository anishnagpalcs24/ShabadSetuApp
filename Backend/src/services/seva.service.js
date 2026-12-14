import crypto from "node:crypto";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";
import {
  RAZORPAY_API_BASE_URL,
  SEVA_FREQUENCIES,
  SEVA_MAX_AMOUNT_INR,
  SEVA_MIN_AMOUNT_INR,
  getPublicSevaConfig,
  getRazorpayCredentials,
  isRazorpayConfigured,
} from "../config/razorpay.js";

const buildReceipt = () => {
  const randomSuffix = crypto.randomBytes(4).toString("hex");
  return `seva_${Date.now()}_${randomSuffix}`;
};

export const sevaService = {
  getConfig() {
    return getPublicSevaConfig();
  },

  async createOrder(
    { amountRupees, frequency = "monthly", notes = {} },
    { fetchImpl = fetch } = {}
  ) {
    if (!isRazorpayConfigured()) {
      throw new AppError(
        "Seva payment gateway is not configured yet. Please try again later.",
        503,
        ["RAZORPAY_NOT_CONFIGURED"]
      );
    }

    const parsedAmount = Number(amountRupees);
    if (
      !Number.isFinite(parsedAmount) ||
      !Number.isInteger(parsedAmount) ||
      parsedAmount < SEVA_MIN_AMOUNT_INR ||
      parsedAmount > SEVA_MAX_AMOUNT_INR
    ) {
      throw new AppError(
        `Amount must be a whole number between ₹${SEVA_MIN_AMOUNT_INR} and ₹${SEVA_MAX_AMOUNT_INR}.`,
        400,
        ["INVALID_SEVA_AMOUNT"]
      );
    }

    const normalizedFrequency = SEVA_FREQUENCIES.includes(frequency)
      ? frequency
      : null;
    if (!normalizedFrequency) {
      throw new AppError("Frequency must be monthly or one_time.", 400, [
        "INVALID_SEVA_FREQUENCY",
      ]);
    }

    const { keyId, keySecret } = getRazorpayCredentials();
    const amountPaise = Math.round(parsedAmount * 100);
    const receipt = buildReceipt();
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString(
      "base64"
    )}`;

    const safeNotes = {
      mission: "ShabadSetu Seva",
      frequency: normalizedFrequency,
    };
    if (notes && typeof notes.platform === "string" && notes.platform.trim()) {
      safeNotes.platform = notes.platform.trim().slice(0, 40);
    }

    let response;
    let payload;
    try {
      response = await fetchImpl(`${RAZORPAY_API_BASE_URL}/orders`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt,
          notes: safeNotes,
        }),
      });
      payload = await response.json();
    } catch (error) {
      logger.error("Razorpay order creation request failed", error?.message);
      throw new AppError(
        "Unable to connect to payment gateway. Please try again.",
        502,
        ["RAZORPAY_UPSTREAM_ERROR"]
      );
    }

    if (!response.ok || !payload?.id) {
      logger.error(
        `Razorpay order creation rejected with status ${response?.status || "unknown"}`
      );
      throw new AppError(
        "Unable to initialize payment order. Please try again.",
        502,
        ["RAZORPAY_ORDER_FAILED"]
      );
    }

    return {
      orderId: payload.id,
      amount: payload.amount,
      amountRupees: parsedAmount,
      currency: payload.currency || "INR",
      receipt: payload.receipt || receipt,
      frequency: normalizedFrequency,
      keyId,
    };
  },

  verifyPayment({
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  }) {
    if (!isRazorpayConfigured()) {
      throw new AppError(
        "Seva payment gateway is not configured yet. Please try again later.",
        503,
        ["RAZORPAY_NOT_CONFIGURED"]
      );
    }

    if (
      typeof orderId !== "string" ||
      !orderId.trim() ||
      typeof paymentId !== "string" ||
      !paymentId.trim() ||
      typeof signature !== "string" ||
      !signature.trim()
    ) {
      throw new AppError("Missing required Razorpay verification fields.", 400, [
        "MISSING_PAYMENT_FIELDS",
      ]);
    }

    const { keySecret } = getRazorpayCredentials();
    const expectedHex = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId.trim()}|${paymentId.trim()}`)
      .digest("hex");

    const receivedHex = signature.trim().toLowerCase();
    const expectedBuf = Buffer.from(expectedHex, "utf8");
    const receivedBuf = Buffer.from(receivedHex, "utf8");

    const isValid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      throw new AppError("Payment signature verification failed.", 400, [
        "INVALID_SIGNATURE",
      ]);
    }

    return {
      verified: true,
      orderId: orderId.trim(),
      paymentId: paymentId.trim(),
    };
  },
};

export default sevaService;
