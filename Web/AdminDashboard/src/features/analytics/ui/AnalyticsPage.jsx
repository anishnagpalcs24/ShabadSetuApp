import { useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Minus,
  RefreshCw,
  Repeat,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import useAnalytics from "../hooks/useAnalytics.js";
import StatCard from "../../../shared/components/StatCard.jsx";
import TrendBarChart from "../../../shared/components/Charts.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateOnly,
  formatNumber,
} from "../../../shared/utils/formatters.js";

const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "Last 7 days" },
  { id: "last_30_days", label: "Last 30 days" },
  { id: "this_week", label: "This week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "custom", label: "Custom" },
];

function GrowthPill({ percent, label = "vs prev period" }) {
  const val = Number(percent || 0);
  const variant = val > 0 ? "success" : val < 0 ? "danger" : "neutral";
  const Icon = val > 0 ? ArrowUpRight : val < 0 ? ArrowDownRight : Minus;
  const sign = val > 0 ? "+" : "";
  return (
    <span className={`badge badge-${variant}`}>
      <Icon size={12} />
      <span>
        {sign}
        {val}% {label}
      </span>
    </span>
  );
}

export function AnalyticsPage() {
  const {
    range,
    customStart,
    customEnd,
    data,
    loading,
    error,
    applyPreset,
    applyCustomRange,
    reload,
  } = useAnalytics();

  const [draftStart, setDraftStart] = useState(customStart || "");
  const [draftEnd, setDraftEnd] = useState(customEnd || "");
  const [granularity, setGranularity] = useState("daily");

  const snapshots = data?.snapshots || {};
  const comparison = data?.periodComparison || {};
  const returning = data?.returningVsNew || {};
  const retention = data?.retention || {};
  const windowInfo = data?.window || {};

  const dailySeries = data?.dailySeries || [];
  const weeklySeries = data?.weeklySeries || [];
  const monthlySeries = data?.monthlySeries || [];
  const featureEngagement = data?.featureEngagement || [];

  const totalReturningSplit =
    Number(returning.returningUsers || 0) + Number(returning.newActiveUsers || 0);
  const returningPct =
    totalReturningSplit > 0
      ? Math.round((returning.returningUsers / totalReturningSplit) * 100)
      : 0;

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (draftStart && draftEnd) {
      applyCustomRange(draftStart, draftEnd);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">User Analytics & App Growth</h1>
          <p className="page-subtitle">
            Real PostgreSQL activity, unique user counts, retention cohorts, and
            period comparisons in <strong>Asia/Kolkata (IST)</strong>.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={loading}
          onClick={reload}
        >
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Date Filter Bar */}
      <section className="card card-warm">
        <div className="toolbar" style={{ marginBottom: range === "custom" ? 12 : 0 }}>
          <div className="toolbar-group" role="group" aria-label="Analytics date filter presets">
            {DATE_PRESETS.map((preset) => {
              const active = range === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => applyPreset(preset.id)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {windowInfo.startDate && windowInfo.endDate ? (
            <span className="row" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
              <Calendar size={14} color="#1E4639" />
              <span>
                Showing IST:{" "}
                <strong>
                  {formatDateOnly(windowInfo.startDate)} – {formatDateOnly(windowInfo.endDate)}
                </strong>{" "}
                ({windowInfo.daysCount}d)
              </span>
            </span>
          ) : null}
        </div>

        {range === "custom" ? (
          <form onSubmit={handleCustomSubmit} className="row" style={{ paddingTop: 4 }}>
            <div className="row">
              <label htmlFor="an-start" style={{ fontSize: 13, fontWeight: 600 }}>
                From:
              </label>
              <input
                id="an-start"
                type="date"
                className="input"
                style={{ width: 160 }}
                required
                value={draftStart}
                onChange={(e) => setDraftStart(e.target.value)}
              />
            </div>
            <div className="row">
              <label htmlFor="an-end" style={{ fontSize: 13, fontWeight: 600 }}>
                To:
              </label>
              <input
                id="an-end"
                type="date"
                className="input"
                style={{ width: 160 }}
                required
                value={draftEnd}
                onChange={(e) => setDraftEnd(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              Apply Range
            </button>
          </form>
        ) : null}
      </section>

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      {/* Core Live Snapshots (Always current IST) */}
      <div className="stats-grid">
        <StatCard
          title="Total Registered Users"
          value={loading && !data ? "—" : formatNumber(snapshots.totalRegisteredUsers)}
          subtitle={`Today: +${formatNumber(snapshots.newUsersToday)} · Week: +${formatNumber(snapshots.newUsersThisWeek)} · Month: +${formatNumber(snapshots.newUsersThisMonth)}`}
          icon={Users}
        />
        <StatCard
          title="Total Active Users (All-Time)"
          value={loading && !data ? "—" : formatNumber(snapshots.totalActiveUsers)}
          subtitle={`30d Registered: ${formatNumber(snapshots.registeredMau)} · Anonymous: ${formatNumber(snapshots.anonymousMau)}`}
          icon={Activity}
        />
        <StatCard
          title="DAU / WAU / MAU"
          value={
            loading && !data
              ? "—"
              : `${formatNumber(snapshots.dau)} / ${formatNumber(snapshots.wau)} / ${formatNumber(snapshots.mau)}`
          }
          subtitle="Unique active actors (Today · 7d · 30d IST)"
          icon={UserCheck}
        />
        <StatCard
          title="Selected Period Active Users"
          value={loading && !data ? "—" : formatNumber(comparison.activeUsers)}
          subtitle={
            <div className="row" style={{ gap: 6, marginTop: 2 }}>
              <GrowthPill percent={comparison.activeGrowthPercent} />
              <span>(Prev: {formatNumber(comparison.previousActiveUsers)})</span>
            </div>
          }
          icon={Users}
        />
        <StatCard
          title="Selected Period Registrations"
          value={loading && !data ? "—" : formatNumber(comparison.newUsers)}
          subtitle={
            <div className="row" style={{ gap: 6, marginTop: 2 }}>
              <GrowthPill percent={comparison.userGrowthPercent} />
              <span>(Prev: {formatNumber(comparison.previousNewUsers)})</span>
            </div>
          }
          icon={UserPlus}
        />
        <StatCard
          title="Sessions & Activity Events"
          value={loading && !data ? "—" : formatNumber(comparison.sessions)}
          subtitle={
            <div className="row" style={{ gap: 6, marginTop: 2 }}>
              <GrowthPill percent={comparison.sessionsGrowthPercent} />
              <span>({formatNumber(comparison.totalEvents)} events)</span>
            </div>
          }
          icon={Repeat}
        />
      </div>

      {/* Growth & Active User Charts */}
      <section className="card">
        <div className="card-title-row">
          <div>
            <h2 className="card-title">User Growth & Active User Trends</h2>
            <p className="page-subtitle" style={{ marginTop: 2 }}>
              Switch between daily (for selected range), weekly (12w), and monthly (6m) horizons.
            </p>
          </div>
          <div className="row" role="group" aria-label="Chart granularity">
            {["daily", "weekly", "monthly"].map((g) => (
              <button
                key={g}
                type="button"
                className={`btn btn-sm ${granularity === g ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setGranularity(g)}
                style={{ textTransform: "capitalize" }}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          {granularity === "daily" ? (
            <>
              <TrendBarChart
                title="Daily Active Users (Unique per IST Day)"
                data={dailySeries}
                valueKey="active_users"
                labelKey="date"
                color="#1E4639"
                formatValue={(v) => `${formatNumber(v)} active`}
              />
              <TrendBarChart
                title="Daily New Registrations"
                data={dailySeries}
                valueKey="new_users"
                labelKey="date"
                color="#9E7330"
                formatValue={(v) => `${formatNumber(v)} registered`}
              />
            </>
          ) : granularity === "weekly" ? (
            <>
              <TrendBarChart
                title="Weekly Active Users (Last 12 IST Weeks)"
                data={weeklySeries}
                valueKey="active_users"
                labelKey="week_start"
                color="#1E4639"
                formatValue={(v) => `${formatNumber(v)} active`}
              />
              <TrendBarChart
                title="Weekly New Registrations"
                data={weeklySeries}
                valueKey="new_users"
                labelKey="week_start"
                color="#9E7330"
                formatValue={(v) => `${formatNumber(v)} registered`}
              />
            </>
          ) : (
            <>
              <TrendBarChart
                title="Monthly Active Users (Last 6 IST Months)"
                data={monthlySeries}
                valueKey="active_users"
                labelKey="month"
                color="#1E4639"
                formatValue={(v) => `${formatNumber(v)} active`}
              />
              <TrendBarChart
                title="Monthly New Registrations"
                data={monthlySeries}
                valueKey="new_users"
                labelKey="month"
                color="#9E7330"
                formatValue={(v) => `${formatNumber(v)} registered`}
              />
            </>
          )}
        </div>
      </section>

      {/* Returning vs New Users + Retention Statistics */}
      <div className="grid-2">
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Returning vs New Active Users</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Anonymous separated from Registered
            </span>
          </div>

          <div className="stack">
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="card card-warm">
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Returning Active Users
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "var(--navy)" }}>
                  {formatNumber(returning.returningUsers)} ({returningPct}%)
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  Registered: {formatNumber(returning.returningRegistered)} · Anonymous:{" "}
                  {formatNumber(returning.returningAnonymous)}
                </div>
              </div>

              <div className="card card-warm">
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  New Active Users in Period
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "var(--forest)" }}>
                  {formatNumber(returning.newActiveUsers)} ({totalReturningSplit > 0 ? 100 - returningPct : 0}%)
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  Registered: {formatNumber(returning.newRegisteredActive)} · Anonymous:{" "}
                  {formatNumber(returning.newAnonymousActive)}
                </div>
              </div>
            </div>

            <div>
              <div
                style={{
                  height: 12,
                  borderRadius: 999,
                  overflow: "hidden",
                  background: "var(--bg-muted)",
                  display: "flex",
                }}
                aria-label={`Returning vs New share: ${returningPct}% returning`}
              >
                <div
                  style={{
                    width: `${returningPct}%`,
                    background: "var(--navy)",
                  }}
                />
                <div
                  style={{
                    width: `${totalReturningSplit > 0 ? 100 - returningPct : 0}%`,
                    background: "var(--forest)",
                  }}
                />
              </div>
              <div
                className="row"
                style={{ justifyContent: "space-between", fontSize: 12, marginTop: 6, color: "var(--text-muted)" }}
              >
                <span>Registered Active in Period: {formatNumber(comparison.registeredActive)}</span>
                <span>Anonymous Devices in Period: {formatNumber(comparison.anonymousActive)}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-title-row">
            <div className="row">
              <ShieldCheck size={17} color="#1E4639" />
              <h2 className="card-title">Cohort Retention Statistics</h2>
            </div>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Based on first-seen IST date
            </span>
          </div>

          <div className="grid-3">
            {[
              { title: "Day 1 Retention", item: retention.day1, desc: "Returned next IST day" },
              { title: "Day 7 Retention", item: retention.day7, desc: "Active Days 1–7" },
              { title: "Day 30 Retention", item: retention.day30, desc: "Active Days 8–30" },
            ].map((coh) => (
              <div key={coh.title} className="card card-warm">
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{coh.title}</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "var(--navy)", margin: "4px 0" }}>
                  {coh.item?.ratePercent ?? 0}%
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                  {formatNumber(coh.item?.retained)} / {formatNumber(coh.item?.cohortSize)} users
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                  {coh.desc}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Feature Engagement Table */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">Feature Engagement & Activity Breakdown</h2>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Privacy-safe counts — no personal scripture history stored
          </span>
        </div>

        <DataTable
          caption="Feature engagement during selected date window"
          loading={loading}
          rows={featureEngagement}
          emptyMessage="No app activity recorded in this date window yet."
          columns={[
            {
              key: "feature_name",
              header: "Feature / Event",
              render: (r) => <strong>{r.feature_name}</strong>,
            },
            {
              key: "unique_users",
              header: "Unique Users",
              numeric: true,
              render: (r) => formatNumber(r.unique_users),
            },
            {
              key: "registered_users",
              header: "Registered Users",
              numeric: true,
              render: (r) => formatNumber(r.registered_users),
            },
            {
              key: "anonymous_users",
              header: "Anonymous Devices",
              numeric: true,
              render: (r) => formatNumber(r.anonymous_users),
            },
            {
              key: "total_events",
              header: "Total Interactions",
              numeric: true,
              render: (r) => formatNumber(r.total_events),
            },
          ]}
        />
      </section>

      {/* Daily Activity Data Table */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">Daily Metrics Ledger (IST)</h2>
        </div>

        <DataTable
          caption="Day-by-day IST user growth and engagement table"
          loading={loading}
          rows={[...dailySeries].reverse().slice(0, 31)}
          emptyMessage="No daily records in selected period."
          columns={[
            { key: "date", header: "Date (IST)", render: (r) => formatDateOnly(r.date) },
            {
              key: "new_users",
              header: "New Registrations",
              numeric: true,
              render: (r) => formatNumber(r.new_users),
            },
            {
              key: "active_users",
              header: "Active Users",
              numeric: true,
              render: (r) => formatNumber(r.active_users),
            },
            {
              key: "returning_users",
              header: "Returning Users",
              numeric: true,
              render: (r) => formatNumber(r.returning_users),
            },
            {
              key: "sessions",
              header: "Sessions",
              numeric: true,
              render: (r) => formatNumber(r.sessions),
            },
            {
              key: "events",
              header: "Activity Events",
              numeric: true,
              render: (r) => formatNumber(r.events),
            },
          ]}
        />
      </section>
    </div>
  );
}

export default AnalyticsPage;
