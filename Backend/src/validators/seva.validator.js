import {
  SEVA_FREQUENCIES,
  SEVA_MAX_AMOUNT_INR,
  SEVA_MIN_AMOUNT_INR,
} from "../config/razorpay.js";

export const createOrderSchema = {
  body: (body) => {
    const errors = [];
    const amount = Number(body.amountRupees ?? body.amount);
    if (
      !Number.isFinite(amount) ||
      !Number.isInteger(amount) ||
      amount < SEVA_MIN_AMOUNT_INR ||
      amount > SEVA_MAX_AMOUNT_INR
    ) {
      errors.push(
        `amountRupees must be a whole number between ${SEVA_MIN_AMOUNT_INR} and ${SEVA_MAX_AMOUNT_INR}`
      );
    }

    if (
      body.frequency !== undefined &&
      !SEVA_FREQUENCIES.includes(body.frequency)
    ) {
      errors.push("frequency must be either 'monthly' or 'one_time'");
    }

    return errors;
  },
};

export const verifyPaymentSchema = {
  body: (body) => {
    const errors = [];
    if (
      typeof body.razorpay_order_id !== "string" ||
      !body.razorpay_order_id.trim()
    ) {
      errors.push("razorpay_order_id is required");
    }
    if (
      typeof body.razorpay_payment_id !== "string" ||
      !body.razorpay_payment_id.trim()
    ) {
      errors.push("razorpay_payment_id is required");
    }
    if (
      typeof body.razorpay_signature !== "string" ||
      !body.razorpay_signature.trim()
    ) {
      errors.push("razorpay_signature is required");
    }
    return errors;
  },
};

export default {
  createOrderSchema,
  verifyPaymentSchema,
};
