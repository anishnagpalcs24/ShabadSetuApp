import "./env.js";

export const RAZORPAY_API_BASE_URL = "https://api.razorpay.com/v1";

export const SEVA_PRESET_AMOUNTS = [100, 500, 1000];
export const SEVA_FREQUENCIES = ["monthly", "one_time"];
export const SEVA_MIN_AMOUNT_INR = 1;
export const SEVA_MAX_AMOUNT_INR = 500000;

export const getRazorpayCredentials = () => ({
  keyId: (process.env.RAZORPAY_KEY_ID || "").trim(),
  keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
  webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim(),
});

export const isRazorpayConfigured = () => {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(keyId && keySecret);
};

export const getPublicSevaConfig = () => {
  const { keyId, keySecret } = getRazorpayCredentials();
  const configured = Boolean(keyId && keySecret);
  return {
    configured,
    currency: "INR",
    presetAmounts: SEVA_PRESET_AMOUNTS,
    frequencies: SEVA_FREQUENCIES,
    minAmountRupees: SEVA_MIN_AMOUNT_INR,
    maxAmountRupees: SEVA_MAX_AMOUNT_INR,
    keyId: configured ? keyId : null,
  };
};
