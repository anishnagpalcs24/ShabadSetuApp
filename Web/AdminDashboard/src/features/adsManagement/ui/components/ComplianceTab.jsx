import { ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

export function ComplianceTab({
  compliance,
  loading,
  busy,
  onVerifyNow,
}) {
  const appAds = compliance?.appAdsTxt || {};
  const admobApps = compliance?.admobApiApps || {};
  const safeguards = compliance?.consentAndPolicy || {};

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card">
        <div
          className="row"
          style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
        >
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>
              AdMob Policy, App Verification & app-ads.txt Monitoring
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              Last verified: {formatDateTime(compliance?.lastVerifiedAt)}
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <a
              href={compliance?.admobConsoleUrl || "https://apps.admob.com"}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
            >
              <span>Open Google AdMob Console</span>
              <ExternalLink size={14} />
            </a>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onVerifyNow}
              disabled={busy || loading}
            >
              <RefreshCw size={14} />
              <span>{busy ? "Verifying..." : "Verify app-ads.txt & Apps"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">app-ads.txt Live Verification</h3>
            <StatusBadge
              status={
                appAds.verified
                  ? "verified"
                  : appAds.status || (appAds.reachable ? "publisher_missing" : "unreachable")
              }
            />
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            <div><strong>Target URL:</strong> <code>{appAds.url || "https://shabadsetu.vercel.app/app-ads.txt"}</code></div>
            <div><strong>Publisher Match:</strong> <code>{compliance?.publisherId || "Not set"}</code></div>
            <div><strong>HTTP Status:</strong> {appAds.statusCode || "—"}</div>
            {appAds.matchedLine ? (
              <div><strong>Matched Entry:</strong> <code>{appAds.matchedLine}</code></div>
            ) : null}
            {appAds.error ? (
              <div style={{ color: "#b91c1c", marginTop: 4 }}>{appAds.error}</div>
            ) : null}
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">AdMob App Verification & Serving Status</h3>
            <StatusBadge
              status={
                admobApps.configured
                  ? admobApps.connectionStatus
                  : "not_configured"
              }
            />
          </div>
          {!admobApps.configured ? (
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              AdMob API OAuth credentials are not configured on the backend, so automated app approval
              and policy violation polling from AdMob cannot run yet. Inspect policy notices directly in the official AdMob Policy Center.
            </p>
          ) : admobApps.apps?.length ? (
            <div className="stack" style={{ gap: 8 }}>
              {admobApps.apps.map((app) => (
                <div
                  key={app.appId}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    padding: "8px 10px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{app.displayName}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {app.platform} · {app.appId}
                    </div>
                  </div>
                  <StatusBadge status={app.approvalState === "APPROVED" ? "verified" : "pending"} label={app.approvalState} />
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              {admobApps.errorMessage || "No AdMob apps returned by the AdMob API for this account."}
            </p>
          )}
        </div>
      </div>

      <div className="card stack" style={{ gap: 12 }}>
        <div className="card-title-row">
          <h3 className="card-title">
            <ShieldCheck size={16} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
            Consent, Child/Policy & Spiritual UX Safeguards
          </h3>
          <StatusBadge status="active" label="Enforced in App" />
        </div>
        <div className="grid-3">
          <div style={{ fontSize: 13 }}>
            <strong>UMP Consent SDK:</strong>{" "}
            {safeguards.umpConsentConfiguredInApp ? "Active at App Startup" : "Inactive"}
          </div>
          <div style={{ fontSize: 13 }}>
            <strong>Emulator Test Ad Guard:</strong>{" "}
            {safeguards.emulatorTestAdGuardEnabled ? "Active (Forced TestIds)" : "Disabled"}
          </div>
          <div style={{ fontSize: 13 }}>
            <strong>Protected Spiritual Screens:</strong>{" "}
            {safeguards.spiritualScreensProtected || 10} routes excluded
          </div>
        </div>
        <div className="row" style={{ gap: 12, flexWrap: "wrap", paddingTop: 4 }}>
          <a
            href="https://apps.admob.com/v2/policy-center"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <span>AdMob Policy Center</span>
            <ExternalLink size={13} />
          </a>
          <a
            href="https://support.google.com/admob/answer/9363762"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <span>app-ads.txt Specification</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </div>
  );
}

export default ComplianceTab;
