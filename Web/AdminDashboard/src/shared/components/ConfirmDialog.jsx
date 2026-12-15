import ModalDialog from "./ModalDialog.jsx";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  confirmVariant = "primary",
  busy = false,
  onCancel,
  onConfirm,
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn-${confirmVariant}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, lineHeight: 1.55, color: "var(--text-secondary)" }}>
        {message}
      </p>
    </ModalDialog>
  );
}

export default ConfirmDialog;
