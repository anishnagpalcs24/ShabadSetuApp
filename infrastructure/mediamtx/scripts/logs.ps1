# View live logs for ShabadSetu MediaMTX
param(
    [int]$Tail = 100,
    [switch]$NoFollow
)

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
    $argsList = @("compose", "logs", "--tail", "$Tail")
    if (-not $NoFollow) {
        $argsList += "-f"
    }
    $argsList += "mediamtx"
    & $Docker @argsList
}
finally {
    Pop-Location
}
