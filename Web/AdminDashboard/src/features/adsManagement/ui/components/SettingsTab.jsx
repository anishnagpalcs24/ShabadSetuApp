import { useEffect, useState } from "react";
import {
  Activity,
  ExternalLink,
  KeyRound,
  Save,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

const SAMPLE_TEST_PREFIX = "3940256099942544";

const getIdClassification = (value) => {
  const clean = String(value || "").trim();
  if (!clean) return { status: "not_configured", label: "Not Configured" };
  if (clean.includes(SAMPLE_TEST_PREFIX)) {
    return { status: "test", label: "Sample Test ID" };
  }
  return { status: "production", label: "Production ID" };
};

export function SettingsTab({
  settingsData,
  connectionTestResult,
  loading,
  busy,
  onSaveSettings,
  onTestConnection,
}) {
  const settings = settingsData?.settings;
  const diagnostics = settingsData?.diagnostics || {};
  const detected = settingsData?.detectedProjectConfig || null;
  const syncHistory = settingsData?.syncHistory || [];

  const [publisherId, setPublisherId] = useState("");
  const [androidAppId, setAndroidAppId] = useState("");
  const [iosAppId, setIosAppId] = useState("");
  const [appAdsTxtUrl, setAppAdsTxtUrl] = useState("");
  const [umpConsentEnabled, setUmpConsentEnabled] = useState(true);

  useEffect(() => {
    if (!settings) return;
    setPublisherId(settings.admobPublisherId || "");
    setAndroidAppId(settings.admobAndroidAppId || "");
    setIosAppId(settings.admobIosAppId || "");
    setAppAdsTxtUrl(
      settings.admobSettings?.appAdsTxtUrl || "https://shabadsetu.vercel.app/app-ads.txt"
    );
    setUmpConsentEnabled(settings.admobSettings?.umpConsentEnabled !== false);
  }, [settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSaveSettings({
      admobPublisherId: publisherId,
      admobAndroidAppId: androidAppId,
      admobIosAppId: iosAppId,
      appAdsTxtUrl,
      umpConsentEnabled,
    });
  };

  if (loading && !settings) {
    return (
      <div className="card">
        <p style={{ margin: 0, color: "var(--text-muted)" }}>Loading AdMob settings...</p>
      </div>
    );
  }

  const effectiveConnectionStatus =
    connectionTestResult?.connectionStatus ||
    (diagnostics.configured ? "pending" : "not_configured");
  const isAuthenticated = Boolean(
    connectionTestResult?.authenticated ?? diagnostics.configured
  );
  const accountName =
    connectionTestResult?.accountName ||
    settings?.admobSettings?.lastAccountName ||
    null;

  const androidIdBadge = getIdClassification(
    androidAppId || settings?.admobAndroidAppId
  );
  const iosIdBadge = getIdClassification(iosAppId || settings?.admobIosAppId);

  const consoleLinks = diagnostics.consoleLinks || {
    admobConsole: "https://apps.admob.com",
    googleCloudCredentials: "https://console.cloud.google.com/apis/credentials",
    admobApiLibrary:
      "https://console.cloud.google.com/apis/library/admob.googleapis.com",
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid-2">
        {/* Left: Account & App Configuration Form */}
        <form className="card stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
          <div className="card-title-row">
            <h3 className="card-title">
              <Smartphone size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              AdMob Account & App IDs
            </h3>
            <StatusBadge status={androidIdBadge.status} label={androidIdBadge.label} />
          </div>

          <div
            className="row"
            style={{
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
              padding: "8px 10px",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg-warm)",
              fontSize: 12.5,
            }}
          >
            <span>
              <strong>App:</strong> {detected?.android?.appName || "ShabadSetu"} (
              <code>{detected?.android?.packageName || "com.shabadsetumobile"}</code>)
            </span>
            <span>
              <strong>iOS:</strong>{" "}
              <StatusBadge
                status={
                  iosIdBadge.status === "production"
                    ? "production"
                    : iosIdBadge.status === "test"
                    ? "test"
                    : "inactive"
                }
                label={iosIdBadge.status === "not_configured" ? "Optional (Future)" : iosIdBadge.label}
              />
            </span>
          </div>

          <div className="field">
            <label htmlFor="adm-pub-id">Publisher ID</label>
            <input
              id="adm-pub-id"
              className="input"
              value={publisherId}
              placeholder="pub-1322817830606512"
              onChange={(e) => setPublisherId(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="adm-android-app">Android App ID</label>
            <input
              id="adm-android-app"
              className="input"
              value={androidAppId}
              placeholder="ca-app-pub-1322817830606512~8447015275"
              onChange={(e) => setAndroidAppId(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="adm-ios-app">iOS App ID (Optional Future App)</label>
            <input
              id="adm-ios-app"
              className="input"
              value={iosAppId}
              placeholder="Leave blank until iOS app exists in AdMob"
              onChange={(e) => setIosAppId(e.target.value)}
            />
            {iosIdBadge.status === "test" ? (
              <span className="field-hint" style={{ color: "var(--warning)" }}>
                Sample test ID detected (`3940256099942544`). Replace before App Store launch.
              </span>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="adm-app-ads">app-ads.txt URL</label>
            <input
              id="adm-app-ads"
              className="input"
              value={appAdsTxtUrl}
              onChange={(e) => setAppAdsTxtUrl(e.target.value)}
            />
          </div>

          <label className="row" style={{ gap: 8, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={umpConsentEnabled}
              onChange={(e) => setUmpConsentEnabled(e.target.checked)}
            />
            <span style={{ fontSize: 13 }}>UMP Consent gathering enabled for eligible users</span>
          </label>

          <p style={{ margin: 0, fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.45 }}>
            Publisher ID (<code>pub-...</code>), App ID (<code>~...</code>), and Ad Unit IDs (<code>/...</code>)
            are stored separately. Saving updates ShabadSetu&apos;s remote configuration only.
          </p>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Save size={14} />
              <span>{busy ? "Saving..." : "Save Identifiers"}</span>
            </button>
          </div>
        </form>

        {/* Right: API Connection + Auto-Retrieved Units */}
        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack" style={{ gap: 12 }}>
            <div className="card-title-row">
              <h3 className="card-title">
                <KeyRound size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                AdMob Reporting API
              </h3>
              <StatusBadge
                status={
                  effectiveConnectionStatus === "connected"
                    ? "connected"
                    : effectiveConnectionStatus === "error"
                    ? "error"
                    : diagnostics.configured
                    ? "pending"
                    : "not_configured"
                }
                label={
                  effectiveConnectionStatus === "connected"
                    ? "Connected"
                    : effectiveConnectionStatus === "error"
                    ? "Connection Error"
                    : diagnostics.configured
                    ? "OAuth Ready"
                    : "Setup Required"
                }
              />
            </div>

            <div className="stack" style={{ gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
              <div>
                <strong>Account:</strong>{" "}
                {accountName || (
                  <span style={{ color: "var(--text-muted)" }}>
                    Unavailable until OAuth connected
                  </span>
                )}
              </div>
              <div>
                <strong>Authentication:</strong>{" "}
                {connectionTestResult
                  ? isAuthenticated
                    ? "Verified via Google OAuth2"
                    : "Not Authenticated"
                  : diagnostics.configured
                  ? "Credentials present on backend"
                  : "OAuth keys not configured on backend"}
              </div>
              <div>
                <strong>Last Sync:</strong> {formatDateTime(settingsData?.lastSuccessfulSyncAt)}
              </div>
            </div>

            {connectionTestResult?.errorMessage ? (
              <div className="notice notice-error" role="alert" style={{ fontSize: 12.5 }}>
                <span>{connectionTestResult.errorMessage}</span>
              </div>
            ) : null}

            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => onTestConnection?.()}
              >
                <Activity size={14} />
                <span>{busy ? "Testing..." : "Test Connection"}</span>
              </button>
              <a
                href={consoleLinks.admobConsole}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <span>AdMob Console</span>
                <ExternalLink size={12} />
              </a>
              <a
                href={consoleLinks.googleCloudCredentials}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <span>Cloud OAuth</span>
                <ExternalLink size={12} />
              </a>
              <a
                href={consoleLinks.admobApiLibrary}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <span>AdMob API</span>
                <ExternalLink size={12} />
              </a>
            </div>

            {!diagnostics.configured && diagnostics.missingCredentials?.length ? (
              <div
                style={{
                  padding: "8px 10px",
                  background: "var(--bg-warm)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 12,
                  color: "var(--text-secondary)",
                }}
              >
                <strong>Missing Backend Env Vars:</strong>{" "}
                <code>{diagnostics.missingCredentials.join(", ")}</code>
              </div>
            ) : (
              <div className="row" style={{ gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
                <ShieldCheck size={14} />
                <span>OAuth2 secrets remain server-side only.</span>
              </div>
            )}
          </div>

          {detected?.android?.implementedPlacements?.length ? (
            <div className="card stack" style={{ gap: 8 }}>
              <div className="card-title-row">
                <h3 className="card-title">Live Mobile Units Detected</h3>
                <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Emulators force TestIds
                </span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {detected.android.implementedPlacements.map((p) => (
                  <div
                    key={p.placementKey}
                    className="row"
                    style={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "6px 10px",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border)",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{p.name}</div>
                      <div style={{ fontSize: 11, fontFamily: "monospace", color: "var(--text-muted)" }}>
                        {p.adUnitId}
                      </div>
                    </div>
                    <StatusBadge
                      status={p.mode === "production" ? "production" : "test"}
                      label={p.mode === "production" ? "Prod" : "Test"}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {syncHistory.length > 0 ? (
        <DataTable
          ariaLabel="AdMob synchronization history"
          columns={[
            { key: "sync_type", header: "Type" },
            { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "error_message", header: "Details", render: (r) => r.error_message || "Completed" },
            { key: "created_at", header: "Timestamp", render: (r) => formatDateTime(r.created_at) },
          ]}
          rows={syncHistory}
          pageSize={6}
        />
      ) : null}
    </div>
  );
}

export default SettingsTab;
