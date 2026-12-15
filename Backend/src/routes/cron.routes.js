import { Router } from "express";
import { runDailyHukamnamaCron } from "../controllers/cron.controller.js";

const router = Router();

// Called by Vercel Cron or external scheduler
router.get("/daily-hukamnama", runDailyHukamnamaCron);
router.post("/daily-hukamnama", runDailyHukamnamaCron);

export default router;
