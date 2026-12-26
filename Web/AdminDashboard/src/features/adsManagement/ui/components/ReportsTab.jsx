import { Download, RefreshCw, Settings } from "lucide-react";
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
  onOpenSettings,
}) {
  const configured = Boolean(report?.configured);
  const metrics = report?.metrics;
  const rows = report?.rows || [];

  const columns = [
    { key: "date", header: "Date", sortable: true },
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
    { key: "matchRate", header: "Match %", render: (r) => `${r.matchRate}%` },
    { key: "eCpm", header: "eCPM", render: (r) => `₹${Number(r.eCpm || 0).toFixed(2)}` },
  ];

  if (!configured) {
    return (
      <div className="card">
        <div
          className="row"
          style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
        >
          <div style={{ maxWidth: 660 }}>
            <div className="row" style={{ gap: 8, alignItems: "center", marginBottom: 6 }}>
              <StatusBadge status="not_configured" label="AdMob API Setup Required" />
            </div>
            <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>
              AdMob Revenue Reporting Awaits OAuth2 Setup
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
              Add Google AdMob Reporting API OAuth credentials on the backend to unlock date, format, ad unit,
              and country revenue reports with CSV export. No simulated revenue numbers are displayed.
            </p>
          </div>
          {onOpenSettings ? (
            <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
              <Settings size={15} />
              <span>Go to AdMob Settings</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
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
                    {p.name}
                  </option>
                );
              })}
          </select>

          <input
            type="text"
            className="input"
            style={{ maxWidth: 120 }}
            placeholder="Country (IN)"
            value={filters.country}
            onChange={(e) => setFilters({ ...filters, country: e.target.value })}
          />

          <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} />
            <span>Run</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onExportCsv}
            disabled={rows.length === 0}
          >
            <Download size={14} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Estimated Earnings"
          value={metrics ? `₹${Number(metrics.estimatedEarnings || 0).toFixed(4)}` : "—"}
          subtitle="Up to 24h AdMob reporting delay"
        />
        <StatCard title="Impressions" value={metrics ? formatNumber(metrics.impressions) : "—"} />
        <StatCard title="Clicks" value={metrics ? formatNumber(metrics.clicks) : "—"} />
        <StatCard title="Match / Show Rate" value={metrics ? `${metrics.matchRate}% / ${metrics.showRate}%` : "—"} />
        <StatCard title="eCPM" value={metrics ? `₹${Number(metrics.eCpm || 0).toFixed(2)}` : "—"} />
      </div>

      <DataTable
        ariaLabel="AdMob revenue breakdown"
        columns={columns}
        rows={rows}
        rowKey={(r, i) => `${r.date}-${r.adUnitId}-${r.country}-${i}`}
        loading={loading}
        emptyMessage="No AdMob metrics returned for the selected filters."
      />
    </div>
  );
}

export default ReportsTab;
