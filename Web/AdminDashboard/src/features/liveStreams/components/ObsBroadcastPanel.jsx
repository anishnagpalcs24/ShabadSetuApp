import { useEffect, useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, Square } from "lucide-react";
import liveStreamsService from "../services/liveStreamsService.js";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";

export function ObsBroadcastPanel({ stream, toast, onStreamChanged }) {
  const [sessionData, setSessionData] = useState(null);
  const [serverStatus, setServerStatus] = useState(stream?.status || "scheduled");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!stream?.id) return undefined;
    const timer = window.setInterval(async () => {
      try {
        const res = await liveStreamsService.getStatus(stream.id);
        if (res?.stream?.status) {
          setServerStatus(res.stream.status);
        }
      } catch {
        // Silent poll
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [stream?.id]);

  const handleGenerateCredentials = async () => {
    if (!stream?.id || busy) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const res = await liveStreamsService.createSession(stream.id, "rtmp");
      setSessionData(res);
      setServerStatus(res?.stream?.status || "starting");
      setShowKey(true);
      toast?.success?.("New RTMP publishing session created. Copy the stream key now.");
      onStreamChanged?.();
    } catch (err) {
      setErrorMsg(err?.message || "Failed to generate RTMP stream key.");
    } finally {
      setBusy(false);
    }
  };

  const handleStopSession = async () => {
    if (!stream?.id || busy) return;
    setBusy(true);
    try {
      await liveStreamsService.stopSession(stream.id);
      setSessionData(null);
      setServerStatus("ended");
      toast?.success?.("OBS publishing session revoked and stream ended.");
      onStreamChanged?.();
    } catch (err) {
      setErrorMsg(err?.message || "Could not stop session.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast?.success?.(`${label} copied to clipboard.`);
    } catch {
      toast?.error?.(`Could not copy ${label}. Please select and copy manually.`);
    }
  };

  const cfg = sessionData?.publishConfig;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, color: "var(--navy)", fontSize: 15 }}>
            External OBS Studio / Camera (RTMP)
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Generate a private session key for OBS, vMix, or hardware encoders. Never exposed publicly.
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

      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={handleGenerateCredentials}
        >
          <KeyRound size={15} />
          <span>{busy ? "Generating..." : cfg ? "Rotate Stream Key" : "Generate OBS Key"}</span>
        </button>

        {serverStatus === "live" || serverStatus === "starting" || serverStatus === "reconnecting" ? (
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={handleStopSession}
          >
            <Square size={14} />
            <span>Revoke & End Stream</span>
          </button>
        ) : null}
      </div>

      {cfg ? (
        <div className="stack" style={{ gap: 10 }}>
          {!cfg.infraConfigured ? (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                background: "#fef3c7",
                color: "#92400e",
                fontSize: 12.5,
              }}
            >
              MediaMTX RTMP ingest URL (`MEDIAMTX_PUBLIC_RTMP_INGEST_URL`) is not set on the backend yet. Configure it after deploying MediaMTX.
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="obs-server">RTMP Server URL</label>
            <div className="copy-input-row">
              <input
                id="obs-server"
                className="input"
                readOnly
                value={cfg.rtmpServerUrl || "Not configured yet"}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!cfg.rtmpServerUrl}
                onClick={() => copyText(cfg.rtmpServerUrl, "RTMP Server URL")}
              >
                <Copy size={14} />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="obs-key">Private Stream Key (Shown Once)</label>
            <div className="copy-input-row">
              <input
                id="obs-key"
                className="input"
                readOnly
                type={showKey ? "text" : "password"}
                value={cfg.streamKey || ""}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Hide stream key" : "Show stream key"}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => copyText(cfg.streamKey, "Stream Key")}
              >
                <Copy size={14} />
                <span>Copy</span>
              </button>
            </div>
            <span className="field-hint">
              Expires: {new Date(cfg.expiresAt).toLocaleString()}. Generating a new key immediately revokes the previous key.
            </span>
          </div>

          {Array.isArray(cfg.obsInstructions) && cfg.obsInstructions.length > 0 ? (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--surface-alt, #f8fafc)",
                border: "1px solid var(--border, #e2e8f0)",
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              <div style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 4 }}>
                OBS Setup Steps
              </div>
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                {cfg.obsInstructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default ObsBroadcastPanel;
