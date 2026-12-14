import { sendSuccess } from "../utils/api-response.js";
import razorpayWebhookService from "../services/razorpayWebhook.service.js";

export const handleRazorpayWebhook = async (req, res, next) => {
  try {
    const result = await razorpayWebhookService.processWebhook({
      rawBody: req.rawBody,
      signatureHeader: req.get("x-razorpay-signature"),
      eventIdHeader: req.get("x-razorpay-event-id"),
      body: req.body,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: result.duplicate
        ? "Webhook event already processed"
        : "Razorpay webhook processed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  handleRazorpayWebhook,
};
