param(
  [ValidateRange(1024, 65535)]
  [int]$Port = 4173
)

$ErrorActionPreference = 'Stop'
$ServerScript = Join-Path $PSScriptRoot 'serve.mjs'
$WebRoot = Join-Path $PSScriptRoot 'www'

if (-not (Test-Path -LiteralPath $ServerScript -PathType Leaf)) {
  throw 'serve.mjs is missing. Extract the entire experimental build ZIP before running this script.'
}
if (-not (Test-Path -LiteralPath (Join-Path $WebRoot 'index.html') -PathType Leaf)) {
  throw 'www/index.html is missing. Extract the entire experimental build ZIP before running this script.'
}

$Node = Get-Command node -ErrorAction SilentlyContinue
if (-not $Node) {
  throw 'Node.js 22.12 or newer is required. Install Node.js, reopen PowerShell, then run this script again.'
}

$VersionText = (& $Node.Source --version).Trim()
if ($VersionText -notmatch '^v(\d+)\.(\d+)\.(\d+)') {
  throw "Could not determine the Node.js version: $VersionText"
}
$Major = [int]$Matches[1]
$Minor = [int]$Matches[2]
if (($Major -lt 22) -or ($Major -eq 22 -and $Minor -lt 12)) {
  throw "Node.js 22.12 or newer is required. Detected $VersionText"
}

$Url = "http://127.0.0.1:$Port/?preview=city"
$env:ASTRIX_PREVIEW_PORT = [string]$Port
$ServerProcess = $null

try {
  $Arguments = '"' + $ServerScript + '"'
  $ServerProcess = Start-Process -FilePath $Node.Source -ArgumentList $Arguments -PassThru -WindowStyle Hidden

  $Ready = $false
  for ($Attempt = 0; $Attempt -lt 40; $Attempt++) {
    if ($ServerProcess.HasExited) {
      throw "The preview server exited unexpectedly (code $($ServerProcess.ExitCode))."
    }
    $Client = [System.Net.Sockets.TcpClient]::new()
    try {
      $Connect = $Client.BeginConnect('127.0.0.1', $Port, $null, $null)
      if ($Connect.AsyncWaitHandle.WaitOne(250) -and $Client.Connected) {
        $Client.EndConnect($Connect)
        $Ready = $true
        break
      }
    } catch {
      # The server is still starting; retry briefly.
    } finally {
      $Client.Dispose()
    }
    Start-Sleep -Milliseconds 250
  }

  if (-not $Ready) {
    throw "The preview server did not become ready on port $Port. Another app may already be using that port."
  }

  Write-Host ''
  Write-Host 'ASTRIX Pocket Worlds experimental build is running locally.' -ForegroundColor Cyan
  Write-Host "City preview: $Url" -ForegroundColor Green
  Write-Host 'This build uses a separate localhost browser origin and does not deploy or edit production data.'
  Write-Host 'Keep this PowerShell window open. Press Enter here to stop the preview server.'
  Start-Process $Url | Out-Null
  [void](Read-Host)

} finally {
  if ($ServerProcess -and -not $ServerProcess.HasExited) {
    Stop-Process -Id $ServerProcess.Id -Force -ErrorAction SilentlyContinue
  }
  Remove-Item Env:ASTRIX_PREVIEW_PORT -ErrorAction SilentlyContinue
}
