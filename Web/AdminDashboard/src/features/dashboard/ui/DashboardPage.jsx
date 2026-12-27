import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  HandCoins,
  MessageSquareHeart,
  Radio,
  RefreshCw,
  Smartphone,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import useAuth from "../../authentication/hooks/useAuth.js";
import useDashboard from "../hooks/useDashboard.js";
import apiRequest from "../../../shared/services/apiClient.js";
import PageHero from "../../../shared/components/PageHero.jsx";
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
  const { isSuperAdmin, hasModule } = useAuth();
  const { days, setDays, data, loading, error, reload } = useDashboard(30);
  const [liveMetrics, setLiveMetrics] = useState(null);
  const kpis = data?.kpis || {};
  const apiHealth = data?.apiHealth || {};
  const breakdowns = data?.breakdowns || {};

  useEffect(() => {
    if (!isSuperAdmin) {
      setLiveMetrics(null);
      return undefined;
    }

    let cancelled = false;
    const pollLiveUsers = async () => {
      try {
        const res = await apiRequest("/admin/live-users");
        if (!cancelled && res && typeof res.liveUsersNow === "number") {
          setLiveMetrics({
            liveUsers: res.liveUsers ?? res.liveUsersNow,
            activeDevices: res.activeDevices ?? 0,
            totalRegisteredDevices: res.totalRegisteredDevices ?? 0,
            lastUpdated: res.lastUpdated || new Date().toISOString(),
          });
        }
      } catch {
        // ignore transient poll failure
      }
    };

    pollLiveUsers();
    const timer = window.setInterval(pollLiveUsers, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isSuperAdmin]);

  const liveUsersValue = liveMetrics?.liveUsers ?? kpis.liveUsers ?? kpis.liveUsersNow;
  const activeDevicesValue = liveMetrics?.activeDevices ?? kpis.activeDevices;
  const totalRegisteredDevicesValue =
    liveMetrics?.totalRegisteredDevices ?? kpis.totalRegisteredDevices;
  const liveLastUpdated = liveMetrics?.lastUpdated ?? kpis.liveUsersLastUpdated;

  return (
    <div className="stack">
      <PageHero
        title="Command Center"
        subtitle="Live operational telemetry from PostgreSQL for ShabadSetu Mobile users, devices, streams, notifications, and Seva"
        actions={
          <>
            <select
              aria-label="Date range"
              className="select"
              style={{
                width: 140,
                background: "#ffffff",
                color: "#0f172a",
                borderColor: "rgba(255,255,255,0.85)",
              }}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <button
              type="button"
              className="btn ac-add-btn"
              onClick={reload}
              disabled={loading}
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      {/* API Health & Live Strip */}
      <section className="card">
        <div className="card-title-row" style={{ marginBottom: 10 }}>
          <h2 className="card-title">System & Integration Health</h2>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Checked: {apiHealth.serverTime ? formatDateTime(apiHealth.serverTime) : "—"}
          </span>
        </div>
        <div className="row" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Database:</span>
            <StatusBadge
              status={apiHealth.database === "connected" ? "healthy" : "unavailable"}
              label={apiHealth.database || "checking"}
            />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Firebase FCM:</span>
            <StatusBadge
              status={apiHealth.firebaseConfigured ? "healthy" : "degraded"}
              label={apiHealth.firebaseConfigured ? "Connected" : "Pending"}
            />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Razorpay:</span>
            <StatusBadge
              status={apiHealth.razorpayConfigured ? "healthy" : "degraded"}
              label={apiHealth.razorpayConfigured ? "Configured (Test)" : "Pending"}
            />
          </div>
        </div>
      </section>

      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 style={{ fontSize: 16 }}>Live Users, Installations & Growth (IST)</h2>
        {hasModule("analytics") ? (
          <Link to="/analytics" className="btn btn-secondary btn-sm">
            <span>Detailed Analytics</span>
            <ArrowRight size={14} />
          </Link>
        ) : null}
      </div>

      <div className="stats-grid">
        {isSuperAdmin ? (
          <>
            <StatCard
              title="Live Users"
              value={
                loading && liveUsersValue == null
                  ? "—"
                  : formatNumber(liveUsersValue)
              }
              subtitle="Unique users currently active"
              icon={Activity}
            />
            <StatCard
              title="Active Devices"
              value={
                loading && activeDevicesValue == null
                  ? "—"
                  : formatNumber(activeDevicesValue)
              }
              subtitle="Devices currently active in app"
              icon={Smartphone}
            />
            <StatCard
              title="Total Registered Devices"
              value={
                loading && totalRegisteredDevicesValue == null
                  ? "—"
                  : formatNumber(totalRegisteredDevicesValue)
              }
              subtitle={`FCM push ready: ${formatNumber(kpis.fcmReadyDevices)}`}
              icon={Smartphone}
            />
            <StatCard
              title="Last Updated"
              value={
                liveLastUpdated ? formatDateTime(liveLastUpdated) : "—"
              }
              subtitle="Auto-refreshes every 20s"
              icon={Clock}
            />
          </>
        ) : (
          <StatCard
            title="Total Registered Devices"
            value={loading ? "—" : formatNumber(kpis.totalRegisteredDevices)}
            subtitle={`FCM push ready: ${formatNumber(kpis.fcmReadyDevices)}`}
            icon={Smartphone}
          />
        )}
        <StatCard
          title="Total Registered Users"
          value={loading ? "—" : formatNumber(kpis.totalRegisteredUsers ?? kpis.totalUsers)}
          subtitle={`New in last ${days}d: ${formatNumber(kpis.newUsers)}`}
          icon={Users}
        />
        <StatCard
          title="DAU / WAU / MAU"
          value={
            loading
              ? "—"
              : `${formatNumber(kpis.dau)} / ${formatNumber(kpis.wau)} / ${formatNumber(kpis.mau)}`
          }
          subtitle={`Weekly growth: ${(kpis.weeklyGrowthPercent ?? 0) >= 0 ? "+" : ""}${kpis.weeklyGrowthPercent ?? 0}%`}
          icon={UserCheck}
        />
      </div>

      <div className="stats-grid">
        <StatCard
          title="Live & Scheduled Streams"
          value={
            loading
              ? "—"
              : `${formatNumber(kpis.liveStreamsActive)} Live · ${formatNumber(kpis.liveStreamsScheduled)} Sched`
          }
          subtitle={`Ended archive: ${formatNumber(kpis.liveStreamsEnded)}`}
          icon={Radio}
        />
        <StatCard
          title="Notification Delivery"
          value={loading ? "—" : formatNumber(kpis.totalFcmDelivered)}
          subtitle={`Campaigns: ${formatNumber(kpis.notificationsSent)} · Failed FCM: ${formatNumber(kpis.totalFcmFailed)}`}
          icon={BellRing}
        />
        <StatCard
          title="Pending User Feedback"
          value={loading ? "—" : formatNumber(kpis.openSupportTickets)}
          subtitle={`In progress: ${formatNumber(kpis.inProgressSupportTickets)} · Resolved: ${formatNumber(kpis.resolvedSupportTickets)}`}
          icon={MessageSquareHeart}
        />
        <StatCard
          title="Verified Seva Total"
          value={loading ? "—" : formatCurrencyInr(kpis.totalSevaPaise)}
          subtitle={`This month: ${formatCurrencyInr(kpis.currentMonthSevaPaise)} (${formatNumber(kpis.successfulPayments)} paid)`}
          icon={HandCoins}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid-2">
        <TrendBarChart
          title="Daily User Registrations (Last 14d)"
          data={(data?.dailySeries || []).slice(-14)}
          valueKey="new_users"
          labelKey="date"
          color="#1D4ED8"
          formatValue={(v) => `${v} users`}
        />
        <TrendBarChart
          title={`Daily Seva Contributions (Last ${Math.min(days, 30)}d)`}
          data={(data?.dailySeries || []).slice(-14)}
          valueKey="seva_paise"
          labelKey="date"
          color="#0F172A"
          formatValue={formatCurrencyInr}
        />
      </div>

      {/* Operations Breakdown Charts */}
      <div className="grid-3">
        <TrendBarChart
          title="Notification Delivery Breakdown"
          data={breakdowns.notificationDelivery || []}
          valueKey="count"
          labelKey="label"
          color="#1D4ED8"
          formatValue={(v) => `${formatNumber(v)}`}
        />
        <TrendBarChart
          title="Live Stream Activity"
          data={breakdowns.streamStatus || []}
          valueKey="count"
          labelKey="label"
          color="#2563EB"
          formatValue={(v) => `${formatNumber(v)} streams`}
        />
        <TrendBarChart
          title="Feedback Status Distribution"
          data={breakdowns.feedbackStatus || []}
          valueKey="count"
          labelKey="label"
          color="#9E7330"
          formatValue={(v) => `${formatNumber(v)} tickets`}
        />
      </div>

      <div className={isSuperAdmin ? "grid-2" : "stack"}>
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
            paginate={false}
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

        {isSuperAdmin ? (
          <section className="card">
            <div className="card-title-row">
              <h2 className="card-title">Recent Admin Activity</h2>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Append-only audit trail
              </span>
            </div>
            <DataTable
              caption="Recent administrator audit activity"
              loading={loading}
              paginate={false}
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
        ) : null}
      </div>

      {kpis.failedPayments > 0 ? (
        <StateNotice
          type="info"
          message={`${formatNumber(kpis.failedPayments)} failed Razorpay attempt(s) logged. Review details under Seva Payments for reconciliation.`}
        />
      ) : null}
    </div>
  );
}

export default DashboardPage;
