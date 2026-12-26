import {
  Activity,
  BarChart3,
  CheckCircle2,
  DollarSign,
  Eye,
  Percent,
  RefreshCw,
  Settings,
  Sparkles,
} from "lucide-react";
import StatCard from "../../../../shared/components/StatCard.jsx";
import TrendBarChart from "../../../../shared/components/Charts.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import {
  formatDateTime,
  formatNumber,
} from "../../../../shared/utils/formatters.js";

const formatCurrencyUsdOrInr = (val) => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(val));
};

export function OverviewTab({
  overview,
  dateRange,
  setDateRange,
  customStartDate,
  setCustomStartDate,
  customEndDate,
  setCustomEndDate,
  syncNow,
  onOpenSettings,
  loading,
  busy,
}) {
  const reporting = overview?.reporting;
  const metrics = reporting?.metrics;
  const configured = Boolean(reporting?.configured);
  const hasData = configured && reporting?.connectionStatus === "connected" && Boolean(metrics);
  const placementSummary = overview?.placementSummary || {};
  const config = overview?.config || {};

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card">
        <div
          className="row"
          style={{
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            <div className="ac-segmented" role="group" aria-label="Overview date range">
              {[
                { key: "today", label: "Today" },
                { key: "7d", label: "Last 7 Days" },
                { key: "30d", label: "Last 30 Days" },
                { key: "90d", label: "Last 90 Days" },
                { key: "custom", label: "Custom" },
              ].map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  className={`ac-seg-btn ${dateRange === preset.key ? "active" : ""}`}
                  onClick={() => setDateRange(preset.key)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {dateRange === "custom" ? (
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="date"
                  className="input"
                  aria-label="Custom start date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                />
                <input
                  type="date"
                  className="input"
                  aria-label="Custom end date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                />
              </div>
            ) : null}
          </div>

          <div className="row" style={{ gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Last AdMob sync: {formatDateTime(overview?.lastSuccessfulSyncAt)}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={syncNow}
              disabled={busy || loading}
            >
              <RefreshCw size={14} />
              <span>{busy ? "Syncing..." : "Sync AdMob"}</span>
            </button>
          </div>
        </div>
      </div>

      {!configured ? (
        <div className="card card-warm">
          <div
            className="row"
            style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
          >
            <div style={{ maxWidth: 680 }}>
              <div className="row" style={{ gap: 8, alignItems: "center", marginBottom: 4 }}>
                <StatusBadge status="not_configured" label="AdMob API Not Connected" />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Config v{config.configVersion || 1}
                </span>
              </div>
              <h3 style={{ margin: "4px 0 6px", fontSize: 15.5 }}>
                Connect Google AdMob Reporting API for Real Revenue & Impressions
              </h3>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                ShabadSetu never generates estimated earnings or impression charts locally. Configure
                backend OAuth credentials (
                <code>{(reporting?.missingCredentials || ["ADMOB_CLIENT_ID", "ADMOB_CLIENT_SECRET", "ADMOB_REFRESH_TOKEN"]).join(", ")}</code>
                ) to stream live AdMob metrics here. Placement controls and mobile remote configuration remain active below.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={onOpenSettings}>
              <Settings size={15} />
              <span>View AdMob Setup</span>
            </button>
          </div>
        </div>
      ) : reporting?.connectionStatus === "error" ? (
        <div className="notice notice-error" role="alert">
          <span>
            Google AdMob API returned an error: {reporting.errorMessage || "Unable to fetch network report."}
          </span>
        </div>
      ) : null}

      <div className="stats-grid">
        <StatCard
          title="Estimated Earnings (AdMob)"
          value={hasData ? formatCurrencyUsdOrInr(metrics.estimatedEarnings) : "—"}
          subtitle="Estimated only · not finalized payout"
          icon={DollarSign}
        />
        <StatCard
          title="Ad Impressions"
          value={hasData ? formatNumber(metrics.impressions) : "—"}
          subtitle={hasData ? `${formatNumber(metrics.clicks)} clicks` : "Awaiting AdMob API data"}
          icon={Eye}
        />
        <StatCard
          title="Ad Requests"
          value={hasData ? formatNumber(metrics.adRequests) : "—"}
          subtitle={hasData ? `Matched: ${formatNumber(metrics.matchedRequests)}` : "Awaiting AdMob API data"}
          icon={BarChart3}
        />
        <StatCard
          title="Match Rate"
          value={hasData ? `${metrics.matchRate}%` : "—"}
          subtitle={hasData ? `Show rate: ${metrics.showRate}%` : "Matched / Ad requests"}
          icon={Percent}
        />
        <StatCard
          title="Show Rate"
          value={hasData ? `${metrics.showRate}%` : "—"}
          subtitle={hasData ? `Impressions / Matched requests` : "Impressions / Matched"}
          icon={CheckCircle2}
        />
        <StatCard
          title="Estimated eCPM"
          value={hasData ? formatCurrencyUsdOrInr(metrics.eCpm) : "—"}
          subtitle="Per 1,000 estimated impressions"
          icon={Sparkles}
        />
        <StatCard
          title="Active Placements"
          value={`${placementSummary.enabled ?? 0} / ${placementSummary.total ?? 0}`}
          subtitle={`${placementSummary.implemented ?? 0} live in mobile · ${placementSummary.planned ?? 0} planned`}
          icon={Activity}
        />
        <StatCard
          title="Mobile Global Ad State"
          value={
            config.maintenancePause
              ? "Paused"
              : config.globalAdsEnabled !== false
              ? "Active"
              : "Disabled"
          }
          subtitle={`Remote config v${config.configVersion || 1}`}
          icon={Settings}
        />
      </div>

      <div className="grid-2">
        <TrendBarChart
          title="Daily Estimated Earnings"
          data={hasData ? reporting.dailySeries : []}
          labelKey="date"
          valueKey="estimatedEarnings"
          color="#1D4ED8"
          formatValue={formatCurrencyUsdOrInr}
        />
        <TrendBarChart
          title="Impressions Over Time"
          data={hasData ? reporting.dailySeries : []}
          labelKey="date"
          valueKey="impressions"
          color="#0F766E"
          formatValue={formatNumber}
        />
      </div>

      <div className="grid-2">
        <TrendBarChart
          title="Estimated Revenue by Ad Format"
          data={hasData ? reporting.byFormat : []}
          labelKey="format"
          valueKey="estimatedEarnings"
          color="#2563EB"
          formatValue={formatCurrencyUsdOrInr}
        />
        <TrendBarChart
          title="Estimated Revenue by Placement"
          data={hasData ? reporting.byPlacement : []}
          labelKey="placementName"
          valueKey="estimatedEarnings"
          color="#B45309"
          formatValue={formatCurrencyUsdOrInr}
        />
      </div>
    </div>
  );
}

export default OverviewTab;
