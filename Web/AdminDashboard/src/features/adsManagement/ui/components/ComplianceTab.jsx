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
            <h3 style={{ margin: "0 0 4px", fontSize: 15.5 }}>
              AdMob Policy & app-ads.txt Monitoring
            </h3>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>
              Last checked: {formatDateTime(compliance?.lastVerifiedAt)}
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <a
              href={compliance?.admobConsoleUrl || "https://apps.admob.com"}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <span>AdMob Policy Center</span>
              <ExternalLink size={13} />
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onVerifyNow}
              disabled={busy || loading}
            >
              <RefreshCw size={14} />
              <span>{busy ? "Checking..." : "Verify app-ads.txt"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack" style={{ gap: 8 }}>
          <div className="card-title-row">
            <h3 className="card-title">app-ads.txt Verification</h3>
            <StatusBadge
              status={
                appAds.verified
                  ? "verified"
                  : appAds.status || (appAds.reachable ? "publisher_missing" : "unreachable")
              }
            />
          </div>
          <div className="stack" style={{ gap: 5, fontSize: 13, color: "var(--text-secondary)" }}>
            <div>
              <strong>URL:</strong>{" "}
              <code>{appAds.url || "https://shabadsetu.vercel.app/app-ads.txt"}</code>
            </div>
            <div>
              <strong>Publisher:</strong>{" "}
              <code>{compliance?.publisherId || "pub-1322817830606512"}</code>
            </div>
            <div><strong>HTTP Status:</strong> {appAds.statusCode || "—"}</div>
            {appAds.matchedLine ? (
              <div>
                <strong>Matched Line:</strong> <code>{appAds.matchedLine}</code>
              </div>
            ) : null}
            {appAds.error ? (
              <div style={{ color: "var(--danger)" }}>{appAds.error}</div>
            ) : null}
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="card-title-row">
            <h3 className="card-title">
              <ShieldCheck size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              In-App Safeguards & Serving Status
            </h3>
            <StatusBadge status="active" label="Enforced" />
          </div>

          <div className="stack" style={{ gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
            <div>
              <strong>UMP Consent SDK:</strong>{" "}
              {safeguards.umpConsentConfiguredInApp ? "Active at App Startup" : "Inactive"}
            </div>
            <div>
              <strong>Emulator Test Guard:</strong>{" "}
              {safeguards.emulatorTestAdGuardEnabled ? "Active (Forced TestIds)" : "Disabled"}
            </div>
            <div>
              <strong>Protected Spiritual Screens:</strong>{" "}
              {safeguards.spiritualScreensProtected || 10} screens excluded
            </div>
          </div>

          {admobApps.configured && admobApps.apps?.length ? (
            <div className="stack" style={{ gap: 6, paddingTop: 4 }}>
              {admobApps.apps.map((app) => (
                <div
                  key={app.appId}
                  className="row"
                  style={{
                    justifyContent: "space-between",
                    padding: "6px 10px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    fontSize: 12.5,
                  }}
                >
                  <span>{app.displayName} ({app.platform})</span>
                  <StatusBadge
                    status={app.approvalState === "APPROVED" ? "verified" : "pending"}
                    label={app.approvalState}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default ComplianceTab;
