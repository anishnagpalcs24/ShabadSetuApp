import { withTransaction } from "../config/db.js";

const TERMINAL_SUCCESS_STATUSES = new Set(["captured", "paid"]);

export const resolvePaymentRecordKey = ({ orderId, paymentId }) => {
  if (orderId) return `order:${orderId}`;
  if (paymentId) return `payment:${paymentId}`;
  return null;
};

export const shouldApplyPaymentStatus = (currentStatus, nextStatus) => {
  if (!currentStatus) return true;
  if (currentStatus === "paid" && nextStatus !== "paid") {
    // Do not downgrade settled order.paid state on late/retried failures
    return false;
  }
  if (TERMINAL_SUCCESS_STATUSES.has(currentStatus) && nextStatus === "failed") {
    // Preserve already captured/paid state if an earlier attempt's failed webhook arrives out of order
    return false;
  }
  return true;
};

export class PaymentRepository {
  async recordWebhookAndUpdatePayment({
    eventId,
    eventType,
    paymentId = null,
    orderId = null,
    payloadHash,
    paymentUpdate = null,
  }) {
    return withTransaction(async (client) => {
      const insertEventResult = await client.query(
        `
        INSERT INTO razorpay_webhook_events (
          event_id,
          event_type,
          payment_id,
          order_id,
          payload_hash,
          processing_status
        )
        VALUES ($1, $2, $3, $4, $5, 'processed')
        ON CONFLICT (event_id) DO NOTHING
        RETURNING id, event_id, event_type, processed_at
        `,
        [eventId, eventType, paymentId, orderId, payloadHash]
      );

      if (insertEventResult.rows.length === 0) {
        return {
          duplicate: true,
          eventId,
          eventType,
          payment: null,
        };
      }

      let storedPayment = null;

      if (paymentUpdate) {
        const recordKey = resolvePaymentRecordKey({
          orderId: paymentUpdate.orderId || orderId,
          paymentId: paymentUpdate.paymentId || paymentId,
        });

        if (recordKey) {
          const existingRes = await client.query(
            `SELECT * FROM seva_payments WHERE record_key = $1 FOR UPDATE`,
            [recordKey]
          );
          const existing = existingRes.rows[0] || null;

          if (shouldApplyPaymentStatus(existing?.status, paymentUpdate.status)) {
            const verifiedAt =
              TERMINAL_SUCCESS_STATUSES.has(paymentUpdate.status)
                ? new Date().toISOString()
                : existing?.verified_at || null;

            const upsertRes = await client.query(
              `
              INSERT INTO seva_payments (
                record_key,
                order_id,
                payment_id,
                status,
                amount_paise,
                currency,
                frequency,
                method,
                failure_reason,
                last_event_id,
                last_event_type,
                verified_at
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
              ON CONFLICT (record_key) DO UPDATE SET
                order_id = COALESCE(EXCLUDED.order_id, seva_payments.order_id),
                payment_id = COALESCE(EXCLUDED.payment_id, seva_payments.payment_id),
                status = EXCLUDED.status,
                amount_paise = COALESCE(EXCLUDED.amount_paise, seva_payments.amount_paise),
                currency = COALESCE(EXCLUDED.currency, seva_payments.currency),
                frequency = COALESCE(EXCLUDED.frequency, seva_payments.frequency),
                method = COALESCE(EXCLUDED.method, seva_payments.method),
                failure_reason = CASE
                  WHEN EXCLUDED.status = 'failed' THEN EXCLUDED.failure_reason
                  ELSE NULL
                END,
                last_event_id = EXCLUDED.last_event_id,
                last_event_type = EXCLUDED.last_event_type,
                verified_at = COALESCE(seva_payments.verified_at, EXCLUDED.verified_at),
                updated_at = CURRENT_TIMESTAMP
              RETURNING *
              `,
              [
                recordKey,
                paymentUpdate.orderId || orderId,
                paymentUpdate.paymentId || paymentId,
                paymentUpdate.status,
                paymentUpdate.amountPaise ?? null,
                paymentUpdate.currency || "INR",
                paymentUpdate.frequency || null,
                paymentUpdate.method || null,
                paymentUpdate.failureReason || null,
                eventId,
                eventType,
                verifiedAt,
              ]
            );
            storedPayment = upsertRes.rows[0] || null;
          } else {
            storedPayment = existing;
          }
        }
      }

      return {
        duplicate: false,
        eventId,
        eventType,
        payment: storedPayment,
      };
    });
  }
}

export default new PaymentRepository();
