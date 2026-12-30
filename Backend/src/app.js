import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import env from "./config/env.js";
import { checkDbHealth } from "./config/db.js";
import routes from "./routes/index.js";
import errorHandler from "./middleware/error-handler.js";
import { apiLimiter } from "./middleware/rate-limiter.js";
import logger from "./utils/logger.js";
import AppError from "./utils/app-error.js";

const app = express();
app.set("trust proxy", 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    frameguard: { action: "deny" },
  })
);

// CORS configuration supporting Production Vercel and Local Development
const isProductionEnv =
  env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

const defaultAllowedOrigins = [
  "https://www.shabadsetu.in",
  "https://shabadsetu.in",
  "https://admin.shabadsetu.in",
];

const devAllowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
];

const envOrigins = [
  ...(env.CORS_ORIGIN ? env.CORS_ORIGIN.split(",") : []),
  ...(env.FRONTEND_URL ? env.FRONTEND_URL.split(",") : []),
  ...(env.ADMIN_PORTAL_URL ? env.ADMIN_PORTAL_URL.split(",") : [])
]
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter((o) => o && o !== "*");

const allowedOrigins = Array.from(
  new Set([
    ...defaultAllowedOrigins,
    ...(isProductionEnv ? [] : devAllowedOrigins),
    ...envOrigins
  ])
);

const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Mobile apps, curl, server-to-server, health checks
  const normalized = origin.trim().replace(/\/+$/, "");
  if (allowedOrigins.includes(normalized)) {
    return true;
  }
  try {
    const url = new URL(normalized);
    if (
      !isProductionEnv &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    ) {
      return true;
    }
  } catch {
    // Malformed origin
  }
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new AppError("Origin not allowed by CORS policy", 403));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
    "Cache-Control",
    "X-CSRF-Token",
    "X-Razorpay-Signature",
    "X-Razorpay-Event-Id"
  ],
  exposedHeaders: ["Set-Cookie"]
};

app.use(cors(corsOptions));// Enable pre-flight requests for all routes

// Body parsing and cookies (preserve raw wire buffer for Razorpay webhook HMAC verification)
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser());

// URL normalizer for serverless environments (strips /server.js or restores __vercel_path)
app.use((req, res, next) => {
  if (typeof req.url === "string" && req.url.includes("__vercel_path=")) {
    const parsed = new URL(req.url, "http://localhost");
    const restoredPath = parsed.searchParams.get("__vercel_path");
    if (restoredPath) {
      parsed.searchParams.delete("__vercel_path");
      const remainingQuery = parsed.searchParams.toString();
      const normalizedPath = restoredPath.startsWith("/")
        ? restoredPath
        : `/${restoredPath}`;
      const nextUrl = remainingQuery
        ? `${normalizedPath}?${remainingQuery}`
        : normalizedPath;
      req.url = nextUrl;
      req.originalUrl = nextUrl;
    }
  } else if (req.url === "/server.js" || req.url.startsWith("/server.js?")) {
    req.url = req.url.replace(/^\/server\.js/, "/api/v1/health");
  } else if (req.url.startsWith("/server.js/")) {
    req.url = req.url.replace(/^\/server\.js/, "");
  }
  next();
});

// Request logger
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.originalUrl}`);
  next();
});

// Root & Health check endpoints
app.get("/health", async (req, res) => {
  const isDbHealthy = await checkDbHealth();
  return res.status(isDbHealthy ? 200 : 503).json({
    status: isDbHealthy ? "healthy" : "degraded",
    database: isDbHealthy ? "connected" : "disconnected",
  });
});
app.get("/api", (req, res) => res.json({ status: "healthy", message: "ShabadSetu Backend API v1" }));
app.get("/", (req, res) => res.json({ status: "healthy", message: "ShabadSetu Backend API v1" }));

// General API rate limiter (skip internal MediaMTX callbacks which use their own limiter & secret auth)
app.use("/api/", (req, res, next) => {
  if (req.originalUrl?.startsWith("/api/v1/live-streams/mediamtx/")) {
    return next();
  }
  return apiLimiter(req, res, next);
});

// Mount API v1 routes
app.use("/api/v1", routes);

// 404 Route Handler
app.use((req, res, next) => {
  next(new AppError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 404));
});

// Centralized error handler
app.use(errorHandler);

export default app;
