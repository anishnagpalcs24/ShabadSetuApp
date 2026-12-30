import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from backend root
dotenv.config({ path: path.resolve(__dirname, "../../.env") });


const rawNodeEnv = String(process.env.NODE_ENV || "development")
  .trim()
  .toLowerCase();
process.env.NODE_ENV = rawNodeEnv;
const isProduction =
  rawNodeEnv === "production" || Boolean(process.env.VERCEL);

const DEV_JWT_ACCESS_SECRET = "default_jwt_access_secret_development_only";
const DEV_JWT_REFRESH_SECRET = "default_jwt_refresh_secret_development_only";
const DEV_ADMIN_JWT_SECRET = "default_admin_jwt_secret_development_only";

const env = {
  NODE_ENV: rawNodeEnv,
  PORT: parseInt(process.env.PORT, 10) || 3000,
  DATABASE_URL: process.env.DATABASE_URL || "",
  DB_POOL_MAX: parseInt(process.env.DB_POOL_MAX, 10) || (isProduction ? 5 : 20),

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
  ADMIN_PORTAL_URL: process.env.ADMIN_PORTAL_URL || "",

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
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY || "",

  // Native Live Streaming (MediaMTX Control Plane)
  MEDIAMTX_PUBLIC_HLS_BASE_URL: (process.env.MEDIAMTX_PUBLIC_HLS_BASE_URL || "").replace(/\/+$/, ""),
  MEDIAMTX_PUBLIC_WHIP_BASE_URL: (process.env.MEDIAMTX_PUBLIC_WHIP_BASE_URL || "").replace(/\/+$/, ""),
  MEDIAMTX_PUBLIC_RTMP_INGEST_URL: (process.env.MEDIAMTX_PUBLIC_RTMP_INGEST_URL || "").replace(/\/+$/, ""),
  MEDIAMTX_INTERNAL_API_URL: (process.env.MEDIAMTX_INTERNAL_API_URL || "").replace(/\/+$/, ""),
  MEDIAMTX_INTERNAL_API_USER: process.env.MEDIAMTX_INTERNAL_API_USER || "",
  MEDIAMTX_INTERNAL_API_PASS: process.env.MEDIAMTX_INTERNAL_API_PASS || "",
  MEDIAMTX_WEBHOOK_SECRET: process.env.MEDIAMTX_WEBHOOK_SECRET || "",
  LIVE_STREAM_SESSION_TTL_MINUTES: parseInt(process.env.LIVE_STREAM_SESSION_TTL_MINUTES || "240", 10),
  LIVE_STREAM_STALE_SECONDS: parseInt(process.env.LIVE_STREAM_STALE_SECONDS || "90", 10),
  LIVE_STREAM_STARTING_TIMEOUT_SECONDS: parseInt(process.env.LIVE_STREAM_STARTING_TIMEOUT_SECONDS || "120", 10),
  STUN_SERVER_URLS: process.env.STUN_SERVER_URLS || "stun:stun.l.google.com:19302",
  TURN_SERVER_URLS: process.env.TURN_SERVER_URLS || "",
  TURN_SERVER_USERNAME: process.env.TURN_SERVER_USERNAME || "",
  TURN_SERVER_CREDENTIAL: process.env.TURN_SERVER_CREDENTIAL || "",

  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || "",
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL || "",
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY || "",
  FIREBASE_SERVICE_ACCOUNT_JSON:
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",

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
