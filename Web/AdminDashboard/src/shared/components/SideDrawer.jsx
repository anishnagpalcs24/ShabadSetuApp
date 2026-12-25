import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function SideDrawer({ open, onClose, title, subtitle = "", children, footer = null }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="admin-drawer"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose?.();
      }}
    >
      <div className="drawer-head">
        <div>
          <h3 style={{ fontSize: 16.5 }}>{title}</h3>
          {subtitle ? (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
              {subtitle}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onClose}
          aria-label="Close drawer"
        >
          <X size={16} />
        </button>
      </div>
      <div className="drawer-body">{children}</div>
      {footer ? <div className="drawer-foot">{footer}</div> : null}
    </dialog>
  );
}

export default SideDrawer;
