import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getPublicActiveLiveStreams,
  getPublicStreamPlayback,
  getPublicStreamStatus,
  handleMediaMtxAuth,
  handleMediaMtxEvent,
} from "../controllers/liveStream.controller.js";

const router = Router();

const mediaMtxLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 3000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many streaming server callbacks.",
  },
});

// Public viewer endpoints (strictly sanitized DTOs — never expose keys or internal URLs)
router.get("/active", getPublicActiveLiveStreams);
router.get("/:id/playback", getPublicStreamPlayback);
router.get("/:id/status", getPublicStreamStatus);

// MediaMTX server-to-server integration callbacks
router.post("/mediamtx/auth", mediaMtxLimiter, handleMediaMtxAuth);
router.post("/mediamtx/events", mediaMtxLimiter, handleMediaMtxEvent);

export default router;
