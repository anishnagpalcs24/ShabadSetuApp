import { useEffect, useState } from "react";
import { PauseCircle, ShieldAlert, Sliders } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

export function ControlsTab({
  controlsData,
  loading,
  busy,
  onSaveControls,
  onTogglePlacement,
}) {
  const cfg = controlsData?.config;
  const placements = controlsData?.placements || [];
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

  return (
    <form className="stack" style={{ gap: 16 }} onSubmit={handleSave}>
      <div className="grid-2">
        <div className="card stack" style={{ gap: 12 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <PauseCircle size={16} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Global Delivery Controls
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
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                Enable All Mobile Advertisements
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Turning this off immediately stops banners, interstitials, and app-open ads in ShabadSetu Mobile.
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
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                Temporary Maintenance / Gurpurab Ad Pause
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Temporarily silences all ads without changing individual placement toggles.
              </div>
            </div>
          </label>

          <div className="field">
            <label htmlFor="ctrl-pause-reason">Pause Note (Optional Internal Label)</label>
            <input
              id="ctrl-pause-reason"
              className="input"
              value={pauseReason}
              placeholder="e.g. Gurpurab Samagam pause"
              onChange={(e) => setPauseReason(e.target.value)}
            />
          </div>

          <div
            style={{
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border)",
              background: "var(--bg-warm)",
              fontSize: 12.5,
            }}
          >
            <strong>Spiritual Policy Guardrail:</strong> Forced rewarded ads are permanently disabled (<code>allowForcedRewarded = false</code>) and cannot interrupt Gurbani reading, Audio Paath, or Live Kirtan.
          </div>
        </div>

        <div className="card stack" style={{ gap: 12 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <Sliders size={16} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Frequency & UX Limits
            </h3>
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
              <label htmlFor="ctrl-min-interval">Min Interstitial Cooldown (sec)</label>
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
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="ctrl-max-daily">Max Daily Impressions / Device</label>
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
              <label htmlFor="ctrl-appopen-cd">App Open Ad Cooldown (min)</label>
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

          <div className="field">
            <label htmlFor="ctrl-restricted">
              <ShieldAlert size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              Protected Spiritual Screens (Never Show Interstitial/App-Open Ads)
            </label>
            <textarea
              id="ctrl-restricted"
              className="textarea"
              rows={2}
              value={restrictedRoutesText}
              onChange={(e) => setRestrictedRoutesText(e.target.value)}
            />
          </div>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving Controls..." : "Save & Publish Remote Config"}
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title-row">
          <h3 className="card-title">Placement Quick Controls</h3>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Individual overrides enforced on next mobile sync
          </span>
        </div>
        <div className="grid-3">
          {placements.map((p) => (
            <div
              key={p.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                padding: 12,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  {p.implementation_status === "implemented" ? "Live in App" : "Planned"} · {p.environment_mode}
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${p.enabled ? "btn-primary" : "btn-secondary"}`}
                onClick={() => onTogglePlacement(p.id, { enabled: !p.enabled })}
                disabled={busy}
              >
                {p.enabled ? "On" : "Off"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <DataTable
          ariaLabel="Configuration version history"
          columns={[
            { key: "config_version", header: "Version", render: (r) => `v${r.config_version}` },
            { key: "change_summary", header: "Summary" },
            { key: "changed_by_email", header: "Changed By", render: (r) => r.changed_by_email || "System" },
            { key: "created_at", header: "Timestamp", render: (r) => formatDateTime(r.created_at) },
          ]}
          rows={history}
          pageSize={6}
          emptyMessage="No configuration revisions logged yet."
        />

        <DataTable
          ariaLabel="Ad management audit logs"
          columns={[
            { key: "action", header: "Action" },
            { key: "admin_email", header: "Admin", render: (r) => r.admin_email || "System" },
            { key: "target_type", header: "Target" },
            { key: "created_at", header: "When", render: (r) => formatDateTime(r.created_at) },
          ]}
          rows={auditLogs}
          pageSize={6}
          emptyMessage="No ad management audit events yet."
        />
      </div>
    </form>
  );
}

export default ControlsTab;
