import { useEffect, useState } from "react";
import { PauseCircle, Save, ShieldCheck, Sliders } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

export function ControlsTab({
  controlsData,
  loading,
  busy,
  onSaveControls,
}) {
  const cfg = controlsData?.config;
  const history = controlsData?.history || [];
  const auditLogs = controlsData?.auditLogs || [];

  const [globalAdsEnabled, setGlobalAdsEnabled] = useState(true);
  const [maintenancePause, setMaintenancePause] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [maxInterstitialsPerSession, setMaxInterstitialsPerSession] = useState(3);
  const [minInterstitialIntervalSeconds, setMinInterstitialIntervalSeconds] = useState(120);
  const [maxDailyImpressionsPerUser, setMaxDailyImpressionsPerUser] = useState(20);
  const [appOpenCooldownMinutes, setAppOpenCooldownMinutes] = useState(30);
  const [restrictedRoutesText, setRestrictedRoutesText] = useState("");
  const [editingRoutes, setEditingRoutes] = useState(false);
  const [logView, setLogView] = useState("history");

  useEffect(() => {
    if (!cfg) return;
    setGlobalAdsEnabled(Boolean(cfg.globalAdsEnabled));
    setMaintenancePause(Boolean(cfg.maintenancePause));
    setPauseReason(cfg.pauseReason || "");
    setMaxInterstitialsPerSession(Number(cfg.maxInterstitialsPerSession ?? 3));
    setMinInterstitialIntervalSeconds(Number(cfg.minInterstitialIntervalSeconds ?? 120));
    setMaxDailyImpressionsPerUser(Number(cfg.maxDailyImpressionsPerUser ?? 20));
    setAppOpenCooldownMinutes(Number(cfg.appOpenCooldownMinutes ?? 30));
    setRestrictedRoutesText(
      Array.isArray(cfg.restrictedRoutes) ? cfg.restrictedRoutes.join(", ") : ""
    );
  }, [cfg]);

  const handleSave = async (e) => {
    e.preventDefault();
    const restrictedRoutes = restrictedRoutesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await onSaveControls({
      globalAdsEnabled,
      maintenancePause,
      pauseReason,
      maxInterstitialsPerSession: Number(maxInterstitialsPerSession),
      minInterstitialIntervalSeconds: Number(minInterstitialIntervalSeconds),
      maxDailyImpressionsPerUser: Number(maxDailyImpressionsPerUser),
      appOpenCooldownMinutes: Number(appOpenCooldownMinutes),
      restrictedRoutes,
    });
  };

  if (loading && !cfg) {
    return (
      <div className="card">
        <p style={{ margin: 0, color: "var(--text-muted)" }}>Loading ad controls...</p>
      </div>
    );
  }

  const routeTags = restrictedRoutesText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <form className="stack" style={{ gap: 16 }} onSubmit={handleSave}>
      <div className="grid-2">
        <div className="card stack" style={{ gap: 14 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <PauseCircle size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Global Delivery & Spiritual Safeguards
            </h3>
            <StatusBadge
              status={
                maintenancePause
                  ? "paused"
                  : globalAdsEnabled
                  ? "active"
                  : "disabled"
              }
              label={`Config v${cfg?.configVersion || 1}`}
            />
          </div>

          <label className="row" style={{ gap: 10, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={globalAdsEnabled}
              onChange={(e) => setGlobalAdsEnabled(e.target.checked)}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Enable Mobile Ads</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Master switch controlling banners, interstitials, and app-open ads.
              </div>
            </div>
          </label>

          <label className="row" style={{ gap: 10, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={maintenancePause}
              onChange={(e) => setMaintenancePause(e.target.checked)}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Temporary Ad Pause</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Pause ads temporarily (e.g., Gurpurab) without altering individual placements.
              </div>
            </div>
          </label>

          {maintenancePause ? (
            <div className="field">
              <label htmlFor="ctrl-pause-reason">Pause Note</label>
              <input
                id="ctrl-pause-reason"
                className="input"
                value={pauseReason}
                placeholder="e.g. Gurpurab Samagam pause"
                onChange={(e) => setPauseReason(e.target.value)}
              />
            </div>
          ) : null}

          <div className="stack" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                <ShieldCheck size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
                Protected Spiritual Screens ({routeTags.length})
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingRoutes((prev) => !prev)}
              >
                {editingRoutes ? "Done" : "Edit"}
              </button>
            </div>
            {editingRoutes ? (
              <textarea
                id="ctrl-restricted"
                className="textarea"
                rows={2}
                value={restrictedRoutesText}
                onChange={(e) => setRestrictedRoutesText(e.target.value)}
              />
            ) : (
              <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                {routeTags.slice(0, 6).map((route) => (
                  <span
                    key={route}
                    style={{
                      fontSize: 11.5,
                      padding: "3px 8px",
                      borderRadius: 999,
                      background: "var(--bg-warm)",
                      border: "1px solid var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {route}
                  </span>
                ))}
                {routeTags.length > 6 ? (
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    +{routeTags.length - 6} more protected
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        <div className="card stack" style={{ gap: 14 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <Sliders size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Frequency Limits
            </h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Forced rewarded ads blocked
            </span>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="ctrl-max-session">Max Interstitials / Session</label>
              <input
                id="ctrl-max-session"
                type="number"
                min={0}
                max={20}
                className="input"
                value={maxInterstitialsPerSession}
                onChange={(e) => setMaxInterstitialsPerSession(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ctrl-min-interval">Cooldown Between Ads (sec)</label>
              <input
                id="ctrl-min-interval"
                type="number"
                min={30}
                max={3600}
                className="input"
                value={minInterstitialIntervalSeconds}
                onChange={(e) => setMinInterstitialIntervalSeconds(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ctrl-max-daily">Daily Impressions Cap / Device</label>
              <input
                id="ctrl-max-daily"
                type="number"
                min={0}
                max={200}
                className="input"
                value={maxDailyImpressionsPerUser}
                onChange={(e) => setMaxDailyImpressionsPerUser(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ctrl-appopen-cd">App Open Cooldown (min)</label>
              <input
                id="ctrl-appopen-cd"
                type="number"
                min={5}
                max={1440}
                className="input"
                value={appOpenCooldownMinutes}
                onChange={(e) => setAppOpenCooldownMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "auto" }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Save size={14} />
              <span>{busy ? "Saving..." : "Save & Publish Config"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="card stack" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>Recent Activity</h3>
          <div className="ac-segmented" role="tablist" aria-label="Control logs">
            <button
              type="button"
              role="tab"
              aria-selected={logView === "history"}
              className={`ac-seg-btn ${logView === "history" ? "active" : ""}`}
              onClick={() => setLogView("history")}
            >
              Config Versions ({history.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={logView === "audit"}
              className={`ac-seg-btn ${logView === "audit" ? "active" : ""}`}
              onClick={() => setLogView("audit")}
            >
              Audit Trail ({auditLogs.length})
            </button>
          </div>
        </div>

        {logView === "history" ? (
          <DataTable
            ariaLabel="Configuration version history"
            columns={[
              { key: "config_version", header: "Version", render: (r) => `v${r.config_version}` },
              { key: "change_summary", header: "Summary" },
              { key: "changed_by_email", header: "Admin", render: (r) => r.changed_by_email || "System" },
              { key: "created_at", header: "Timestamp", render: (r) => formatDateTime(r.created_at) },
            ]}
            rows={history}
            pageSize={5}
            emptyMessage="No configuration revisions logged yet."
          />
        ) : (
          <DataTable
            ariaLabel="Ad management audit logs"
            columns={[
              { key: "action", header: "Action" },
              { key: "admin_email", header: "Admin", render: (r) => r.admin_email || "System" },
              { key: "target_type", header: "Target" },
              { key: "created_at", header: "When", render: (r) => formatDateTime(r.created_at) },
            ]}
            rows={auditLogs}
            pageSize={5}
            emptyMessage="No ad management audit events yet."
          />
        )}
      </div>
    </form>
  );
}

export default ControlsTab;
