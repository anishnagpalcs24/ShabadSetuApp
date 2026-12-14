import { Router } from "express";
import { handleRazorpayWebhook } from "../controllers/payments.controller.js";

const router = Router();

// POST /api/v1/payments/razorpay/webhook
router.post("/razorpay/webhook", handleRazorpayWebhook);

export default router;
