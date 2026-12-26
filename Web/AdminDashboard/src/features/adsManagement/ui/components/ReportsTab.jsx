import { Download, RefreshCw } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatCard from "../../../../shared/components/StatCard.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import { formatNumber } from "../../../../shared/utils/formatters.js";

export function ReportsTab({
  report,
  placements = [],
  filters,
  setFilters,
  loading,
  onRefresh,
  onExportCsv,
}) {
  const configured = Boolean(report?.configured);
  const metrics = report?.metrics;
  const rows = report?.rows || [];

  const columns = [
    { key: "date", header: "Date", sortable: true },
    { key: "appName", header: "App", sortable: true },
    { key: "platform", header: "Platform", sortable: true },
    { key: "format", header: "Format", sortable: true },
    {
      key: "adUnitName",
      header: "Ad Unit",
      sortable: true,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.adUnitName}</div>
          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{r.adUnitId}</div>
        </div>
      ),
    },
    { key: "country", header: "Country", sortable: true },
    {
      key: "estimatedEarnings",
      header: "Est. Earnings",
      sortable: true,
      sortValue: (r) => Number(r.estimatedEarnings || 0),
      render: (r) => `₹${Number(r.estimatedEarnings || 0).toFixed(4)}`,
    },
    {
      key: "impressions",
      header: "Impressions",
      sortable: true,
      sortValue: (r) => Number(r.impressions || 0),
      render: (r) => formatNumber(r.impressions),
    },
    {
      key: "clicks",
      header: "Clicks",
      sortable: true,
      sortValue: (r) => Number(r.clicks || 0),
      render: (r) => formatNumber(r.clicks),
    },
    { key: "matchRate", header: "Match %", render: (r) => `${r.matchRate}%` },
    { key: "showRate", header: "Show %", render: (r) => `${r.showRate}%` },
    { key: "eCpm", header: "eCPM", render: (r) => `₹${Number(r.eCpm || 0).toFixed(2)}` },
  ];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="notice notice-info" role="status">
        <span>
          AdMob reporting may experience up to 24-hour reporting delays. Displayed earnings are
          estimated AdMob figures and never finalized payout amounts or local calculations.
        </span>
      </div>

      <div className="card">
        <div className="ac-filter-bar" style={{ flexWrap: "wrap" }}>
          <select
            className="select"
            aria-label="Report date preset"
            value={filters.range}
            onChange={(e) => setFilters({ ...filters, range: e.target.value })}
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="custom">Custom Range</option>
          </select>

          {filters.range === "custom" ? (
            <>
              <input
                type="date"
                className="input"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              />
              <input
                type="date"
                className="input"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              />
            </>
          ) : null}

          <select
            className="select"
            aria-label="Filter by platform"
            value={filters.platform}
            onChange={(e) => setFilters({ ...filters, platform: e.target.value })}
          >
            <option value="all">All Platforms</option>
            <option value="android">Android</option>
            <option value="ios">iOS</option>
          </select>

          <select
            className="select"
            aria-label="Filter by ad format"
            value={filters.format}
            onChange={(e) => setFilters({ ...filters, format: e.target.value })}
          >
            <option value="all">All Formats</option>
            <option value="adaptive_banner">Banner</option>
            <option value="interstitial">Interstitial</option>
            <option value="app_open">App Open</option>
            <option value="native">Native</option>
            <option value="rewarded">Rewarded</option>
          </select>

          <select
            className="select"
            aria-label="Filter by ad unit"
            value={filters.adUnitId}
            onChange={(e) => setFilters({ ...filters, adUnitId: e.target.value })}
          >
            <option value="">All Ad Units</option>
            {placements
              .filter((p) => p.android_ad_unit_id || p.ios_ad_unit_id)
              .map((p) => {
                const unit = p.android_ad_unit_id || p.ios_ad_unit_id;
                return (
                  <option key={p.id} value={unit}>
                    {p.name} ({unit})
                  </option>
                );
              })}
          </select>

          <input
            type="text"
            className="input"
            style={{ maxWidth: 130 }}
            placeholder="Country (e.g. IN)"
            value={filters.country}
            onChange={(e) => setFilters({ ...filters, country: e.target.value })}
          />

          <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} />
            <span>Run Report</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onExportCsv}
            disabled={!configured || rows.length === 0}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {!configured ? (
        <div className="card card-warm">
          <div className="row" style={{ gap: 8, alignItems: "center", marginBottom: 6 }}>
            <StatusBadge status="not_configured" label="Reporting Unavailable Without AdMob OAuth" />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
            Revenue & Analytics requires official AdMob OAuth2 credentials configured on the backend
            (<code>{(report?.missingCredentials || []).join(", ") || "ADMOB_CLIENT_ID, ADMOB_CLIENT_SECRET, ADMOB_REFRESH_TOKEN"}</code>).
            No synthetic or approximated revenue numbers are generated.
          </p>
        </div>
      ) : (
        <div className="stats-grid">
          <StatCard
            title="Estimated Earnings"
            value={metrics ? `₹${Number(metrics.estimatedEarnings || 0).toFixed(4)}` : "—"}
          />
          <StatCard title="Impressions" value={metrics ? formatNumber(metrics.impressions) : "—"} />
          <StatCard title="Clicks" value={metrics ? formatNumber(metrics.clicks) : "—"} />
          <StatCard title="Match Rate" value={metrics ? `${metrics.matchRate}%` : "—"} />
          <StatCard title="Show Rate" value={metrics ? `${metrics.showRate}%` : "—"} />
          <StatCard title="eCPM" value={metrics ? `₹${Number(metrics.eCpm || 0).toFixed(2)}` : "—"} />
        </div>
      )}

      <DataTable
        ariaLabel="AdMob revenue and performance breakdown"
        columns={columns}
        rows={rows}
        rowKey={(r, i) => `${r.date}-${r.adUnitId}-${r.country}-${i}`}
        loading={loading}
        emptyMessage={
          configured
            ? "No AdMob metrics recorded for the selected filters."
            : "Connect Google AdMob Reporting API in AdMob Settings to load breakdown rows."
        }
      />
    </div>
  );
}

export default ReportsTab;
