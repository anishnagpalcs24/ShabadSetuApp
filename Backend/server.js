import path from "node:path";
import { fileURLToPath } from "node:url";
import app from "./src/app.js";
import env from "./src/config/env.js";
import { checkDbHealth, closePool } from "./src/config/db.js";
import hukamnamaScheduler from "./src/services/hukamnamaScheduler.service.js";
import logger from "./src/utils/logger.js";

const PORT = env.PORT || 3000;

let server;
let schedulerHandle = null;

async function startServer() {
  const isHealthy = await checkDbHealth();
  if (!isHealthy) {
    logger.warn("Initial PostgreSQL connection test failed. Server starting anyway.");
  } else {
    logger.info("Connected to PostgreSQL database successfully.");
  }

  server = app.listen(PORT, () => {
    logger.info(`ShabadSetu Backend is running on port ${PORT} [${env.NODE_ENV}]`);
    schedulerHandle = hukamnamaScheduler.startBackgroundSchedulers();
  });
}

const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  if (schedulerHandle) {
    clearInterval(schedulerHandle);
    schedulerHandle = null;
  }
  if (server) {
    server.close(async () => {
      logger.info("HTTP server closed.");
      try {
        await closePool();
        logger.info("Database pool closed. Exiting process.");
        process.exit(0);
      } catch (err) {
        logger.error("Error during graceful shutdown", err.message);
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled Rejection:", reason instanceof Error ? reason.stack : reason);
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception:", error.stack);
  process.exit(1);
});

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

// For direct local Node.js server execution (not Vercel serverless or test module imports)
if (!process.env.VERCEL && isMainModule && env.NODE_ENV !== "test") {
  startServer();
}

export default app;
