import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  Edit3,
  ExternalLink,
  ImagePlus,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import useLiveStreams from "../hooks/useLiveStreams.js";
import liveStreamsService from "../services/liveStreamsService.js";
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

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function notifyStreamResult(toast, baseText, notificationDispatch) {
  if (!notificationDispatch) {
    toast.success(baseText);
    return;
  }
  if (notificationDispatch.dispatched) {
    toast.success(
      `${baseText} Auto-notification sent (${notificationDispatch.totalTargeted ?? 0} targeted, ${notificationDispatch.fcmSuccessCount ?? 0} FCM delivered, ${notificationDispatch.inAppCount ?? 0} in-app).`
    );
  } else if (notificationDispatch.error) {
    toast.warning(
      `${baseText} Notification failed: ${notificationDispatch.error}`
    );
  } else {
    toast.success(baseText);
  }
}

function extractYouTubeId(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    let id = null;
    if (host === "youtu.be") {
      id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    } else if (
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "www.youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else if (parsed.pathname.startsWith("/live/")) {
        id = parsed.pathname.slice("/live/".length).split("/")[0];
      } else if (parsed.pathname.startsWith("/embed/")) {
        id = parsed.pathname.slice("/embed/".length).split("/")[0];
      } else if (parsed.pathname.startsWith("/shorts/")) {
        id = parsed.pathname.slice("/shorts/".length).split("/")[0];
      } else if (parsed.pathname.startsWith("/v/")) {
        id = parsed.pathname.slice("/v/".length).split("/")[0];
      }
    }
    return id && YOUTUBE_ID_PATTERN.test(id) ? id : null;
  } catch {
    return null;
  }
}

const EMPTY_STREAM_FORM = {
  id: null,
  title: "",
  description: "",
  youtubeUrl: "",
  thumbnailUrl: "",
  initialThumbnailUrl: "",
  status: "scheduled",
  scheduledStartAt: "",
  isFeatured: true,
};

export function LiveStreamsPage() {
  const toast = useToast();
  const { streams, loading, error, reload } = useLiveStreams();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_STREAM_FORM);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [previewId, setPreviewId] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [syncingYouTube, setSyncingYouTube] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitLockRef = useRef(false);

  const activeLiveStream = useMemo(
    () => streams.find((s) => s.status === "live") || null,
    [streams]
  );

  // Auto-poll live stream status while any stream is live so YouTube auto-end updates the UI automatically
  useEffect(() => {
    if (!activeLiveStream) return undefined;
    const timer = window.setInterval(() => {
      reload({ silent: true });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [activeLiveStream, reload]);
  const scheduledStreams = useMemo(
    () => streams.filter((s) => s.status === "scheduled"),
    [streams]
  );
  const endedStreams = useMemo(
    () => streams.filter((s) => s.status === "ended"),
    [streams]
  );

  const filteredStreams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return streams.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(s.title || "").toLowerCase().includes(q) ||
        String(s.youtube_url || "").toLowerCase().includes(q)
      );
    });
  }, [streams, searchTerm, statusFilter]);

  const selectedPreviewStream = useMemo(() => {
    if (previewId) {
      const match = streams.find((s) => s.id === previewId);
      if (match) return match;
    }
    return activeLiveStream || scheduledStreams[0] || streams[0] || null;
  }, [streams, previewId, activeLiveStream, scheduledStreams]);

  const draftYouTubeId = extractYouTubeId(form.youtubeUrl);
  const previewYouTubeId = modalOpen
    ? draftYouTubeId || selectedPreviewStream?.youtube_video_id || null
    : selectedPreviewStream?.youtube_video_id || null;
  const previewThumb = modalOpen
    ? form.thumbnailUrl ||
      (draftYouTubeId
        ? `https://img.youtube.com/vi/${draftYouTubeId}/hqdefault.jpg`
        : selectedPreviewStream?.thumbnail_url ||
          (selectedPreviewStream?.youtube_video_id
            ? `https://img.youtube.com/vi/${selectedPreviewStream.youtube_video_id}/hqdefault.jpg`
            : ""))
    : selectedPreviewStream?.thumbnail_url ||
      (selectedPreviewStream?.youtube_video_id
        ? `https://img.youtube.com/vi/${selectedPreviewStream.youtube_video_id}/hqdefault.jpg`
        : "");
  const previewTitle =
    selectedPreviewStream?.title || "No Active Broadcast Selected";
  const previewStatus = selectedPreviewStream?.status || "offline";

  const openAddModal = () => {
    setForm(EMPTY_STREAM_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    const autoYtThumb = row.youtube_video_id
      ? `https://img.youtube.com/vi/${row.youtube_video_id}/hqdefault.jpg`
      : "";
    const hasCustomThumb =
      row.thumbnail_url && row.thumbnail_url !== autoYtThumb;

    const nextThumb = hasCustomThumb ? row.thumbnail_url : "";
    setForm({
      id: row.id,
      title: row.title || "",
      description: row.description || "",
      youtubeUrl: row.youtube_url || "",
      thumbnailUrl: nextThumb,
      initialThumbnailUrl: nextThumb,
      status: row.status || "scheduled",
      scheduledStartAt: toLocalDateTimeInputValue(row.scheduled_start_at),
      isFeatured: row.is_featured !== false,
    });
    setPreviewId(row.id);
    setModalOpen(true);
  };

  const handleThumbnailFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Please upload a JPEG, PNG, or WebP image file.");
      return;
    }
    if (file.size > 1_500_000) {
      toast.error("Thumbnail file size must be 1.5 MB or less.");
      return;
    }

    setUploadingThumb(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read selected file."));
        reader.readAsDataURL(file);
      });

      const uploaded = await liveStreamsService.uploadThumbnail({
        fileName: file.name,
        mimeType: file.type,
        dataBase64: dataUrl,
      });

      setForm((prev) => ({
        ...prev,
        thumbnailUrl: uploaded.thumbnailUrl,
      }));
      toast.success(`Thumbnail "${uploaded.fileName}" verified and attached.`);
    } catch (err) {
      toast.error(err.message || "Thumbnail verification failed.");
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmitStream = async (e) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setBusy(true);
    try {
      const trimmedThumb = form.thumbnailUrl.trim();
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        youtubeUrl: form.youtubeUrl.trim(),
        status: form.status,
        scheduledStartAt: form.scheduledStartAt
          ? new Date(form.scheduledStartAt).toISOString()
          : null,
        isFeatured: form.isFeatured,
      };

      if (!form.id || trimmedThumb !== String(form.initialThumbnailUrl || "").trim()) {
        payload.thumbnailUrl = trimmedThumb;
      }

      if (form.id) {
        const res = await liveStreamsService.update(form.id, payload);
        setPreviewId(res?.stream?.id || form.id);
        notifyStreamResult(
          toast,
          form.status === "live"
            ? `"${payload.title}" is now Live.`
            : "Live stream updated.",
          res?.notificationDispatch
        );
      } else {
        const res = await liveStreamsService.create(payload);
        setPreviewId(res?.stream?.id || null);
        notifyStreamResult(
          toast,
          form.status === "live"
            ? `"${payload.title}" is now Live.`
            : "Live stream scheduled.",
          res?.notificationDispatch
        );
      }
      setModalOpen(false);
      setForm(EMPTY_STREAM_FORM);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const handleQuickStartLive = async (row) => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setBusy(true);
    try {
      const res = await liveStreamsService.update(row.id, { status: "live" });
      setPreviewId(row.id);
      notifyStreamResult(
        toast,
        `"${row.title}" is now Live.`,
        res?.notificationDispatch
      );
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const handleSyncYouTube = async () => {
    if (syncingYouTube) return;
    setSyncingYouTube(true);
    try {
      const res = await liveStreamsService.syncYouTube();
      const endedCount = Number(res?.youtubeSync?.endedCount || 0);
      if (endedCount > 0) {
        toast.success(
          `${endedCount} YouTube broadcast(s) had ended and were automatically closed.`
        );
      } else {
        toast.info("Checked YouTube broadcast status — all active streams are up to date.");
      }
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message || "Failed to sync YouTube status.");
    } finally {
      setSyncingYouTube(false);
    }
  };

  const handleConfirmEndStream = async () => {
    if (!confirmEnd || submitLockRef.current) return;
    submitLockRef.current = true;
    setBusy(true);
    const target = confirmEnd;
    try {
      await liveStreamsService.end(target.id);
      toast.success(`Broadcast "${target.title}" has been ended.`);
      setConfirmEnd(null);
      if (previewId === target.id) {
        setPreviewId(null);
      }
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const handleConfirmDeleteStream = async () => {
    if (!confirmDelete || submitLockRef.current) return;
    submitLockRef.current = true;
    setBusy(true);
    const target = confirmDelete;
    try {
      await liveStreamsService.remove(target.id);
      toast.success(`Stream "${target.title}" removed.`);
      setConfirmDelete(null);
      if (previewId === target.id) {
        setPreviewId(null);
      }
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const previewEndTarget =
    selectedPreviewStream?.status === "live"
      ? selectedPreviewStream
      : activeLiveStream;

  return (
    <div className="stack">
      <PageHero
        title="Live Streams"
        subtitle="Manage YouTube Live streams, schedule upcoming broadcasts, and auto-sync ended YouTube events"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={syncingYouTube}
              onClick={handleSyncYouTube}
            >
              <RefreshCw size={15} />
              <span>{syncingYouTube ? "Checking..." : "Sync YouTube"}</span>
            </button>
            <button type="button" className="btn ac-add-btn" onClick={openAddModal}>
              <Plus size={16} />
              <span>Add Stream</span>
            </button>
          </div>
        }
      />

      {error ? <StateNotice type="error" message={error} onRetry={reload} /> : null}

      <div className="grid-3">
        <StatCard
          title="Live Now"
          value={loading ? "—" : activeLiveStream ? 1 : 0}
          subtitle={activeLiveStream ? activeLiveStream.title : "No stream currently live"}
        />
        <StatCard
          title="Scheduled"
          value={loading ? "—" : scheduledStreams.length}
          subtitle="Upcoming planned streams"
        />
        <StatCard
          title="Ended / Archived"
          value={loading ? "—" : endedStreams.length}
          subtitle={`${streams.length} total streams`}
        />
      </div>

      {/* Focused 16:9 Live Stream Preview */}
      <section className="card" aria-labelledby="stream-preview-title">
        <div className="card-title-row">
          <h2 id="stream-preview-title" className="card-title">
            Stream Preview
          </h2>
          <StatusBadge
            status={
              previewStatus === "live"
                ? "active"
                : previewStatus === "scheduled"
                ? "scheduled"
                : previewStatus === "ended"
                ? "neutral"
                : "draft"
            }
            label={previewStatus}
          />
        </div>

        <div className="grid-2" style={{ alignItems: "center" }}>
          <div className="stream-preview-frame">
            {previewYouTubeId ? (
              <iframe
                title={`YouTube preview: ${previewTitle}`}
                src={`https://www.youtube-nocookie.com/embed/${previewYouTubeId}?rel=0`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : previewThumb ? (
              <img src={previewThumb} alt={previewTitle} />
            ) : (
              <div
                style={{
                  height: "100%",
                  display: "grid",
                  placeItems: "center",
                  color: "#94a3b8",
                  fontSize: 13,
                  padding: 16,
                  textAlign: "center",
                }}
              >
                Click &ldquo;Add Stream&rdquo; to schedule a YouTube Live broadcast or select one below.
              </div>
            )}
          </div>

          <div className="stack">
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)" }}>
                Selected Broadcast
              </div>
              <div style={{ fontWeight: 700, fontSize: 18, color: "var(--navy)", marginTop: 4 }}>
                {previewTitle}
              </div>
              {selectedPreviewStream?.description ? (
                <p style={{ margin: "8px 0 0", fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  {selectedPreviewStream.description}
                </p>
              ) : null}
            </div>

            <div className="row" style={{ gap: 8 }}>
              {selectedPreviewStream?.youtube_url ? (
                <a
                  href={selectedPreviewStream.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink size={13} />
                </a>
              ) : null}
              {previewEndTarget ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busy}
                  onClick={() => setConfirmEnd(previewEndTarget)}
                >
                  <Square size={12} />
                  <span>End Live Stream</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Streams Table */}
      <section className="card stack">
        <div className="ac-filter-bar">
          <div className="ac-search-wrap">
            <Search size={15} className="ac-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search stream title or YouTube link..."
              aria-label="Search live streams"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="ac-segmented" role="group" aria-label="Filter stream status">
            {["all", "live", "scheduled", "ended"].map((key) => (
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
          caption="Live and scheduled YouTube streams"
          loading={loading}
          rows={filteredStreams}
          emptyMessage="No live or scheduled streams match this filter."
          columns={[
            {
              key: "title",
              header: "Stream",
              sortValue: (r) => r.title,
              render: (r) => (
                <div>
                  <button
                    type="button"
                    onClick={() => setPreviewId(r.id)}
                    style={{
                      background: "none",
                      border: 0,
                      padding: 0,
                      fontWeight: 600,
                      color: "var(--navy)",
                      cursor: "pointer",
                      textAlign: "left",
                      fontSize: 13.5,
                    }}
                  >
                    {r.title}
                  </button>
                  {r.youtube_url ? (
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {r.youtube_url}
                    </div>
                  ) : null}
                </div>
              ),
            },
            {
              key: "status",
              header: "Status",
              sortValue: (r) => r.status,
              render: (r) => (
                <StatusBadge
                  status={
                    r.status === "live"
                      ? "active"
                      : r.status === "scheduled"
                      ? "scheduled"
                      : "neutral"
                  }
                  label={r.status}
                />
              ),
            },
            {
              key: "scheduled_start_at",
              header: "Schedule / Started",
              sortValue: (r) => r.started_at || r.scheduled_start_at || "",
              render: (r) => formatDateTime(r.started_at || r.scheduled_start_at),
            },
            {
              key: "actions",
              header: "Actions",
              sortable: false,
              render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEditModal(r)}
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                  {r.status === "scheduled" ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy}
                      onClick={() => handleQuickStartLive(r)}
                    >
                      <Play size={13} />
                      <span>Go Live</span>
                    </button>
                  ) : null}
                  {r.status === "live" ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmEnd(r)}
                    >
                      <Square size={13} />
                      <span>End</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmDelete(r)}
                      style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </section>

      {/* Add / Edit YouTube Live Stream Modal (Live Streams ONLY — no audio/fallback options) */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit Live Stream" : "Add New Live Stream"}
      >
        <p className="ac-modal-sub">
          Configure YouTube Live stream details and schedule (thumbnail is optional — uses the YouTube video thumbnail if omitted)
        </p>

        <form onSubmit={handleSubmitStream} className="stack">
          <div className="field">
            <label htmlFor="ls-title">Stream Title</label>
            <input
              id="ls-title"
              className="input"
              required
              maxLength={255}
              placeholder="e.g., Special Gurmat Samagam Live"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="ls-youtube">YouTube Live URL</label>
            <input
              id="ls-youtube"
              className="input"
              type="url"
              required
              placeholder="https://www.youtube.com/watch?v=..."
              value={form.youtubeUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, youtubeUrl: e.target.value }))
              }
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="ls-status">Status</label>
              <select
                id="ls-status"
                className="select"
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value }))
                }
              >
                <option value="scheduled">Scheduled</option>
                <option value="live">Live Now</option>
                <option value="ended">Ended</option>
              </select>
              {form.status === "live" ? (
                <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 4 }}>
                  Going Live automatically notifies users with stream title, YouTube link, thumbnail, and start time.
                </div>
              ) : null}
            </div>
            <div className="field">
              <label htmlFor="ls-schedule">Scheduled Start</label>
              <input
                id="ls-schedule"
                className="input"
                type="datetime-local"
                value={form.scheduledStartAt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, scheduledStartAt: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="ls-thumb-url">Thumbnail URL (Optional)</label>
              <input
                id="ls-thumb-url"
                className="input"
                placeholder="Optional — uses YouTube thumbnail"
                value={form.thumbnailUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, thumbnailUrl: e.target.value }))
                }
              />
              <span className="field-hint">
                Leave empty to automatically display the YouTube video thumbnail.
              </span>
            </div>
            <div className="field">
              <label htmlFor="ls-thumb-file">Upload Thumbnail (Optional)</label>
              <label
                htmlFor="ls-thumb-file"
                className="btn btn-secondary"
                style={{ width: "100%", cursor: "pointer" }}
              >
                <ImagePlus size={15} />
                <span>{uploadingThumb ? "Validating..." : "JPG / PNG / WebP"}</span>
              </label>
              <input
                id="ls-thumb-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="visually-hidden"
                onChange={handleThumbnailFile}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="ls-desc">Description (Optional)</label>
            <textarea
              id="ls-desc"
              className="textarea"
              rows={2}
              maxLength={2000}
              placeholder="Samagam details..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </div>

          <label className="row" style={{ fontSize: 13.5, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) =>
                setForm((p) => ({ ...p, isFeatured: e.target.checked }))
              }
            />
            <span>Feature stream on ShabadSetu Mobile</span>
          </label>

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || uploadingThumb}
            >
              <CalendarClock size={15} />
              <span>
                {busy ? "Saving..." : form.id ? "Save Changes" : "Save Stream"}
              </span>
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmEnd)}
        title="End Active Live Stream?"
        message={`Ending "${confirmEnd?.title}" will mark the stream as ended and remove it from active broadcasts.`}
        confirmLabel="End Stream"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmEnd(null)}
        onConfirm={handleConfirmEndStream}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Stream Entry?"
        message={`Delete "${confirmDelete?.title}" permanently from the stream schedule?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDeleteStream}
      />
    </div>
  );
}

export default LiveStreamsPage;
