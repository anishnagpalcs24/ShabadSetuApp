import { Router } from "express";
import rateLimit from "express-rate-limit";
import { trackMobileActivity } from "../controllers/analytics.controller.js";
import { optionalAuthenticate } from "../middleware/authenticate.js";

const router = Router();

const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many analytics events.",
  },
});

// POST /api/v1/analytics/track
router.post("/track", trackLimiter, optionalAuthenticate, trackMobileActivity);

export default router;
