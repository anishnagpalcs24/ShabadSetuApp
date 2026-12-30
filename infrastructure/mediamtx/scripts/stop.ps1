# Stop ShabadSetu MediaMTX local container cleanly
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
    Write-Host "Stopping ShabadSetu MediaMTX..." -ForegroundColor Cyan
    & $Docker compose down
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to stop MediaMTX container."
    }
    Write-Host "MediaMTX stopped." -ForegroundColor Green
}
finally {
    Pop-Location
}
