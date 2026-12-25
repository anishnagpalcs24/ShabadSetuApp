import { useMemo, useState } from "react";
import { CheckCircle, MessageSquare, RefreshCw, Search } from "lucide-react";
import useFeedback from "../hooks/useFeedback.js";
import feedbackService from "../services/feedbackService.js";
import apiRequest from "../../../shared/services/apiClient.js";
import { useToast } from "../../../shared/context/toastContextObject.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import SideDrawer from "../../../shared/components/SideDrawer.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

function derivePriority(category) {
  if (category === "bug") return { status: "danger", label: "High" };
  if (category === "support") return { status: "warning", label: "Medium" };
  return { status: "neutral", label: "Normal" };
}

export function FeedbackPage() {
  const toast = useToast();
  const {
    status,
    setStatus,
    category,
    setCategory,
    tickets,
    loading,
    error,
    reload,
  } = useFeedback();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTicket, setActiveTicket] = useState(null);
  const [ticketStatus, setTicketStatus] = useState("open");
  const [adminResponse, setAdminResponse] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        String(t.subject || "").toLowerCase().includes(q) ||
        String(t.message || "").toLowerCase().includes(q) ||
        String(t.user_email || t.contact_email || t.device_id || "")
          .toLowerCase()
          .includes(q)
    );
  }, [tickets, searchTerm]);

  const openTicket = (row) => {
    setActiveTicket(row);
    setTicketStatus(row.status || "open");
    setAdminResponse(row.admin_response || "");
    setInternalNotes(row.internal_notes || "");
  };

  const handleSaveTicket = async (e) => {
    e.preventDefault();
    if (!activeTicket) return;
    setBusy(true);
    try {
      await feedbackService.update(activeTicket.id, {
        status: ticketStatus,
        adminResponse,
        internalNotes,
      });
      toast.success("Support ticket updated.");
      setActiveTicket(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkStatus = async (nextStatus) => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await apiRequest("/admin/feedback/bulk", {
        method: "POST",
        body: { ids: selectedIds, status: nextStatus },
      });
      toast.success(`${res.updatedCount} ticket(s) marked as ${nextStatus.replace("_", " ")}.`);
      setSelectedIds([]);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <PageHero
        title="Feedback & Support"
        subtitle="Review mobile user feedback, bug reports, priority triage, and support resolutions"
        actions={
          <button
            type="button"
            className="btn ac-add-btn"
            disabled={loading}
            onClick={reload}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-3">
        <StatCard title="Total Tickets" value={loading ? "—" : tickets.length} />
        <StatCard
          title="Open"
          value={loading ? "—" : tickets.filter((t) => t.status === "open").length}
        />
        <StatCard
          title="Resolved"
          value={loading ? "—" : tickets.filter((t) => t.status === "resolved").length}
        />
      </div>

      <section className="card stack">
        <div className="ac-filter-bar">
          <div className="ac-search-wrap">
            <Search size={15} className="ac-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search subject, message, email, or device..."
              aria-label="Search feedback tickets"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="row" style={{ gap: 8 }}>
            <select
              className="select"
              style={{ width: 170 }}
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="feedback">User Feedback</option>
              <option value="bug">Bug Report</option>
              <option value="feature">Feature Request</option>
              <option value="support">Support Query</option>
            </select>

            <div className="ac-segmented" role="group" aria-label="Filter ticket status">
              {[
                { id: "", label: "All" },
                { id: "open", label: "Open" },
                { id: "in_progress", label: "In Progress" },
                { id: "resolved", label: "Resolved" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  className={`ac-seg-btn ${status === opt.id ? "active" : ""}`}
                  onClick={() => setStatus(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="notice notice-info">
            <span>{selectedIds.length} ticket(s) selected</span>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => handleBulkStatus("in_progress")}
              >
                Mark In Progress
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => handleBulkStatus("resolved")}
              >
                <CheckCircle size={13} />
                <span>Mark Resolved</span>
              </button>
            </div>
          </div>
        ) : null}

        <DataTable
          caption="User feedback and support tickets"
          loading={loading}
          selectable
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          rows={filteredTickets}
          emptyMessage="No feedback or support queries match this filter."
          columns={[
            {
              key: "subject",
              header: "Subject & Message",
              sortValue: (r) => r.subject,
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.subject}</div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--text-muted)",
                      maxWidth: 320,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.message}
                  </div>
                </div>
              ),
            },
            {
              key: "category",
              header: "Category",
              sortValue: (r) => r.category,
              render: (r) => <StatusBadge status={r.category} />,
            },
            {
              key: "priority",
              header: "Priority",
              sortValue: (r) => derivePriority(r.category).label,
              render: (r) => {
                const p = derivePriority(r.category);
                return <StatusBadge status={p.status} label={p.label} />;
              },
            },
            {
              key: "contact",
              header: "Reporter",
              sortValue: (r) => r.user_email || r.contact_email || r.device_id || "",
              render: (r) => (
                <span style={{ fontSize: 12 }}>
                  {r.user_email || r.contact_email || r.device_id || "Anonymous"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              sortValue: (r) => r.status,
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "created_at",
              header: "Submitted",
              sortValue: (r) => r.created_at,
              render: (r) => formatDateTime(r.created_at),
            },
            {
              key: "actions",
              header: "Manage",
              sortable: false,
              render: (r) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openTicket(r)}
                >
                  <MessageSquare size={13} />
                  <span>Inspect</span>
                </button>
              ),
            },
          ]}
        />
      </section>

      <SideDrawer
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={activeTicket?.subject || "Ticket Details"}
        subtitle={
          activeTicket
            ? `From ${
                activeTicket.user_email ||
                activeTicket.contact_email ||
                activeTicket.device_id ||
                "Anonymous"
              } · App ${activeTicket.app_version || "n/a"}`
            : ""
        }
      >
        {activeTicket ? (
          <form onSubmit={handleSaveTicket} className="stack">
            <div className="card card-warm">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                <StatusBadge status={activeTicket.category} />
                <StatusBadge status={activeTicket.status} />
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>
                {activeTicket.message}
              </p>
              {activeTicket.responded_by_name ? (
                <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-muted)" }}>
                  Last responded by {activeTicket.responded_by_name} (
                  {formatDateTime(activeTicket.responded_at)})
                </div>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="t-status">Ticket Status</label>
              <select
                id="t-status"
                className="select"
                value={ticketStatus}
                onChange={(e) => setTicketStatus(e.target.value)}
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="t-resp">Admin Response</label>
              <textarea
                id="t-resp"
                className="textarea"
                rows={4}
                value={adminResponse}
                onChange={(e) => setAdminResponse(e.target.value)}
                placeholder="Write a clear response for this support query..."
              />
            </div>

            <div className="field">
              <label htmlFor="t-notes">Internal Admin Notes</label>
              <textarea
                id="t-notes"
                className="textarea"
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Internal notes visible only to ShabadSetu administrators..."
              />
            </div>

            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setActiveTicket(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Saving..." : "Save Ticket"}
              </button>
            </div>
          </form>
        ) : null}
      </SideDrawer>
    </div>
  );
}

export default FeedbackPage;
