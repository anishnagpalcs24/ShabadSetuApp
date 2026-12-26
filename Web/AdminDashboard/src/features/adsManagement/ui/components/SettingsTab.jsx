import { useEffect, useState } from "react";
import { KeyRound, Save } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

export function SettingsTab({
  settingsData,
  loading,
  busy,
  onSaveSettings,
}) {
  const settings = settingsData?.settings;
  const diagnostics = settingsData?.diagnostics || {};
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

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid-2">
        <form className="card stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
          <div className="card-title-row">
            <h3 className="card-title">AdMob Application Identifiers</h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Non-secret public IDs
            </span>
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
            <label htmlFor="adm-ios-app">iOS AdMob App ID</label>
            <input
              id="adm-ios-app"
              className="input"
              value={iosAppId}
              placeholder="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"
              onChange={(e) => setIosAppId(e.target.value)}
            />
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
            Note: Saving IDs here updates ShabadSetu&apos;s database and mobile remote configuration only;
            it does not modify account settings inside Google AdMob itself.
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
              status={diagnostics.configured ? "connected" : "not_configured"}
              label={diagnostics.configured ? "OAuth Configured" : "Setup Required"}
            />
          </div>

          <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
            <p style={{ margin: "0 0 8px" }}>
              OAuth2 client credentials and refresh tokens are kept strictly on the backend server
              via environment variables and are never transmitted to or stored in browser storage or the mobile app.
            </p>
            <div><strong>Last Successful Sync:</strong> {formatDateTime(settingsData?.lastSuccessfulSyncAt)}</div>
            <div><strong>Required Backend Environment Variables:</strong></div>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              <li><code>ADMOB_CLIENT_ID</code></li>
              <li><code>ADMOB_CLIENT_SECRET</code></li>
              <li><code>ADMOB_REFRESH_TOKEN</code> (scopes: <code>admob.readonly</code>, <code>admob.report</code>)</li>
              <li><code>ADMOB_PUBLISHER_ID</code> (e.g. <code>pub-1322817830606512</code>)</li>
            </ul>
            {!diagnostics.configured && diagnostics.missingCredentials?.length ? (
              <div style={{ marginTop: 10, padding: "8px 10px", background: "var(--bg-warm)", borderRadius: 6 }}>
                <strong>Currently missing on backend:</strong>{" "}
                <code>{diagnostics.missingCredentials.join(", ")}</code>
              </div>
            ) : null}
          </div>
        </div>
      </div>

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
