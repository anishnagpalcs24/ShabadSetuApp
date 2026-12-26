import { Router } from "express";
import {
  getPublishedMobileContent,
  submitMobileFeedback,
} from "../controllers/notifications.controller.js";
import { getPublicActiveLiveStreams } from "../controllers/liveStream.controller.js";
import { getPublicMobileAdConfig } from "../controllers/adsManagement.controller.js";
import { optionalAuthenticate } from "../middleware/authenticate.js";

const router = Router();

router.get("/content/published", getPublishedMobileContent);
router.get("/live-streams/active", getPublicActiveLiveStreams);
router.get("/ads/config", getPublicMobileAdConfig);
router.post("/feedback", optionalAuthenticate, submitMobileFeedback);

export default router;
