import { useEffect, useState } from "react";
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Play,
  Send,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import useNotifications from "../hooks/useNotifications.js";
import notificationsService from "../services/notificationsService.js";
import authService from "../../authentication/services/authService.js";
import useAuth from "../../authentication/hooks/useAuth.js";
import apiRequest from "../../../shared/services/apiClient.js";
import DataTable from "../../../shared/components/DataTable.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import {
  formatDateOnly,
  formatDateTime,
  formatNumber,
} from "../../../shared/utils/formatters.js";

export function NotificationsPage() {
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

  // Composer state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [notificationType, setNotificationType] = useState("announcement");
  const [targetAudience, setTargetAudience] = useState("all");
  const [targetEmail, setTargetEmail] = useState("");
  const [actionRoute, setActionRoute] = useState("Notifications");
  const [scheduledFor, setScheduledFor] = useState("");
  const [retentionPreset, setRetentionPreset] = useState("7d");
  const [customExpiresAt, setCustomExpiresAt] = useState("");
  const [testToken, setTestToken] = useState(admin?.test_fcm_token || "");

  // Scheduler config state
  const [schedEnabled, setSchedEnabled] = useState(true);
  const [schedHour, setSchedHour] = useState(5);
  const [schedMinute, setSchedMinute] = useState(30);
  const [schedTitle, setSchedTitle] = useState("Today's Hukamnama is here 🙏");
  const [schedBody, setSchedBody] = useState(
    "Begin your day with the blessings of Gurbani. Tap to read today's Hukamnama on ShabadSetu."
  );

  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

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

  const RETENTION_HOURS = {
    "24h": 24,
    "3d": 72,
    "7d": 168,
    "30d": 720,
  };

  const resolveExpiresAt = (isTest = false) => {
    if (retentionPreset === "never") return null;
    if (retentionPreset === "custom") {
      return customExpiresAt ? new Date(customExpiresAt).toISOString() : null;
    }
    const hours = RETENTION_HOURS[retentionPreset] ?? 168;
    const baseMs =
      !isTest && scheduledFor && !Number.isNaN(new Date(scheduledFor).getTime())
        ? new Date(scheduledFor).getTime()
        : Date.now();
    return new Date(baseMs + hours * 60 * 60 * 1000).toISOString();
  };

  const getRetentionLabel = () => {
    switch (retentionPreset) {
      case "24h":
        return "24 hours";
      case "3d":
        return "3 days";
      case "7d":
        return "7 days";
      case "30d":
        return "30 days";
      case "never":
        return "Permanent (never auto-clears)";
      case "custom":
        return customExpiresAt
          ? `Until ${formatDateTime(customExpiresAt)}`
          : "Select custom expiry date & time";
      default:
        return "7 days";
    }
  };

  const validateRetention = (isTest = false) => {
    if (retentionPreset !== "custom") return true;
    if (!customExpiresAt) {
      setNotice({
        type: "error",
        text: "Please select a custom expiry date & time, or choose a preset.",
      });
      return false;
    }
    const expMs = new Date(customExpiresAt).getTime();
    const baseMs =
      !isTest && scheduledFor && !Number.isNaN(new Date(scheduledFor).getTime())
        ? new Date(scheduledFor).getTime()
        : Date.now();
    if (Number.isNaN(expMs) || expMs <= baseMs) {
      setNotice({
        type: "error",
        text: "Custom expiry time must be after the notification send time.",
      });
      return false;
    }
    return true;
  };

  const buildPayload = (isTest = false) => ({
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
    scheduledFor:
      !isTest && scheduledFor ? new Date(scheduledFor).toISOString() : null,
    expiresAt: resolveExpiresAt(isTest),
    isTest,
    testFcmToken: isTest ? testToken.trim() || null : null,
  });

  const handleDispatch = async (isTest = false) => {
    if (isTest && !validateRetention(true)) return;
    setBusy(true);
    setNotice({ type: "", text: "" });
    try {
      if (isTest && testToken.trim()) {
        await authService.updateTestFcmToken(testToken.trim());
      }
      const res = await notificationsService.sendOrSchedule(buildPayload(isTest));
      const notif = res?.notification;
      setConfirmBroadcast(false);
      setNotice({
        type: "success",
        text: isTest
          ? `Test notification logged (${notif?.fcm_success_count || 0} FCM device push sent).`
          : notif?.status === "scheduled"
          ? "Notification scheduled cleanly."
          : `Notification delivered (In-App: ${notif?.in_app_count ?? 0}, FCM Sent: ${notif?.fcm_success_count ?? 0}).`,
      });
      if (!isTest) {
        setTitle("");
        setBody("");
        setImageUrl("");
        setScheduledFor("");
        setRetentionPreset("7d");
        setCustomExpiresAt("");
      }
      reload();
    } catch (err) {
      setConfirmBroadcast(false);
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleComposerSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setNotice({
        type: "error",
        text: "Notification title and message body are required.",
      });
      return;
    }
    if (!validateRetention(false)) {
      return;
    }
    if (scheduledFor || targetAudience !== "all") {
      handleDispatch(false);
    } else {
      setConfirmBroadcast(true);
    }
  };

  const handleCancel = async (id) => {
    setBusy(true);
    try {
      await notificationsService.cancelScheduled(id);
      setNotice({ type: "success", text: "Scheduled notification cancelled." });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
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
      setNotice({
        type: "success",
        text: "Daily Hukamnama scheduler settings saved.",
      });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRunHukamnamaCheck = async () => {
    setBusy(true);
    setNotice({ type: "", text: "" });
    try {
      const res = await notificationsService.triggerHukamnamaCheck(true);
      setNotice({
        type: res?.status === "sent" ? "success" : "info",
        text: `Hukamnama check (${res?.dateStr || "IST"}): ${res?.status}${
          res?.reason ? ` — ${res.reason}` : ""
        }`,
      });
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
          <h1 className="page-title">Notifications & Daily Hukamnama</h1>
          <p className="page-subtitle">
            Manage Android push notifications via Firebase Cloud Messaging, in-app
            notices, and verified automatic Daily Hukamnama alerts.
          </p>
        </div>

        <StatusBadge
          status={firebaseConfigured ? "healthy" : "degraded"}
          label={firebaseConfigured ? "FCM Admin Connected" : "FCM Env Pending"}
        />
      </div>

      {!firebaseConfigured ? (
        <StateNotice
          type="info"
          message="In-app Notifications Center storage is active now. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to Backend environment variables to enable live Android push delivery via FCM."
        />
      ) : null}

      {notice.text ? (
        <StateNotice
          type={notice.type}
          message={notice.text}
          onDismiss={() => setNotice({ type: "", text: "" })}
        />
      ) : null}

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      {/* Daily Hukamnama Automation Section */}
      <section className="card card-warm">
        <div className="card-title-row">
          <div className="row">
            <Sparkles size={18} color="#9E7330" />
            <h2 className="card-title">Automatic Daily Hukamnama Notification (IST)</h2>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handleRunHukamnamaCheck}
          >
            <Play size={14} />
            <span>Check Today&apos;s Hukamnama Now</span>
          </button>
        </div>

        <p
          style={{
            marginTop: 0,
            fontSize: 13,
            color: "var(--text-secondary)",
            lineHeight: 1.5,
          }}
        >
          Verifies Sri Harmandir Sahib&apos;s live Hukamnama against the exact{" "}
          <strong>Asia/Kolkata</strong> date before creating an in-app record and
          pushing via FCM. Yesterday&apos;s Hukamnama stays visible until the next
          day&apos;s Hukamnama notification arrives, and same-day duplicates are
          blocked automatically.
        </p>

        <div className="grid-2">
          <form onSubmit={handleSaveScheduler} className="stack">
            <div className="row">
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={schedEnabled}
                  onChange={(e) => setSchedEnabled(e.target.checked)}
                />
                Enable automatic daily dispatch
              </label>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="sched-hour">Check Start Hour (IST 0-23)</label>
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

            <div>
              <button type="submit" className="btn btn-secondary" disabled={busy}>
                Save Scheduler Configuration
              </button>
            </div>
          </form>

          <div>
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>
              Recent Daily Hukamnama Dispatch Logs
            </h3>
            <DataTable
              caption="Daily Hukamnama verification and dispatch log"
              rows={hukamnamaLogs}
              emptyMessage="No automated checks recorded yet."
              columns={[
                {
                  key: "hukamnama_date",
                  header: "IST Date",
                  render: (r) => formatDateOnly(r.hukamnama_date),
                },
                {
                  key: "source_provider",
                  header: "Source",
                  render: (r) => r.source_provider || "banidb",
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
                    <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {r.dispatched_at
                        ? formatDateTime(r.dispatched_at)
                        : r.last_error || "Waiting"}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Send / Schedule Manual Notification */}
      <div className="grid-2">
        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Compose Notification</h2>
            <Bell size={17} color="#1E4639" />
          </div>

          <form onSubmit={handleComposerSubmit} className="stack">
            <div className="field">
              <label htmlFor="notif-title">Notification Title</label>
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
              <label htmlFor="notif-body">Message Body</label>
              <textarea
                id="notif-body"
                className="textarea"
                rows={3}
                required
                placeholder="Write a clear, respectful message for ShabadSetu users..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="notif-type">Category</label>
                <select
                  id="notif-type"
                  className="select"
                  value={notificationType}
                  onChange={(e) => setNotificationType(e.target.value)}
                >
                  <option value="announcement">Announcement</option>
                  <option value="app_update">App Update</option>
                  <option value="maintenance">Maintenance Notice</option>
                  <option value="gurbani">Gurbani Info</option>
                  <option value="hukamnama">Hukamnama</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="notif-route">Tap Open Destination</label>
                <select
                  id="notif-route"
                  className="select"
                  value={actionRoute}
                  onChange={(e) => setActionRoute(e.target.value)}
                >
                  <option value="Notifications">Notifications Screen</option>
                  <option value="Hukamnama">Daily Hukamnama Screen</option>
                  <option value="Home">Home Screen</option>
                  <option value="Reader">Gurbani Reader</option>
                  <option value="Nitnem">Daily Nitnem</option>
                  <option value="AudioLibrary">Audio Paath</option>
                  <option value="Seva">Seva Screen</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="notif-audience">Target Audience</label>
                <select
                  id="notif-audience"
                  className="select"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                >
                  <option value="all">All Eligible Users</option>
                  <option value="android">Android Devices</option>
                  <option value="hukamnama_subscribers">
                    Hukamnama Subscribers
                  </option>
                  <option value="specific_user">Specific User Email</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="notif-schedule">Schedule For Later (optional)</label>
                <input
                  id="notif-schedule"
                  className="input"
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
            </div>

            {targetAudience === "specific_user" ? (
              <div className="field">
                <label htmlFor="notif-user-email">Target User Email</label>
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

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="notif-retention">Keep Visible For (Auto-Clear)</label>
                <select
                  id="notif-retention"
                  className="select"
                  value={retentionPreset}
                  onChange={(e) => setRetentionPreset(e.target.value)}
                >
                  <option value="24h">24 Hours</option>
                  <option value="3d">3 Days</option>
                  <option value="7d">7 Days (Recommended)</option>
                  <option value="30d">30 Days</option>
                  <option value="never">Keep Permanently (Never Auto-Clear)</option>
                  <option value="custom">Custom Expiry Date &amp; Time</option>
                </select>
              </div>
              {retentionPreset === "custom" ? (
                <div className="field">
                  <label htmlFor="notif-expires-at">Expires At</label>
                  <input
                    id="notif-expires-at"
                    className="input"
                    type="datetime-local"
                    required
                    value={customExpiresAt}
                    onChange={(e) => setCustomExpiresAt(e.target.value)}
                  />
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="notif-image">Optional Image URL</label>
                  <input
                    id="notif-image"
                    className="input"
                    type="url"
                    placeholder="https://..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </div>
              )}
            </div>

            {retentionPreset === "custom" ? (
              <div className="field">
                <label htmlFor="notif-image">Optional Image URL</label>
                <input
                  id="notif-image"
                  className="input"
                  type="url"
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
            ) : null}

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
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {scheduledFor ? <CalendarClock size={15} /> : <Send size={15} />}
                <span>{scheduledFor ? "Schedule Notification" : "Send Now"}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="card-title-row">
            <h2 className="card-title">Live Mobile Preview & Test Device</h2>
          </div>

          <div className="push-preview">
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "var(--text-muted)",
                marginBottom: 8,
                textTransform: "uppercase",
              }}
            >
              Android Notification Tray Preview
            </div>
            <div className="push-preview-card">
              <div
                className="row"
                style={{ justifyContent: "space-between", marginBottom: 4 }}
              >
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--forest)" }}>
                  ShabadSetu · {notificationType.replace("_", " ")}
                </span>
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>now</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "var(--navy)" }}>
                {title || "Notification title appears here"}
              </div>
              <p
                style={{
                  margin: "4px 0 0",
                  fontSize: 13,
                  lineHeight: 1.45,
                  color: "var(--text-secondary)",
                }}
              >
                {body || "Compose a message on the left to preview how it renders on Android."}
              </p>
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Notification attachment preview"
                  style={{
                    marginTop: 8,
                    width: "100%",
                    maxHeight: 140,
                    objectFit: "cover",
                    borderRadius: 8,
                  }}
                />
              ) : null}
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--gold)" }}>
                Tap destination: {actionRoute} · Visibility: {getRetentionLabel()}
              </div>
            </div>
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="admin-test-token">
              Administrator Test Device FCM Token (saved to your admin profile)
            </label>
            <input
              id="admin-test-token"
              className="input"
              placeholder="Paste Android emulator/device FCM registration token..."
              value={testToken}
              onChange={(e) => setTestToken(e.target.value)}
            />
          </div>
        </section>
      </div>

      {/* History */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">Notification History & Delivery Stats</h2>
        </div>

        <DataTable
          caption="Sent and scheduled push/in-app notifications"
          loading={loading}
          rows={items}
          emptyMessage="No notifications have been sent yet."
          columns={[
            {
              key: "title",
              header: "Notification",
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {r.title}{" "}
                    {r.is_test ? (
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
              render: (r) => (
                <span style={{ fontSize: 12, textTransform: "capitalize" }}>
                  {r.type || r.notification_type || "announcement"}
                </span>
              ),
            },
            {
              key: "target_audience",
              header: "Audience",
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "delivery",
              header: "FCM / In-App / Reads",
              numeric: true,
              render: (r) => (
                <span style={{ fontSize: 12 }}>
                  <CheckCircle2
                    size={12}
                    color="#1F6E4A"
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
              render: (r) =>
                formatDateTime(r.sent_at || r.scheduled_for || r.created_at),
            },
            {
              key: "expires_at",
              header: "Visibility / Expires",
              render: (r) => {
                if (!r.expires_at) {
                  return (
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {r.type === "hukamnama"
                        ? "Until next Hukamnama"
                        : "Permanent"}
                    </span>
                  );
                }
                const expired = new Date(r.expires_at).getTime() <= Date.now();
                return (
                  <span
                    style={{
                      fontSize: 12,
                      color: expired ? "var(--text-muted)" : "var(--text-secondary)",
                    }}
                  >
                    {formatDateTime(r.expires_at)}
                    {expired ? " (Expired)" : ""}
                  </span>
                );
              },
            },
            {
              key: "actions",
              header: "Action",
              render: (r) =>
                r.status === "scheduled" ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busy}
                    onClick={() => handleCancel(r.id)}
                  >
                    <XCircle size={13} />
                    <span>Cancel</span>
                  </button>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      </section>

      <ConfirmDialog
        open={confirmBroadcast}
        title="Confirm Notification Broadcast"
        message={`Send "${title}" immediately to all eligible ShabadSetu users (${targetAudience}) and push via FCM?`}
        confirmLabel="Send Broadcast Now"
        busy={busy}
        onCancel={() => setConfirmBroadcast(false)}
        onConfirm={() => handleDispatch(false)}
      />
    </div>
  );
}

export default NotificationsPage;
