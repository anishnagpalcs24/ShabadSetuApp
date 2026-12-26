import {
  Activity,
  BarChart3,
  CheckCircle2,
  DollarSign,
  Eye,
  Percent,
  RefreshCw,
  Settings,
  ShieldCheck,
} from "lucide-react";
import StatCard from "../../../../shared/components/StatCard.jsx";
import TrendBarChart from "../../../../shared/components/Charts.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import {
  formatDateTime,
  formatNumber,
} from "../../../../shared/utils/formatters.js";

const formatCurrencyInr = (val) => {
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
  const hasData =
    configured && reporting?.connectionStatus === "connected" && Boolean(metrics);
  const placementSummary = overview?.placementSummary || {};
  const config = overview?.config || {};

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Clean 4-card top status strip */}
      <div className="stats-grid">
        <StatCard
          title="Mobile Ad Delivery"
          value={
            config.maintenancePause
              ? "Paused"
              : config.globalAdsEnabled !== false
              ? "Active"
              : "Disabled"
          }
          subtitle={`Remote config v${config.configVersion || 1}`}
          icon={ShieldCheck}
        />
        <StatCard
          title="Active Placements"
          value={`${placementSummary.enabled ?? 0} / ${placementSummary.total ?? 0}`}
          subtitle={`${placementSummary.implemented ?? 0} live in mobile · ${placementSummary.planned ?? 0} planned`}
          icon={Activity}
        />
        <StatCard
          title={hasData ? "Est. Earnings (AdMob)" : "Google AdMob API"}
          value={hasData ? formatCurrencyInr(metrics.estimatedEarnings) : "Setup Needed"}
          subtitle={
            hasData
              ? "Estimated · not finalized payout"
              : "Remote controls work without OAuth"
          }
          icon={DollarSign}
        />
        <StatCard
          title={hasData ? "Ad Impressions" : "Last Sync"}
          value={hasData ? formatNumber(metrics.impressions) : formatDateTime(overview?.lastSuccessfulSyncAt)}
          subtitle={hasData ? `${metrics.matchRate}% match · ${metrics.showRate}% show` : "AdMob reporting status"}
          icon={Eye}
        />
      </div>

      {!configured ? (
        <div className="card">
          <div
            className="row"
            style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
          >
            <div style={{ maxWidth: 660 }}>
              <div className="row" style={{ gap: 8, alignItems: "center", marginBottom: 6 }}>
                <StatusBadge status="not_configured" label="AdMob Reporting API Not Connected" />
              </div>
              <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>
                Connect Google AdMob API for Live Revenue & Impressions
              </h3>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                ShabadSetu never invents fake earnings or charts. All remote ad placements and
                frequency controls remain active right now; add your backend OAuth2 keys in AdMob Settings to unlock live reporting charts.
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
              <Settings size={15} />
              <span>Open AdMob Settings</span>
            </button>
          </div>
        </div>
      ) : (
        <>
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
                    { key: "7d", label: "7D" },
                    { key: "30d", label: "30D" },
                    { key: "90d", label: "90D" },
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

          {reporting?.connectionStatus === "error" ? (
            <div className="notice notice-error" role="alert">
              <span>
                Google AdMob API returned an error:{" "}
                {reporting.errorMessage || "Unable to fetch network report."}
              </span>
            </div>
          ) : null}

          {hasData ? (
            <>
              <div className="stats-grid">
                <StatCard
                  title="Ad Requests"
                  value={formatNumber(metrics.adRequests)}
                  subtitle={`Matched: ${formatNumber(metrics.matchedRequests)}`}
                  icon={BarChart3}
                />
                <StatCard
                  title="Match Rate"
                  value={`${metrics.matchRate}%`}
                  icon={Percent}
                />
                <StatCard
                  title="Show Rate"
                  value={`${metrics.showRate}%`}
                  icon={CheckCircle2}
                />
                <StatCard
                  title="Estimated eCPM"
                  value={formatCurrencyInr(metrics.eCpm)}
                  icon={DollarSign}
                />
              </div>

              <div className="grid-2">
                <TrendBarChart
                  title="Daily Estimated Earnings"
                  data={reporting.dailySeries}
                  labelKey="date"
                  valueKey="estimatedEarnings"
                  color="#1D4ED8"
                  formatValue={formatCurrencyInr}
                />
                <TrendBarChart
                  title="Impressions Over Time"
                  data={reporting.dailySeries}
                  labelKey="date"
                  valueKey="impressions"
                  color="#0F766E"
                  formatValue={formatNumber}
                />
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

export default OverviewTab;
