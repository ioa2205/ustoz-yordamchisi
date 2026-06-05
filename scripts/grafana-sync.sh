#!/usr/bin/env sh
set -eu

: "${GRAFANA_URL:?Set GRAFANA_URL}"
: "${GRAFANA_API_TOKEN:?Set GRAFANA_API_TOKEN}"
: "${MIMIR_DS_UID:?Set MIMIR_DS_UID}"

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"

for dashboard in system ai realtime; do
  payload="$(mktemp)"
  rendered="$(mktemp)"
  trap 'rm -f "$payload" "$rendered"' EXIT
  envsubst < "$ROOT_DIR/infrastructure/grafana/$dashboard.json" > "$rendered"
  printf '{"dashboard":' > "$payload"
  cat "$rendered" >> "$payload"
  printf ',"overwrite":true}\n' >> "$payload"
  curl --fail --silent --show-error \
    --request POST \
    --header "Authorization: Bearer $GRAFANA_API_TOKEN" \
    --header "Content-Type: application/json" \
    --data-binary "@$payload" \
    "$GRAFANA_URL/api/dashboards/db"
  rm -f "$payload" "$rendered"
  trap - EXIT
done
