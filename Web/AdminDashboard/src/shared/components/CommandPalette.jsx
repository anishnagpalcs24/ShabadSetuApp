import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import useAuth from "../../features/authentication/hooks/useAuth.js";
import { PORTAL_MODULES, hasModuleAccess } from "../constants/modules.js";

export function CommandPalette({ open, onClose }) {
  const { admin } = useAuth();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo(() => {
    return PORTAL_MODULES.filter((mod) => hasModuleAccess(admin, mod.key)).map(
      (mod) => ({
        id: mod.key,
        title: mod.label,
        subtitle: mod.description,
        group: mod.group,
        route: mod.route,
      })
    );
  }, [admin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery("");
      setActiveIndex(0);
      dialog.showModal();
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const runItem = (item) => {
    if (!item) return;
    navigate(item.route);
    onClose?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev + 1) % filtered.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      runItem(filtered[activeIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog command-dialog"
      aria-label="Global command palette"
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose?.();
      }}
    >
      <div className="command-search-row">
        <Search size={16} color="var(--text-muted)" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          className="command-input"
          placeholder="Jump to module or search commands... (Esc to close)"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          aria-label="Search modules and commands"
        />
        <kbd className="kbd-hint">ESC</kbd>
      </div>

      <div className="command-list" role="listbox">
        {filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            No matching modules found.
          </div>
        ) : (
          filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`command-item ${idx === activeIndex ? "active" : ""}`}
              onClick={() => runItem(item)}
              onMouseEnter={() => setActiveIndex(idx)}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5, color: "var(--navy)" }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {item.group} · {item.subtitle}
                </div>
              </div>
              <ArrowRight size={14} color="var(--forest)" />
            </button>
          ))
        )}
      </div>
    </dialog>
  );
}

export default CommandPalette;
