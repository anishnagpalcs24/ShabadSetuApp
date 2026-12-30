# ShabadSetu Native Live Streaming — MediaMTX Infrastructure

This folder contains the self-hosted **MediaMTX** media server setup for ShabadSetu's independent Live Kirtan platform. The Express backend acts strictly as the **control plane** (authentication, session issuance, status sync, notifications); video and audio bytes NEVER flow through Express or Vercel serverless functions.

## Architecture

```
Admin Browser (Desktop / Mobile) ──[WHIP / WebRTC]──┐
                                                     ▼
OBS Studio / External Camera ──────[RTMP :1935]──► MediaMTX (VPS) ──[HLS fMP4]──► CDN / Nginx ──► Website (HLS.js) & Mobile App
                                                     │   ▲
                        runOnReady / runOnNotReady   │   │  authHTTPAddress (/mediamtx/auth)
                        (x-mediamtx-secret header)   ▼   │
                                           Express Backend API (Control Plane)
                                                     │
                                                     ▼
                                           PostgreSQL (live_streams & live_stream_sessions)
```

## Required Network Ports & Firewall Rules (UFW Example)

| Port | Protocol | Exposure | Purpose |
|---:|---|---|---|
| `80` / `443` | TCP | Public | HTTPS/TLS termination (Nginx/Caddy) for WHIP ingest & HLS playback |
| `1935` | TCP | Public | RTMP ingest for OBS Studio / external encoders |
| `8189` | UDP + TCP | Public | WebRTC ICE media transport for direct Admin Portal broadcasting |
| `3478` | UDP + TCP | Public (optional) | Coturn STUN/TURN relay for restrictive NAT/mobile networks |
| `5349` | TCP | Public (optional) | Coturn TURNS (TLS) relay |
| `49152–49252` | UDP | Public (optional) | Coturn TURN relay media range |
| `8888`, `8889`, `9997`, `9998` | TCP | **Loopback only (`127.0.0.1`)** | Internal HLS origin, WHIP origin, MediaMTX Control API, metrics |

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 1935/tcp
sudo ufw allow 8189/udp
sudo ufw allow 8189/tcp
# Optional if running Coturn TURN profile:
sudo ufw allow 3478
sudo ufw allow 5349/tcp
sudo ufw allow 49152:49252/udp
```

## TLS / HTTPS Requirements

- **WebRTC (`getUserMedia`)** requires HTTPS in all modern browsers (desktop & mobile Chrome/Safari).
- **WHIP & HLS** must be served over HTTPS (`https://stream.shabadsetu.in/whip/...` and `https://stream.shabadsetu.in/hls/...`) to avoid mixed-content errors on `admin.shabadsetu.in` and `www.shabadsetu.in`.
- Use `nginx.conf.example` with Let's Encrypt/Certbot (or Caddy) for automatic TLS renewal.

## Deployment Steps (Run on Your VPS — Do NOT commit `.env` or `coturn.conf`)

1. Copy `.env.example` to `.env` and fill in strong secrets (`MEDIAMTX_WEBHOOK_SECRET` must match the Backend's value).
2. Make the hook script executable: `chmod +x scripts/mediamtx-hook.sh`.
3. Configure Nginx using `nginx.conf.example` and issue TLS certs for `stream.shabadsetu.in`.
4. Start MediaMTX:
   ```bash
   docker compose up -d
   # Or with self-hosted TURN relay:
   cp coturn.conf.example coturn.conf  # edit public IP & password first
   docker compose --profile turn up -d
   ```
5. Verify health: `curl -s http://127.0.0.1:9997/v3/paths/list | head`.
6. Set matching Backend env vars (`MEDIAMTX_PUBLIC_HLS_BASE_URL`, `MEDIAMTX_PUBLIC_WHIP_BASE_URL`, `MEDIAMTX_PUBLIC_RTMP_INGEST_URL`, `MEDIAMTX_WEBHOOK_SECRET`, optional `TURN_SERVER_*`).

## OBS Studio Configuration

1. In the Admin Portal, open **Live Streams → Add Stream**, select **External OBS / Camera**, enter metadata, save, and generate a publishing session.
2. Copy the **RTMP Server URL** (`rtmp://stream.shabadsetu.in:1935/shabadsetu/live`) and **Stream Key** (`{streamId}?token={secret}`).
3. Open **OBS → Settings → Stream → Service: Custom...** and paste both values.
4. Recommended output settings:
   - Encoder: x264 / Hardware H.264 (`Main` or `Baseline` profile for broad mobile compatibility)
   - Rate Control: `CBR`, Video Bitrate: `2500–4500 kbps` (720p/1080p @ 30fps)
   - Keyframe Interval: **`2 seconds`** (critical for smooth 2s HLS segmentation)
   - Audio: AAC, `128–160 kbps`, `48 kHz`

## CDN Delivery & Scaling Notes

- Place Cloudflare, BunnyCDN, or CloudFront in front of `https://stream.shabadsetu.in/hls/` with short TTL caching (`1–2s` on `.m3u8` manifests, longer immutable caching on `.m4s` segments) before scaling to large simultaneous audiences.
- Never claim unlimited viewer capacity without running actual load tests against your VPS egress bandwidth and CDN cache hit ratio.
