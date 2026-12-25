import { useState } from "react";
import { CheckCircle, Plus, ShieldAlert } from "lucide-react";
import useDistributions from "../hooks/useDistributions.js";
import distributionsService from "../services/distributionsService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatCurrencyInr,
  formatDateOnly,
} from "../../../shared/utils/formatters.js";

export function DistributionsPage() {
  const { isSuperAdmin } = useAuth();
  const { summary, distributions, loading, error, reload } = useDistributions();

  const [showCreate, setShowCreate] = useState(false);
  const [societyName, setSocietyName] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [distributionDate, setDistributionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [transferReference, setTransferReference] = useState("");
  const [supportingRecord, setSupportingRecord] = useState("");
  const [notes, setNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const filteredDistributions = distributions.filter((r) => {
    if (statusFilter !== "all" && r.verification_status !== statusFilter) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.society_name || "").toLowerCase().includes(q) ||
      String(r.transfer_reference || "").toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await distributionsService.create({
        societyName,
        amountRupees: Number(amountRupees),
        distributionDate,
        transferReference,
        supportingRecord,
        notes,
      });
      setMsg({
        type: "success",
        text: "Distribution entry logged as pending verification until transfer proof is confirmed.",
      });
      setShowCreate(false);
      setSocietyName("");
      setAmountRupees("");
      setTransferReference("");
      setSupportingRecord("");
      setNotes("");
      reload();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (row, status) => {
    setBusy(true);
    try {
      await distributionsService.verify(row.id, {
        verificationStatus: status,
        transferReference: row.transfer_reference,
      });
      setMsg({
        type: "success",
        text: `Transfer marked as ${status}.`,
      });
      reload();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <PageHero
        title="Seva Distribution"
        subtitle="Auditable allocation between ShabadSetu operations and verified Gurdwara society transfers."
        actions={
          <button
            type="button"
            className="btn ac-add-btn"
            onClick={() => setShowCreate(true)}
          >
            <Plus size={15} />
            <span>Record Transfer</span>
          </button>
        }
      />

      {msg.text ? (
        <StateNotice
          type={msg.type}
          message={msg.text}
          onDismiss={() => setMsg({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="stats-grid">
        <StatCard
          title="Total Verified Seva Pool"
          value={formatCurrencyInr(summary.totalReceivedPaise)}
          subtitle="Captured Razorpay payments net of refunds"
        />
        <StatCard
          title={`ShabadSetu Allocation (${summary.developmentSharePercent ?? 30}%)`}
          value={formatCurrencyInr(summary.allocatedDevelopmentPaise)}
          subtitle="Hosting, engineering & operations reserve"
        />
        <StatCard
          title="Verified Gurdwara Transfers"
          value={formatCurrencyInr(summary.verifiedDistributedPaise)}
          subtitle={`Pending verification: ${formatCurrencyInr(summary.pendingDistributionPaise)}`}
        />
        <StatCard
          title="Available for Distribution"
          value={formatCurrencyInr(summary.availableForDistributionPaise)}
          subtitle={`Total Gurdwara pool: ${formatCurrencyInr(summary.distributablePoolPaise)}`}
        />
      </div>

      <section className="card stack">
        <div className="ac-filter-bar">
          <input
            type="search"
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Search Gurdwara or transfer ref..."
            aria-label="Search distributions"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <div className="ac-segmented" role="group" aria-label="Filter verification status">
            {["all", "verified", "pending", "rejected"].map((key) => (
              <button
                key={key}
                type="button"
                className={`ac-seg-btn ${statusFilter === key ? "active" : ""}`}
                onClick={() => setStatusFilter(key)}
              >
                {key.charAt(0).toUpperCase() + key.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <DataTable
          caption="Gurdwara Seva distribution entries"
          loading={loading}
          rows={filteredDistributions}
          emptyMessage="No Gurdwara distribution transfers match this filter."
          columns={[
            {
              key: "society_name",
              header: "Gurdwara Society",
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.society_name}</div>
                  {r.notes ? (
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {r.notes}
                    </div>
                  ) : null}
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
              key: "distribution_date",
              header: "Date",
              render: (r) => formatDateOnly(r.distribution_date),
            },
            {
              key: "transfer_reference",
              header: "Transfer Ref / Record",
              render: (r) => (
                <div style={{ fontSize: 12 }}>
                  <div>{r.transfer_reference || "—"}</div>
                  {r.supporting_record ? (
                    <div style={{ color: "var(--text-muted)" }}>
                      {r.supporting_record}
                    </div>
                  ) : null}
                </div>
              ),
            },
            {
              key: "verification_status",
              header: "Verification",
              render: (r) => <StatusBadge status={r.verification_status} />,
            },
            {
              key: "actions",
              header: "Verify",
              render: (r) =>
                isSuperAdmin && r.verification_status === "pending" ? (
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy}
                      onClick={() => handleVerify(r, "verified")}
                    >
                      <CheckCircle size={13} />
                      <span>Verify</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => handleVerify(r, "rejected")}
                    >
                      <ShieldAlert size={13} />
                      <span>Reject</span>
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.verified_by_name ? `By ${r.verified_by_name}` : "—"}
                  </span>
                ),
            },
          ]}
        />
      </section>

      <ModalDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Record Gurdwara Society Seva Transfer"
      >
        <form onSubmit={handleCreate} className="stack">
          <div className="field">
            <label htmlFor="dist-society">Gurdwara Society Name</label>
            <input
              id="dist-society"
              className="input"
              required
              placeholder="e.g., Sri Gurdwara Sahib Langar Trust"
              value={societyName}
              onChange={(e) => setSocietyName(e.target.value)}
            />
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label htmlFor="dist-amount">Amount (INR)</label>
              <input
                id="dist-amount"
                className="input"
                type="number"
                min="1"
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="dist-date">Distribution Date</label>
              <input
                id="dist-date"
                className="input"
                type="date"
                required
                value={distributionDate}
                onChange={(e) => setDistributionDate(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="dist-ref">Bank / NEFT / UTR Reference</label>
            <input
              id="dist-ref"
              className="input"
              placeholder="e.g., UTR1234567890"
              value={transferReference}
              onChange={(e) => setTransferReference(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="dist-record">Supporting Receipt URL or Reference</label>
            <input
              id="dist-record"
              className="input"
              placeholder="Document ID or receipt URL"
              value={supportingRecord}
              onChange={(e) => setSupportingRecord(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="dist-notes">Audit Notes</label>
            <textarea
              id="dist-notes"
              className="textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving..." : "Save as Pending Verification"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export default DistributionsPage;
