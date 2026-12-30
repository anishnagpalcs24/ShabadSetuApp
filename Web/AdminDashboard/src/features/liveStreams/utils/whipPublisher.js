/**
 * Lightweight standards-compliant WHIP (WebRTC-HTTP Ingestion Protocol) publisher client.
 * Publishes a browser MediaStream directly to MediaMTX — never routes media through Express.
 */

function waitForIceGatheringComplete(pc, timeoutMs = 4000) {
  if (pc.iceGatheringState === "complete") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, timeoutMs);

    const onStateChange = () => {
      if (pc.iceGatheringState === "complete") {
        cleanup();
        resolve();
      }
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", onStateChange);
    };

    pc.addEventListener("icegatheringstatechange", onStateChange);
  });
}

function resolveWhipUrl(rawUrl) {
  const isDev = Boolean(import.meta.env?.DEV);
  if (!isDev || typeof window === "undefined") {
    return rawUrl;
  }
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      parsed.port === "8889"
    ) {
      return `${window.location.origin}/mediamtx-whip${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Keep original URL if parsing fails
  }
  return rawUrl;
}

export class WhipPublisher {
  constructor({ whipUrl, publishToken, iceServers = [], onStateChange }) {
    this.whipUrl = resolveWhipUrl(String(whipUrl || "").trim());
    this.publishToken = String(publishToken || "").trim();
    this.iceServers = Array.isArray(iceServers) ? iceServers : [];
    this.onStateChange = typeof onStateChange === "function" ? onStateChange : () => {};
    this.pc = null;
    this.resourceUrl = null;
    this.closed = false;
  }

  async start(mediaStream) {
    if (!this.whipUrl) {
      throw new Error(
        "WHIP ingest endpoint is not configured on the backend (MEDIAMTX_PUBLIC_WHIP_BASE_URL)."
      );
    }
    if (!this.publishToken) {
      throw new Error("Missing publishing session token.");
    }
    if (!mediaStream) {
      throw new Error("Camera/microphone stream is not ready.");
    }

    this.closed = false;
    this.onStateChange("connecting");

    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
    });
    this.pc = pc;

    for (const track of mediaStream.getTracks()) {
      const sender = pc.addTrack(track, mediaStream);
      // Prefer H.264 video so MediaMTX can mux video directly into HLS (fMP4/MPEG-TS)
      // without skipping VP8/VP9 tracks or burning CPU on server transcoding.
      if (track.kind === "video" && typeof RTCRtpSender?.getCapabilities === "function") {
        try {
          const caps = RTCRtpSender.getCapabilities("video");
          const codecs = caps?.codecs || [];
          const h264Baseline = codecs.filter(
            (c) =>
              c.mimeType?.toLowerCase() === "video/h264" &&
              /profile-level-id=42e0/i.test(c.sdpFmtpLine || "")
          );
          const h264Other = codecs.filter(
            (c) =>
              c.mimeType?.toLowerCase() === "video/h264" &&
              !h264Baseline.includes(c)
          );
          const nonH264 = codecs.filter(
            (c) => c.mimeType?.toLowerCase() !== "video/h264"
          );
          const transceiver = pc
            .getTransceivers()
            .find((t) => t.sender === sender);
          if (transceiver?.setCodecPreferences && (h264Baseline.length > 0 || h264Other.length > 0)) {
            transceiver.setCodecPreferences([...h264Baseline, ...h264Other, ...nonH264]);
          }
        } catch {
          // Non-fatal fallback if browser ignores codec preferences
        }
      }
    }

    pc.addEventListener("connectionstatechange", () => {
      if (this.closed) return;
      const st = pc.connectionState;
      if (st === "connected") {
        this.onStateChange("connected");
      } else if (st === "disconnected") {
        this.onStateChange("reconnecting");
      } else if (st === "failed") {
        this.onStateChange("failed");
      } else if (st === "closed") {
        this.onStateChange("stopped");
      }
    });

    const offer = await pc.createOffer({
      offerToReceiveAudio: false,
      offerToReceiveVideo: false,
    });
    await pc.setLocalDescription(offer);
    await waitForIceGatheringComplete(pc);

    const localSdp = pc.localDescription?.sdp;
    if (!localSdp) {
      throw new Error("Failed to generate WebRTC SDP offer.");
    }

    const endpointUrl = new URL(this.whipUrl);
    endpointUrl.searchParams.set("token", this.publishToken);

    const response = await fetch(endpointUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/sdp",
        Authorization: `Bearer ${this.publishToken}`,
      },
      body: localSdp,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      await this.stop();
      throw new Error(
        `Streaming server rejected WHIP publish (${response.status})${
          errBody ? `: ${errBody.slice(0, 140)}` : ""
        }`
      );
    }

    const locationHeader = response.headers.get("Location");
    if (locationHeader) {
      try {
        if (this.whipUrl.includes("/mediamtx-whip/") && locationHeader.startsWith("/")) {
          this.resourceUrl = `${window.location.origin}/mediamtx-whip${locationHeader}`;
        } else {
          this.resourceUrl = new URL(locationHeader, this.whipUrl).toString();
        }
      } catch {
        this.resourceUrl = null;
      }
    }

    const answerSdp = await response.text();
    await pc.setRemoteDescription({
      type: "answer",
      sdp: answerSdp,
    });

    return { connected: true, resourceUrl: this.resourceUrl };
  }

  async stop() {
    this.closed = true;
    const pc = this.pc;
    this.pc = null;

    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignore close errors
      }
    }

    if (this.resourceUrl) {
      const target = this.resourceUrl;
      this.resourceUrl = null;
      try {
        await fetch(target, {
          method: "DELETE",
          headers: this.publishToken
            ? { Authorization: `Bearer ${this.publishToken}` }
            : {},
        });
      } catch {
        // Best-effort WHIP DELETE teardown
      }
    }

    this.onStateChange("stopped");
  }
}

export default WhipPublisher;
