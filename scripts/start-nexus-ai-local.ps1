$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$GatewayDir = Join-Path $RepoRoot "services/nexus-ai"
$StateDir = Join-Path $env:LOCALAPPDATA "NexusAI"
$StatePath = Join-Path $StateDir "local-relay.json"
$LogDir = Join-Path $StateDir "logs"
$RelayPort = 11435
$RelayUrl = "http://127.0.0.1:$RelayPort"
$OllamaUrl = if ($env:OLLAMA_LOCAL_URL) { $env:OLLAMA_LOCAL_URL.TrimEnd("/") } else { "http://127.0.0.1:11434" }

function Invoke-NexusRelayModelSmokeTest {
    param(
        [Parameter(Mandatory)][string]$BaseUrl,
        [Parameter(Mandatory)][string]$Model,
        [Parameter(Mandatory)][string]$Token
    )
    $Headers = @{ Authorization = "Bearer $Token" }
    $Body = @{
        model = $Model
        messages = @(@{ role = "user"; content = "Reply with the single word OK." })
        stream = $false
        options = @{ temperature = 0; num_predict = 8 }
    } | ConvertTo-Json -Depth 6 -Compress
    $Response = Invoke-RestMethod -Uri "$($BaseUrl.TrimEnd('/'))/api/chat" -Method Post -Headers $Headers -ContentType "application/json" -Body $Body -TimeoutSec 300
    $Content = [string]$Response.message.content
    if ([string]::IsNullOrWhiteSpace($Content)) {
        throw "$Model returned an empty inference response through the relay."
    }
    return $Content.Trim()
}

function Test-NexusRelayEndpoint {
    param([Parameter(Mandatory)][string]$BaseUrl)
    for ($Attempt = 0; $Attempt -lt 15; $Attempt++) {
        try {
            Invoke-WebRequest -Uri "$($BaseUrl.TrimEnd('/'))/api/chat" -Method Post -ContentType "application/json" -Body "{}" -TimeoutSec 5 -ErrorAction Stop | Out-Null
        } catch {
            if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) {
                return $true
            }
        }
        Start-Sleep -Seconds 2
    }
    return $false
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
    if ($Process.CommandLine -notmatch $ExpectedCommandLine) {
        throw "PID $ProcessId is not the expected $Description process. Refusing to stop it."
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

# Reuse only a relay and tunnel that pass real Qwen and Gemma inference checks.
# A live PID alone is not proof that a Cloudflare Quick Tunnel is still reachable.
if (Test-Path $StatePath) {
    try {
        $Old = Get-Content $StatePath -Raw | ConvertFrom-Json
        $OldUrl = [string]$Old.TunnelUrl
        $RelayProc = Get-Process -Id ([int]$Old.RelayPid) -ErrorAction SilentlyContinue
        $TunnelProc = Get-Process -Id ([int]$Old.TunnelPid) -ErrorAction SilentlyContinue
        if ($RelayProc -and $TunnelProc -and $OldUrl -match '^https://[a-z0-9-]+\.trycloudflare\.com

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

# A Quick Tunnel URL is not proof that the remote relay works: verify it, then both models.
try {
    if (-not (Test-NexusRelayEndpoint -BaseUrl $TunnelUrl)) {
        throw "Cloudflare issued a URL, but the relay API did not become reachable."
    }
    $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $TunnelUrl -Model "qwen3.5:4b" -Token $Token
    Write-Host "Qwen qwen3.5:4b inference: PASS"
    $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $TunnelUrl -Model "gemma3:4b" -Token $Token
    Write-Host "Gemma gemma3:4b inference: PASS"
} catch {
    Stop-Process -Id $Relay.Id -Force -ErrorAction SilentlyContinue
    if (-not $Tunnel.HasExited) { Stop-Process -Id $Tunnel.Id -Force -ErrorAction SilentlyContinue }
    throw "Cloudflare produced a URL, but a local model smoke test failed: $($_.Exception.Message). Check Ollama and logs under $LogDir."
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
Write-Host 'Read it locally only when updating Railway: [Environment]::GetEnvironmentVariable("OLLAMA_RELAY_TOKEN", "User")'
Write-Host "Do not paste the token into chat or commit it to Git."
Write-Host "OLLAMA_MODEL=qwen3.5:4b"
Write-Host "OLLAMA_QA_MODEL=gemma3:4b"
Write-Host ""
Write-Host "State: $StatePath"
Write-Host "Logs:  $LogDir"
Write-Host "After Windows restarts, run this script again. Quick Tunnel URLs can change."
) {
            try {
                if (-not (Test-NexusRelayEndpoint -BaseUrl $OldUrl)) {
                    throw "The existing Cloudflare URL does not reach the authenticated local relay."
                }
                $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $OldUrl -Model "qwen3.5:4b" -Token $Token
                $null = Invoke-NexusRelayModelSmokeTest -BaseUrl $OldUrl -Model "gemma3:4b" -Token $Token
                Write-Host "Nexus local relay and Cloudflare tunnel are already healthy."
                Write-Host "Tunnel URL: $OldUrl"
                Write-Host "Qwen qwen3.5:4b inference: PASS"
                Write-Host "Gemma gemma3:4b inference: PASS"
                Write-Host "Set Railway OLLAMA_BASE_URL to this URL if it differs from the configured value."
                exit 0
            } catch {
                Write-Warning "The existing tunnel or a model failed its smoke test. Replacing only the verified Nexus relay processes."
            }
        }
        Stop-NexusOwnedProcess -ProcessId ([int]$Old.RelayPid) -ExpectedCommandLine 'uvicorn.*app\.ollama_relay:app' -Description "Nexus relay"
        Stop-NexusOwnedProcess -ProcessId ([int]$Old.TunnelPid) -ExpectedCommandLine 'cloudflared(?:\.exe)?.*tunnel.*127\.0\.0\.1:11435' -Description "Cloudflare tunnel"
        Remove-Item $StatePath -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    } catch {
        throw "Could not safely recover the previous Nexus relay. $($_.Exception.Message) Check $StatePath and use stop-nexus-ai-local.ps1 only after verifying its recorded PIDs."
    }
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
Write-Host 'Read it locally only when updating Railway: [Environment]::GetEnvironmentVariable("OLLAMA_RELAY_TOKEN", "User")'
Write-Host "Do not paste the token into chat or commit it to Git."
Write-Host "OLLAMA_MODEL=qwen3.5:4b"
Write-Host "OLLAMA_QA_MODEL=gemma3:4b"
Write-Host ""
Write-Host "State: $StatePath"
Write-Host "Logs:  $LogDir"
Write-Host "After Windows restarts, run this script again. Quick Tunnel URLs can change."
