import admin from "firebase-admin";
import logger from "../utils/logger.js";

const buildServiceAccountFromEnv = () => {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: String(parsed.private_key).replace(/\\n/g, "\n"),
        };
      }
    } catch (err) {
      logger.error("Invalid FIREBASE_SERVICE_ACCOUNT_JSON format:", err.message);
    }
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKeyRaw = (process.env.FIREBASE_PRIVATE_KEY || "").trim();

  if (projectId && clientEmail && privateKeyRaw) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, "\n"),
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

  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    logger.info(`Firebase Admin SDK initialized for project ${serviceAccount.projectId}`);
  }

  return admin.messaging();
};

export default {
  isFirebaseConfigured,
  getFirebaseMessaging,
};
