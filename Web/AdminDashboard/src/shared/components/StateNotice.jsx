export function StateNotice({
  type = "info",
  message,
  onRetry,
  onDismiss,
}) {
  if (!message) return null;
  return (
    <div
      className={`notice notice-${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      <span>{message}</span>
      <div className="row">
        {onRetry ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            Retry
          </button>
        ) : null}
        {onDismiss ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onDismiss}
          >
            Dismiss
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default StateNotice;
