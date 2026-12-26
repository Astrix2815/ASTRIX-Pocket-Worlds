$ErrorActionPreference = "Continue"
$StateDir = Join-Path $env:LOCALAPPDATA "NexusAI"
$StatePath = Join-Path $StateDir "local-relay.json"
if (-not (Test-Path $StatePath)) {
    Write-Host "No Nexus local relay state file was found."
    exit 0
}
$State = Get-Content $StatePath -Raw | ConvertFrom-Json
foreach ($Entry in @(
    @{ Id = [int]$State.TunnelPid; Match = "cloudflared.*tunnel.*127.0.0.1:11435" },
    @{ Id = [int]$State.RelayPid; Match = "uvicorn.*app.ollama_relay:app" }
)) {
    $Process = Get-CimInstance Win32_Process -Filter "ProcessId = $($Entry.Id)" -ErrorAction SilentlyContinue
    if ($Process -and $Process.CommandLine -match $Entry.Match) {
        Stop-Process -Id $Entry.Id -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped process $($Entry.Id)."
    }
}
Remove-Item $StatePath -Force -ErrorAction SilentlyContinue
Write-Host "Nexus relay and Cloudflare tunnel stopped. Ollama itself was left running."
