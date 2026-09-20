<#
.SYNOPSIS
  Bring the whole product up locally: Docker backing services + the three app
  processes.

.DESCRIPTION
  `pnpm dev` (turbo run dev) is not usable on Windows for this repo:
    - backend/package.json's dev task uses `node --watch`, which restart-loops
      on Windows and never binds the port;
    - frontend/package.json's dev task hardcodes port 3000.
  This script starts each service the way that actually works, then prints the
  URLs. Safe to re-run — Docker services are idempotent and already-listening
  app ports are left alone.

.PARAMETER SkipInfra
  Don't touch Docker; assume Postgres/Redis/MailHog are already up.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/dev-up.ps1
#>
[CmdletBinding()]
param(
  [switch]$SkipInfra
)

$ErrorActionPreference = 'Stop'

$Root       = Split-Path -Parent $PSScriptRoot
$Compose    = Join-Path $Root 'infrastructure/docker-compose.yml'
$LogDir     = Join-Path $Root '.dev-logs'
$FrontPort  = 3000
$BackPort   = 3001
$AiPort     = 8000

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Test-Port([int]$Port) {
  $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  return $null -ne $c
}

function Start-DevService([string]$Name, [int]$Port, [string]$WorkDir, [string]$Exe, [string[]]$ArgList, [hashtable]$EnvVars) {
  if (Test-Port $Port) {
    Write-Host "  $Name already listening on $Port - left alone" -ForegroundColor DarkGray
    return
  }
  foreach ($k in $EnvVars.Keys) { [Environment]::SetEnvironmentVariable($k, $EnvVars[$k], 'Process') }
  $log = Join-Path $LogDir "$Name.log"
  Start-Process -FilePath $Exe -ArgumentList $ArgList -WorkingDirectory $WorkDir `
    -RedirectStandardOutput $log -RedirectStandardError "$log.err" `
    -WindowStyle Hidden | Out-Null
  Write-Host "  $Name starting on $Port (log: .dev-logs/$Name.log)" -ForegroundColor Cyan
}

# ── 1. Backing services (Docker) ────────────────────────────────────────────
if (-not $SkipInfra) {
  Write-Host "`nDocker backing services..." -ForegroundColor Yellow
  docker compose -f $Compose up -d | Out-Null
  # Compose reports healthy via its own healthchecks; give them a moment.
  for ($i = 0; $i -lt 30; $i++) {
    $states = docker compose -f $Compose ps --format '{{.Health}}'
    if ($states -notmatch 'starting') { break }
    Start-Sleep -Seconds 2
  }
  docker compose -f $Compose ps --format 'table {{.Name}}\t{{.Status}}\t{{.Ports}}'
}

# ── 2. Read shared secrets out of backend/.env for the AI service ───────────
$backendEnv = Join-Path $Root 'backend/.env'
$envMap = @{}
if (Test-Path -LiteralPath $backendEnv) {
  foreach ($line in Get-Content -LiteralPath $backendEnv) {
    if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$') { $envMap[$Matches[1]] = $Matches[2].Trim('"') }
  }
}

# ── 3. App processes ────────────────────────────────────────────────────────
Write-Host "`nApp services..." -ForegroundColor Yellow

Start-DevService -Name 'ai-service' -Port $AiPort `
  -WorkDir (Join-Path $Root 'ai-service') `
  -Exe (Join-Path $Root 'ai-service/.venv/Scripts/python.exe') `
  -ArgList @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', "$AiPort") `
  -EnvVars @{
    ENVIRONMENT       = 'development'
    LOG_LEVEL         = 'info'
    OTEL_SDK_DISABLED = 'true'
    AI_INTERNAL_TOKEN = $envMap['AI_INTERNAL_TOKEN']
    GEMINI_API_KEY    = $envMap['GEMINI_API_KEY']
  }

# WORKER_MODE=both runs the HTTP API and the BullMQ worker in one process, so
# background jobs (AI generation, exports, risk recompute) actually run.
Start-DevService -Name 'backend' -Port $BackPort `
  -WorkDir (Join-Path $Root 'backend') `
  -Exe 'node' `
  -ArgList @('--import=@swc-node/register/esm-register', 'src/main.ts') `
  -EnvVars @{ WORKER_MODE = 'both' }

# Turbopack compiles pages several times faster than webpack and needs less
# memory; `pnpm --filter frontend dev:webpack` is the fallback.
Start-DevService -Name 'frontend' -Port $FrontPort `
  -WorkDir (Join-Path $Root 'frontend') `
  -Exe 'npx.cmd' `
  -ArgList @('next', 'dev', '--turbopack', '-p', "$FrontPort") `
  -EnvVars @{}

# ── 4. Wait for the ports, then print where to go ───────────────────────────
Write-Host "`nWaiting for services to bind..." -ForegroundColor Yellow
$deadline = (Get-Date).AddMinutes(3)
while ((Get-Date) -lt $deadline) {
  if ((Test-Port $AiPort) -and (Test-Port $BackPort) -and (Test-Port $FrontPort)) { break }
  Start-Sleep -Seconds 3
}

foreach ($s in @(@{n='ai-service';p=$AiPort}, @{n='backend';p=$BackPort}, @{n='frontend';p=$FrontPort})) {
  $up = Test-Port $s.p
  $colour = if ($up) { 'Green' } else { 'Red' }
  Write-Host ("  {0,-12} {1,-6} {2}" -f $s.n, $s.p, $(if ($up) { 'listening' } else { 'NOT UP - check .dev-logs' })) -ForegroundColor $colour
}

Write-Host @"

  App        http://localhost:$FrontPort
  API docs   http://localhost:$BackPort/api/v1/docs
  Mail       http://localhost:8025

  teacher@ustoz.test     / Password123!
  superadmin@ustoz.test  / Password123!

  Note: the Next.js dev server compiles each route on first visit, so the very
  first hit on a page can take 20-40s. It is not hung.
"@ -ForegroundColor White
