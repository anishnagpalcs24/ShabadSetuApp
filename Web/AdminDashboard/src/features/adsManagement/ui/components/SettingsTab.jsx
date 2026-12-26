import { useEffect, useState } from "react";
import {
  Activity,
  ExternalLink,
  Info,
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
    return { status: "test", label: "Google Sample Test ID" };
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
  const pubIdBadge = getIdClassification(
    publisherId || settings?.admobPublisherId
  );

  const consoleLinks = diagnostics.consoleLinks || {
    admobConsole: "https://apps.admob.com",
    googleCloudCredentials: "https://console.cloud.google.com/apis/credentials",
    admobApiLibrary:
      "https://console.cloud.google.com/apis/library/admob.googleapis.com",
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Account & Platform Overview Cards */}
      <div className="grid-3">
        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">Google AdMob Account</h3>
            <StatusBadge
              status={
                effectiveConnectionStatus === "connected"
                  ? "connected"
                  : effectiveConnectionStatus === "error"
                  ? "error"
                  : "not_configured"
              }
              label={
                effectiveConnectionStatus === "connected"
                  ? "Connected"
                  : effectiveConnectionStatus === "error"
                  ? "Auth Error"
                  : diagnostics.configured
                  ? "Ready to Verify"
                  : "Setup Required"
              }
            />
          </div>

          <div className="stack" style={{ gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
            <div>
              <strong>Publisher ID:</strong>{" "}
              <code>{publisherId || settings?.admobPublisherId || "—"}</code>{" "}
              <StatusBadge status={pubIdBadge.status} label={pubIdBadge.label} />
            </div>
            <div>
              <strong>Account Name:</strong>{" "}
              {accountName ? (
                <span>{accountName}</span>
              ) : (
                <span style={{ color: "var(--text-muted)" }}>
                  Unavailable until AdMob OAuth is configured
                </span>
              )}
            </div>
            {connectionTestResult?.currencyCode ? (
              <div>
                <strong>Reporting Currency / TZ:</strong>{" "}
                {connectionTestResult.currencyCode} ·{" "}
                {connectionTestResult.reportingTimeZone || "—"}
              </div>
            ) : null}
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Auto-detected from <code>app-ads.txt</code> & mobile unit prefix.
            </div>
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <Smartphone size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Android App Configuration
            </h3>
            <StatusBadge status={androidIdBadge.status} label={androidIdBadge.label} />
          </div>

          <div className="stack" style={{ gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
            <div>
              <strong>App Name:</strong>{" "}
              {detected?.android?.appName || "ShabadSetu"}
            </div>
            <div>
              <strong>Package Name:</strong>{" "}
              <code>{detected?.android?.packageName || "com.shabadsetumobile"}</code>
            </div>
            <div>
              <strong>AdMob Android App ID:</strong>{" "}
              <code style={{ wordBreak: "break-all" }}>
                {androidAppId || settings?.admobAndroidAppId || "—"}
              </code>
            </div>
            <div>
              <strong>Implemented Ad Units:</strong>{" "}
              {detected?.android?.implementedPlacements?.length || 3} live placements (Banner, Interstitial, App Open)
            </div>
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">iOS Configuration</h3>
            <StatusBadge
              status={
                iosIdBadge.status === "production"
                  ? "production"
                  : iosIdBadge.status === "test"
                  ? "test"
                  : "inactive"
              }
              label={
                iosIdBadge.status === "production"
                  ? "Production iOS ID"
                  : iosIdBadge.status === "test"
                  ? "Sample Test ID"
                  : "Optional (Future)"
              }
            />
          </div>

          <div className="stack" style={{ gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
            <div>
              <strong>Production iOS App ID:</strong>{" "}
              {iosAppId ? (
                <code style={{ wordBreak: "break-all" }}>{iosAppId}</code>
              ) : (
                <span style={{ color: "var(--text-muted)" }}>
                  Not configured (optional future platform)
                </span>
              )}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
              Mobile <code>app.json</code> & <code>Info.plist</code> currently use Google&apos;s
              sample test iOS App ID (<code>{diagnostics.iosSampleTestAppId || "ca-app-pub-3940256099942544~1458002511"}</code>).
              Add your real iOS App ID here only after creating the iOS app in Google AdMob.
            </div>
          </div>
        </div>
      </div>

      {/* Identifiers Form & API Connection Panel */}
      <div className="grid-2">
        <form className="card stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
          <div className="card-title-row">
            <h3 className="card-title">AdMob Application Identifiers</h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Non-secret public IDs
            </span>
          </div>

          <div
            style={{
              padding: "9px 11px",
              borderRadius: 8,
              background: "var(--bg-warm)",
              fontSize: 12.5,
              color: "var(--text-secondary)",
              lineHeight: 1.5,
            }}
          >
            <Info size={14} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
            <strong>Identifier Guide:</strong> Publisher ID (<code>pub-...</code>), App ID (<code>ca-app-pub-...~...</code>),
            and Ad Unit IDs (<code>ca-app-pub-.../...</code>) are distinct identifiers. Manage individual Ad Unit IDs under{" "}
            <strong>Ad Placements</strong>.
          </div>

          <div className="field">
            <label htmlFor="adm-pub-id">AdMob Publisher ID</label>
            <input
              id="adm-pub-id"
              className="input"
              value={publisherId}
              placeholder="pub-1322817830606512"
              onChange={(e) => setPublisherId(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="adm-android-app">Android AdMob App ID</label>
            <input
              id="adm-android-app"
              className="input"
              value={androidAppId}
              placeholder="ca-app-pub-1322817830606512~8447015275"
              onChange={(e) => setAndroidAppId(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="adm-ios-app">iOS AdMob App ID (Optional Future Configuration)</label>
            <input
              id="adm-ios-app"
              className="input"
              value={iosAppId}
              placeholder="Leave blank until an iOS app exists in AdMob"
              onChange={(e) => setIosAppId(e.target.value)}
            />
            {iosIdBadge.status === "test" ? (
              <span className="field-hint" style={{ color: "var(--warning)" }}>
                Google sample test ID detected (`3940256099942544`). Replace with a real iOS App ID before App Store release.
              </span>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="adm-app-ads">app-ads.txt Verification URL</label>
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

          <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
            Saving identifiers updates ShabadSetu&apos;s Neon database and mobile remote configuration cleanly;
            it never overwrites credentials inside Google AdMob itself.
          </p>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Save size={14} />
              <span>{busy ? "Saving..." : "Save AdMob Identifiers"}</span>
            </button>
          </div>
        </form>

        <div className="card stack" style={{ gap: 12 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <KeyRound size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Google AdMob Reporting API Connection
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
                  ? "OAuth Configured"
                  : "Setup Required"
              }
            />
          </div>

          <div className="stack" style={{ gap: 8, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
            <div>
              <strong>Authentication Status:</strong>{" "}
              {connectionTestResult
                ? isAuthenticated
                  ? "Authenticated via Google OAuth2"
                  : "Not Authenticated"
                : diagnostics.configured
                ? "Credentials detected on backend (click Test Connection to verify)"
                : "Missing backend OAuth2 credentials"}
            </div>
            <div>
              <strong>Last Successful Synchronization:</strong>{" "}
              {formatDateTime(settingsData?.lastSuccessfulSyncAt)}
            </div>
            {connectionTestResult?.errorMessage ? (
              <div
                className="notice notice-error"
                role="alert"
                style={{ fontSize: 12.5, padding: "8px 10px" }}
              >
                <span>{connectionTestResult.errorMessage}</span>
              </div>
            ) : null}

            <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-secondary"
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
                className="btn btn-ghost"
              >
                <span>AdMob Console</span>
                <ExternalLink size={13} />
              </a>
              <a
                href={consoleLinks.googleCloudCredentials}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
              >
                <span>Cloud OAuth Credentials</span>
                <ExternalLink size={13} />
              </a>
              <a
                href={consoleLinks.admobApiLibrary}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
              >
                <span>Enable AdMob API</span>
                <ExternalLink size={13} />
              </a>
            </div>

            <div style={{ marginTop: 4 }}>
              <p style={{ margin: "0 0 6px" }}>
                OAuth2 client credentials and refresh tokens must be stored strictly in Backend/Vercel server
                environment variables (never in browser storage or mobile builds):
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li><code>ADMOB_CLIENT_ID</code></li>
                <li><code>ADMOB_CLIENT_SECRET</code></li>
                <li><code>ADMOB_REFRESH_TOKEN</code> (scopes: <code>admob.readonly</code>, <code>admob.report</code>)</li>
                <li><code>ADMOB_PUBLISHER_ID</code> (e.g. <code>pub-1322817830606512</code>)</li>
              </ul>
              {!diagnostics.configured && diagnostics.missingCredentials?.length ? (
                <div style={{ marginTop: 10, padding: "8px 10px", background: "var(--bg-warm)", borderRadius: 6 }}>
                  <strong>Missing on backend server:</strong>{" "}
                  <code>{diagnostics.missingCredentials.join(", ")}</code>
                </div>
              ) : (
                <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 12 }}>
                  <ShieldCheck size={14} />
                  <span>All required backend AdMob env vars are configured.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Detected Codebase AdMob Inventory */}
      {detected?.android?.implementedPlacements?.length ? (
        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">Auto-Retrieved Mobile AdMob Placements</h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Reused from Frontend/ShabadSetuMobile (emulators force TestIds automatically)
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "8px 10px" }}>Placement</th>
                  <th style={{ padding: "8px 10px" }}>Key</th>
                  <th style={{ padding: "8px 10px" }}>Format</th>
                  <th style={{ padding: "8px 10px" }}>Android Ad Unit ID</th>
                  <th style={{ padding: "8px 10px" }}>Mode</th>
                </tr>
              </thead>
              <tbody>
                {detected.android.implementedPlacements.map((p) => (
                  <tr key={p.placementKey} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "8px 10px", fontWeight: 500 }}>{p.name}</td>
                    <td style={{ padding: "8px 10px" }}><code>{p.placementKey}</code></td>
                    <td style={{ padding: "8px 10px" }}>{p.adFormat}</td>
                    <td style={{ padding: "8px 10px" }}><code>{p.adUnitId}</code></td>
                    <td style={{ padding: "8px 10px" }}>
                      <StatusBadge
                        status={p.mode === "production" ? "production" : "test"}
                        label={p.mode === "production" ? "Production" : "Test"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <DataTable
        ariaLabel="AdMob API synchronization history"
        columns={[
          { key: "sync_type", header: "Sync Type" },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "date_from",
            header: "Date Window",
            render: (r) => (r.date_from ? `${r.date_from} -> ${r.date_to}` : "—"),
          },
          { key: "row_count", header: "Rows" },
          { key: "error_message", header: "Details", render: (r) => r.error_message || "Completed" },
          { key: "created_at", header: "Timestamp", render: (r) => formatDateTime(r.created_at) },
        ]}
        rows={syncHistory}
        pageSize={8}
        emptyMessage="No AdMob synchronization runs logged yet."
      />
    </div>
  );
}

export default SettingsTab;
