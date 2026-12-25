import { useEffect, useState } from "react";
import { Edit3, Plus, Search, Trash2 } from "lucide-react";
import useContent from "../hooks/useContent.js";
import contentService from "../services/contentService.js";
import { useToast } from "../../../shared/context/toastContextObject.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateTime,
  toLocalDateTimeInputValue,
} from "../../../shared/utils/formatters.js";

const EMPTY_FORM = {
  id: null,
  contentType: "announcement",
  title: "",
  body: "",
  imageUrl: "",
  actionLabel: "",
  actionRoute: "Home",
  status: "draft",
  priority: 0,
  scheduledFor: "",
  expiresAt: "",
};

export function ContentPage() {
  const toast = useToast();
  const { items, maintenanceBanner, loading, error, reload } = useContent();

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [maintState, setMaintState] = useState({
    enabled: false,
    title: "",
    message: "",
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busy, setBusy] = useState(false);

  const filteredItems = items.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      String(item.title || "").toLowerCase().includes(q) ||
      String(item.body || "").toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (maintenanceBanner) {
      setMaintState({
        enabled: Boolean(maintenanceBanner.enabled),
        title: maintenanceBanner.title || "",
        message: maintenanceBanner.message || "",
      });
    }
  }, [maintenanceBanner]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setForm({
      id: row.id,
      contentType: row.content_type || "announcement",
      title: row.title || "",
      body: row.body || "",
      imageUrl: row.image_url || "",
      actionLabel: row.action_label || "",
      actionRoute: row.action_route || "Home",
      status: row.status || "draft",
      priority: Number(row.priority || 0),
      scheduledFor: toLocalDateTimeInputValue(row.scheduled_for),
      expiresAt: toLocalDateTimeInputValue(row.expires_at),
    });
    setModalOpen(true);
  };

  const handleSaveContent = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        contentType: form.contentType,
        title: form.title,
        body: form.body,
        imageUrl: form.imageUrl || null,
        actionLabel: form.actionLabel || null,
        actionRoute: form.actionRoute || null,
        status: form.status,
        priority: Number(form.priority || 0),
        scheduledFor: form.scheduledFor
          ? new Date(form.scheduledFor).toISOString()
          : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      };
      if (form.id) {
        await contentService.update(form.id, payload);
        toast.success("Content item updated.");
      } else {
        await contentService.create(payload);
        toast.success("Content item created.");
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setBusy(true);
    try {
      await contentService.remove(confirmDeleteId);
      toast.success("Content item deleted.");
      setConfirmDeleteId(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveMaintenanceBanner = async () => {
    setBusy(true);
    try {
      await contentService.updateRuntimeConfig("maintenance_banner", maintState);
      toast.success("Maintenance banner configuration saved.");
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
        title="App Content"
        subtitle="Manage mobile announcements, featured cards, and global maintenance notices"
        actions={
          <button type="button" className="btn ac-add-btn" onClick={openCreate}>
            <Plus size={15} />
            <span>New Content</span>
          </button>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-3">
        <StatCard
          title="Published Items"
          value={items.filter((i) => i.status === "published").length}
          subtitle={`${items.length} total content entries`}
        />
        <StatCard
          title="Scheduled Banners"
          value={items.filter((i) => i.status === "scheduled").length}
          subtitle="Queued for mobile display"
        />
        <StatCard
          title="Maintenance Banner"
          value={maintState.enabled ? "Active" : "Off"}
          subtitle={maintState.title || "No banner shown"}
        />
      </div>

      {/* Global Maintenance Banner Card (Live Kirtan Audio removed as requested) */}
      <section className="card card-warm">
        <div className="card-title-row">
          <h2 className="card-title">Global Maintenance Banner</h2>
          <StatusBadge
            status={maintState.enabled ? "warning" : "inactive"}
            label={maintState.enabled ? "Active" : "Off"}
          />
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="maint-title">Banner Heading</label>
            <input
              id="maint-title"
              className="input"
              placeholder="e.g., Scheduled Server Maintenance"
              value={maintState.title}
              onChange={(e) =>
                setMaintState((s) => ({ ...s, title: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label htmlFor="maint-msg">Banner Message</label>
            <input
              id="maint-msg"
              className="input"
              placeholder="Some backend features may pause briefly..."
              value={maintState.message}
              onChange={(e) =>
                setMaintState((s) => ({ ...s, message: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="row" style={{ justifyContent: "space-between", marginTop: 12 }}>
          <label className="row" style={{ fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={maintState.enabled}
              onChange={(e) =>
                setMaintState((s) => ({ ...s, enabled: e.target.checked }))
              }
            />
            <span>Show maintenance banner inside mobile app</span>
          </label>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={saveMaintenanceBanner}
          >
            Save Maintenance Banner
          </button>
        </div>
      </section>

      <section className="card stack">
        <div className="ac-filter-bar">
          <div className="ac-search-wrap">
            <Search size={15} className="ac-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search announcements or banners..."
              aria-label="Search app content"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="ac-segmented" role="group" aria-label="Filter publish state">
            {["all", "published", "draft", "scheduled"].map((key) => (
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
          caption="App content entries"
          loading={loading}
          rows={filteredItems}
          emptyMessage="No promotional banners or announcements match this filter."
          columns={[
            {
              key: "title",
              header: "Title & Summary",
              sortValue: (r) => r.title,
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.body || "—"}
                  </div>
                </div>
              ),
            },
            {
              key: "content_type",
              header: "Type",
              sortValue: (r) => r.content_type,
              render: (r) => (
                <span style={{ textTransform: "capitalize" }}>
                  {r.content_type}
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
              key: "scheduled_for",
              header: "Schedule / Updated",
              sortValue: (r) => r.scheduled_for || r.updated_at,
              render: (r) => formatDateTime(r.scheduled_for || r.updated_at),
            },
            {
              key: "actions",
              header: "Actions",
              sortable: false,
              render: (r) => (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEdit(r)}
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busy}
                    onClick={() => setConfirmDeleteId(r.id)}
                    style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </section>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit App Content" : "Create App Content"}
      >
        <form onSubmit={handleSaveContent} className="stack">
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label htmlFor="c-type">Content Type</label>
              <select
                id="c-type"
                className="select"
                value={form.contentType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, contentType: e.target.value }))
                }
              >
                <option value="announcement">Announcement</option>
                <option value="featured">Featured Content</option>
                <option value="banner">Home Banner</option>
                <option value="maintenance">Maintenance Notice</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-status">Publish State</label>
              <select
                id="c-status"
                className="select"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value }))
                }
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="c-title">Title</label>
            <input
              id="c-title"
              className="input"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="c-body">Body Message</label>
            <textarea
              id="c-body"
              className="textarea"
              rows={3}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            />
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label htmlFor="c-route">Action Screen</label>
              <select
                id="c-route"
                className="select"
                value={form.actionRoute}
                onChange={(e) =>
                  setForm((f) => ({ ...f, actionRoute: e.target.value }))
                }
              >
                <option value="Home">Home</option>
                <option value="Hukamnama">Hukamnama</option>
                <option value="Reader">Gurbani Reader</option>
                <option value="Nitnem">Daily Nitnem</option>
                <option value="AudioLibrary">Audio Paath</option>
                <option value="Seva">Seva</option>
                <option value="Notifications">Notifications</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-action-label">CTA Label (optional)</label>
              <input
                id="c-action-label"
                className="input"
                placeholder="e.g., Read Now"
                value={form.actionLabel}
                onChange={(e) =>
                  setForm((f) => ({ ...f, actionLabel: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label htmlFor="c-sched">Publish At (if scheduled)</label>
              <input
                id="c-sched"
                className="input"
                type="datetime-local"
                value={form.scheduledFor}
                onChange={(e) =>
                  setForm((f) => ({ ...f, scheduledFor: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="c-exp">Expires At (optional)</label>
              <input
                id="c-exp"
                className="input"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, expiresAt: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving..." : "Save Content"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete App Content Item?"
        message="This will permanently delete this announcement or banner from PostgreSQL."
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default ContentPage;
