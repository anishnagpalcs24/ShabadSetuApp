import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from backend root
dotenv.config({ path: path.resolve(__dirname, "../../.env") });


const rawNodeEnv = process.env.NODE_ENV || "development";
const isProduction =
  rawNodeEnv === "production" || Boolean(process.env.VERCEL);

const DEV_JWT_ACCESS_SECRET = "default_jwt_access_secret_development_only";
const DEV_JWT_REFRESH_SECRET = "default_jwt_refresh_secret_development_only";
const DEV_ADMIN_JWT_SECRET = "default_admin_jwt_secret_development_only";

const env = {
  NODE_ENV: rawNodeEnv,
  PORT: parseInt(process.env.PORT, 10) || 3000,
  DATABASE_URL: process.env.DATABASE_URL || "",

  JWT_ACCESS_SECRET: isProduction
    ? process.env.JWT_ACCESS_SECRET || ""
    : process.env.JWT_ACCESS_SECRET || DEV_JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: isProduction
    ? process.env.JWT_REFRESH_SECRET || ""
    : process.env.JWT_REFRESH_SECRET ||
      process.env.JWT_ACCESS_SECRET ||
      DEV_JWT_REFRESH_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  
  FRONTEND_URL: process.env.FRONTEND_URL || "",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "",

  GURBANI_PROVIDER: process.env.GURBANI_PROVIDER || "igranth",
  IGRANTH_BASE_URL: process.env.IGRANTH_BASE_URL || "https://api.igranth.net",
  IGRANTH_API_KEY: process.env.IGRANTH_API_KEY || "",

  OTP_DELIVERY_MODE: process.env.OTP_DELIVERY_MODE || "console",

  GMAIL_CLIENT_ID: process.env.GMAIL_CLIENT_ID || "",
  GMAIL_CLIENT_SECRET: process.env.GMAIL_CLIENT_SECRET || "",
  GMAIL_REDIRECT_URI: process.env.GMAIL_REDIRECT_URI || "",
  GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN || "",
  GMAIL_SENDER_EMAIL: process.env.GMAIL_SENDER_EMAIL || "",

  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || "",
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || "",
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || "",

  ADMIN_JWT_SECRET: isProduction
    ? process.env.ADMIN_JWT_SECRET || ""
    : process.env.ADMIN_JWT_SECRET || DEV_ADMIN_JWT_SECRET,
  ADMIN_TOKEN_EXPIRES_IN: process.env.ADMIN_TOKEN_EXPIRES_IN || "8h",
  ADMIN_BOOTSTRAP_SECRET: process.env.ADMIN_BOOTSTRAP_SECRET || "",
  CRON_SECRET: process.env.CRON_SECRET || "",

  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || "",
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL || "",
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY || "",
  FIREBASE_SERVICE_ACCOUNT_JSON:
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",

  ADMOB_CLIENT_ID: process.env.ADMOB_CLIENT_ID || "",
  ADMOB_CLIENT_SECRET: process.env.ADMOB_CLIENT_SECRET || "",
  ADMOB_REFRESH_TOKEN: process.env.ADMOB_REFRESH_TOKEN || "",
  ADMOB_REDIRECT_URI: process.env.ADMOB_REDIRECT_URI || "",
  ADMOB_PUBLISHER_ID: process.env.ADMOB_PUBLISHER_ID || "pub-1322817830606512",
  ADMOB_ANDROID_APP_ID:
    process.env.ADMOB_ANDROID_APP_ID ||
    "ca-app-pub-1322817830606512~8447015275",
  ADMOB_IOS_APP_ID:
    process.env.ADMOB_IOS_APP_ID ||
    "ca-app-pub-3940256099942544~1458002511",
  APP_ADS_TXT_URL:
    process.env.APP_ADS_TXT_URL || "https://shabadsetu.vercel.app/app-ads.txt",

  HUKAMNAMA_CHECK_TIMEZONE:
    process.env.HUKAMNAMA_CHECK_TIMEZONE || "Asia/Kolkata",
  HUKAMNAMA_CHECK_HOUR_IST: parseInt(
    process.env.HUKAMNAMA_CHECK_HOUR_IST || "4",
    10
  ),
  HUKAMNAMA_POLL_MINUTES: parseInt(
    process.env.HUKAMNAMA_POLL_MINUTES || "15",
    10
  )
};

if (isProduction) {
  const issues = [];
  if (!process.env.DATABASE_URL) {
    issues.push("DATABASE_URL is required");
  } else if (
    process.env.DATABASE_URL.includes("localhost") ||
    process.env.DATABASE_URL.includes("127.0.0.1")
  ) {
    issues.push("DATABASE_URL must not target localhost/127.0.0.1 in production");
  }

  const secretFields = [
    ["JWT_ACCESS_SECRET", 32, DEV_JWT_ACCESS_SECRET],
    ["JWT_REFRESH_SECRET", 32, DEV_JWT_REFRESH_SECRET],
    ["ADMIN_JWT_SECRET", 32, DEV_ADMIN_JWT_SECRET],
    ["ADMIN_BOOTSTRAP_SECRET", 16, ""],
  ];

  for (const [name, minLen, devDefault] of secretFields) {
    const val = String(process.env[name] || "").trim();
    if (!val) {
      issues.push(`${name} is required`);
    } else if (val.length < minLen) {
      issues.push(`${name} must be at least ${minLen} characters`);
    } else if (devDefault && val === devDefault) {
      issues.push(`${name} must not use a development default`);
    }
  }

  const accessVal = String(process.env.JWT_ACCESS_SECRET || "").trim();
  const refreshVal = String(process.env.JWT_REFRESH_SECRET || "").trim();
  const adminVal = String(process.env.ADMIN_JWT_SECRET || "").trim();
  if (
    accessVal &&
    refreshVal &&
    adminVal &&
    new Set([accessVal, refreshVal, adminVal]).size !== 3
  ) {
    issues.push(
      "JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, and ADMIN_JWT_SECRET must be separate distinct values"
    );
  }

  if (issues.length > 0) {
    throw new Error(
      `CRITICAL: Production environment configuration error: ${issues.join("; ")}`
    );
  }
}

export default env;
