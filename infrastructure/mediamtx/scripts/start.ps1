# Start ShabadSetu MediaMTX locally via Docker Compose
$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectDir = Split-Path -Parent $ScriptDir

function Resolve-DockerExe {
    $cmd = Get-Command docker -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin\docker.exe",
        "$env:ProgramFiles\Docker\Docker\resources\bin\docker.exe"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    throw "Docker CLI not found. Ensure Docker Desktop is installed and running."
}

$Docker = Resolve-DockerExe
$DockerBinDir = Split-Path -Parent $Docker
if (($env:PATH -split ";") -notcontains $DockerBinDir) {
    $env:PATH = "$DockerBinDir;$env:PATH"
}
Push-Location $ProjectDir
try {
    $EnvFile = Join-Path $ProjectDir ".env"
    $EnvExample = Join-Path $ProjectDir ".env.example"
    if (-not (Test-Path $EnvFile)) {
        if (Test-Path $EnvExample) {
            Copy-Item $EnvExample $EnvFile
            Write-Host "Created .env from .env.example. Review local values in .env if needed." -ForegroundColor Yellow
        } else {
            throw "Missing .env and .env.example in $ProjectDir"
        }
    }

    Write-Host "Validating Docker Compose configuration..." -ForegroundColor Cyan
    & $Docker compose config --quiet
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose configuration validation failed."
    }

    Write-Host "Starting ShabadSetu MediaMTX container..." -ForegroundColor Cyan
    & $Docker compose up -d --build mediamtx
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to start MediaMTX container."
    }

    Write-Host ""
    Write-Host "MediaMTX started successfully!" -ForegroundColor Green
    Write-Host "  RTMP Ingest (OBS) : rtmp://localhost:1935/shabadsetu/live"
    Write-Host "  WHIP Ingest (Web) : http://localhost:8889/shabadsetu/live/<streamId>/whip"
    Write-Host "  HLS Playback      : http://localhost:8888/shabadsetu/live/<streamId>/index.m3u8"
    Write-Host "  Control API (local): http://127.0.0.1:9997/v3/paths/list"
    Write-Host ""
    Write-Host "Run .\scripts\status.ps1 or .\scripts\logs.ps1 to inspect." -ForegroundColor Gray
}
finally {
    Pop-Location
}
