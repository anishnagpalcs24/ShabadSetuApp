import { useState } from "react";
import { Eye, ShieldBan, ShieldCheck } from "lucide-react";
import useUsers from "../hooks/useUsers.js";
import usersService from "../services/usersService.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

export function UsersPage() {
  const { search, setSearch, status, setStatus, users, loading, error, reload } =
    useUsers();

  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const openUserDetail = async (id) => {
    try {
      const res = await usersService.getDetail(id);
      setDetail(res);
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    }
  };

  const toggleSuspension = async (userRow) => {
    setBusy(true);
    try {
      const nextState = !userRow.is_suspended;
      await usersService.updateStatus(userRow.id, nextState);
      setMsg({
        type: "success",
        text: nextState
          ? `${userRow.email} suspended.`
          : `${userRow.email} reactivated.`,
      });
      if (detail?.user?.id === userRow.id) {
        await openUserDetail(userRow.id);
      }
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
          <h1 className="page-title">Users Management</h1>
          <p className="page-subtitle">
            Privacy-minimized overview of registered accounts, activity counts,
            and support history.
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
        <search>
          <div className="toolbar">
            <div className="toolbar-group" style={{ flex: 1 }}>
              <input
                type="search"
                className="input"
                style={{ maxWidth: 280 }}
                placeholder="Search by user name or email..."
                aria-label="Search users"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="select"
                style={{ width: 170 }}
                aria-label="Filter account status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All Accounts</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="verified">Verified Email</option>
              </select>
            </div>
          </div>
        </search>

        <DataTable
          caption="Registered mobile user accounts"
          loading={loading}
          rows={users}
          emptyMessage="No user accounts match the current filter."
          columns={[
            {
              key: "name",
              header: "User",
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.name || "Unnamed User"}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.email}
                  </div>
                </div>
              ),
            },
            {
              key: "status",
              header: "Account Status",
              render: (r) => (
                <StatusBadge status={r.is_suspended ? "suspended" : "active"} />
              ),
            },
            {
              key: "activity",
              header: "Bookmarks / Notes / Tickets",
              numeric: true,
              render: (r) =>
                `${formatNumber(r.bookmarks_count)} / ${formatNumber(r.notes_count)} / ${formatNumber(r.tickets_count)}`,
            },
            {
              key: "created_at",
              header: "Registered",
              render: (r) => formatDateTime(r.created_at),
            },
            {
              key: "actions",
              header: "Controls",
              render: (r) => (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openUserDetail(r.id)}
                  >
                    <Eye size={13} />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${r.is_suspended ? "btn-primary" : "btn-secondary"}`}
                    disabled={busy}
                    onClick={() => toggleSuspension(r)}
                  >
                    {r.is_suspended ? <ShieldCheck size={13} /> : <ShieldBan size={13} />}
                    <span>{r.is_suspended ? "Activate" : "Suspend"}</span>
                  </button>
                </div>
              ),
            },
          ]}
        />
      </section>

      <ModalDialog
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.user ? `User Activity · ${detail.user.name || detail.user.email}` : "User Activity"}
      >
        {detail?.user ? (
          <div className="stack">
            <div className="card card-warm">
              <div className="grid-2" style={{ gap: 8, fontSize: 13 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Email</div>
                  <strong>{detail.user.email}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Status</div>
                  <StatusBadge
                    status={detail.user.is_suspended ? "suspended" : "active"}
                  />
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ margin: "0 0 6px" }}>
                Linked Notification Devices ({detail.devices?.length || 0})
              </h4>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>
                {(detail.devices || [])
                  .map(
                    (d) =>
                      `${d.platform || "android"} (${d.notifications_enabled ? "push on" : "push off"})`
                  )
                  .join(", ") || "No devices linked."}
              </p>
            </div>

            <div>
              <h4 style={{ margin: "0 0 6px" }}>
                Support History ({detail.supportHistory?.length || 0})
              </h4>
              {(detail.supportHistory || []).length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>
                  No support queries or bug reports filed.
                </p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {detail.supportHistory.map((t) => (
                    <li key={t.id}>
                      <strong>{t.subject}</strong> — {t.status}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}

export default UsersPage;
