const VARIANT_MAP = {
  captured: "success",
  paid: "success",
  sent: "success",
  verified: "success",
  active: "success",
  published: "success",
  resolved: "success",
  healthy: "success",
  ok: "success",
  processed: "success",
  live: "success",

  pending: "warning",
  created: "warning",
  scheduled: "warning",
  in_progress: "warning",
  open: "info",
  draft: "neutral",
  inactive: "neutral",
  disabled: "neutral",
  archived: "neutral",
  cancelled: "neutral",
  ended: "neutral",
  ignored: "neutral",
  duplicate: "neutral",

  failed: "danger",
  refunded: "warning",
  partial_refund: "warning",
  suspended: "danger",
  rejected: "danger",
  error: "danger",
  degraded: "warning",
  unavailable: "danger",
};

export function StatusBadge({ status, label }) {
  const raw = String(status || "unknown").toLowerCase();
  const variant = VARIANT_MAP[raw] || "neutral";
  const text = label || raw.replace(/_/g, " ");
  return <span className={`badge badge-${variant}`}>{text}</span>;
}

export default StatusBadge;
