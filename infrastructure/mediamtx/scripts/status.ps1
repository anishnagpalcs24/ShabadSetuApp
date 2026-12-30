# Check ShabadSetu MediaMTX container status, ports, and active paths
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
Push-Location $ProjectDir
try {
    Write-Host "=== Docker Container Status ===" -ForegroundColor Cyan
    & $Docker compose ps

    Write-Host ""
    Write-Host "=== Local Control API (127.0.0.1:9997) ===" -ForegroundColor Cyan
    try {
        $resp = Invoke-RestMethod -Uri "http://127.0.0.1:9997/v3/paths/list" -TimeoutSec 4
        $count = if ($resp.items) { $resp.items.Count } else { 0 }
        Write-Host "API Reachable: YES (Active paths: $count)" -ForegroundColor Green
        if ($count -gt 0) {
            $resp.items | Select-Object name, ready, sourceType | Format-Table -AutoSize
        }
    } catch {
        Write-Host "API Reachable: NO ($($_.Exception.Message))" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "=== Host LAN IP (for Mobile App Wi-Fi testing) ===" -ForegroundColor Cyan
    Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.PrefixOrigin -ne "WellKnown" } |
        Select-Object -First 3 InterfaceAlias, IPAddress |
        Format-Table -AutoSize
}
finally {
    Pop-Location
}
