import { useEffect, useState } from "react";
import { Shield, UserPlus } from "lucide-react";
import useSettings from "../hooks/useSettings.js";
import settingsService from "../services/settingsService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

export function SettingsPage() {
  const { admin: currentAdmin, isSuperAdmin } = useAuth();
  const { data, loading, error, reload } = useSettings();

  const [devSharePct, setDevSharePct] = useState(30);
  const [allocNotes, setAllocNotes] = useState("");

  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("admin");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const sevaAlloc = data?.settings?.seva_allocation;

  useEffect(() => {
    if (sevaAlloc) {
      setDevSharePct(Number(sevaAlloc.developmentSharePercent ?? 30));
      setAllocNotes(sevaAlloc.notes || "");
    }
  }, [sevaAlloc]);

  const handleSaveAllocation = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await settingsService.updateSetting("seva_allocation", {
        developmentSharePercent: Number(devSharePct),
        notes: allocNotes.trim(),
      });
      setNotice({
        type: "success",
        text: "Seva allocation policy updated cleanly.",
      });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await settingsService.createAdminAccount({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      });
      setShowCreateAdmin(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("admin");
      setNotice({ type: "success", text: "Administrator account created." });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const toggleAdminActive = async (row) => {
    setBusy(true);
    try {
      await settingsService.updateAdminAccount(row.id, {
        isActive: !row.is_active,
      });
      setNotice({
        type: "success",
        text: `${row.email} ${!row.is_active ? "activated" : "deactivated"}.`,
      });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings & Role Management</h1>
          <p className="page-subtitle">
            Manage Seva allocation transparency rules, administrator accounts,
            and role-based access control.
          </p>
        </div>

        {isSuperAdmin ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateAdmin(true)}
          >
            <UserPlus size={15} />
            <span>Add Administrator</span>
          </button>
        ) : null}
      </div>

      {notice.text ? (
        <StateNotice
          type={notice.type}
          message={notice.text}
          onDismiss={() => setNotice({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Seva Allocation Policy</h2>
          </div>

          <form onSubmit={handleSaveAllocation} className="stack">
            <div className="field">
              <label htmlFor="alloc-pct">
                ShabadSetu Development & Maintenance Allocation (%)
              </label>
              <input
                id="alloc-pct"
                className="input"
                type="number"
                min={0}
                max={100}
                value={devSharePct}
                onChange={(e) => setDevSharePct(e.target.value)}
              />
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Remaining {Math.max(0, 100 - Number(devSharePct || 0))}% is
                earmarked for Gurdwara societies distribution.
              </span>
            </div>

            <div className="field">
              <label htmlFor="alloc-notes">Transparency Policy Note</label>
              <textarea
                id="alloc-notes"
                className="textarea"
                rows={2}
                value={allocNotes}
                onChange={(e) => setAllocNotes(e.target.value)}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Save Allocation Policy
              </button>
            </div>
          </form>
        </section>

        <section className="card card-warm">
          <div className="card-title-row">
            <div className="row">
              <Shield size={17} color="#1E4639" />
              <h2 className="card-title">Role-Based Access Control</h2>
            </div>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              lineHeight: 1.7,
              color: "var(--text-secondary)",
            }}
          >
            <li>
              <strong>Super Admin:</strong> Full access including Razorpay
              refunds, verifying Gurdwara distribution transfers, creating/revoking
              admin accounts, and system configuration.
            </li>
            <li>
              <strong>Admin:</strong> Dashboard telemetry, payment inspection &
              reconciliation, notifications, Daily Hukamnama checks, app content,
              user moderation, and feedback resolution.
            </li>
          </ul>
        </section>
      </div>

      {isSuperAdmin ? (
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Administrator Accounts</h2>
          </div>

          <DataTable
            caption="Authorized administrator accounts"
            loading={loading}
            rows={data?.admins || []}
            emptyMessage="No administrator accounts listed."
            columns={[
              {
                key: "name",
                header: "Administrator",
                render: (r) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {r.email}
                    </div>
                  </div>
                ),
              },
              {
                key: "role",
                header: "Role",
                render: (r) => (
                  <span className="role-chip">
                    {r.role === "super_admin" ? "Super Admin" : "Admin"}
                  </span>
                ),
              },
              {
                key: "is_active",
                header: "Status",
                render: (r) => (
                  <StatusBadge status={r.is_active ? "active" : "suspended"} />
                ),
              },
              {
                key: "last_login_at",
                header: "Last Login (IST)",
                render: (r) => formatDateTime(r.last_login_at),
              },
              {
                key: "actions",
                header: "Action",
                render: (r) =>
                  r.id === currentAdmin?.id ? (
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Current session
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => toggleAdminActive(r)}
                    >
                      {r.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  ),
              },
            ]}
          />
        </section>
      ) : null}

      <ModalDialog
        open={showCreateAdmin}
        onClose={() => setShowCreateAdmin(false)}
        title="Add Administrator Account"
      >
        <form onSubmit={handleCreateAdmin} className="stack">
          <div className="field">
            <label htmlFor="new-a-name">Full Name</label>
            <input
              id="new-a-name"
              className="input"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-a-email">Email</label>
            <input
              id="new-a-email"
              className="input"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-a-pass">Password (min 8 chars)</label>
            <input
              id="new-a-pass"
              className="input"
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-a-role">Role</label>
            <select
              id="new-a-role"
              className="select"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowCreateAdmin(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export default SettingsPage;
