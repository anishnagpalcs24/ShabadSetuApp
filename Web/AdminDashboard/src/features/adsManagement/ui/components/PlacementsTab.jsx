import { useMemo, useState } from "react";
import { Edit3, Plus, Search, Trash2 } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../../shared/components/ModalDialog.jsx";
import ConfirmDialog from "../../../../shared/components/ConfirmDialog.jsx";

const FORMAT_LABELS = {
  adaptive_banner: "Banner",
  native: "Native",
  interstitial: "Interstitial",
  rewarded: "Rewarded",
  app_open: "App Open",
};

const EMPTY_FORM = {
  placementKey: "",
  name: "",
  screenLocation: "",
  description: "",
  adFormat: "adaptive_banner",
  androidAdUnitId: "",
  iosAdUnitId: "",
  platform: "android",
  environmentMode: "test",
  implementationStatus: "planned",
  enabled: false,
};

export function PlacementsTab({
  placements = [],
  loading,
  busy,
  onCreate,
  onUpdate,
  onDelete,
}) {
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [implFilter, setImplFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return placements.filter((p) => {
      if (formatFilter !== "all" && p.ad_format !== formatFilter) return false;
      if (implFilter !== "all" && p.implementation_status !== implFilter) return false;
      if (!q) return true;
      return (
        String(p.name || "").toLowerCase().includes(q) ||
        String(p.placement_key || "").toLowerCase().includes(q) ||
        String(p.screen_location || "").toLowerCase().includes(q) ||
        String(p.android_ad_unit_id || "").toLowerCase().includes(q)
      );
    });
  }, [placements, search, formatFilter, implFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    setEditingItem(row);
    setForm({
      placementKey: row.placement_key || "",
      name: row.name || "",
      screenLocation: row.screen_location || "",
      description: row.description || "",
      adFormat: row.ad_format || "adaptive_banner",
      androidAdUnitId: row.android_ad_unit_id || "",
      iosAdUnitId: row.ios_ad_unit_id || "",
      platform: row.platform || "android",
      environmentMode: row.environment_mode || "test",
      implementationStatus: row.implementation_status || "planned",
      enabled: Boolean(row.enabled),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingItem) {
      await onUpdate(editingItem.id, {
        name: form.name,
        screenLocation: form.screenLocation,
        description: form.description,
        adFormat: form.adFormat,
        androidAdUnitId: form.androidAdUnitId,
        iosAdUnitId: form.iosAdUnitId,
        platform: form.platform,
        environmentMode: form.environmentMode,
        implementationStatus: form.implementationStatus,
        enabled: form.enabled,
      });
    } else {
      await onCreate(form);
    }
    setModalOpen(false);
  };

  const columns = [
    {
      key: "name",
      header: "Placement",
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            <code>{r.placement_key}</code> · {r.screen_location}
          </div>
        </div>
      ),
    },
    {
      key: "ad_format",
      header: "Format & Status",
      sortable: true,
      render: (r) => (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12.5, fontWeight: 500 }}>
            {FORMAT_LABELS[r.ad_format] || r.ad_format}
          </span>
          <StatusBadge
            status={r.implementation_status}
            label={r.implementation_status === "implemented" ? "Live in App" : "Planned"}
          />
          <StatusBadge status={r.environment_mode} />
        </div>
      ),
    },
    {
      key: "android_ad_unit_id",
      header: "Ad Unit ID",
      render: (r) => (
        <span style={{ fontSize: 12, fontFamily: "monospace", color: "var(--text-secondary)" }}>
          {r.android_ad_unit_id || r.ios_ad_unit_id || "—"}
        </span>
      ),
    },
    {
      key: "enabled",
      header: "Delivery",
      sortable: true,
      sortValue: (r) => (r.enabled ? 1 : 0),
      render: (r) => (
        <button
          type="button"
          className={`btn btn-sm ${r.enabled ? "btn-primary" : "btn-secondary"}`}
          disabled={busy}
          onClick={() => onUpdate(r.id, { enabled: !r.enabled })}
        >
          {r.enabled ? "On" : "Off"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (r) => (
        <div className="row" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => openEditModal(r)}
            title="Edit placement"
          >
            <Edit3 size={13} />
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setDeleteTarget(r)}
            title="Delete placement"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card">
        <div className="ac-filter-bar">
          <div className="ac-search-wrap" style={{ flex: 1, minWidth: 220 }}>
            <Search size={15} className="ac-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search placement name, key, or Ad Unit ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            aria-label="Filter by format"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
          >
            <option value="all">All Formats</option>
            <option value="adaptive_banner">Adaptive Banner</option>
            <option value="native">Native</option>
            <option value="interstitial">Interstitial</option>
            <option value="rewarded">Rewarded</option>
            <option value="app_open">App Open</option>
          </select>

          <select
            className="select"
            aria-label="Filter by app status"
            value={implFilter}
            onChange={(e) => setImplFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="implemented">Live in App</option>
            <option value="planned">Planned</option>
          </select>

          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={15} />
            <span>Add Placement</span>
          </button>
        </div>
      </div>

      <DataTable
        ariaLabel="Ad placements registry"
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyMessage="No ad placements match the current filter."
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? `Edit Placement: ${editingItem.name}` : "Add Ad Placement"}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-placement-form" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving..." : editingItem ? "Save Changes" : "Create Placement"}
            </button>
          </>
        }
      >
        <form id="ad-placement-form" className="stack" onSubmit={handleSubmit}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="pl-key">Placement Key</label>
              <input
                id="pl-key"
                className="input"
                value={form.placementKey}
                disabled={Boolean(editingItem)}
                placeholder="e.g. home_banner"
                onChange={(e) => setForm({ ...form, placementKey: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="pl-name">Placement Name</label>
              <input
                id="pl-name"
                className="input"
                value={form.name}
                placeholder="e.g. Home Screen Banner"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="pl-location">Screen / Location</label>
              <input
                id="pl-location"
                className="input"
                value={form.screenLocation}
                placeholder="e.g. HomeScreen (pinned bottom)"
                onChange={(e) => setForm({ ...form, screenLocation: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="pl-format">Ad Format</label>
              <select
                id="pl-format"
                className="select"
                value={form.adFormat}
                onChange={(e) => setForm({ ...form, adFormat: e.target.value })}
              >
                <option value="adaptive_banner">Adaptive Banner</option>
                <option value="native">Native</option>
                <option value="interstitial">Interstitial</option>
                <option value="rewarded">Rewarded</option>
                <option value="app_open">App Open</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="pl-android">Android Ad Unit ID</label>
              <input
                id="pl-android"
                className="input"
                value={form.androidAdUnitId}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY"
                onChange={(e) => setForm({ ...form, androidAdUnitId: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="pl-ios">iOS Ad Unit ID (Optional)</label>
              <input
                id="pl-ios"
                className="input"
                value={form.iosAdUnitId}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY"
                onChange={(e) => setForm({ ...form, iosAdUnitId: e.target.value })}
              />
            </div>
          </div>

          <div className="grid-3">
            <div className="field">
              <label htmlFor="pl-platform">Platform</label>
              <select
                id="pl-platform"
                className="select"
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
              >
                <option value="android">Android</option>
                <option value="ios">iOS</option>
                <option value="both">Both</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pl-mode">Mode</label>
              <select
                id="pl-mode"
                className="select"
                value={form.environmentMode}
                onChange={(e) => setForm({ ...form, environmentMode: e.target.value })}
              >
                <option value="production">Production</option>
                <option value="test">Test</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pl-impl">App Status</label>
              <select
                id="pl-impl"
                className="select"
                value={form.implementationStatus}
                onChange={(e) => setForm({ ...form, implementationStatus: e.target.value })}
              >
                <option value="implemented">Live in App</option>
                <option value="planned">Planned</option>
                <option value="deprecated">Deprecated</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="pl-desc">Description</label>
            <input
              id="pl-desc"
              className="input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <label className="row" style={{ gap: 8, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={Boolean(form.enabled)}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            />
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>
              Enable this placement in mobile remote ad configuration
            </span>
          </label>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Ad Placement"
        confirmLabel="Delete Placement"
        confirmVariant="danger"
        requirePhrase="DELETE"
        busy={busy}
        message={`Delete "${deleteTarget?.name || ""}" (${deleteTarget?.placement_key || ""})? Mobile apps will stop loading this placement.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

export default PlacementsTab;
