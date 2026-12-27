import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import useNotifications from "../hooks/useNotifications.js";
import notificationsService from "../services/notificationsService.js";
import authService from "../../authentication/services/authService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import apiRequest from "../../../shared/services/apiClient.js";
import { useToast } from "../../../shared/context/toastContextObject.js";
import PageHero from "../../../shared/components/PageHero.jsx";
import StatCard from "../../../shared/components/StatCard.jsx";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ModalDialog from "../../../shared/components/ModalDialog.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateOnly,
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

const RETENTION_HOURS = {
  "24h": 24,
  "3d": 72,
  "7d": 168,
  "30d": 720,
};

export function NotificationsPage() {
  const toast = useToast();
  const { admin } = useAuth();
  const {
    items,
    hukamnamaConfig,
    hukamnamaLogs,
    firebaseConfigured,
    loading,
    error,
    reload,
  } = useNotifications();

  const [activeTab, setActiveTab] = useState("history");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedNotifIds, setSelectedNotifIds] = useState([]);

  // Devices & FCM token management state
  const [devices, setDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [deviceSearch, setDeviceSearch] = useState("");
  const [devicePushState, setDevicePushState] = useState("");
  const [confirmClearDevice, setConfirmClearDevice] = useState(null);
  const [confirmDeleteNotif, setConfirmDeleteNotif] = useState(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Modals
  const [composeOpen, setComposeOpen] = useState(false);
  const [schedModalOpen, setSchedModalOpen] = useState(false);
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);

  // Composer state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [notificationType, setNotificationType] = useState("announcement");
  const [targetAudience, setTargetAudience] = useState("all");
  const [targetEmail, setTargetEmail] = useState("");
  const [actionRoute, setActionRoute] = useState("Notifications");
  const [deliveryMode, setDeliveryMode] = useState("now");
  const [deliveryMethod, setDeliveryMethod] = useState("in_app");
  const [scheduledFor, setScheduledFor] = useState("");
  const [testToken, setTestToken] = useState(admin?.test_fcm_token || "");

  // Scheduler config state
  const [schedEnabled, setSchedEnabled] = useState(true);
  const [schedHour, setSchedHour] = useState(5);
  const [schedMinute, setSchedMinute] = useState(30);
  const [schedTitle, setSchedTitle] = useState("Today's Hukamnama is here 🙏");
  const [schedBody, setSchedBody] = useState(
    "Begin your day with the blessings of Gurbani. Tap to read today's Hukamnama on ShabadSetu."
  );

  const [busy, setBusy] = useState(false);
  const dispatchLockRef = useRef(false);

  const loadDevices = useCallback(async () => {
    setDevicesLoading(true);
    try {
      const res = await notificationsService.listDevices({
        search: deviceSearch,
        pushState: devicePushState,
        limit: 150,
      });
      setDevices(res?.devices || []);
    } catch (err) {
      toast.error(err.message || "Failed to load registered devices.");
    } finally {
      setDevicesLoading(false);
    }
  }, [deviceSearch, devicePushState, toast]);

  useEffect(() => {
    if (activeTab === "devices") {
      loadDevices();
    }
  }, [activeTab, loadDevices]);

  useEffect(() => {
    if (admin?.test_fcm_token && !testToken) {
      setTestToken(admin.test_fcm_token);
    }
  }, [admin, testToken]);

  useEffect(() => {
    if (hukamnamaConfig) {
      setSchedEnabled(hukamnamaConfig.enabled !== false);
      setSchedHour(Number(hukamnamaConfig.checkStartHour ?? 5));
      setSchedMinute(Number(hukamnamaConfig.checkStartMinute ?? 30));
      setSchedTitle(
        hukamnamaConfig.notificationTitle || "Today's Hukamnama is here 🙏"
      );
      setSchedBody(
        hukamnamaConfig.notificationBody ||
          "Begin your day with the blessings of Gurbani. Tap to read today's Hukamnama on ShabadSetu."
      );
    }
  }, [hukamnamaConfig]);

  const stats = useMemo(() => {
    const sent = items.filter((n) => n.status === "sent").length;
    const fcmTotal = items.reduce(
      (acc, n) => acc + Number(n.fcm_success_count || 0),
      0
    );
    return {
      total: items.length,
      sent,
      fcmTotal,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((n) => {
      if (statusFilter !== "all" && n.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(n.title || "").toLowerCase().includes(q) ||
        String(n.body || "").toLowerCase().includes(q) ||
        String(n.type || "").toLowerCase().includes(q)
      );
    });
  }, [items, searchTerm, statusFilter]);

  const resolveDefaultExpiresAt = (isTest = false) => {
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const isScheduled = !isTest && deliveryMode === "schedule" && scheduledFor;
    const baseMs =
      isScheduled && !Number.isNaN(new Date(scheduledFor).getTime())
        ? new Date(scheduledFor).getTime()
        : Date.now();
    return new Date(baseMs + sevenDaysMs).toISOString();
  };

  const buildPayload = (isTest = false) => {
    const isScheduled = !isTest && deliveryMode === "schedule" && scheduledFor;
    return {
      title: title.trim(),
      body: body.trim(),
      imageUrl: imageUrl.trim() || null,
      notificationType,
      targetAudience,
      targetFilter:
        targetAudience === "specific_user" && targetEmail.trim()
          ? { email: targetEmail.trim() }
          : {},
      actionRoute,
      deliveryMethod: isTest && deliveryMethod === "in_app" ? "in_app" : deliveryMethod,
      scheduledFor: isScheduled ? new Date(scheduledFor).toISOString() : null,
      expiresAt: resolveDefaultExpiresAt(isTest),
      isTest,
      testFcmToken: isTest ? testToken.trim() || null : null,
    };
  };

  const handleDispatch = async (isTest = false) => {
    if (dispatchLockRef.current) return;
    dispatchLockRef.current = true;
    setBusy(true);
    try {
      if (isTest && testToken.trim()) {
        await authService.updateTestFcmToken(testToken.trim());
      }
      const res = await notificationsService.sendOrSchedule(buildPayload(isTest));
      const notif = res?.notification;
      const fcm = res?.fcm;
      setConfirmBroadcast(false);
      if (fcm?.failureCount > 0 && fcm?.failureReasons?.length > 0) {
        toast.error(
          `Sent: ${fcm.successCount}, Failed: ${fcm.failureCount} (${fcm.failureReasons[0].code})`
        );
      } else {
        toast.success(
          isTest
            ? `Test notification logged (${notif?.fcm_success_count || 0} FCM device push sent).`
            : notif?.status === "scheduled"
            ? "Notification scheduled cleanly."
            : `Notification delivered (In-App: ${notif?.in_app_count ?? 0}, FCM Sent: ${notif?.fcm_success_count ?? 0}).`
        );
      }
      if (!isTest) {
        setComposeOpen(false);
        setTitle("");
        setBody("");
        setImageUrl("");
        setDeliveryMode("now");
        setDeliveryMethod("in_app");
        setScheduledFor("");
      }
      reload();
    } catch (err) {
      setConfirmBroadcast(false);
      toast.error(err.message);
    } finally {
      dispatchLockRef.current = false;
      setBusy(false);
    }
  };

  const handleComposerSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error("Notification title and message are required.");
      return;
    }
    if (deliveryMode === "schedule" && !scheduledFor) {
      toast.error("Please choose a date and time to schedule this notification.");
      return;
    }
    if (deliveryMode === "schedule" || targetAudience !== "all") {
      handleDispatch(false);
    } else {
      setComposeOpen(false);
      setConfirmBroadcast(true);
    }
  };

  const handleCancel = async (id) => {
    setBusy(true);
    try {
      await notificationsService.cancelScheduled(id);
      toast.success("Scheduled notification cancelled.");
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkCancel = async () => {
    const scheduledSelected = filteredItems
      .filter((i) => selectedNotifIds.includes(i.id) && i.status === "scheduled")
      .map((i) => i.id);

    if (scheduledSelected.length === 0) {
      toast.info("Select one or more scheduled notifications to cancel.");
      return;
    }
    setBusy(true);
    try {
      const res = await notificationsService.cancelBulk(scheduledSelected);
      toast.success(`${res.cancelledCount} scheduled notification(s) cancelled.`);
      setSelectedNotifIds([]);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteNotif) return;
    setBusy(true);
    try {
      await notificationsService.deleteNotification(confirmDeleteNotif.id);
      toast.success("Notification deleted.");
      setSelectedNotifIds((prev) => prev.filter((id) => id !== confirmDeleteNotif.id));
      setConfirmDeleteNotif(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedNotifIds.length === 0) return;
    setBusy(true);
    try {
      const res = await notificationsService.deleteBulk(selectedNotifIds);
      toast.success(`${res.deletedCount} notification(s) deleted.`);
      setSelectedNotifIds([]);
      setConfirmBulkDelete(false);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleClearDeviceToken = async () => {
    if (!confirmClearDevice) return;
    setBusy(true);
    try {
      await notificationsService.clearDeviceToken(confirmClearDevice.device_id);
      toast.success(`Cleared FCM token for ${confirmClearDevice.device_id}.`);
      setConfirmClearDevice(null);
      loadDevices();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveScheduler = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest("/admin/settings/hukamnama_scheduler", {
        method: "PUT",
        body: {
          value: {
            enabled: schedEnabled,
            timezone: "Asia/Kolkata",
            checkStartHour: Number(schedHour),
            checkStartMinute: Number(schedMinute),
            notificationTitle: schedTitle.trim(),
            notificationBody: schedBody.trim(),
          },
        },
      });
      setSchedModalOpen(false);
      toast.success("Daily Hukamnama scheduler settings saved.");
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunHukamnamaCheck = async () => {
    setBusy(true);
    try {
      const res = await notificationsService.triggerHukamnamaCheck(true);
      toast.info(
        `Hukamnama check (${res?.dateStr || "IST"}): ${res?.status}${
          res?.reason ? ` — ${res.reason}` : ""
        }`
      );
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
        title="Notifications, Devices & Hukamnama"
        subtitle="Manage push notifications, inspect registered FCM devices, and automate Daily Hukamnama delivery"
        actions={
          <>
            <button
              type="button"
              className="btn ac-hero-ghost-btn"
              disabled={busy}
              onClick={handleRunHukamnamaCheck}
            >
              <Play size={14} />
              <span>Check Hukamnama</span>
            </button>
            <button
              type="button"
              className="btn ac-hero-ghost-btn"
              onClick={() => setSchedModalOpen(true)}
            >
              <Settings size={14} />
              <span>Scheduler</span>
            </button>
            <button
              type="button"
              className="btn ac-add-btn"
              onClick={() => setComposeOpen(true)}
            >
              <Plus size={15} />
              <span>New Notification</span>
            </button>
          </>
        }
      />

      {!firebaseConfigured ? (
        <StateNotice
          type="info"
          message="In-app Notifications Center storage is active. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to Backend environment variables to enable live Android FCM pushes."
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-3">
        <StatCard
          title="Sent Campaigns"
          value={loading ? "—" : formatNumber(stats.sent)}
          subtitle={`${formatNumber(stats.total)} total logged records`}
        />
        <StatCard
          title="FCM Pushes Delivered"
          value={loading ? "—" : formatNumber(stats.fcmTotal)}
          subtitle="Verified Android FCM dispatches"
        />
        <StatCard
          title="FCM Admin SDK"
          value={firebaseConfigured ? "Connected" : "Pending"}
          subtitle={
            schedEnabled
              ? `Daily Hukamnama: ${String(schedHour).padStart(2, "0")}:${String(
                  schedMinute
                ).padStart(2, "0")} IST`
              : "Daily Hukamnama paused"
          }
        />
      </div>

      {/* Main Card with Search + Segmented Status Filter + View Switch */}
      <section className="card stack">
        <div className="ac-filter-bar">
          {activeTab === "history" ? (
            <div className="ac-search-wrap">
              <Search size={15} className="ac-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                placeholder="Search notification title, body, or category..."
                aria-label="Search notifications"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          ) : activeTab === "devices" ? (
            <div className="ac-search-wrap">
              <Search size={15} className="ac-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                placeholder="Search device ID or linked user email..."
                aria-label="Search registered devices"
                value={deviceSearch}
                onChange={(e) => setDeviceSearch(e.target.value)}
              />
            </div>
          ) : (
            <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
              Daily Sri Harmandir Sahib Hukamnama verification & dispatch audit (IST)
            </div>
          )}

          <div className="row" style={{ gap: 8 }}>
            {activeTab === "history" ? (
              <div className="ac-segmented" role="group" aria-label="Filter notification status">
                {["all", "sent", "scheduled", "cancelled"].map((key) => (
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
            ) : activeTab === "devices" ? (
              <select
                className="select"
                style={{ width: 170 }}
                aria-label="Filter device FCM status"
                value={devicePushState}
                onChange={(e) => setDevicePushState(e.target.value)}
              >
                <option value="">All Devices</option>
                <option value="fcm_ready">FCM Token Ready</option>
                <option value="missing_token">Missing Token</option>
                <option value="disabled">Push Disabled</option>
              </select>
            ) : null}

            <div className="ac-segmented" role="tablist" aria-label="View mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "history"}
                className={`ac-seg-btn ${activeTab === "history" ? "active" : ""}`}
                onClick={() => setActiveTab("history")}
              >
                History
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "devices"}
                className={`ac-seg-btn ${activeTab === "devices" ? "active" : ""}`}
                onClick={() => setActiveTab("devices")}
              >
                Registered Devices
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "hukamnama"}
                className={`ac-seg-btn ${activeTab === "hukamnama" ? "active" : ""}`}
                onClick={() => setActiveTab("hukamnama")}
              >
                Hukamnama Logs
              </button>
            </div>
          </div>
        </div>

        {activeTab === "history" && selectedNotifIds.length > 0 ? (
          <div className="notice notice-info">
            <span>{selectedNotifIds.length} notification(s) selected</span>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={handleBulkCancel}
              >
                <XCircle size={13} />
                <span>Cancel Selected Scheduled</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => setConfirmBulkDelete(true)}
                style={{ color: "var(--danger)", borderColor: "#fecaca" }}
              >
                <Trash2 size={13} />
                <span>Delete Selected</span>
              </button>
            </div>
          </div>
        ) : null}

        {activeTab === "history" ? (
          <DataTable
            caption="Sent and scheduled push/in-app notifications"
            loading={loading}
            selectable
            selectedIds={selectedNotifIds}
            onSelectionChange={setSelectedNotifIds}
            rows={filteredItems}
            emptyMessage="No notifications match this filter."
            columns={[
              {
                key: "title",
                header: "Notification",
                sortValue: (r) => r.title,
                render: (r) => (
                  <div>
                    <div style={{ fontWeight: 600, color: "var(--navy)" }}>
                      {r.title}{" "}
                      {r.is_test || r.target_audience === "admin_test" ? (
                        <span className="badge badge-neutral">Test</span>
                      ) : null}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        maxWidth: 360,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {r.body}
                    </div>
                  </div>
                ),
              },
              {
                key: "type",
                header: "Type",
                sortValue: (r) => r.type,
                render: (r) => {
                  const method = String(
                    r.action_params?.deliveryMethod || "both"
                  ).toLowerCase();
                  const methodLabel =
                    method === "in_app"
                      ? "In-App Only"
                      : method === "push"
                      ? "Push Only"
                      : "In-App + Push";
                  return (
                    <div>
                      <div style={{ fontSize: 12, textTransform: "capitalize" }}>
                        {String(r.type || "announcement").replace(/_/g, " ")}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {methodLabel}
                      </div>
                    </div>
                  );
                },
              },
              {
                key: "target_audience",
                header: "Audience",
                sortValue: (r) => r.target_audience,
              },
              {
                key: "status",
                header: "Status",
                sortValue: (r) => r.status,
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "delivery",
                header: "FCM / In-App / Reads",
                numeric: true,
                sortValue: (r) => Number(r.fcm_success_count || 0),
                render: (r) => (
                  <span style={{ fontSize: 12 }}>
                    <CheckCircle2
                      size={12}
                      color="#15803D"
                      style={{ verticalAlign: "middle", marginRight: 3 }}
                    />
                    {formatNumber(r.fcm_success_count)} /{" "}
                    {formatNumber(r.in_app_count)} /{" "}
                    {formatNumber(r.read_count ?? 0)}
                  </span>
                ),
              },
              {
                key: "created_at",
                header: "Time (IST)",
                sortValue: (r) => r.sent_at || r.scheduled_for || r.created_at,
                render: (r) =>
                  formatDateTime(r.sent_at || r.scheduled_for || r.created_at),
              },
              {
                key: "actions",
                header: "Actions",
                sortable: false,
                render: (r) => (
                  <div className="row" style={{ gap: 6 }}>
                    {r.status === "scheduled" ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        onClick={() => handleCancel(r.id)}
                      >
                        <XCircle size={13} />
                        <span>Cancel</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmDeleteNotif(r)}
                      style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                ),
              },
            ]}
          />
        ) : activeTab === "devices" ? (
          <DataTable
            caption="Registered mobile devices and FCM token health"
            loading={devicesLoading}
            rows={devices}
            emptyMessage="No mobile installations match this filter."
            columns={[
              {
                key: "device_id",
                header: "Device / Installation",
                sortValue: (r) => r.device_id,
                render: (r) => (
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{r.device_id}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {r.user_email || "Anonymous device"} · {r.platform || "android"}{" "}
                      {r.app_version ? `v${r.app_version}` : ""}
                    </div>
                  </div>
                ),
              },
              {
                key: "has_fcm_token",
                header: "FCM Token",
                sortValue: (r) => (r.has_fcm_token ? 1 : 0),
                render: (r) =>
                  r.has_fcm_token ? (
                    <StatusBadge
                      status="active"
                      label={`Active (${r.fcm_token_preview || "masked"})`}
                    />
                  ) : (
                    <StatusBadge status="warning" label="Missing Token" />
                  ),
              },
              {
                key: "notifications_enabled",
                header: "Preferences",
                sortable: false,
                render: (r) => (
                  <div className="row" style={{ gap: 5 }}>
                    <span className="module-pill">
                      Push: {r.notifications_enabled ? "On" : "Off"}
                    </span>
                    <span className="module-pill">
                      Hukamnama: {r.hukamnama_enabled ? "On" : "Off"}
                    </span>
                  </div>
                ),
              },
              {
                key: "last_seen_at",
                header: "Last Seen (IST)",
                sortValue: (r) => r.last_seen_at,
                render: (r) => formatDateTime(r.last_seen_at),
              },
              {
                key: "actions",
                header: "Token Action",
                sortable: false,
                render: (r) =>
                  r.has_fcm_token ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmClearDevice(r)}
                      style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                    >
                      <Trash2 size={12} />
                      <span>Clear Token</span>
                    </button>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        ) : (
          <DataTable
            caption="Daily Hukamnama verification and dispatch log"
            loading={loading}
            rows={hukamnamaLogs}
            emptyMessage="No automated checks recorded yet."
            columns={[
              {
                key: "hukamnama_date",
                header: "IST Date",
                sortValue: (r) => r.hukamnama_date,
                render: (r) => formatDateOnly(r.hukamnama_date),
              },
              {
                key: "source_provider",
                header: "Source",
                render: (r) => r.source_provider || "banidb",
              },
              {
                key: "ang_number",
                header: "Ang",
                numeric: true,
                render: (r) => r.ang_number || "—",
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "attempts",
                header: "Tries",
                numeric: true,
              },
              {
                key: "dispatched_at",
                header: "Dispatched / Note",
                render: (r) => (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.dispatched_at
                      ? formatDateTime(r.dispatched_at)
                      : r.last_error || "Waiting"}
                  </span>
                ),
              },
            ]}
          />
        )}
      </section>

      {/* Compose Notification Modal */}
      <ModalDialog
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New Notification"
      >
        <p className="ac-modal-sub">
          Write a clear update for ShabadSetu users, choose which screen opens on tap, or send a quick test first
        </p>

        <form onSubmit={handleComposerSubmit} className="stack">
          <div className="field">
            <label htmlFor="notif-title">1. Notification Title</label>
            <input
              id="notif-title"
              className="input"
              required
              placeholder="e.g., New Nitnem Audio Paath Added"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="notif-body">2. Message</label>
            <textarea
              id="notif-body"
              className="textarea"
              rows={3}
              required
              placeholder="Write a short, clear message for users..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="notif-type">3. Notification Type</label>
              <select
                id="notif-type"
                className="select"
                value={notificationType}
                onChange={(e) => setNotificationType(e.target.value)}
              >
                <option value="announcement">General Announcement</option>
                <option value="app_update">App Update</option>
                <option value="maintenance">Maintenance</option>
                <option value="gurbani">Gurbani Information</option>
                <option value="hukamnama">Hukamnama</option>
              </select>
              <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                Helps categorize this message for users.
              </span>
            </div>

            <div className="field">
              <label htmlFor="notif-route">4. Open Screen</label>
              <select
                id="notif-route"
                className="select"
                value={actionRoute}
                onChange={(e) => setActionRoute(e.target.value)}
              >
                <option value="Notifications">Notifications</option>
                <option value="Home">Home</option>
                <option value="Hukamnama">Daily Hukamnama</option>
                <option value="Reader">Gurbani Reader</option>
                <option value="Nitnem">Daily Nitnem</option>
                <option value="AudioLibrary">Audio Paath</option>
                <option value="Seva">Seva</option>
              </select>
              <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                Screen that opens when the user taps the alert.
              </span>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="notif-audience">5. Send To</label>
              <select
                id="notif-audience"
                className="select"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
              >
                <option value="all">All Users</option>
                <option value="hukamnama_subscribers">Hukamnama Subscribers</option>
                <option value="specific_user">Specific User (By Email)</option>
              </select>
            </div>

            <div className="field">
              <label>6. Send Now or Schedule</label>
              <div className="ac-segmented" role="group" aria-label="Delivery timing">
                <button
                  type="button"
                  className={`ac-seg-btn ${deliveryMode === "now" ? "active" : ""}`}
                  onClick={() => {
                    setDeliveryMode("now");
                    setScheduledFor("");
                  }}
                >
                  Send Now
                </button>
                <button
                  type="button"
                  className={`ac-seg-btn ${deliveryMode === "schedule" ? "active" : ""}`}
                  onClick={() => setDeliveryMode("schedule")}
                >
                  Schedule
                </button>
              </div>
            </div>
          </div>

          {deliveryMode === "schedule" ? (
            <div className="field">
              <label htmlFor="notif-schedule">Schedule Date & Time</label>
              <input
                id="notif-schedule"
                className="input"
                type="datetime-local"
                required
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
              />
            </div>
          ) : null}

          {targetAudience === "specific_user" ? (
            <div className="field">
              <label htmlFor="notif-user-email">User Email</label>
              <input
                id="notif-user-email"
                className="input"
                type="email"
                required
                placeholder="user@example.com"
                value={targetEmail}
                onChange={(e) => setTargetEmail(e.target.value)}
              />
            </div>
          ) : null}

          <div className="field">
            <label>Delivery Method</label>
            <div className="ac-segmented" role="group" aria-label="Notification delivery method">
              <button
                type="button"
                className={`ac-seg-btn ${deliveryMethod === "in_app" ? "active" : ""}`}
                onClick={() => setDeliveryMethod("in_app")}
              >
                In-App Only
              </button>
              <button
                type="button"
                className={`ac-seg-btn ${deliveryMethod === "push" ? "active" : ""}`}
                onClick={() => setDeliveryMethod("push")}
              >
                Push Notification
              </button>
              <button
                type="button"
                className={`ac-seg-btn ${deliveryMethod === "both" ? "active" : ""}`}
                onClick={() => setDeliveryMethod("both")}
              >
                Both In-App and Push
              </button>
            </div>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {deliveryMethod === "in_app"
                ? "Appears inside ShabadSetu's Notifications screen only (no Android system alert)."
                : deliveryMethod === "push"
                ? "Sends an Android device notification only (does not add to in-app inbox)."
                : "Shows inside ShabadSetu's Notifications screen and sends an Android device alert."}
            </span>
          </div>

          <div className="field">
            <label htmlFor="notif-image">7. Optional Image URL</label>
            <input
              id="notif-image"
              className="input"
              type="url"
              placeholder="https://... (leave blank for text-only notification)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="admin-test-token">8. Test Notification (Optional Device Token)</label>
            <input
              id="admin-test-token"
              className="input"
              placeholder="Paste Android FCM token to test on your own phone first..."
              value={testToken}
              onChange={(e) => setTestToken(e.target.value)}
            />
          </div>

          <div className="row" style={{ justifyContent: "space-between", paddingTop: 4 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || !title.trim() || !body.trim()}
              onClick={() => handleDispatch(true)}
            >
              <Smartphone size={15} />
              <span>Send Test Notification</span>
            </button>

            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setComposeOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {deliveryMode === "schedule" ? (
                  <CalendarClock size={15} />
                ) : (
                  <Send size={15} />
                )}
                <span>{deliveryMode === "schedule" ? "Schedule Notification" : "Send Now"}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Hukamnama Scheduler Modal */}
      <ModalDialog
        open={schedModalOpen}
        onClose={() => setSchedModalOpen(false)}
        title="Daily Hukamnama Automation Settings"
      >
        <p className="ac-modal-sub">
          Automatically verifies Sri Harmandir Sahib&apos;s daily Hukamnama in Asia/Kolkata timezone
        </p>

        <form onSubmit={handleSaveScheduler} className="stack">
          <label className="row" style={{ fontSize: 13.5, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={schedEnabled}
              onChange={(e) => setSchedEnabled(e.target.checked)}
            />
            <span>Enable automatic daily dispatch</span>
          </label>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="sched-hour">Check Start Hour (IST 0–23)</label>
              <input
                id="sched-hour"
                className="input"
                type="number"
                min={0}
                max={23}
                value={schedHour}
                onChange={(e) => setSchedHour(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="sched-min">Check Start Minute</label>
              <input
                id="sched-min"
                className="input"
                type="number"
                min={0}
                max={59}
                value={schedMinute}
                onChange={(e) => setSchedMinute(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="sched-title">Hukamnama Push Title</label>
            <input
              id="sched-title"
              className="input"
              value={schedTitle}
              onChange={(e) => setSchedTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="sched-body">Hukamnama Push Message</label>
            <textarea
              id="sched-body"
              className="textarea"
              rows={2}
              value={schedBody}
              onChange={(e) => setSchedBody(e.target.value)}
            />
          </div>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSchedModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save Settings
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmBroadcast}
        title="Confirm Notification Broadcast"
        message={`Send "${title}" immediately to all eligible ShabadSetu users (${targetAudience}) and push via FCM?`}
        confirmLabel="Send Broadcast Now"
        busy={busy}
        onCancel={() => {
          setConfirmBroadcast(false);
          setComposeOpen(true);
        }}
        onConfirm={() => handleDispatch(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmClearDevice)}
        title="Clear Device FCM Token?"
        message={`Clearing the stored FCM token for device "${confirmClearDevice?.device_id}" stops push notifications until that installation re-registers a fresh token.`}
        confirmLabel="Clear Token"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmClearDevice(null)}
        onConfirm={handleClearDeviceToken}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteNotif)}
        title="Delete Notification?"
        message={`Permanently delete "${confirmDeleteNotif?.title}"? This also removes its in-app notification delivery records.`}
        confirmLabel="Delete Notification"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmDeleteNotif(null)}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        title="Delete Selected Notifications?"
        message={`Permanently delete ${selectedNotifIds.length} selected notification(s) and their in-app delivery records?`}
        confirmLabel="Delete Selected"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={handleBulkDelete}
      />
    </div>
  );
}

export default NotificationsPage;
