[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$EnvFile,

  [Parameter(Mandatory = $true)]
  [ValidateSet('backend', 'frontend', 'ai')]
  [string]$Service,

  [Parameter(Mandatory = $true)]
  [string]$FlyApp
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $EnvFile -PathType Leaf)) {
  throw "Env file not found: $EnvFile"
}

if (-not (Get-Command flyctl -ErrorAction SilentlyContinue)) {
  throw 'flyctl is required. Install it and run flyctl auth login first.'
}

$keys = @{
  backend = @(
    'DATABASE_URL', 'DIRECT_URL', 'REDIS_URL', 'BACKEND_PUBLIC_URL',
    'FRONTEND_PUBLIC_URL', 'CORS_ALLOWED_ORIGINS', 'CSP_REPORT_ONLY',
    'JWT_ACCESS_SECRET', 'JWT_ACCESS_SECRET_PREVIOUS', 'JWT_REFRESH_SECRET',
    'JWT_REFRESH_SECRET_PREVIOUS', 'WS_TOKEN_SECRET', 'WS_TOKEN_SECRET_PREVIOUS',
    'JWT_ACCESS_TTL_SECONDS', 'JWT_REFRESH_TTL_DAYS', 'JWT_ISSUER', 'JWT_AUDIENCE',
    'ARGON2_MEMORY_KIB', 'ARGON2_ITERATIONS', 'ARGON2_PARALLELISM', 'ARGON2_PEPPER',
    'COOKIE_DOMAIN', 'CSRF_SECRET', 'TOKEN_ENCRYPTION_KEY',
    'TOKEN_ENCRYPTION_KEY_PREVIOUS', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET',
    'GOOGLE_OAUTH_REDIRECT_URI', 'GOOGLE_CALENDAR_REDIRECT_URI', 'AI_SERVICE_URL',
    'AI_INTERNAL_TOKEN', 'AI_REQUEST_TIMEOUT_MS', 'GEMINI_API_KEY',
    'GEMINI_DEFAULT_MODEL', 'GEMINI_REASONING_MODEL', 'GEMINI_IMAGE_MODEL',
    'GEMINI_AUDIO_MODEL', 'TRANSCRIPTION_FALLBACK_PROVIDER',
    'TRANSCRIPTION_FALLBACK_URL', 'AI_DAILY_BUDGET_USD',
    'CLASS_SCRIBE_CONSENT_VERSION', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_PUBLIC', 'R2_BUCKET_PRIVATE',
    'R2_PUBLIC_BASE_URL', 'RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET', 'EMAIL_FROM',
    'MAILCATCHER_SMTP_URL', 'ESKIZ_EMAIL', 'ESKIZ_PASSWORD', 'ESKIZ_BASE_URL',
    'TURNSTILE_SECRET_KEY', 'TURNSTILE_VERIFY_URL', 'SALES_INBOX_EMAIL',
    'SENTRY_DSN', 'SENTRY_RELEASE', 'OTEL_EXPORTER_OTLP_ENDPOINT',
    'OTEL_EXPORTER_OTLP_HEADERS', 'GRAFANA_LOKI_URL', 'GRAFANA_LOKI_USERNAME',
    'GRAFANA_LOKI_API_KEY', 'LOG_LEVEL'
  )
  frontend = @(
    'AUTH_SECRET', 'AUTH_URL', 'NEXT_PUBLIC_API_BASE_URL', 'NEXT_PUBLIC_SOCKET_URL',
    'NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    'NEXT_PUBLIC_PLAUSIBLE_DOMAIN', 'NEXT_PUBLIC_PLAUSIBLE_SCRIPT_SRC',
    'NEXT_PUBLIC_PLAUSIBLE_SCRIPT_INTEGRITY', 'SENTRY_DSN', 'SENTRY_RELEASE',
    'NEXT_PUBLIC_SENTRY_DSN', 'NEXT_PUBLIC_SENTRY_RELEASE', 'NEXT_PUBLIC_ENV',
    'OTEL_EXPORTER_OTLP_ENDPOINT', 'OTEL_EXPORTER_OTLP_HEADERS', 'LOG_LEVEL'
  )
  ai = @(
    'AI_INTERNAL_TOKEN', 'AI_INTERNAL_TOKEN_NEXT', 'GEMINI_API_KEY',
    'GEMINI_DEFAULT_MODEL', 'GEMINI_REASONING_MODEL', 'GEMINI_IMAGE_MODEL',
    'GEMINI_AUDIO_MODEL', 'TRANSCRIPTION_FALLBACK_PROVIDER',
    'TRANSCRIPTION_FALLBACK_URL', 'AI_DAILY_BUDGET_USD', 'SENTRY_DSN',
    'SENTRY_RELEASE', 'OTEL_EXPORTER_OTLP_ENDPOINT', 'OTEL_EXPORTER_OTLP_HEADERS',
    'LOG_LEVEL'
  )
}

$allowed = [System.Collections.Generic.HashSet[string]]::new(
  [string[]]$keys[$Service],
  [System.StringComparer]::Ordinal
)

$selected = foreach ($line in Get-Content -LiteralPath $EnvFile) {
  if ($line -match '^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)=') {
    if ($allowed.Contains($Matches[1])) {
      $line
    }
  }
}

if (-not $selected) {
  throw "No allowlisted values found for $Service in $EnvFile"
}

Write-Host "Staging $Service secrets from $EnvFile for $FlyApp"
$selected | & flyctl secrets import --stage --app $FlyApp
if ($LASTEXITCODE -ne 0) {
  throw "flyctl secrets import failed with exit code $LASTEXITCODE"
}
