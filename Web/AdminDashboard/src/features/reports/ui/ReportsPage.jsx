import { Activity, Download, RefreshCw } from "lucide-react";
import useAuth from "../../authentication/hooks/useAuth.js";
import useReports from "../hooks/useReports.js";
import paymentsService from "../../payments/services/paymentsService.js";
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

export function ReportsPage() {
  const { isSuperAdmin, hasModule } = useAuth();
  const { data, loading, error, reload } = useReports();

  const kpis = data?.dashboard?.kpis || {};
  const health = data?.settings?.serviceHealth || {};
  const webhooks = data?.settings?.webhookDeliveries || [];
  const auditLogs = data?.settings?.auditLogs || [];
  const distSummary = data?.distributions?.summary || {};
  const totalNotifCount = data?.notificationsSummary?.totalCount ?? 0;
  const totalDeliveredFcm = data?.notificationsSummary?.totalDeliveredFcm ?? 0;

  return (
    <div className="stack">
      <PageHero
        title="Reports & Health"
        subtitle="Payment, user growth, notification delivery, Razorpay webhooks, and live service health"
        actions={
          <>
            {hasModule("payments") ? (
              <button
                type="button"
                className="btn ac-hero-ghost-btn"
                onClick={() => paymentsService.downloadCsv({})}
              >
                <Download size={15} />
                <span>Export CSV</span>
              </button>
            ) : null}
            <button
              type="button"
              className="btn ac-add-btn"
              disabled={loading}
              onClick={reload}
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <section className="card card-warm">
        <div className="card-title-row">
          <div className="row">
            <Activity size={17} color="#1D4ED8" />
            <h2 className="card-title">Live Backend Service Health</h2>
          </div>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Checked: {health.serverTime ? formatDateTime(health.serverTime) : "—"}
          </span>
        </div>

        <div className="grid-3">
          <div className="card">
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              PostgreSQL Database
            </div>
            <div style={{ marginTop: 6 }}>
              <StatusBadge
                status={health.database === "connected" ? "healthy" : "unavailable"}
                label={health.database || "checking"}
              />
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Razorpay Payments & Webhook
            </div>
            <div style={{ marginTop: 6 }}>
              <StatusBadge
                status={health.razorpayConfigured ? "healthy" : "degraded"}
                label={health.razorpayConfigured ? "Configured" : "Keys Pending"}
              />
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Firebase Cloud Messaging (Admin SDK)
            </div>
            <div style={{ marginTop: 6 }}>
              <StatusBadge
                status={health.firebaseConfigured ? "healthy" : "degraded"}
                label={health.firebaseConfigured ? "Connected" : "Service Account Pending"}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="stats-grid">
        <StatCard
          title="Payment Report (90d+)"
          value={formatCurrencyInr(kpis.totalSevaPaise)}
          subtitle={`${formatNumber(kpis.successfulPayments)} paid / ${formatNumber(kpis.failedPayments)} failed`}
        />
        <StatCard
          title="User Growth (90d)"
          value={formatNumber(kpis.newUsers)}
          subtitle={`Total registered: ${formatNumber(kpis.totalUsers)}`}
        />
        <StatCard
          title="Notification Report"
          value={formatNumber(totalNotifCount)}
          subtitle={`Total FCM pushes delivered: ${formatNumber(totalDeliveredFcm)}`}
        />
        <StatCard
          title="Seva Distribution Report"
          value={formatCurrencyInr(distSummary.verifiedDistributedPaise)}
          subtitle={`Available pool: ${formatCurrencyInr(distSummary.availableForDistributionPaise)}`}
        />
      </div>

      <div className="grid-2">
        <TrendBarChart
          title="User Growth Report (Daily Registrations)"
          data={(data?.dashboard?.dailySeries || []).slice(-14)}
          valueKey="new_users"
          labelKey="date"
          color="#0F172A"
          formatValue={(v) => `${v} users`}
        />
        <TrendBarChart
          title="Seva Collection Report (Monthly)"
          data={data?.dashboard?.monthlyStats || []}
          valueKey="total_paise"
          labelKey="month"
          color="#1D4ED8"
          formatValue={formatCurrencyInr}
        />
      </div>

      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">Razorpay Webhook Delivery History</h2>
        </div>
        <DataTable
          caption="Recent verified Razorpay webhook deliveries"
          loading={loading}
          rows={webhooks}
          emptyMessage="No Razorpay webhook events received yet."
          columns={[
            { key: "event_type", header: "Event" },
            { key: "event_id", header: "Webhook Event ID" },
            { key: "order_id", header: "Order ID" },
            { key: "payment_id", header: "Payment ID" },
            {
              key: "processing_status",
              header: "Status",
              render: (r) => <StatusBadge status={r.processing_status} />,
            },
            {
              key: "processed_at",
              header: "Processed (IST)",
              render: (r) => formatDateTime(r.processed_at),
            },
          ]}
        />
      </section>

      {isSuperAdmin ? (
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Administrator Audit Trail</h2>
          </div>
          <DataTable
            caption="Administrator security audit log"
            loading={loading}
            rows={auditLogs}
            emptyMessage="No administrator audit actions recorded yet."
            columns={[
              { key: "action", header: "Action" },
              { key: "admin_email", header: "Admin" },
              { key: "admin_role", header: "Role" },
              {
                key: "resource_type",
                header: "Target",
                render: (r) => `${r.resource_type || "—"} ${r.resource_id || ""}`,
              },
              {
                key: "created_at",
                header: "Time (IST)",
                render: (r) => formatDateTime(r.created_at),
              },
            ]}
          />
        </section>
      ) : null}
    </div>
  );
}

export default ReportsPage;
