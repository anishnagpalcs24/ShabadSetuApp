import { Router } from "express";
import {
  getMobileNotifications,
  markAllMobileNotificationsRead,
  markMobileNotificationRead,
  registerMobileDevice,
} from "../controllers/notifications.controller.js";
import { optionalAuthenticate } from "../middleware/authenticate.js";

const router = Router();

// Attach req.user when a Bearer token is supplied (no login required for basic device use)
router.use(optionalAuthenticate);

// POST /api/v1/notifications/register-device
router.post("/register-device", registerMobileDevice);

// PATCH /api/v1/notifications/device-token
router.patch("/device-token", registerMobileDevice);

// GET /api/v1/notifications?deviceId=...
router.get("/", getMobileNotifications);

// PATCH /api/v1/notifications/read-all
router.patch("/read-all", markAllMobileNotificationsRead);

// PATCH /api/v1/notifications/:id/read
router.patch("/:id/read", markMobileNotificationRead);

export default router;
