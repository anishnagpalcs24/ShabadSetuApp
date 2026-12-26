import { useMemo, useState } from "react";
import { Edit3, Eye, Plus, Power, Search, Trash2 } from "lucide-react";
import DataTable from "../../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../../shared/components/ModalDialog.jsx";
import ConfirmDialog from "../../../../shared/components/ConfirmDialog.jsx";
import SideDrawer from "../../../../shared/components/SideDrawer.jsx";
import { formatDateTime } from "../../../../shared/utils/formatters.js";

const FORMAT_LABELS = {
  adaptive_banner: "Adaptive Banner",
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

  const [inspectItem, setInspectItem] = useState(null);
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
      header: "Format",
      sortable: true,
      render: (r) => FORMAT_LABELS[r.ad_format] || r.ad_format,
    },
    {
      key: "implementation_status",
      header: "App Status",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.implementation_status}
          label={
            r.implementation_status === "implemented"
              ? "In Mobile App"
              : r.implementation_status === "planned"
              ? "Planned / Unimplemented"
              : "Deprecated"
          }
        />
      ),
    },
    {
      key: "platform",
      header: "Platform & Mode",
      sortable: true,
      render: (r) => (
        <div className="row" style={{ gap: 6 }}>
          <span style={{ textTransform: "uppercase", fontSize: 11.5, fontWeight: 600 }}>
            {r.platform}
          </span>
          <StatusBadge status={r.environment_mode} />
        </div>
      ),
    },
    {
      key: "android_ad_unit_id",
      header: "Ad Unit ID",
      render: (r) => (
        <div style={{ fontSize: 11.5, fontFamily: "monospace" }}>
          {r.android_ad_unit_id || r.ios_ad_unit_id || "— (Not assigned)"}
        </div>
      ),
    },
    {
      key: "enabled",
      header: "State",
      sortable: true,
      sortValue: (r) => (r.enabled ? 1 : 0),
      render: (r) => (
        <StatusBadge
          status={r.enabled ? "active" : "disabled"}
          label={r.enabled ? "Enabled" : "Disabled"}
        />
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
            onClick={() => onUpdate(r.id, { enabled: !r.enabled })}
            disabled={busy}
            title={r.enabled ? "Disable placement" : "Enable placement"}
          >
            <Power size={13} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setInspectItem(r)}
            title="View details"
          >
            <Eye size={13} />
          </button>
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
              placeholder="Search placements by key, name, screen, or AdMob Unit ID..."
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
            aria-label="Filter by mobile implementation status"
            value={implFilter}
            onChange={(e) => setImplFilter(e.target.value)}
          >
            <option value="all">All App States</option>
            <option value="implemented">In Mobile App</option>
            <option value="planned">Planned / Unimplemented</option>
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

          <div className="field">
            <label htmlFor="pl-desc">Description</label>
            <textarea
              id="pl-desc"
              className="textarea"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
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
              <label htmlFor="pl-ios">iOS Ad Unit ID</label>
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
                <option value="both">Both (Android + iOS)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pl-mode">Environment</label>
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
              <label htmlFor="pl-impl">Mobile Code Status</label>
              <select
                id="pl-impl"
                className="select"
                value={form.implementationStatus}
                onChange={(e) => setForm({ ...form, implementationStatus: e.target.value })}
              >
                <option value="implemented">Implemented in App</option>
                <option value="planned">Planned / Unimplemented</option>
                <option value="deprecated">Deprecated</option>
              </select>
            </div>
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

      <SideDrawer
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title={inspectItem?.name || "Placement Details"}
        subtitle={inspectItem?.placement_key || ""}
      >
        {inspectItem ? (
          <div className="stack" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <StatusBadge status={inspectItem.implementation_status} />
              <StatusBadge
                status={inspectItem.enabled ? "active" : "disabled"}
                label={inspectItem.enabled ? "Enabled" : "Disabled"}
              />
              <StatusBadge status={inspectItem.environment_mode} />
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
              {inspectItem.description || "No description provided."}
            </p>
            <div className="card">
              <div className="stack" style={{ gap: 6, fontSize: 13 }}>
                <div><strong>Screen / Location:</strong> {inspectItem.screen_location}</div>
                <div><strong>Format:</strong> {FORMAT_LABELS[inspectItem.ad_format] || inspectItem.ad_format}</div>
                <div><strong>Platform:</strong> {inspectItem.platform}</div>
                <div><strong>Android Unit ID:</strong> <code>{inspectItem.android_ad_unit_id || "—"}</code></div>
                <div><strong>iOS Unit ID:</strong> <code>{inspectItem.ios_ad_unit_id || "—"}</code></div>
                <div><strong>Created:</strong> {formatDateTime(inspectItem.created_at)}</div>
                <div><strong>Last Modified:</strong> {formatDateTime(inspectItem.updated_at)}</div>
              </div>
            </div>
          </div>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Ad Placement"
        confirmLabel="Delete Placement"
        confirmVariant="danger"
        requirePhrase="DELETE"
        busy={busy}
        message={`Are you sure you want to delete "${deleteTarget?.name || ""}" (${deleteTarget?.placement_key || ""})? Mobile devices will no longer receive remote configuration for this placement key.`}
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
