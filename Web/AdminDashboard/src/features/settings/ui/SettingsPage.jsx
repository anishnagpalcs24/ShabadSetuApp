import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Shield, ShieldCheck } from "lucide-react";
import useSettings from "../hooks/useSettings.js";
import settingsService from "../services/settingsService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

export function SettingsPage() {
  const { isSuperAdmin } = useAuth();
  const { data, loading, error, reload } = useSettings();

  const [devSharePct, setDevSharePct] = useState(30);
  const [allocNotes, setAllocNotes] = useState("");
  const [updatePopupEnabled, setUpdatePopupEnabled] = useState(true);
  const [updateType, setUpdateType] = useState("flexible");
  const [updateMessage, setUpdateMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const sevaAlloc = data?.settings?.seva_allocation;
  const appUpdatePolicy = data?.settings?.app_update_policy;
  const health = data?.serviceHealth || {};

  useEffect(() => {
    if (sevaAlloc) {
      setDevSharePct(Number(sevaAlloc.developmentSharePercent ?? 30));
      setAllocNotes(sevaAlloc.notes || "");
    }
  }, [sevaAlloc]);

  useEffect(() => {
    if (appUpdatePolicy) {
      setUpdatePopupEnabled(appUpdatePolicy.enabled !== false);
      setUpdateType(
        appUpdatePolicy.updateType === "immediate" ? "immediate" : "flexible"
      );
      setUpdateMessage(appUpdatePolicy.message || "");
    }
  }, [appUpdatePolicy]);

  const handleSaveUpdatePolicy = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await settingsService.updateSetting("app_update_policy", {
        enabled: Boolean(updatePopupEnabled),
        updateType: updateType === "immediate" ? "immediate" : "flexible",
        message: updateMessage.trim(),
      });
      setNotice({
        type: "success",
        text: "Automatic App Update Popup settings saved cleanly.",
      });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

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

  return (
    <div className="stack">
      <PageHero
        title="Settings"
        subtitle="Manage Seva allocation transparency policies and role governance"
        actions={
          isSuperAdmin ? (
            <Link to="/access-control" className="btn ac-add-btn">
              <ShieldCheck size={15} />
              <span>Access Control</span>
            </Link>
          ) : null
        }
      />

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
              <Shield size={17} color="#1D4ED8" />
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
              <strong>Super Admin:</strong> Full access including Access Control
              module assignment, Razorpay refunds, verifying distributions, and
              audit logs.
            </li>
            <li>
              <strong>Admin:</strong> Access strictly limited to the specific
              portal modules ticked for their account in Access Control.
            </li>
          </ul>
        </section>
      </div>

      {/* Automatic App Update Popup Policy */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">Automatic App Update Popup (Android)</h2>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Google Play In-App Updates API determines actual update availability
          </span>
        </div>

        <form onSubmit={handleSaveUpdatePolicy} className="stack">
          <label className="row" style={{ fontSize: 13.5, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={updatePopupEnabled}
              onChange={(e) => setUpdatePopupEnabled(e.target.checked)}
            />
            <span>Enable Automatic Update Popup in ShabadSetu Mobile</span>
          </label>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="update-flow-type">Update Type</label>
              <select
                id="update-flow-type"
                className="select"
                value={updateType}
                onChange={(e) => setUpdateType(e.target.value)}
              >
                <option value="flexible">
                  Flexible (User can keep using app while downloading)
                </option>
                <option value="immediate">
                  Immediate (Full-screen critical update flow)
                </option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="update-policy-msg">
                Optional Announcement Message
              </label>
              <input
                id="update-policy-msg"
                className="input"
                placeholder="Update now to enjoy the latest improvements and features."
                value={updateMessage}
                onChange={(e) => setUpdateMessage(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save Update Settings
            </button>
          </div>
        </form>
      </section>

      {/* System Integrations & Environment Status (non-secret) */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">System Integrations & API Status</h2>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Secret credentials are never exposed to the browser
          </span>
        </div>
        <div className="stats-grid" style={{ marginBottom: 0 }}>
          <div className="ac-kpi-card">
            <div className="ac-kpi-label">PostgreSQL Database</div>
            <div style={{ marginTop: 8 }}>
              <StatusBadge
                status={health.database === "connected" ? "healthy" : "unavailable"}
                label={health.database || "Checking"}
              />
            </div>
          </div>
          <div className="ac-kpi-card">
            <div className="ac-kpi-label">Firebase Cloud Messaging</div>
            <div style={{ marginTop: 8 }}>
              <StatusBadge
                status={health.firebaseConfigured ? "healthy" : "degraded"}
                label={health.firebaseConfigured ? "FCM Admin Ready" : "Pending"}
              />
            </div>
          </div>
          <div className="ac-kpi-card">
            <div className="ac-kpi-label">Razorpay Seva</div>
            <div style={{ marginTop: 8 }}>
              <StatusBadge
                status={health.razorpayConfigured ? "healthy" : "degraded"}
                label={
                  health.razorpayConfigured
                    ? `Configured (${health.razorpayMode || "test"} mode)`
                    : "Pending"
                }
              />
            </div>
          </div>
          <div className="ac-kpi-card">
            <div className="ac-kpi-label">Gurbani / Email / TZ</div>
            <div style={{ marginTop: 8, fontSize: 13, fontWeight: 600, color: "var(--navy)" }}>
              {health.gurbaniProvider || "igranth"} · {health.emailDeliveryMode || "console"} ·{" "}
              {health.hukamnamaTimezone || "Asia/Kolkata"}
            </div>
          </div>
        </div>
      </section>

      {isSuperAdmin ? (
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Administrator Accounts Summary</h2>
            <Link to="/access-control" className="btn btn-secondary btn-sm">
              Manage Accounts & Modules
            </Link>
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
                    <div style={{ fontWeight: 600 }}>
                      {r.name}{" "}
                      {r.username ? (
                        <span style={{ color: "var(--forest)" }}>@{r.username}</span>
                      ) : null}
                    </div>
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
                  <span
                    className={`role-chip ${
                      r.role === "super_admin" ? "role-chip-gold" : ""
                    }`}
                  >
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
            ]}
          />
        </section>
      ) : null}
    </div>
  );
}

export default SettingsPage;
