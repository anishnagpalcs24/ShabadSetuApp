import { sendSuccess } from "../utils/api-response.js";
import sevaService from "../services/seva.service.js";

export const getSevaConfig = (req, res) => {
  const config = sevaService.getConfig();
  return sendSuccess(res, {
    statusCode: 200,
    message: "Seva configuration fetched successfully",
    data: config,
  });
};

export const createSevaOrder = async (req, res, next) => {
  try {
    const amountRupees = req.body.amountRupees ?? req.body.amount;
    const frequency = req.body.frequency || "monthly";
    const notes = req.body.notes || {};

    const order = await sevaService.createOrder({
      amountRupees,
      frequency,
      notes,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: "Seva payment order created successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const verifySevaPayment = (req, res, next) => {
  try {
    const result = sevaService.verifyPayment(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: "Seva payment verified successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getSevaConfig,
  createSevaOrder,
  verifySevaPayment,
};
