# ShabadSetu MediaMTX — Local Troubleshooting Guide

## 1. `'docker' is not recognized as the name of a cmdlet`
- Docker Desktop may have been installed after your terminal opened.
- Restart VS Code / PowerShell, **or** use the scripts inside `scripts\` (`start.ps1`, `stop.ps1`, `status.ps1`, `logs.ps1`), which automatically locate `docker.exe` in `AppData\Local\Programs\DockerDesktop\resources\bin` and `Program Files\Docker\Docker\resources\bin`.

## 2. Port Already in Use (`1935`, `8189`, `8888`, `8889`, `9997`, `9998`)
Find which process is using a port in PowerShell:
```powershell
Get-NetTCPConnection -LocalPort 8888 -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, OwningProcess
Get-Process -Id <OwningProcess>
```
Stop the conflicting process or temporarily adjust the host port in `docker-compose.yml` (left side of `HOST:CONTAINER`).

## 3. MediaMTX Rejects OBS / WHIP Publish (`401` / `403` / `connection refused`)
- Check `.\scripts\logs.ps1` for the exact reason.
- Confirm your local Express backend is running on **`http://localhost:3000`** if `MTX_AUTHMETHOD=http`.
- Confirm the stream key belongs to a **non-expired, non-revoked** publishing session for the exact UUID path (`shabadsetu/live/<streamId>`).
- Verify your path matches the lowercase UUID regex in `mediamtx.yml`.

## 4. `runOnReady` Hook Fails or Prints `not found` / `\r` Error
- Windows Git checkouts can convert shell scripts from LF (`\n`) to CRLF (`\r\n`).
- Ensure `scripts/mediamtx-hook.sh` uses **LF** line endings (in VS Code bottom-right status bar, click `CRLF` → select `LF` → save).
- `mediamtx.yml` invokes `sh /scripts/mediamtx-hook.sh ...` so Linux execute bits are not required on Windows NTFS bind mounts.

## 5. Website Cannot Play HLS Stream
- Verify OBS/WHIP is actively publishing: run `.\scripts\status.ps1` and check `ready: True`.
- Confirm the URL format is `http://localhost:8888/shabadsetu/live/<streamId>/index.m3u8`.
- Remember: **browsers allow `http://localhost` playback from `http://localhost` dev servers**, whereas an `https://` website cannot load `http://` streams (mixed content). Use HTTPS/TLS when deploying to a VPS.

## 6. Phone Cannot Connect to Laptop HLS / WebRTC
- Confirm both laptop and phone are on the **same Wi-Fi network**.
- Use your laptop's LAN IP (shown by `.\scripts\status.ps1`) instead of `localhost`.
- Allow inbound TCP `8888`, `1935`, `8889`, and UDP/TCP `8189` on **Private** networks in Windows Defender Firewall (never open `9997` or `9998`).

## 7. WebRTC/WHIP Camera Permission or ICE Failure
- Desktop browsers allow `getUserMedia()` on `http://localhost` and `https://` origins only.
- Mobile browsers (Android Chrome / iOS Safari) **require HTTPS** for camera/mic access (use a VPS with TLS or a trusted dev tunnel when testing mobile Admin broadcasting).
- If ICE fails on localhost, check `MEDIAMTX_PUBLIC_HOST=127.0.0.1` in `.env` and ensure UDP/TCP `8189` is mapped cleanly.

## 8. Container Unhealthy or API Unreachable
- Check `.\scripts\logs.ps1 -NoFollow -Tail 50` for YAML syntax errors in `mediamtx.yml`.
- Validate Compose config manually: `docker compose config`.
- Restart cleanly: `.\scripts\stop.ps1; .\scripts\start.ps1`.
