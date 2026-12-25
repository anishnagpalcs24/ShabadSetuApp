import { useState } from "react";
import { Download, Eye, RotateCcw, CheckSquare } from "lucide-react";
import usePayments from "../hooks/usePayments.js";
import paymentsService from "../services/paymentsService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import { useToast } from "../../../shared/context/toastContextObject.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import SideDrawer from "../../../shared/components/SideDrawer.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatCurrencyInr,
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

export function PaymentsPage() {
  const toast = useToast();
  const { isSuperAdmin } = useAuth();
  const { filters, setFilters, payments, summary, loading, error, reload } =
    usePayments();

  const [selectedTx, setSelectedTx] = useState(null);
  const [confirmRefundOpen, setConfirmRefundOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundRupees, setRefundRupees] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const openDetail = async (row) => {
    try {
      const res = await paymentsService.getById(row.id);
      const tx = res?.payment || row;
      setSelectedTx(tx);
      setNotes(tx.admin_notes || "");
      setRefundReason("");
      setRefundRupees(tx.amount_paise ? String(tx.amount_paise / 100) : "");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReconcile = async () => {
    if (!selectedTx) return;
    setActionBusy(true);
    try {
      const res = await paymentsService.reconcile(selectedTx.id, notes);
      setSelectedTx(res?.payment || selectedTx);
      toast.success("Transaction reconciled.");
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRefund = async () => {
    if (!selectedTx) return;
    setActionBusy(true);
    try {
      const amountPaise = Math.round(Number(refundRupees) * 100);
      await paymentsService.refund(selectedTx.id, {
        amountPaise: Number.isFinite(amountPaise) ? amountPaise : undefined,
        reason: refundReason,
      });
      toast.success("Refund initiated cleanly with Razorpay.");
      setConfirmRefundOpen(false);
      setSelectedTx(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleExport = async () => {
    try {
      await paymentsService.downloadCsv(filters);
      toast.success("Exported payment records CSV.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="stack">
      <PageHero
        title="Seva & Razorpay Payments"
        subtitle="Verified webhook-backed Razorpay transactions, reconciliation notes, CSV exports, and Super Admin refunds."
        actions={
          <button type="button" className="btn ac-add-btn" onClick={handleExport}>
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="stats-grid">
        <StatCard
          title="Verified Seva Total"
          value={formatCurrencyInr(summary.verified_total_paise)}
          subtitle={`${formatNumber(summary.success_count)} successful payments`}
        />
        <StatCard
          title="Total Transactions"
          value={formatNumber(summary.total_count)}
          subtitle={`Failed attempts: ${formatNumber(summary.failed_count)}`}
        />
        <StatCard
          title="Reconciled Records"
          value={formatNumber(summary.reconciled_count)}
          subtitle="Admin-verified entries"
        />
      </div>

      <section className="card">
        <search>
          <div className="toolbar">
            <div className="toolbar-group" style={{ flex: 1 }}>
              <input
                type="search"
                className="input"
                style={{ maxWidth: 260 }}
                placeholder="Search Payment ID or Order ID..."
                aria-label="Search Payment ID or Order ID"
                value={filters.search}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, search: e.target.value }))
                }
              />
              <select
                className="select"
                style={{ width: 160 }}
                aria-label="Filter by status"
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, status: e.target.value }))
                }
              >
                <option value="">All Statuses</option>
                <option value="captured">Captured</option>
                <option value="paid">Paid</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
                <option value="partial_refund">Partial Refund</option>
              </select>
              <input
                type="date"
                className="input"
                style={{ width: 155 }}
                aria-label="Start date"
                value={filters.startDate}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, startDate: e.target.value }))
                }
              />
              <input
                type="date"
                className="input"
                style={{ width: 155 }}
                aria-label="End date"
                value={filters.endDate}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, endDate: e.target.value }))
                }
              />
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setFilters({ search: "", status: "", startDate: "", endDate: "" })
              }
            >
              Reset Filters
            </button>
          </div>
        </search>

        <DataTable
          caption="Seva payment transactions"
          loading={loading}
          rows={payments}
          emptyMessage="No Razorpay payment records match your filters."
          columns={[
            {
              key: "payment_id",
              header: "Transaction / Order ID",
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.payment_id || "—"}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {r.order_id || r.record_key}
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
              key: "frequency",
              header: "Contribution",
              render: (r) => (r.frequency === "monthly" ? "Monthly" : "One-time"),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "reconciled_at",
              header: "Reconciliation",
              render: (r) =>
                r.reconciled_at ? (
                  <StatusBadge status="verified" label="Reconciled" />
                ) : (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Unreviewed
                  </span>
                ),
            },
            {
              key: "created_at",
              header: "Date (IST)",
              render: (r) => formatDateTime(r.created_at),
            },
            {
              key: "actions",
              header: "Actions",
              render: (r) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openDetail(r)}
                >
                  <Eye size={14} />
                  <span>Inspect</span>
                </button>
              ),
            },
          ]}
        />
      </section>

      <SideDrawer
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Details"
        subtitle={selectedTx?.payment_id || selectedTx?.order_id || ""}
      >
        {selectedTx ? (
          <div className="stack">
            <div className="card card-warm">
              <div className="grid-2" style={{ gap: 10, fontSize: 13 }}>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Razorpay Payment ID
                  </div>
                  <strong>{selectedTx.payment_id || "—"}</strong>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Razorpay Order ID
                  </div>
                  <strong>{selectedTx.order_id || "—"}</strong>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Amount
                  </div>
                  <strong>{formatCurrencyInr(selectedTx.amount_paise)}</strong>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Verified Status
                  </div>
                  <StatusBadge status={selectedTx.status} />
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Method / Type
                  </div>
                  <span>
                    {selectedTx.method || "n/a"} · {selectedTx.frequency || "one_time"}
                  </span>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                    Webhook Event
                  </div>
                  <span>{selectedTx.last_event || "—"}</span>
                </div>
              </div>
              {selectedTx.error_description ? (
                <p style={{ color: "var(--danger)", fontSize: 12, marginBottom: 0 }}>
                  Error reason: {selectedTx.error_description}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="tx-notes">Reconciliation Notes</label>
              <textarea
                id="tx-notes"
                className="textarea"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add accounting or bank-settlement reference..."
              />
              <div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={actionBusy}
                  onClick={handleReconcile}
                >
                  <CheckSquare size={14} />
                  <span>Mark Reconciled</span>
                </button>
              </div>
            </div>

            {isSuperAdmin &&
            ["captured", "paid"].includes(selectedTx.status) &&
            selectedTx.payment_id ? (
              <div
                className="card"
                style={{ borderColor: "#fecaca", background: "#fff9f9" }}
              >
                <h4 style={{ margin: "0 0 8px", color: "var(--danger)" }}>
                  Issue Razorpay Refund (Super Admin Only)
                </h4>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field">
                    <label htmlFor="refund-inr">Amount (INR)</label>
                    <input
                      id="refund-inr"
                      type="number"
                      min="1"
                      className="input"
                      value={refundRupees}
                      onChange={(e) => setRefundRupees(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="refund-reason">Reason</label>
                    <input
                      id="refund-reason"
                      type="text"
                      className="input"
                      placeholder="e.g., Duplicate payment"
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ marginTop: 10 }}
                  disabled={actionBusy}
                  onClick={() => setConfirmRefundOpen(true)}
                >
                  <RotateCcw size={14} />
                  <span>Process Refund via Razorpay</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={confirmRefundOpen}
        title="Confirm Razorpay Refund"
        message={`Process a refund of INR ${refundRupees || "full"} for payment ${selectedTx?.payment_id || ""}? This sends an immediate refund request to Razorpay.`}
        confirmLabel="Confirm Refund"
        confirmVariant="danger"
        requirePhrase="REFUND"
        busy={actionBusy}
        onCancel={() => setConfirmRefundOpen(false)}
        onConfirm={handleRefund}
      />
    </div>
  );
}

export default PaymentsPage;
