import { Router } from "express";
import {
  getPublishedMobileContent,
  submitMobileFeedback,
} from "../controllers/notifications.controller.js";
import { optionalAuthenticate } from "../middleware/authenticate.js";

const router = Router();

router.get("/content/published", getPublishedMobileContent);
router.post("/feedback", optionalAuthenticate, submitMobileFeedback);

export default router;
