import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import "./env.js";
import logger from "../utils/logger.js";

const normalizePrivateKey = (rawKey) => {
  let key = String(rawKey || "").trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  return key.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
};

const hasValidPemBounds = (key) =>
  typeof key === "string" &&
  key.includes("BEGIN PRIVATE KEY") &&
  key.includes("END PRIVATE KEY");

const buildServiceAccountFromEnv = () => {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      const privateKey = normalizePrivateKey(parsed.private_key);
      if (parsed.project_id && parsed.client_email && hasValidPemBounds(privateKey)) {
        return {
          projectId: String(parsed.project_id).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey,
        };
      }
      logger.warn(
        "FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields or has an invalid private_key format."
      );
    } catch (err) {
      logger.error("Invalid FIREBASE_SERVICE_ACCOUNT_JSON format:", err.message);
    }
  }

  const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY || "");

  if (projectId && clientEmail && privateKey) {
    if (!hasValidPemBounds(privateKey)) {
      logger.warn(
        "FIREBASE_PRIVATE_KEY does not contain valid PEM boundaries (BEGIN/END PRIVATE KEY)."
      );
      return null;
    }
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
};

export const isFirebaseConfigured = () => Boolean(buildServiceAccountFromEnv());

export const getFirebaseMessaging = () => {
  const serviceAccount = buildServiceAccountFromEnv();
  if (!serviceAccount) {
    return null;
  }

  try {
    const app =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            credential: cert(serviceAccount),
          });

    if (getApps().length === 1 && app) {
      logger.info(
        `Firebase Admin SDK ready for project ${serviceAccount.projectId}`
      );
    }

    return getMessaging(app);
  } catch (err) {
    logger.error("Firebase Admin SDK initialization failed:", err.message);
    return null;
  }
};

export default {
  isFirebaseConfigured,
  getFirebaseMessaging,
};
