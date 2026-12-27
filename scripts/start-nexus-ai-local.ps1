$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$GatewayDir = Join-Path $RepoRoot "services/nexus-ai"
$StateDir = Join-Path $env:LOCALAPPDATA "NexusAI"
$StatePath = Join-Path $StateDir "local-relay.json"
$LogDir = Join-Path $StateDir "logs"
$RelayPort = 11435
$RelayUrl = "http://127.0.0.1:$RelayPort"
$OllamaUrl = if ($env:OLLAMA_LOCAL_URL) { $env:OLLAMA_LOCAL_URL.TrimEnd("/") } else { "http://127.0.0.1:11434" }

function Test-NexusRelayEndpoint {
    param([Parameter(Mandatory)][string]$BaseUrl)
    for ($Attempt = 0; $Attempt -lt 15; $Attempt++) {
        try {
            Invoke-WebRequest -Uri "$($BaseUrl.TrimEnd('/'))/api/chat" -Method Post -ContentType "application/json" -Body "{}" -TimeoutSec 5 -ErrorAction Stop | Out-Null
        } catch {
            if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { return $true }
        }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Invoke-NexusRelayModelSmokeTest {
    param(
        [Parameter(Mandatory)][string]$BaseUrl,
        [Parameter(Mandatory)][string]$Model,
        [Parameter(Mandatory)][string]$Token
    )
    $Headers = @{ Authorization = "Bearer $Token" }
    $Body = @{
        model = $Model
        messages = @(@{ role = "user"; content = "Reply with exactly OK." })
        stream = $false
        think = $false
        options = @{ temperature = 0; num_predict = 128 }
    } | ConvertTo-Json -Depth 6 -Compress
    $Response = Invoke-RestMethod -Uri "$($BaseUrl.TrimEnd('/'))/api/chat" -Method Post -Headers $Headers -ContentType "application/json" -Body $Body -TimeoutSec 300
    $Content = [string]$Response.message.content
    if ([string]::IsNullOrWhiteSpace($Content)) {
        $ThinkingLength = [string]$Response.message.thinking
        throw "$Model returned empty message.content through the relay (thinking length: $($ThinkingLength.Length), done: $($Response.done), reason: $($Response.done_reason))."
    }
    if ($Response.done -ne $true) {
        throw "$Model returned content but did not complete the relay smoke test."
    }
    return $Content.Trim()
}

function Test-NexusRelayShowEndpoint {
    param(
        [Parameter(Mandatory)][string]$BaseUrl,
        [Parameter(Mandatory)][string]$Model,
        [Parameter(Mandatory)][string]$Token
    )
    $Headers = @{ Authorization = "Bearer $Token" }
    $Body = @{ model = $Model } | ConvertTo-Json -Compress
    $Response = Invoke-RestMethod -Uri "$($BaseUrl.TrimEnd('/'))/api/show" -Method Post -Headers $Headers -ContentType "application/json" -Body $Body -TimeoutSec 45
    if (-not $Response -or -not ($Response.PSObject.Properties.Name -contains "details")) {
        throw "$Model /api/show returned no Ollama model metadata."
    }
    return $Response
}

function Stop-NexusOwnedProcess {
    param(
        [Parameter(Mandatory)][int]$ProcessId,
        [Parameter(Mandatory)][string]$ExpectedCommandLine,
        [Parameter(Mandatory)][string]$Description
    )
    if ($ProcessId -le 0) { return }
    $Process = Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction SilentlyContinue
    if (-not $Process) { return }
    if ([string]::IsNullOrWhiteSpace([string]$Process.CommandLine) -or $Process.CommandLine -notmatch $ExpectedCommandLine) {
        throw "PID $ProcessId cannot be verified as the expected $Description process. Refusing to stop it."
    }
    Stop-Process -Id $ProcessId -Force -ErrorAction Stop
}

New-Item -ItemType Directory -Force -Path $StateDir, $LogDir | Out-Null

$PythonCandidates = @(
    (Join-Path (Split-Path -Parent $RepoRoot) ".venv\Scripts\python.exe"),
    (Join-Path $RepoRoot ".venv\Scripts\python.exe"),
    (Join-Path $env:USERPROFILE "NexusAI\.venv\Scripts\python.exe")
)
$Python = $PythonCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Python) {
    throw "Cannot find the NexusAI Python venv. Expected C:\NexusAI\.venv\Scripts\python.exe or a repo-local .venv."
}
if (-not (Test-Path (Join-Path $GatewayDir "app\ollama_relay.py"))) {
    throw "Gateway source not found. Run this script from a checked-out ASTRIX-Pocket-Worlds repository."
}
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    throw "cloudflared is not installed or is not on PATH. Install Cloudflare Tunnel first."
}

# Install/verify the Gateway dependencies in the user's existing venv.
& $Python -m pip install -r (Join-Path $GatewayDir "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "Could not install Nexus AI Gateway dependencies." }

# Ensure local Ollama is reachable; start its background server only when needed.
try {
    $null = Invoke-RestMethod -Uri "$OllamaUrl/api/tags" -TimeoutSec 3
} catch {
    $Ollama = Get-Command ollama -ErrorAction SilentlyContinue
    if (-not $Ollama) { throw "Ollama is not reachable at $OllamaUrl and ollama.exe is not on PATH." }
    Start-Process -FilePath $Ollama.Source -ArgumentList "serve" -WindowStyle Hidden | Out-Null
    $Ready = $false
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Seconds 1
        try { $null = Invoke-RestMethod -Uri "$OllamaUrl/api/tags" -TimeoutSec 2; $Ready = $true; break } catch {}
    }
    if (-not $Ready) { throw "Ollama did not become ready at $OllamaUrl." }
}

$OllamaTags = Invoke-RestMethod -Uri "$OllamaUrl/api/tags" -TimeoutSec 5
$HasQwen = @($OllamaTags.models | Where-Object { $_.name -eq "qwen3.5:4b" -or $_.name -like "qwen3.5:4b:*" }).Count -gt 0
if (-not $HasQwen) {
    throw "Qwen model qwen3.5:4b is not installed. Run: ollama pull qwen3.5:4b"
}
$HasGemma = @($OllamaTags.models | Where-Object { $_.name -eq "gemma3:4b" -or $_.name -like "gemma3:4b:*" }).Count -gt 0
if (-not $HasGemma) {
    throw "Gemma QA model gemma3:4b is not installed. Run: ollama pull gemma3:4b"
}

# Keep the relay credential in the current user's environment, not in the repository.
$Token = [Environment]::GetEnvironmentVariable("OLLAMA_RELAY_TOKEN", "User")
if (-not $Token -or $Token.Length -lt 32) {
    $Token = (& $Python -c "import secrets; print(secrets.token_urlsafe(48))").Trim()
    if ($LASTEXITCODE -ne 0 -or $Token.Length -lt 32) { throw "Could not generate a secure relay token." }
    [Environment]::SetEnvironmentVariable("OLLAMA_RELAY_TOKEN", $Token, "User")
}
$env:OLLAMA_RELAY_TOKEN = $Token
$env:OLLAMA_LOCAL_URL = $OllamaUrl

# Reuse an existing tunnel only after successful Qwen and Gemma inference.
if (Test-Path $StatePath) {
    $Old = Get-Content $StatePath -Raw | ConvertFrom-Json
    $OldUrl = [string]$Old.TunnelUrl
    $OldRelayPid = [int]$Old.RelayPid
    $OldTunnelPid = [int]$Old.TunnelPid
    $RelayProc = Get-Process -Id $OldRelayPid -ErrorAction SilentlyContinue
    $TunnelProc = Get-Process -Id $OldTunnelPid -ErrorAction SilentlyContinue
    if ($RelayProc -and $TunnelProc -and $OldUrl -match "^https://[a-z0-9-]+\.trycloudflare\.com$") {
        try {
            if (-not (Test-NexusRelayEndpoint -BaseUrl $OldUrl)) { throw "Existing Cloudflare URL cannot reach the local relay." }
            $null = Test-NexusRelayShowEndpoint -BaseUrl $OldUrl -Model "qwen3.5:4b" -Token $Token
            Write-Host "Qwen qwen3.5:4b metadata: PASS"
            $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $OldUrl -Model "qwen3.5:4b" -Token $Token
            Write-Host "Qwen qwen3.5:4b inference: PASS"
            $null = Test-NexusRelayShowEndpoint -BaseUrl $OldUrl -Model "gemma3:4b" -Token $Token
            Write-Host "Gemma gemma3:4b metadata: PASS"
            $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $OldUrl -Model "gemma3:4b" -Token $Token
            Write-Host "Gemma gemma3:4b inference: PASS"
            Write-Host "Nexus local relay and Cloudflare tunnel are already healthy."
            Write-Host "Tunnel URL: $OldUrl"
            exit 0
        } catch {
            Write-Warning "Existing relay failed verification; replacing only the recorded Nexus processes."
        }
    }
    Stop-NexusOwnedProcess -ProcessId $OldRelayPid -ExpectedCommandLine "uvicorn.*app\.ollama_relay:app" -Description "Nexus relay"
    Stop-NexusOwnedProcess -ProcessId $OldTunnelPid -ExpectedCommandLine "cloudflared(\.exe)?.*tunnel.*127\.0\.0\.1:11435" -Description "Cloudflare tunnel"
    Remove-Item $StatePath -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}

$RelayOut = Join-Path $LogDir "relay.out.log"
$RelayErr = Join-Path $LogDir "relay.err.log"
$TunnelOut = Join-Path $LogDir "tunnel.out.log"
$TunnelErr = Join-Path $LogDir "tunnel.err.log"
Remove-Item $RelayOut, $RelayErr, $TunnelOut, $TunnelErr -Force -ErrorAction SilentlyContinue

$Relay = Start-Process -FilePath $Python -ArgumentList @(
    "-m", "uvicorn", "app.ollama_relay:app",
    "--app-dir", $GatewayDir,
    "--host", "127.0.0.1",
    "--port", "$RelayPort"
) -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $RelayOut -RedirectStandardError $RelayErr

$RelayReady = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 1
    try {
        Invoke-WebRequest -Uri "$RelayUrl/api/chat" -Method Post -ContentType "application/json" -Body "{}" -TimeoutSec 2 -ErrorAction Stop | Out-Null
    } catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { $RelayReady = $true; break }
    }
    if ($Relay.HasExited) { break }
}
if (-not $RelayReady) {
    if (-not $Relay.HasExited) { Stop-Process -Id $Relay.Id -Force -ErrorAction SilentlyContinue }
    throw "Local relay did not become ready. Check $RelayErr"
}

$Tunnel = Start-Process -FilePath (Get-Command cloudflared).Source -ArgumentList @(
    "tunnel", "--no-autoupdate", "--url", $RelayUrl
) -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $TunnelOut -RedirectStandardError $TunnelErr

$TunnelUrl = $null
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    $TunnelText = ""
    foreach ($Log in @($TunnelOut, $TunnelErr)) {
        if (Test-Path $Log) { $TunnelText += Get-Content $Log -Raw -ErrorAction SilentlyContinue }
    }
    $Match = [regex]::Match($TunnelText, "https://[a-z0-9-]+\.trycloudflare\.com")
    if ($Match.Success) { $TunnelUrl = $Match.Value; break }
    if ($Tunnel.HasExited) { break }
}
if (-not $TunnelUrl) {
    Stop-Process -Id $Relay.Id -Force -ErrorAction SilentlyContinue
    if (-not $Tunnel.HasExited) { Stop-Process -Id $Tunnel.Id -Force -ErrorAction SilentlyContinue }
    throw "Cloudflare Quick Tunnel did not provide a URL. Check $TunnelErr"
}

# Do not persist a tunnel until both local models answer through the public URL.
if (-not (Test-NexusRelayEndpoint -BaseUrl $TunnelUrl)) {
    Stop-Process -Id $Relay.Id -Force -ErrorAction SilentlyContinue
    if (-not $Tunnel.HasExited) { Stop-Process -Id $Tunnel.Id -Force -ErrorAction SilentlyContinue }
    throw "Cloudflare issued a URL, but the authenticated local relay did not become reachable. Check $TunnelErr."
}
try {
    $null = Test-NexusRelayShowEndpoint -BaseUrl $TunnelUrl -Model "qwen3.5:4b" -Token $Token
    Write-Host "Qwen qwen3.5:4b metadata: PASS"
    $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $TunnelUrl -Model "qwen3.5:4b" -Token $Token
    Write-Host "Qwen qwen3.5:4b inference: PASS"
    $null = Test-NexusRelayShowEndpoint -BaseUrl $TunnelUrl -Model "gemma3:4b" -Token $Token
    Write-Host "Gemma gemma3:4b metadata: PASS"
    $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $TunnelUrl -Model "gemma3:4b" -Token $Token
    Write-Host "Gemma gemma3:4b inference: PASS"
} catch {
    Stop-Process -Id $Relay.Id -Force -ErrorAction SilentlyContinue
    if (-not $Tunnel.HasExited) { Stop-Process -Id $Tunnel.Id -Force -ErrorAction SilentlyContinue }
    throw "A local model failed the public relay smoke test: $($_.Exception.Message). Check Ollama and logs under $LogDir."
}

@{
    RelayPid = $Relay.Id
    TunnelPid = $Tunnel.Id
    TunnelUrl = $TunnelUrl
    StartedAt = (Get-Date).ToString("o")
} | ConvertTo-Json | Set-Content -Path $StatePath -Encoding UTF8

Write-Host ""
Write-Host "Nexus local Qwen relay is running in the background."
Write-Host "You can close this PowerShell window; the relay and tunnel processes will remain running."
Write-Host ""
Write-Host "Copy these Railway variables:"
Write-Host "OLLAMA_BASE_URL=$TunnelUrl"
Write-Host "OLLAMA_API_KEY remains stored in the Windows User variable OLLAMA_RELAY_TOKEN."
Write-Host "Read the secret locally only when updating Railway from the User environment variable."
Write-Host "Do not paste the token into chat or commit it to Git."
Write-Host "OLLAMA_MODEL=qwen3.5:4b"
Write-Host "OLLAMA_QA_MODEL=gemma3:4b"
Write-Host ""
Write-Host "State: $StatePath"
Write-Host "Logs:  $LogDir"
Write-Host "After Windows restarts, run this script again. Quick Tunnel URLs can change."
