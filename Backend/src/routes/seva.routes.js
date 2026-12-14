import { Router } from "express";
import {
  createSevaOrder,
  getSevaConfig,
  verifySevaPayment,
} from "../controllers/seva.controller.js";
import validate from "../middleware/validate.js";
import {
  createOrderSchema,
  verifyPaymentSchema,
} from "../validators/seva.validator.js";

const router = Router();

// GET /api/v1/seva/config
router.get("/config", getSevaConfig);

// POST /api/v1/seva/create-order
router.post("/create-order", validate(createOrderSchema), createSevaOrder);

// POST /api/v1/seva/verify-payment
router.post("/verify-payment", validate(verifyPaymentSchema), verifySevaPayment);

export default router;
