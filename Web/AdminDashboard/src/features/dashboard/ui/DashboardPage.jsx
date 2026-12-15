import {
  Activity,
  BellRing,
  CheckCircle2,
  HandCoins,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import useDashboard from "../hooks/useDashboard.js";
import StatCard from "../../../shared/components/StatCard.jsx";
import TrendBarChart from "../../../shared/components/Charts.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatCurrencyInr,
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

export function DashboardPage() {
  const { days, setDays, data, loading, error, reload } = useDashboard(30);
  const kpis = data?.kpis || {};

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Dashboard Overview</h1>
          <p className="page-subtitle">
            Live telemetry from PostgreSQL for ShabadSetu Mobile users, Seva
            contributions, notifications, and admin actions.
          </p>
        </div>

        <div className="row">
          <label htmlFor="dash-range" style={{ fontSize: 13, fontWeight: 600 }}>
            Range:
          </label>
          <select
            id="dash-range"
            className="select"
            style={{ width: 150 }}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={reload}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="stats-grid">
        <StatCard
          title="Registered Users"
          value={loading ? "—" : formatNumber(kpis.totalUsers)}
          subtitle={`New in last ${days}d: ${formatNumber(kpis.newUsers)}`}
          icon={Users}
        />
        <StatCard
          title="Active Devices / Users"
          value={loading ? "—" : formatNumber(kpis.activeUsers)}
          subtitle={`Devices: ${formatNumber(kpis.activeDevices)} · Accounts: ${formatNumber(kpis.activeRegisteredUsers)}`}
          icon={Activity}
        />
        <StatCard
          title="Total Seva Received"
          value={loading ? "—" : formatCurrencyInr(kpis.totalSevaPaise)}
          subtitle={`This month: ${formatCurrencyInr(kpis.currentMonthSevaPaise)}`}
          icon={HandCoins}
        />
        <StatCard
          title="Verified Payments"
          value={loading ? "—" : formatNumber(kpis.successfulPayments)}
          subtitle={`Failed: ${formatNumber(kpis.failedPayments)} · Pending: ${formatNumber(kpis.pendingPayments)}`}
          icon={CheckCircle2}
        />
        <StatCard
          title="Active Subscriptions"
          value={loading ? "—" : formatNumber(kpis.activeMonthlySubscriptions)}
          subtitle="Monthly recurring Seva status"
          icon={UserPlus}
        />
        <StatCard
          title="Notifications Sent"
          value={loading ? "—" : formatNumber(kpis.notificationsSent)}
          subtitle={`Scheduled: ${formatNumber(kpis.notificationsScheduled)} · Open tickets: ${formatNumber(kpis.openSupportTickets)}`}
          icon={BellRing}
        />
      </div>

      <div className="grid-2">
        <TrendBarChart
          title={`Daily Seva Contributions (Last ${Math.min(days, 30)}d)`}
          data={(data?.dailySeries || []).slice(-14)}
          valueKey="seva_paise"
          labelKey="date"
          color="#1E4639"
          formatValue={formatCurrencyInr}
        />
        <TrendBarChart
          title="Monthly Seva Collection Trend"
          data={data?.monthlyStats || []}
          valueKey="total_paise"
          labelKey="month"
          color="#9E7330"
          formatValue={formatCurrencyInr}
        />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Recent Seva Transactions</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Latest 8 records
            </span>
          </div>
          <DataTable
            caption="Recent Seva payment transactions"
            loading={loading}
            rows={data?.recentTransactions || []}
            emptyMessage="No Razorpay Seva transactions recorded yet."
            columns={[
              {
                key: "payment_id",
                header: "Payment / Order",
                render: (r) => (
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {r.payment_id || r.order_id}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {r.frequency === "monthly" ? "Monthly" : "One-time"}
                    </div>
                  </div>
                ),
              },
              {
                key: "amount_paise",
                header: "Amount",
                numeric: true,
                render: (r) => formatCurrencyInr(r.amount_paise),
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "created_at",
                header: "Date (IST)",
                render: (r) => (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {formatDateTime(r.created_at)}
                  </span>
                ),
              },
            ]}
          />
        </section>

        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Recent Admin Activity</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Audit log
            </span>
          </div>
          <DataTable
            caption="Recent administrator audit activity"
            loading={loading}
            rows={data?.recentAuditActivity || []}
            emptyMessage="No administrator activity logged yet."
            columns={[
              {
                key: "action",
                header: "Action",
                render: (r) => (
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {r.action}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {r.resource_type || "system"}
                    </div>
                  </div>
                ),
              },
              {
                key: "admin_email",
                header: "Administrator",
                render: (r) => (
                  <span style={{ fontSize: 12 }}>{r.admin_email}</span>
                ),
              },
              {
                key: "created_at",
                header: "Time (IST)",
                render: (r) => (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {formatDateTime(r.created_at)}
                  </span>
                ),
              },
            ]}
          />
        </section>
      </div>

      {kpis.failedPayments > 0 ? (
        <StateNotice
          type="info"
          message={`${formatNumber(kpis.failedPayments)} failed Razorpay attempt(s) logged. Review details under Seva Payments for reconciliation or follow-up.`}
        />
      ) : null}
    </div>
  );
}

export default DashboardPage;
