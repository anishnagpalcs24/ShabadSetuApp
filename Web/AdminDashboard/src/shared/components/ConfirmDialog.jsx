import { useEffect, useState } from "react";
import ModalDialog from "./ModalDialog.jsx";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  confirmVariant = "primary",
  requirePhrase = "",
  busy = false,
  onCancel,
  onConfirm,
}) {
  const [typedPhrase, setTypedPhrase] = useState("");

  useEffect(() => {
    if (open) {
      setTypedPhrase("");
    }
  }, [open]);

  const phraseNeeded = String(requirePhrase || "").trim();
  const phraseMatches =
    !phraseNeeded || typedPhrase.trim().toUpperCase() === phraseNeeded.toUpperCase();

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
            disabled={busy || !phraseMatches}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </>
      }
    >
      <div className="stack">
        <p style={{ margin: 0, lineHeight: 1.55, color: "var(--text-secondary)" }}>
          {message}
        </p>

        {phraseNeeded ? (
          <div className="field">
            <label htmlFor="confirm-phrase-input">
              Type <code>{phraseNeeded}</code> to confirm this action
            </label>
            <input
              id="confirm-phrase-input"
              className="input"
              value={typedPhrase}
              placeholder={phraseNeeded}
              onChange={(e) => setTypedPhrase(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
            />
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}

export default ConfirmDialog;
