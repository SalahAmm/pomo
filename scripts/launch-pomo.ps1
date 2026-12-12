# Pomo desktop launcher: start the production server (hidden) if needed,
# wait until it answers, then open the app in the default browser.
# Data lives in .data\pglite and is never touched by this script.
$ErrorActionPreference = "SilentlyContinue"
$root = Split-Path $PSScriptRoot -Parent
$url = "http://localhost:3000"
$dataDir = Join-Path $root ".data"
$outLog = Join-Path $dataDir "prod-server.log"
$errLog = Join-Path $dataDir "prod-server.err.log"

function Test-Pomo {
  try {
    return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200
  } catch {
    return $false
  }
}

function Test-StaleBuild {
  $buildId = Join-Path $root ".next\BUILD_ID"
  if (-not (Test-Path $buildId)) { return $true }
  $builtAt = (Get-Item $buildId).LastWriteTime
  $newest = Get-ChildItem (Join-Path $root "src") -Recurse -File |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  return $null -ne $newest -and $newest.LastWriteTime -gt $builtAt
}

function Stop-StaleProdServer {
  $conn = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if (-not $conn) { return }
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($conn.OwningProcess)" -ErrorAction SilentlyContinue
  # Only stop a production server ('next start'); a dev server serves fresh
  # code via HMR, so leave it running.
  if ($proc -and $proc.CommandLine -match 'next' -and $proc.CommandLine -match '\bstart\b') {
    Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
  }
}

$stale = Test-StaleBuild
if ($stale -and (Test-Pomo)) {
  Stop-StaleProdServer
}

if (-not (Test-Pomo)) {
  New-Item -ItemType Directory -Force $dataDir | Out-Null

  if ($stale) {
    Push-Location $root
    & pnpm build >> $outLog 2>&1
    Pop-Location
  }

  $nextBin = Join-Path $root "node_modules\next\dist\bin\next"
  Start-Process -FilePath "node" `
    -ArgumentList @($nextBin, "start", "-p", "3000") `
    -WorkingDirectory $root `
    -WindowStyle Hidden `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog

  $deadline = (Get-Date).AddSeconds(60)
  while ((Get-Date) -lt $deadline -and -not (Test-Pomo)) {
    Start-Sleep -Seconds 2
  }
}

if (Test-Pomo) {
  Start-Process $url
} else {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show(
    "Pomo did not start. Details are in .data\prod-server.err.log",
    "Pomo") | Out-Null
}
