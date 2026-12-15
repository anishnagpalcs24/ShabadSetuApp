import { useEffect, useState } from "react";
import { Edit3, Plus, Radio, Trash2 } from "lucide-react";
import useContent from "../hooks/useContent.js";
import contentService from "../services/contentService.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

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
  const { items, liveKirtan, maintenanceBanner, loading, error, reload } =
    useContent();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [kirtanState, setKirtanState] = useState({
    enabled: true,
    title: "Sri Harmandir Sahib",
    streamUrl: "",
  });
  const [maintState, setMaintState] = useState({
    enabled: false,
    title: "",
    message: "",
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  useEffect(() => {
    if (liveKirtan) {
      setKirtanState({
        enabled: liveKirtan.enabled !== false,
        title: liveKirtan.title || "Sri Harmandir Sahib",
        streamUrl: liveKirtan.streamUrl || "",
      });
    }
    if (maintenanceBanner) {
      setMaintState({
        enabled: Boolean(maintenanceBanner.enabled),
        title: maintenanceBanner.title || "",
        message: maintenanceBanner.message || "",
      });
    }
  }, [liveKirtan, maintenanceBanner]);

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
      scheduledFor: row.scheduled_for ? row.scheduled_for.slice(0, 16) : "",
      expiresAt: row.expires_at ? row.expires_at.slice(0, 16) : "",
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
        setNotice({ type: "success", text: "Content item updated." });
      } else {
        await contentService.create(payload);
        setNotice({ type: "success", text: "Content item created." });
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await contentService.remove(id);
      setNotice({ type: "success", text: "Content deleted." });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const saveRuntimeConfig = async (key, val, okMsg) => {
    setBusy(true);
    try {
      await contentService.updateRuntimeConfig(key, val);
      setNotice({ type: "success", text: okMsg });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">App Content & Live Kirtan</h1>
          <p className="page-subtitle">
            Manage mobile announcements, promotional banners, maintenance notices,
            and Live Kirtan configuration. Original Gurbani scriptures remain
            strictly untouched.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={15} />
          <span>New Content Item</span>
        </button>
      </div>

      {notice.text ? (
        <StateNotice
          type={notice.type}
          message={notice.text}
          onDismiss={() => setNotice({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-2">
        <section className="card card-warm">
          <div className="card-title-row">
            <div className="row">
              <Radio size={17} color="#1E4639" />
              <h2 className="card-title">Live Kirtan Configuration</h2>
            </div>
            <StatusBadge status={kirtanState.enabled ? "active" : "disabled"} />
          </div>

          <div className="stack">
            <label className="row" style={{ fontSize: 13.5, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={kirtanState.enabled}
                onChange={(e) =>
                  setKirtanState((s) => ({ ...s, enabled: e.target.checked }))
                }
              />
              Enable Live Kirtan stream card on Mobile
            </label>
            <div className="field">
              <label htmlFor="lk-title">Display Title</label>
              <input
                id="lk-title"
                className="input"
                value={kirtanState.title}
                onChange={(e) =>
                  setKirtanState((s) => ({ ...s, title: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="lk-url">Audio Stream URL</label>
              <input
                id="lk-url"
                className="input"
                value={kirtanState.streamUrl}
                onChange={(e) =>
                  setKirtanState((s) => ({ ...s, streamUrl: e.target.value }))
                }
              />
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() =>
                  saveRuntimeConfig(
                    "live_kirtan",
                    kirtanState,
                    "Live Kirtan settings saved."
                  )
                }
              >
                Save Live Kirtan Config
              </button>
            </div>
          </div>
        </section>

        <section className="card card-warm">
          <div className="card-title-row">
            <h2 className="card-title">Global Maintenance Banner</h2>
            <StatusBadge status={maintState.enabled ? "warning" : "inactive"} />
          </div>

          <div className="stack">
            <label className="row" style={{ fontSize: 13.5, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={maintState.enabled}
                onChange={(e) =>
                  setMaintState((s) => ({ ...s, enabled: e.target.checked }))
                }
              />
              Show maintenance banner inside mobile app
            </label>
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
                placeholder="Online audio or Hukamnama may pause briefly..."
                value={maintState.message}
                onChange={(e) =>
                  setMaintState((s) => ({ ...s, message: e.target.value }))
                }
              />
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() =>
                  saveRuntimeConfig(
                    "maintenance_banner",
                    maintState,
                    "Maintenance banner configuration saved."
                  )
                }
              >
                Save Maintenance Banner
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">
            Announcements, Featured Cards & Home Banners
          </h2>
        </div>

        <DataTable
          caption="App content entries"
          loading={loading}
          rows={items}
          emptyMessage="No promotional banners or announcements created yet."
          columns={[
            {
              key: "title",
              header: "Title & Summary",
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
              render: (r) => (
                <span style={{ textTransform: "capitalize" }}>
                  {r.content_type}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "scheduled_for",
              header: "Schedule / Updated",
              render: (r) => formatDateTime(r.scheduled_for || r.updated_at),
            },
            {
              key: "actions",
              header: "Actions",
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
                    onClick={() => handleDelete(r.id)}
                  >
                    <Trash2 size={13} color="#A63232" />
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
                placeholder="e.g., Listen Now"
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
    </div>
  );
}

export default ContentPage;
