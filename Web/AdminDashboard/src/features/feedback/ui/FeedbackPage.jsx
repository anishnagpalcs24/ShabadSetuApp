import { useState } from "react";
import { MessageSquare } from "lucide-react";
import useFeedback from "../hooks/useFeedback.js";
import feedbackService from "../services/feedbackService.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

export function FeedbackPage() {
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

  const [activeTicket, setActiveTicket] = useState(null);
  const [ticketStatus, setTicketStatus] = useState("open");
  const [adminResponse, setAdminResponse] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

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
      setMsg({ type: "success", text: "Support ticket updated." });
      setActiveTicket(null);
      reload();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Feedback & Support</h1>
          <p className="page-subtitle">
            Review mobile user feedback, bug reports, feature requests and support
            queries with internal notes and resolution tracking.
          </p>
        </div>
      </div>

      {msg.text ? (
        <StateNotice
          type={msg.type}
          message={msg.text}
          onDismiss={() => setMsg({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-group">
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
            <select
              className="select"
              style={{ width: 160 }}
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        <DataTable
          caption="User feedback and support tickets"
          loading={loading}
          rows={tickets}
          emptyMessage="No feedback or support queries submitted yet."
          columns={[
            {
              key: "subject",
              header: "Subject & Message",
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.subject}</div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--text-muted)",
                      maxWidth: 340,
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
              render: (r) => <StatusBadge status={r.category} />,
            },
            {
              key: "contact",
              header: "Reporter",
              render: (r) => (
                <span style={{ fontSize: 12 }}>
                  {r.user_email || r.contact_email || r.device_id || "Anonymous"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "created_at",
              header: "Submitted",
              render: (r) => formatDateTime(r.created_at),
            },
            {
              key: "actions",
              header: "Manage",
              render: (r) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openTicket(r)}
                >
                  <MessageSquare size={13} />
                  <span>Respond</span>
                </button>
              ),
            },
          ]}
        />
      </section>

      <ModalDialog
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title="Manage Feedback / Support Ticket"
      >
        {activeTicket ? (
          <form onSubmit={handleSaveTicket} className="stack">
            <div className="card card-warm">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                {activeTicket.subject}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
                {activeTicket.message}
              </p>
              <div
                style={{
                  marginTop: 8,
                  fontSize: 11.5,
                  color: "var(--text-muted)",
                }}
              >
                From:{" "}
                {activeTicket.user_email ||
                  activeTicket.contact_email ||
                  activeTicket.device_id ||
                  "Anonymous"}{" "}
                · App {activeTicket.app_version || "n/a"}
              </div>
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
                rows={3}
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
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Visible only to ShabadSetu administrators..."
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
                {busy ? "Updating..." : "Save Update"}
              </button>
            </div>
          </form>
        ) : null}
      </ModalDialog>
    </div>
  );
}

export default FeedbackPage;
