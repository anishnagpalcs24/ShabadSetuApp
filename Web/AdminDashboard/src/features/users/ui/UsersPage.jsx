import { useState } from "react";
import { Eye, RefreshCw, Search, ShieldBan, ShieldCheck } from "lucide-react";
import useUsers from "../hooks/useUsers.js";
import usersService from "../services/usersService.js";
import { useToast } from "../../../shared/context/toastContextObject.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import SideDrawer from "../../../shared/components/SideDrawer.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

export function UsersPage() {
  const toast = useToast();
  const { search, setSearch, status, setStatus, users, loading, error, reload } =
    useUsers();

  const [detail, setDetail] = useState(null);
  const [confirmSuspendRow, setConfirmSuspendRow] = useState(null);
  const [busy, setBusy] = useState(false);

  const openUserDetail = async (id) => {
    try {
      const res = await usersService.getDetail(id);
      setDetail(res);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleSuspension = async () => {
    if (!confirmSuspendRow) return;
    setBusy(true);
    try {
      const nextState = !confirmSuspendRow.is_suspended;
      await usersService.updateStatus(confirmSuspendRow.id, nextState);
      toast.success(
        nextState
          ? `${confirmSuspendRow.email} suspended.`
          : `${confirmSuspendRow.email} reactivated.`
      );
      if (detail?.user?.id === confirmSuspendRow.id) {
        await openUserDetail(confirmSuspendRow.id);
      }
      setConfirmSuspendRow(null);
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
        title="Users"
        subtitle="Inspect registered mobile user accounts, activity metrics, and moderation status"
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
        <StatCard
          title="Loaded Accounts"
          value={loading ? "—" : formatNumber(users.length)}
        />
        <StatCard
          title="Active Users"
          value={loading ? "—" : formatNumber(users.filter((u) => !u.is_suspended).length)}
        />
        <StatCard
          title="Suspended"
          value={loading ? "—" : formatNumber(users.filter((u) => u.is_suspended).length)}
        />
      </div>

      <section className="card stack">
        <div className="ac-filter-bar">
          <div className="ac-search-wrap">
            <Search size={15} className="ac-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search by user name or email..."
              aria-label="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="ac-segmented" role="group" aria-label="Filter account status">
            {[
              { id: "", label: "All" },
              { id: "active", label: "Active" },
              { id: "suspended", label: "Suspended" },
              { id: "verified", label: "Verified" },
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
                    onClick={() => setConfirmSuspendRow(r)}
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

      <SideDrawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.user ? detail.user.name || detail.user.email : "User Activity"}
        subtitle={detail?.user?.email || ""}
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
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(confirmSuspendRow)}
        title={
          confirmSuspendRow?.is_suspended
            ? "Reactivate Mobile User?"
            : "Suspend Mobile User?"
        }
        message={
          confirmSuspendRow?.is_suspended
            ? `Reactivating ${confirmSuspendRow?.email} restores sign-in access on ShabadSetu Mobile.`
            : `Suspending ${confirmSuspendRow?.email} revokes their active refresh tokens and blocks account sign-in.`
        }
        confirmLabel={confirmSuspendRow?.is_suspended ? "Reactivate" : "Suspend User"}
        confirmVariant={confirmSuspendRow?.is_suspended ? "primary" : "danger"}
        busy={busy}
        onCancel={() => setConfirmSuspendRow(null)}
        onConfirm={toggleSuspension}
      />
    </div>
  );
}

export default UsersPage;
