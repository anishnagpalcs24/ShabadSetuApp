import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Radio,
  RefreshCw,
  Square,
  SwitchCamera,
} from "lucide-react";
import liveStreamsService from "../services/liveStreamsService.js";
import WhipPublisher from "../utils/whipPublisher.js";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";

export function DirectBroadcastStudio({ stream, toast, onStreamChanged }) {
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const publisherRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState("user");
  const [videoDevices, setVideoDevices] = useState([]);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [selectedAudioId, setSelectedAudioId] = useState("");

  const [publishingState, setPublishingState] = useState("idle"); // idle | requesting | starting | live | reconnecting | failed
  const [serverStatus, setServerStatus] = useState(stream?.status || "scheduled");
  const [errorMsg, setErrorMsg] = useState("");
  const [backgroundNotice, setBackgroundNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 });
  const fullscreenActive = isNativeFullscreen || cssFullscreen;

  const syncVideoDimensions = useCallback((el) => {
    const w = Number(el?.videoWidth || 0);
    const h = Number(el?.videoHeight || 0);
    if (w > 0 && h > 0) {
      setVideoSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (fullscreenActive) {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.().catch(() => {});
      }
      setIsNativeFullscreen(false);
      setCssFullscreen(false);
      return;
    }

    // Prefer native Fullscreen API when supported (desktop & Android Chrome);
    // fall back to top-layer CSS fullscreen on iOS Safari where requestFullscreen is unavailable.
    const stageEl = stageRef.current;
    if (typeof stageEl?.requestFullscreen === "function" && document.fullscreenEnabled !== false) {
      try {
        await stageEl.requestFullscreen();
        setIsNativeFullscreen(true);
        setCssFullscreen(false);
        return;
      } catch {
        // Fall through to top-layer CSS fullscreen
      }
    }
    setCssFullscreen(true);
  }, [fullscreenActive]);

  // Sync state when user exits native fullscreen via Esc or browser gesture
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(active);
      if (active) setCssFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Elevate parent top-layer <dialog> itself for CSS fullscreen (never trapped behind modal!)
  // and keep viewport height synced across iOS address bar changes & orientation rotations.
  useEffect(() => {
    const dialogEl = stageRef.current?.closest("dialog.admin-dialog");
    if (!cssFullscreen) {
      if (dialogEl) {
        delete dialogEl.dataset.studioFullscreen;
        dialogEl.style.removeProperty("--studio-fs-h");
      }
      return undefined;
    }

    if (dialogEl) {
      dialogEl.dataset.studioFullscreen = "true";
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const updateViewportHeight = () => {
      const h = window.visualViewport?.height || window.innerHeight;
      if (dialogEl && h > 0) {
        dialogEl.style.setProperty("--studio-fs-h", `${Math.round(h)}px`);
      }
      syncVideoDimensions(videoRef.current);
    };
    updateViewportHeight();

    window.addEventListener("resize", updateViewportHeight);
    window.addEventListener("orientationchange", updateViewportHeight);
    window.visualViewport?.addEventListener("resize", updateViewportHeight);

    const onKeyDown = (e) => {
      if (e.key === "Escape") setCssFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("resize", updateViewportHeight);
      window.removeEventListener("orientationchange", updateViewportHeight);
      window.visualViewport?.removeEventListener("resize", updateViewportHeight);
      window.removeEventListener("keydown", onKeyDown);
      if (dialogEl) {
        delete dialogEl.dataset.studioFullscreen;
        dialogEl.style.removeProperty("--studio-fs-h");
      }
    };
  }, [cssFullscreen, syncVideoDimensions]);

  const refreshDevices = useCallback(async () => {
    if (!navigator?.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const vids = devices.filter((d) => d.kind === "videoinput");
      const auds = devices.filter((d) => d.kind === "audioinput");
      setVideoDevices(vids);
      setAudioDevices(auds);
    } catch {
      // Ignore enumerate failures on restricted browsers
    }
  }, []);

  const stopTracks = useCallback(() => {
    const ms = mediaStreamRef.current;
    mediaStreamRef.current = null;
    if (ms) {
      ms.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop errors
        }
      });
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoSize({ width: 0, height: 0 });
    setCameraActive(false);
  }, []);

  const stopBroadcast = useCallback(
    async ({ notify = true, endServer = true } = {}) => {
      if (publisherRef.current) {
        const pub = publisherRef.current;
        publisherRef.current = null;
        await pub.stop();
      }
      if (endServer && stream?.id) {
        try {
          await liveStreamsService.stopSession(stream.id);
          setServerStatus("ended");
        } catch {
          // Non-fatal if session already stopped
        }
      }
      setPublishingState("idle");
      if (notify) {
        toast?.success?.("Broadcast stopped cleanly.");
      }
      onStreamChanged?.();
    },
    [stream?.id, toast, onStreamChanged]
  );

  // Full cleanup on unmount so camera/microphone are NEVER left running
  useEffect(() => {
    return () => {
      if (publisherRef.current) {
        publisherRef.current.stop();
        publisherRef.current = null;
      }
      stopTracks();
    };
  }, [stopTracks]);

  // Keep broadcaster's phone screen awake while live (prevents iOS/Android from freezing camera)
  useEffect(() => {
    if (!["starting", "live", "reconnecting"].includes(publishingState)) {
      return undefined;
    }
    let sentinel = null;
    let released = false;
    const requestWakeLock = async () => {
      try {
        if ("wakeLock" in navigator && !released) {
          sentinel = await navigator.wakeLock.request("screen");
        }
      } catch {
        // WakeLock optional / unsupported on older browsers
      }
    };
    requestWakeLock();
    const onVisibility = () => {
      if (document.hidden) {
        setBackgroundNotice(true);
      } else {
        requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisibility);
      sentinel?.release?.().catch(() => {});
    };
  }, [publishingState]);

  // Poll backend status while starting/live/reconnecting so UI reflects confirmed MediaMTX state
  useEffect(() => {
    if (!stream?.id) return undefined;
    if (!["starting", "live", "reconnecting"].includes(publishingState) && serverStatus !== "live" && serverStatus !== "starting") {
      return undefined;
    }
    const timer = window.setInterval(async () => {
      try {
        const res = await liveStreamsService.getStatus(stream.id);
        const st = res?.stream?.status;
        if (st) {
          setServerStatus(st);
          if (st === "live") {
            setPublishingState("live");
          } else if (st === "reconnecting") {
            setPublishingState("reconnecting");
          }
        }
      } catch {
        // Silent poll guard
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [stream?.id, publishingState, serverStatus]);

  const startCamera = useCallback(
    async ({ overrideVideoId, overrideAudioId, overrideFacingMode } = {}) => {
      setErrorMsg("");
      if (!navigator?.mediaDevices?.getUserMedia) {
        setErrorMsg(
          "Camera and microphone access requires HTTPS and a modern browser (Chrome, Safari, Edge, or Firefox)."
        );
        return null;
      }

      setPublishingState((prev) => (prev === "idle" ? "requesting" : prev));
      try {
        stopTracks();

        const targetFacing = overrideFacingMode || facingMode;
        const targetVideoId = overrideVideoId !== undefined ? overrideVideoId : selectedVideoId;
        const targetAudioId = overrideAudioId !== undefined ? overrideAudioId : selectedAudioId;

        const videoConstraint = targetVideoId
          ? { deviceId: { exact: targetVideoId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: targetFacing, width: { ideal: 1280 }, height: { ideal: 720 } };

        const audioConstraint = targetAudioId
          ? { deviceId: { exact: targetAudioId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true };

        const media = await navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
          audio: audioConstraint,
        });

        mediaStreamRef.current = media;
        media.getAudioTracks().forEach((t) => {
          t.enabled = micEnabled;
        });
        media.getVideoTracks().forEach((t) => {
          t.enabled = videoEnabled;
        });

        if (videoRef.current) {
          videoRef.current.srcObject = media;
        }
        setCameraActive(true);
        setPublishingState((prev) => (prev === "requesting" ? "idle" : prev));
        await refreshDevices();
        return media;
      } catch (err) {
        setPublishingState("idle");
        const msg =
          err?.name === "NotAllowedError"
            ? "Camera or microphone permission was denied. Allow access in browser settings and try again."
            : err?.name === "NotFoundError"
            ? "No camera or microphone was detected on this device."
            : err?.message || "Could not start camera preview.";
        setErrorMsg(msg);
        return null;
      }
    },
    [facingMode, selectedVideoId, selectedAudioId, micEnabled, videoEnabled, stopTracks, refreshDevices]
  );

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    mediaStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleVideo = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    mediaStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const switchCameraFacing = async () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    setSelectedVideoId("");
    const newMedia = await startCamera({ overrideVideoId: "", overrideFacingMode: nextFacing });
    if (newMedia && publisherRef.current?.pc) {
      const newVideoTrack = newMedia.getVideoTracks()[0];
      const sender = publisherRef.current.pc
        .getSenders()
        .find((s) => s.track?.kind === "video");
      if (sender && newVideoTrack) {
        await sender.replaceTrack(newVideoTrack);
      }
    }
  };

  const handleGoLive = async () => {
    if (!stream?.id || busy) return;
    setErrorMsg("");
    setBusy(true);
    try {
      let media = mediaStreamRef.current;
      if (!media) {
        media = await startCamera();
        if (!media) return;
      }

      setPublishingState("starting");
      const sessionData = await liveStreamsService.createSession(stream.id, "webrtc");
      const cfg = sessionData?.publishConfig;

      if (!cfg?.whipUrl) {
        setServerStatus("starting");
        setPublishingState("failed");
        setErrorMsg(
          "Publishing session created, but MEDIAMTX_PUBLIC_WHIP_BASE_URL is not configured on the backend yet. Deploy MediaMTX and set the backend env vars to publish."
        );
        onStreamChanged?.();
        return;
      }

      const publisher = new WhipPublisher({
        whipUrl: cfg.whipUrl,
        publishToken: cfg.publishToken,
        iceServers: cfg.iceServers || [],
        onStateChange: (state) => {
          if (state === "connected") {
            setPublishingState("starting"); // Wait for MediaMTX webhook to confirm 'live'
          } else if (state === "reconnecting") {
            setPublishingState("reconnecting");
          } else if (state === "failed") {
            setPublishingState("failed");
            setErrorMsg("WebRTC connection dropped. Check your internet and try Go Live again.");
          }
        },
      });

      publisherRef.current = publisher;
      await publisher.start(media);
      setServerStatus("starting");
      toast?.info?.("Connected to streaming server. Waiting for MediaMTX to confirm LIVE status...");
      onStreamChanged?.();
    } catch (err) {
      setPublishingState("failed");
      setErrorMsg(err?.message || "Failed to start WHIP broadcast.");
      await stopBroadcast({ notify: false, endServer: false });
    } finally {
      setBusy(false);
    }
  };

  const isPublishing = ["starting", "live", "reconnecting"].includes(publishingState);
  const hasVideoSize = videoSize.width > 0 && videoSize.height > 0;
  const isPortraitFeed = hasVideoSize && videoSize.height > videoSize.width;
  const previewStyle =
    !fullscreenActive && hasVideoSize
      ? { "--preview-aspect": `${videoSize.width} / ${videoSize.height}` }
      : undefined;

  return (
    <div className="stack broadcast-studio-root" style={{ gap: 14 }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, color: "var(--navy)", fontSize: 15 }}>
            Direct Browser Broadcast (WebRTC / WHIP)
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Stream directly from this desktop or mobile browser camera and microphone.
          </div>
        </div>
        <StatusBadge
          status={
            serverStatus === "live"
              ? "active"
              : serverStatus === "starting" || serverStatus === "reconnecting"
              ? "scheduled"
              : serverStatus === "failed"
              ? "danger"
              : "neutral"
          }
          label={`Server: ${serverStatus}`}
        />
      </div>

      {/* Single persistent camera preview (never unmounts or restarts stream across fullscreen toggles) */}
      <div
        ref={stageRef}
        style={previewStyle}
        className={`stream-preview-frame broadcast-stage${
          isPortraitFeed ? " is-portrait-feed" : ""
        }${fullscreenActive ? " is-fullscreen-active" : ""}`}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          onLoadedMetadata={(e) => syncVideoDimensions(e.currentTarget)}
          onResize={(e) => syncVideoDimensions(e.currentTarget)}
          className="broadcast-stage-video"
          style={{ display: cameraActive ? "block" : "none" }}
        />
        {!cameraActive ? (
          <div className="broadcast-stage-empty">
            Tap &ldquo;Start Camera&rdquo; to preview your video and audio before going live.
          </div>
        ) : null}

        {/* Top floating badges / expand & exit button */}
        <div className="broadcast-stage-top">
          <div>
            {publishingState === "live" ? (
              <span className="broadcast-live-pill">LIVE</span>
            ) : publishingState === "starting" ? (
              <span className="broadcast-status-pill">CONNECTING...</span>
            ) : null}
          </div>

          {cameraActive ? (
            <button
              type="button"
              className="broadcast-icon-fab"
              onClick={toggleFullscreen}
              aria-label={fullscreenActive ? "Exit full screen" : "Open full screen"}
              title={fullscreenActive ? "Exit full screen" : "Open full screen"}
            >
              {fullscreenActive ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          ) : null}
        </div>

        {/* Floating broadcast controls shown while in full-screen (native OR top-layer CSS fallback) */}
        {fullscreenActive && cameraActive ? (
          <div className="broadcast-stage-bottom">
            <div className="broadcast-fs-actions">
              <button
                type="button"
                className={`broadcast-fs-btn${!micEnabled ? " is-off" : ""}`}
                onClick={toggleMic}
                aria-label={micEnabled ? "Mute mic" : "Unmute mic"}
              >
                {micEnabled ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button
                type="button"
                className={`broadcast-fs-btn${!videoEnabled ? " is-off" : ""}`}
                onClick={toggleVideo}
                aria-label={videoEnabled ? "Hide camera" : "Show camera"}
              >
                {videoEnabled ? <Camera size={19} /> : <CameraOff size={19} />}
              </button>
              <button
                type="button"
                className="broadcast-fs-btn"
                onClick={switchCameraFacing}
                aria-label="Switch camera"
              >
                <SwitchCamera size={19} />
              </button>
              {!isPublishing ? (
                <button
                  type="button"
                  className="broadcast-fs-primary"
                  disabled={busy}
                  onClick={handleGoLive}
                >
                  <Radio size={16} />
                  <span>{busy ? "Starting..." : "Go Live"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="broadcast-fs-danger"
                  disabled={busy}
                  onClick={() => stopBroadcast({ notify: true, endServer: true })}
                >
                  <Square size={14} />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {backgroundNotice ? (
        <div
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            background: "#fef3c7",
            color: "#92400e",
            fontSize: 12.5,
          }}
        >
          Keep this browser tab in the foreground while broadcasting. Mobile browsers may pause camera/audio capture when minimized.
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            background: "#fef2f2",
            color: "#b91c1c",
            border: "1px solid #fecaca",
            fontSize: 13,
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Device Selectors (shown when available) */}
      {(videoDevices.length > 0 || audioDevices.length > 0) && (
        <div className="grid-2 broadcast-device-grid">
          {videoDevices.length > 0 ? (
            <div className="field">
              <label htmlFor="wb-video-dev">Camera</label>
              <select
                id="wb-video-dev"
                className="select"
                value={selectedVideoId}
                onChange={(e) => {
                  setSelectedVideoId(e.target.value);
                  if (cameraActive) startCamera({ overrideVideoId: e.target.value });
                }}
              >
                <option value="">Default ({facingMode === "user" ? "Front" : "Rear"})</option>
                {videoDevices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {audioDevices.length > 0 ? (
            <div className="field">
              <label htmlFor="wb-audio-dev">Microphone</label>
              <select
                id="wb-audio-dev"
                className="select"
                value={selectedAudioId}
                onChange={(e) => {
                  setSelectedAudioId(e.target.value);
                  if (cameraActive) startCamera({ overrideAudioId: e.target.value });
                }}
              >
                <option value="">Default Microphone</option>
                {audioDevices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Microphone ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      )}

      {/* Touch-friendly Controls */}
      <div className="broadcast-controls">
        {!cameraActive ? (
          <button
            type="button"
            className="btn btn-secondary broadcast-ctrl-secondary"
            onClick={() => startCamera()}
          >
            <Camera size={15} />
            <span>Start Camera</span>
          </button>
        ) : (
          <div className="broadcast-secondary-group">
            <button
              type="button"
              className="btn btn-secondary broadcast-ctrl-half"
              onClick={toggleMic}
            >
              {micEnabled ? <Mic size={15} /> : <MicOff size={15} />}
              <span>{micEnabled ? "Mute Mic" : "Unmute Mic"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary broadcast-ctrl-half"
              onClick={toggleVideo}
            >
              {videoEnabled ? <Camera size={15} /> : <CameraOff size={15} />}
              <span>{videoEnabled ? "Hide Camera" : "Show Camera"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary broadcast-ctrl-switch"
              onClick={switchCameraFacing}
            >
              <SwitchCamera size={15} />
              <span>Switch Camera</span>
            </button>
          </div>
        )}

        <div className="broadcast-action-sticky">
          {!isPublishing ? (
            <button
              type="button"
              className="btn btn-primary broadcast-ctrl-primary"
              disabled={busy}
              onClick={handleGoLive}
            >
              <Radio size={15} />
              <span>{busy ? "Connecting..." : "Go Live"}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-danger broadcast-ctrl-primary"
              disabled={busy}
              onClick={() => stopBroadcast({ notify: true, endServer: true })}
            >
              <Square size={14} />
              <span>Stop Live</span>
            </button>
          )}
        </div>

        {publishingState === "reconnecting" ? (
          <span className="row" style={{ gap: 6, fontSize: 12.5, color: "#b45309" }}>
            <RefreshCw size={13} />
            Reconnecting...
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default DirectBroadcastStudio;
