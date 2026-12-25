import { useMemo, useState } from "react";
import {
  CheckSquare,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import useAuth from "../../authentication/hooks/useAuth.js";
import useAccessControl from "../hooks/useAccessControl.js";
import accessControlService from "../services/accessControlService.js";
import { ASSIGNABLE_MODULES } from "../../../shared/constants/modules.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import { formatDateTime } from "../../../shared/utils/formatters.js";

const INITIAL_CREATE_FORM = {
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
  role: "admin",
  allowedModules: [],
};

export function AccessControlPage() {
  const { admin: currentAdmin } = useAuth();
  const { admins, modules, auditLogs, loading, error, reload } = useAccessControl();

  const assignableCatalog = useMemo(() => {
    const source = modules?.length ? modules : ASSIGNABLE_MODULES;
    return source.filter((m) => !m.superAdminOnly);
  }, [modules]);

  const [activeTab, setActiveTab] = useState("admins");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [auditFilter, setAuditFilter] = useState("");

  // Add New Admin modal state
  const [addOpen, setAddOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [modalError, setModalError] = useState("");

  // Edit Access modal state
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    username: "",
    name: "",
    role: "admin",
    allowedModules: [],
  });

  // Action dialogs
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmRevoke, setConfirmRevoke] = useState(null);
  const [resetInfo, setResetInfo] = useState(null);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const stats = useMemo(() => {
    const total = admins.length;
    const active = admins.filter((a) => a.is_active).length;
    return {
      total,
      active,
      inactive: total - active,
    };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return admins.filter((a) => {
      if (statusFilter === "active" && !a.is_active) return false;
      if (statusFilter === "inactive" && a.is_active) return false;
      if (!q) return true;
      return (
        String(a.username || "").toLowerCase().includes(q) ||
        String(a.name || "").toLowerCase().includes(q) ||
        String(a.email || "").toLowerCase().includes(q)
      );
    });
  }, [admins, searchTerm, statusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditFilter.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        String(log.action || "").toLowerCase().includes(q) ||
        String(log.admin_email || "").toLowerCase().includes(q) ||
        String(log.resource_id || "").toLowerCase().includes(q)
    );
  }, [auditLogs, auditFilter]);

  const moduleLabelMap = useMemo(() => {
    const map = {};
    for (const m of assignableCatalog) {
      map[m.key] = m.label;
    }
    return map;
  }, [assignableCatalog]);

  const toggleCreateModule = (moduleKey) => {
    setCreateForm((prev) => {
      const exists = prev.allowedModules.includes(moduleKey);
      return {
        ...prev,
        allowedModules: exists
          ? prev.allowedModules.filter((k) => k !== moduleKey)
          : [...prev.allowedModules, moduleKey],
      };
    });
  };

  const toggleEditModule = (moduleKey) => {
    setEditForm((prev) => {
      const exists = prev.allowedModules.includes(moduleKey);
      return {
        ...prev,
        allowedModules: exists
          ? prev.allowedModules.filter((k) => k !== moduleKey)
          : [...prev.allowedModules, moduleKey],
      };
    });
  };

  const openAddModal = () => {
    setCreateForm(INITIAL_CREATE_FORM);
    setShowCreatePass(false);
    setModalError("");
    setAddOpen(true);
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setModalError("");

    if (createForm.password !== createForm.confirmPassword) {
      setModalError("Password and Confirm Password do not match.");
      return;
    }

    if (
      createForm.role === "admin" &&
      createForm.allowedModules.length === 0
    ) {
      setModalError("Select at least one module this admin can access.");
      return;
    }

    setBusy(true);
    try {
      await accessControlService.createAdmin({
        username: createForm.username,
        name: createForm.username,
        email: createForm.email,
        password: createForm.password,
        confirmPassword: createForm.confirmPassword,
        role: createForm.role,
        allowedModules:
          createForm.role === "super_admin"
            ? assignableCatalog.map((m) => m.key)
            : createForm.allowedModules,
      });
      setAddOpen(false);
      setCreateForm(INITIAL_CREATE_FORM);
      setNotice({
        type: "success",
        text: "New administrator created with selected module access.",
      });
      reload();
    } catch (err) {
      setModalError(err.message || "Failed to create admin user.");
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = (row) => {
    setModalError("");
    setEditTarget(row);
    setEditForm({
      username: row.username || "",
      name: row.name || "",
      role: row.role || "admin",
      allowedModules: Array.isArray(row.allowedModules)
        ? row.allowedModules.filter((k) => k !== "access_control")
        : [],
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setModalError("");

    if (editForm.role === "admin" && editForm.allowedModules.length === 0) {
      setModalError("Select at least one module this admin can access.");
      return;
    }

    setBusy(true);
    try {
      await accessControlService.updateAdmin(editTarget.id, {
        username: editForm.username,
        name: editForm.name || editForm.username,
        role: editForm.role,
        allowedModules: editForm.allowedModules,
      });
      setEditTarget(null);
      setNotice({
        type: "success",
        text: `Updated module permissions for @${editForm.username || editTarget.email}.`,
      });
      reload();
    } catch (err) {
      setModalError(err.message || "Failed to update access.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async () => {
    if (!confirmToggle) return;
    setBusy(true);
    try {
      await accessControlService.updateAdmin(confirmToggle.id, {
        isActive: !confirmToggle.is_active,
      });
      setNotice({
        type: "success",
        text: `${confirmToggle.email} ${
          !confirmToggle.is_active ? "activated" : "deactivated"
        }.`,
      });
      setConfirmToggle(null);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await accessControlService.deleteAdmin(confirmDelete.id);
      setNotice({
        type: "success",
        text: `Administrator "${confirmDelete.username || confirmDelete.email}" deleted.`,
      });
      setConfirmDelete(null);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeSessions = async () => {
    if (!confirmRevoke) return;
    setBusy(true);
    try {
      await accessControlService.revokeSessions(confirmRevoke.id);
      setNotice({
        type: "success",
        text: `Revoked active sessions & unlocked ${confirmRevoke.email}.`,
      });
      setConfirmRevoke(null);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateResetLink = async (row) => {
    setBusy(true);
    try {
      const res = await accessControlService.initiatePasswordReset(row.id);
      const resetUrl = `${window.location.origin}/reset-password?token=${res.resetToken}`;
      setEditTarget(null);
      setResetInfo({
        email: res.email,
        username: res.username,
        expiresAt: res.expiresAt,
        resetUrl,
      });
      reload();
    } catch (err) {
      setModalError(err.message || "Could not generate reset link.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (val) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice({ type: "info", text: "Reset URL copied to clipboard." });
    } catch {
      setNotice({ type: "info", text: "Copy the URL from the box." });
    }
  };

  return (
    <div className="stack">
      {/* Clean Top Hero Banner */}
      <section className="ac-hero-banner" aria-labelledby="ac-page-title">
        <div>
          <h1 id="ac-page-title">Access Control</h1>
          <p>Manage admin users and their module permissions</p>
        </div>

        <button
          type="button"
          className="btn ac-add-btn"
          onClick={openAddModal}
        >
          <Plus size={16} />
          <span>Add Admin</span>
        </button>
      </section>

      {notice.text ? (
        <StateNotice
          type={notice.type}
          message={notice.text}
          onDismiss={() => setNotice({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      {/* 3 KPI Summary Cards */}
      <div className="grid-3">
        <div className="ac-kpi-card">
          <div className="ac-kpi-label">Total Admins</div>
          <div className="ac-kpi-value">{loading ? "—" : stats.total}</div>
        </div>
        <div className="ac-kpi-card">
          <div className="ac-kpi-label">Active Admins</div>
          <div className="ac-kpi-value">{loading ? "—" : stats.active}</div>
        </div>
        <div className="ac-kpi-card">
          <div className="ac-kpi-label">Inactive Admins</div>
          <div className="ac-kpi-value">{loading ? "—" : stats.inactive}</div>
        </div>
      </div>

      {/* Main Card with Search + Segmented Filter */}
      <section className="card stack">
        <div className="ac-filter-bar">
          {activeTab === "admins" ? (
            <div className="ac-search-wrap">
              <Search size={15} className="ac-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                placeholder="Search by username or email..."
                aria-label="Search by username or email"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          ) : (
            <div className="ac-search-wrap">
              <Search size={15} className="ac-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                placeholder="Filter audit logs by action or actor email..."
                aria-label="Filter security audit logs"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
              />
            </div>
          )}

          <div className="row" style={{ gap: 8 }}>
            {activeTab === "audit" ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  accessControlService.downloadAuditCsv({ action: auditFilter })
                }
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
            ) : null}
            {activeTab === "admins" ? (
              <div className="ac-segmented" role="group" aria-label="Filter status">
                {["all", "active", "inactive"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`ac-seg-btn ${statusFilter === key ? "active" : ""}`}
                    onClick={() => setStatusFilter(key)}
                  >
                    {key === "all"
                      ? "All"
                      : key === "active"
                      ? "Active"
                      : "Inactive"}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="ac-segmented" role="tablist" aria-label="View mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "admins"}
                className={`ac-seg-btn ${activeTab === "admins" ? "active" : ""}`}
                onClick={() => setActiveTab("admins")}
              >
                Admin Users
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "audit"}
                className={`ac-seg-btn ${activeTab === "audit" ? "active" : ""}`}
                onClick={() => setActiveTab("audit")}
              >
                Audit Logs
              </button>
            </div>
          </div>
        </div>

        {activeTab === "admins" ? (
          <DataTable
            caption="Admin users and module permissions"
            loading={loading}
            rows={filteredAdmins}
            emptyMessage="No administrator accounts match this filter."
            columns={[
              {
                key: "username",
                header: "Admin User",
                render: (r) => {
                  const displayName = r.username || r.name || r.email;
                  const initial = String(displayName || "A").charAt(0).toUpperCase();
                  const isSelf = r.id === currentAdmin?.id;
                  return (
                    <div className="ac-user-cell">
                      <div className="ac-avatar" aria-hidden="true">
                        {initial}
                      </div>
                      <div>
                        <div className="row" style={{ gap: 6 }}>
                          <strong style={{ color: "var(--navy)" }}>
                            {displayName}
                          </strong>
                          {isSelf ? <span className="ac-you-chip">You</span> : null}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          {r.email}
                        </div>
                      </div>
                    </div>
                  );
                },
              },
              {
                key: "allowedModules",
                header: "Module Access",
                render: (r) => {
                  if (r.role === "super_admin") {
                    return (
                      <span className="module-pill module-pill-primary">
                        All Modules
                      </span>
                    );
                  }
                  const list = Array.isArray(r.allowedModules)
                    ? r.allowedModules
                    : [];
                  if (list.length === 0) {
                    return <span className="badge badge-warning">No Modules</span>;
                  }
                  return (
                    <div className="row" style={{ gap: 6 }}>
                      {list.map((k) => (
                        <span key={k} className="module-pill">
                          {moduleLabelMap[k] || k}
                        </span>
                      ))}
                    </div>
                  );
                },
              },
              {
                key: "created_at",
                header: "Created",
                render: (r) => (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {formatDateTime(r.created_at)}
                  </span>
                ),
              },
              {
                key: "last_login_at",
                header: "Last Login",
                render: (r) => (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.last_login_at ? formatDateTime(r.last_login_at) : "—"}
                  </span>
                ),
              },
              {
                key: "is_active",
                header: "Status",
                render: (r) => {
                  const locked =
                    r.locked_until && new Date(r.locked_until) > new Date();
                  if (!r.is_active) {
                    return <StatusBadge status="inactive" label="Inactive" />;
                  }
                  if (locked) {
                    return <StatusBadge status="pending" label="Locked" />;
                  }
                  return <StatusBadge status="active" label="Active" />;
                },
              },
              {
                key: "actions",
                header: "Actions",
                render: (r) => {
                  const isSelf = r.id === currentAdmin?.id;
                  return (
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isSelf}
                        onClick={() => openEditModal(r)}
                      >
                        <Edit3 size={12} />
                        <span>Edit Access</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isSelf}
                        onClick={() => setConfirmToggle(r)}
                      >
                        {r.is_active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isSelf}
                        onClick={() => setConfirmDelete(r)}
                        style={
                          isSelf
                            ? undefined
                            : { color: "var(--danger)", borderColor: "#fecaca" }
                        }
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  );
                },
              },
            ]}
          />
        ) : (
          <DataTable
            caption="Security and access audit trail"
            loading={loading}
            rows={filteredAuditLogs}
            emptyMessage="No matching audit events recorded."
            columns={[
              {
                key: "created_at",
                header: "Time (IST)",
                render: (r) => formatDateTime(r.created_at),
              },
              {
                key: "admin_email",
                header: "Actor",
                render: (r) => r.admin_email || "System",
              },
              {
                key: "action",
                header: "Event",
                render: (r) => (
                  <code style={{ fontSize: 12, color: "var(--navy)" }}>
                    {r.action}
                  </code>
                ),
              },
              {
                key: "resource",
                header: "Target",
                render: (r) =>
                  r.resource_type
                    ? `${r.resource_type}: ${r.resource_id || "—"}`
                    : "—",
              },
              {
                key: "ip_address",
                header: "IP",
                render: (r) => r.ip_address || "—",
              },
            ]}
          />
        )}
      </section>

      {/* Add New Admin Modal (Matches Reference Screenshot Layout) */}
      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Admin"
      >
        <p className="ac-modal-sub">
          Create a new admin user with specific module access permissions
        </p>

        {modalError ? (
          <div style={{ marginBottom: 12 }}>
            <StateNotice
              type="error"
              message={modalError}
              onDismiss={() => setModalError("")}
            />
          </div>
        ) : null}

        <form onSubmit={handleCreateAdmin} className="stack">
          <div className="field">
            <label htmlFor="add-username">Username</label>
            <input
              id="add-username"
              className="input"
              required
              minLength={3}
              maxLength={40}
              pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,39}"
              placeholder="Enter username"
              value={createForm.username}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, username: e.target.value }))
              }
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>

          <div className="field">
            <label htmlFor="add-email">Email</label>
            <input
              id="add-email"
              className="input"
              type="email"
              required
              placeholder="Enter email address"
              value={createForm.email}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, email: e.target.value }))
              }
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="add-password">Password</label>
            <div className="password-input-wrap">
              <input
                id="add-password"
                className="input"
                type={showCreatePass ? "text" : "password"}
                required
                minLength={10}
                placeholder="Enter password (10+ chars, letters & numbers)"
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, password: e.target.value }))
                }
                autoComplete="new-password"
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-pressed={showCreatePass}
                aria-label={showCreatePass ? "Hide password" : "Show password"}
                onClick={() => setShowCreatePass((v) => !v)}
              >
                {showCreatePass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-confirm-password">Confirm Password</label>
            <input
              id="add-confirm-password"
              className="input"
              type={showCreatePass ? "text" : "password"}
              required
              minLength={10}
              placeholder="Confirm password"
              value={createForm.confirmPassword}
              onChange={(e) =>
                setCreateForm((p) => ({
                  ...p,
                  confirmPassword: e.target.value,
                }))
              }
              autoComplete="new-password"
            />
          </div>

          <div className="field">
            <div
              className="row"
              style={{ justifyContent: "space-between", marginBottom: 2 }}
            >
              <label style={{ margin: 0 }}>Module Access</label>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setCreateForm((p) => ({
                      ...p,
                      role: "admin",
                      allowedModules: assignableCatalog.map((m) => m.key),
                    }))
                  }
                >
                  <CheckSquare size={12} />
                  <span>Select All</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setCreateForm((p) => ({
                      ...p,
                      role: "admin",
                      allowedModules: [],
                    }))
                  }
                >
                  Clear
                </button>
              </div>
            </div>
            <span className="field-hint">
              Select which modules this admin can access
            </span>

            <div className="ac-module-stack">
              {assignableCatalog.map((mod) => {
                const checked = createForm.allowedModules.includes(mod.key);
                return (
                  <label
                    key={mod.key}
                    htmlFor={`add-mod-${mod.key}`}
                    className={`module-check-card ${checked ? "checked" : ""}`}
                  >
                    <input
                      id={`add-mod-${mod.key}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCreateModule(mod.key)}
                    />
                    <div>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: "var(--navy)",
                        }}
                      >
                        {mod.label}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          marginTop: 2,
                        }}
                      >
                        {mod.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", paddingTop: 4 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Creating..." : "Create Admin"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Access Modal */}
      <ModalDialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Access — ${editTarget?.username || editTarget?.email || ""}`}
      >
        {editTarget ? (
          <form onSubmit={handleSaveEdit} className="stack">
            {modalError ? (
              <StateNotice
                type="error"
                message={modalError}
                onDismiss={() => setModalError("")}
              />
            ) : null}

            <div className="grid-2">
              <div className="field">
                <label htmlFor="edit-username">Username</label>
                <input
                  id="edit-username"
                  className="input"
                  required
                  minLength={3}
                  maxLength={40}
                  value={editForm.username}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, username: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="edit-role">Account Role</label>
                <select
                  id="edit-role"
                  className="select"
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, role: e.target.value }))
                  }
                >
                  <option value="admin">Admin (Selected Modules)</option>
                  <option value="super_admin">Super Admin (All Modules)</option>
                </select>
              </div>
            </div>

            {editForm.role === "admin" ? (
              <div className="field">
                <div
                  className="row"
                  style={{ justifyContent: "space-between", marginBottom: 2 }}
                >
                  <label style={{ margin: 0 }}>
                    Module Access ({editForm.allowedModules.length} selected)
                  </label>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setEditForm((p) => ({
                          ...p,
                          allowedModules: assignableCatalog.map((m) => m.key),
                        }))
                      }
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setEditForm((p) => ({ ...p, allowedModules: [] }))
                      }
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="ac-module-stack">
                  {assignableCatalog.map((mod) => {
                    const checked = editForm.allowedModules.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        htmlFor={`edit-mod-${mod.key}`}
                        className={`module-check-card ${checked ? "checked" : ""}`}
                      >
                        <input
                          id={`edit-mod-${mod.key}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEditModule(mod.key)}
                        />
                        <div>
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: 600,
                              color: "var(--navy)",
                            }}
                          >
                            {mod.label}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            {mod.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="notice notice-info">
                <span>
                  Super Admin has access to all modules including Access Control
                  and Audit Logs.
                </span>
              </div>
            )}

            {/* Security actions cleanly placed inside Edit Access */}
            <div
              className="row"
              style={{
                justifyContent: "space-between",
                paddingTop: 8,
                borderTop: "1px solid var(--border)",
              }}
            >
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => handleGenerateResetLink(editTarget)}
                >
                  <KeyRound size={13} />
                  <span>Password Reset Link</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setConfirmRevoke(editTarget);
                    setEditTarget(null);
                  }}
                >
                  <LogOut size={13} />
                  <span>Revoke Sessions</span>
                </button>
              </div>

              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save Access"}
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </ModalDialog>

      {/* One-time Reset Link Dialog */}
      <ModalDialog
        open={Boolean(resetInfo)}
        onClose={() => setResetInfo(null)}
        title="One-Time Password Reset Link"
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setResetInfo(null)}
          >
            Done
          </button>
        }
      >
        {resetInfo ? (
          <div className="stack">
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
              Share this one-time link securely with{" "}
              <strong>{resetInfo.email}</strong>. It expires at{" "}
              <strong>{formatDateTime(resetInfo.expiresAt)}</strong>.
            </p>
            <div className="row">
              <input
                className="input"
                readOnly
                value={resetInfo.resetUrl}
                aria-label="Password reset URL"
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => copyText(resetInfo.resetUrl)}
              >
                <Copy size={14} />
                <span>Copy</span>
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={
          confirmToggle?.is_active
            ? "Deactivate Administrator?"
            : "Activate Administrator?"
        }
        message={
          confirmToggle?.is_active
            ? `Deactivating ${confirmToggle?.email} revokes all active sessions and prevents sign-in.`
            : `Activating ${confirmToggle?.email} restores access with their assigned modules.`
        }
        confirmLabel={confirmToggle?.is_active ? "Deactivate" : "Activate"}
        confirmVariant={confirmToggle?.is_active ? "danger" : "primary"}
        busy={busy}
        onCancel={() => setConfirmToggle(null)}
        onConfirm={handleToggleActive}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Administrator Account?"
        message={`Permanently remove "${confirmDelete?.username || confirmDelete?.email}"? This ends all sessions and removes their admin login immediately.`}
        confirmLabel="Delete Admin"
        confirmVariant="danger"
        requirePhrase="DELETE"
        busy={busy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteAdmin}
      />

      <ConfirmDialog
        open={Boolean(confirmRevoke)}
        title="Revoke Active Sessions?"
        message={`Sign out ${confirmRevoke?.email} from all active sessions and clear any login lockouts?`}
        confirmLabel="Revoke Sessions"
        confirmVariant="primary"
        busy={busy}
        onCancel={() => setConfirmRevoke(null)}
        onConfirm={handleRevokeSessions}
      />
    </div>
  );
}

export default AccessControlPage;
