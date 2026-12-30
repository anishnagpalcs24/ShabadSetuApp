# ShabadSetu MediaMTX — Local Windows Development Guide

This guide sets up **MediaMTX v1.11.3** locally using Docker Desktop on Windows so you can test **OBS RTMP**, **Admin Portal WebRTC/WHIP**, **Website HLS**, and **Mobile App HLS** before purchasing or configuring a VPS.

---

## 1. Prerequisites
- **Docker Desktop** installed and running on Windows.
- Local clone of `ShabadSetuApp`.
- *(Optional for full auth + status sync)* Local Express backend running on `http://localhost:3000`.

---

## 2. Folder Contents
- `mediamtx.yml` — MediaMTX v1.11.3 config (no production domains or secrets).
- `Dockerfile` — Tiny Alpine wrapper around `bluenviron/mediamtx:1.11.3` so Docker healthchecks and lifecycle hooks (`sh + curl`) work cleanly.
- `docker-compose.yml` — Maps streaming ports locally and binds Control API/Metrics strictly to `127.0.0.1`.
- `.env.example` — Copy to `.env` for local overrides (`.env` is gitignored).
- `scripts/start.ps1`, `stop.ps1`, `logs.ps1`, `status.ps1` — PowerShell helpers.

---

## 3. First-Time Local Configuration

From PowerShell inside `infrastructure\mediamtx\`:

```powershell
Copy-Item .env.example .env
```

Generate a random local webhook secret:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Paste it into `MEDIAMTX_WEBHOOK_SECRET` inside `infrastructure\mediamtx\.env` **and** match it in your local `Backend\.env` (never use production secrets).

### Add Local MediaMTX Variables to `Backend\.env` (Local Dev Only)
```env
MEDIAMTX_PUBLIC_HLS_BASE_URL=http://localhost:8888
MEDIAMTX_PUBLIC_WHIP_BASE_URL=http://localhost:8889
MEDIAMTX_PUBLIC_RTMP_INGEST_URL=rtmp://localhost:1935
MEDIAMTX_INTERNAL_API_URL=http://127.0.0.1:9997
MEDIAMTX_WEBHOOK_SECRET=<same random local secret>
```

> **Testing on a physical Android/iOS phone on the same Wi-Fi?**
> Run `.\scripts\status.ps1` to see your laptop's Wi-Fi IP (e.g., `172.20.10.2`), then replace `localhost` in `MEDIAMTX_PUBLIC_HLS_BASE_URL` and `MEDIAMTX_PUBLIC_HOST` with that IP.

---

## 4. Local Commands (PowerShell)

```powershell
# Start MediaMTX (builds minimal Alpine wrapper on first run)
.\scripts\start.ps1

# Check container health, ports, active paths, and Wi-Fi IP
.\scripts\status.ps1

# Follow live logs
.\scripts\logs.ps1

# Stop MediaMTX cleanly
.\scripts\stop.ps1
```

---

## 5. Local Publishing & Playback URLs

Replace `<streamId>` with the UUID returned when you create a stream in the Admin Portal (e.g. `11111111-2222-4333-8444-555555555555`).

| Purpose | Local URL |
|---|---|
| **RTMP Ingest (OBS Server)** | `rtmp://localhost:1935/shabadsetu/live` |
| **OBS Stream Key** | `<streamId>?token=<private-token-from-admin-portal>` |
| **WHIP / WebRTC Publish** | `http://localhost:8889/shabadsetu/live/<streamId>/whip` |
| **HLS Playback (Website / Browser)** | `http://localhost:8888/shabadsetu/live/<streamId>/index.m3u8` |
| **HLS Playback (Mobile on same Wi-Fi)** | `http://<LAPTOP-WIFI-IP>:8888/shabadsetu/live/<streamId>/index.m3u8` |
| **Control API (Host loopback only)** | `http://127.0.0.1:9997/v3/paths/list` |
| **Metrics (Host loopback only)** | `http://127.0.0.1:9998/metrics` |

---

## 6. OBS Studio Settings for Local Testing
1. Open **OBS → Settings → Stream**.
2. **Service:** `Custom...`
3. **Server:** `rtmp://localhost:1935/shabadsetu/live`
4. **Stream Key:** Copy the private key shown in Admin Portal (`<streamId>?token=<secret>`).
5. **Output → Streaming:**
   - Video Bitrate: `2500–4000 kbps` (`CBR`)
   - Keyframe Interval: **`2 s`** (required for clean 2s HLS segments)
   - Audio: `AAC`, `128 kbps`, `48 kHz`

---

## 7. Authentication Modes
- **`MTX_AUTHMETHOD=http` (Default — Recommended):** MediaMTX sends every publish/read check to `http://host.docker.internal:3000/api/v1/live-streams/mediamtx/auth`. Requires your local Express backend running on port `3000`.
- **`MTX_AUTHMETHOD=internal` (Standalone Smoke Test):** Only use temporarily if you want to verify OBS → HLS without running Express. Set `MTX_AUTHMETHOD=internal` in `.env` and add a local test path in a temporary override file — never use anonymous publishing on a VPS.

---

## 8. Adapting Later for an Ubuntu VPS
When you purchase a VPS later:
1. Do **not** hardcode secrets into `mediamtx.yml`.
2. In VPS `.env`, update:
   - `MEDIAMTX_PUBLIC_HOST=stream.shabadsetu.in`
   - `BACKEND_BASE_URL=https://api.shabadsetu.in`
   - `ADMIN_PORTAL_ORIGIN=https://admin.shabadsetu.in`
   - `MEDIAMTX_WEBHOOK_SECRET=<strong production secret>`
3. Place Nginx/Caddy in front (`nginx.conf.example`) to terminate TLS on `443` and block `/v3`, `/metrics`, and `/pprof` publicly.
4. Bind ports `8888` and `8889` to `127.0.0.1` on the VPS so all external traffic passes through HTTPS TLS termination.
5. Enable the optional Coturn TURN profile (`docker compose --profile turn up -d`) for reliable mobile WebRTC broadcasting behind strict NAT.
