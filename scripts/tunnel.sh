#!/usr/bin/env bash
# Cloudflare Quick Tunnel for this app: Bun API + frontend, then cloudflared → trycloudflare.com.
#
# Usage: scripts/tunnel.sh dev|prod
#   dev  — Vite dev server (same as before).
#   prod — vite build --mode tunnel, then vite preview + Bun with .env.production.
#
# Many networks block QUIC — default TUNNEL_TRANSPORT_PROTOCOL=http2. Override: export TUNNEL_TRANSPORT_PROTOCOL=auto
# Press Ctrl+C to stop.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MODE="${1:-}"
[[ "$MODE" == "dev" || "$MODE" == "prod" ]] || {
	echo "usage: $(basename "$0") dev|prod" >&2
	exit 1
}

VITE_PORT="${VITE_PORT:-5173}"
PREVIEW_PORT="${PREVIEW_PORT:-4173}"
export TUNNEL_API_PORT="${TUNNEL_API_PORT:-3002}"

RED='\033[0;31m'
GRN='\033[0;32m'
YLW='\033[1;33m'
DIM='\033[2m'
RST='\033[0m'

die() { echo -e "${RED}error:${RST} $*" >&2; exit 1; }
info() { echo -e "${GRN}==>${RST} $*"; }
warn() { echo -e "${YLW}warn:${RST} $*"; }
note() { echo -e "${DIM}    $*${RST}"; }

command -v curl >/dev/null 2>&1 || die "curl is required."

if [[ "$MODE" == "prod" ]] && [[ ! -f "$ROOT/server/.env.production" ]]; then
	die "Missing server/.env.production — create it (see server/.env.example)."
fi

# --- Bun ---
if [[ -n "${BUN:-}" ]]; then
	:
elif command -v bun >/dev/null 2>&1; then
	BUN="$(command -v bun)"
elif [[ -x "${HOME}/.bun/bin/bun" ]]; then
	BUN="${HOME}/.bun/bin/bun"
else
	die "Bun not found. Install: https://bun.sh"
fi

# --- cloudflared ---
CLOUDFLARED="${CLOUDFLARED:-}"
if [[ -z "$CLOUDFLARED" ]] && command -v cloudflared >/dev/null 2>&1; then
	CLOUDFLARED="$(command -v cloudflared)"
elif [[ -z "$CLOUDFLARED" ]] && [[ -x "${HOME}/.local/bin/cloudflared" ]]; then
	CLOUDFLARED="${HOME}/.local/bin/cloudflared"
fi

install_cloudflared_linux() {
	local arch url
	arch="$(uname -m)"
	case "$arch" in
		x86_64) url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64" ;;
		aarch64 | arm64) url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64" ;;
		*) die "Unsupported Linux arch: $arch." ;;
	esac
	mkdir -p "${HOME}/.local/bin"
	info "Downloading cloudflared → ${HOME}/.local/bin/cloudflared …"
	curl -fsSL -o "${HOME}/.local/bin/cloudflared" "$url"
	chmod +x "${HOME}/.local/bin/cloudflared"
	CLOUDFLARED="${HOME}/.local/bin/cloudflared"
}

if [[ -z "$CLOUDFLARED" ]] || [[ ! -x "$CLOUDFLARED" ]]; then
	case "$(uname -s)" in
		Linux) install_cloudflared_linux ;;
		Darwin) die "Install cloudflared: brew install cloudflared" ;;
		*) die "Install cloudflared from https://github.com/cloudflare/cloudflared/releases" ;;
	esac
fi
"$CLOUDFLARED" version >/dev/null || die "cloudflared not working: $CLOUDFLARED"

kill_tcp_port() {
	local port=$1
	local label=${2:-}
	[[ "$port" =~ ^[0-9]+$ ]] || return 0
	if command -v fuser >/dev/null 2>&1; then
		if fuser "${port}/tcp" >/dev/null 2>&1; then
			info "Stopping process on port ${port}${label:+ ${YLW}}${label}${RST}…"
			fuser -k -TERM "${port}/tcp" 2>/dev/null || true
			sleep 0.4
			fuser -k -KILL "${port}/tcp" 2>/dev/null || true
			sleep 0.2
		fi
		return 0
	fi
	if command -v lsof >/dev/null 2>&1; then
		local pids
		pids=$(lsof -ti "tcp:${port}" -sTCP:LISTEN 2>/dev/null || true)
		if [[ -n "${pids}" ]]; then
			info "Stopping PID(s) on port ${port}${label:+ ${YLW}}${label}${RST}: ${pids}"
			kill -TERM ${pids} 2>/dev/null || true
			sleep 0.4
			kill -KILL ${pids} 2>/dev/null || true
			sleep 0.2
		fi
		return 0
	fi
	warn "Install ${YLW}psmisc${RST} (${YLW}fuser${RST}) or ${YLW}lsof${RST} so this script can free busy ports."
}

if [[ "$MODE" == "dev" ]]; then
	info "Mode: ${YLW}dev${RST} (Vite dev + server .env.development)"
	info "Clearing ports ${TUNNEL_API_PORT} (API), ${VITE_PORT} (Vite), cloudflared metrics…"
	kill_tcp_port "$TUNNEL_API_PORT" "API"
	kill_tcp_port "$VITE_PORT" "Vite"
else
	info "Mode: ${YLW}prod${RST} (build + vite preview + server .env.production)"
	info "Clearing ports ${TUNNEL_API_PORT} (API), ${PREVIEW_PORT} (preview), cloudflared metrics…"
	kill_tcp_port "$TUNNEL_API_PORT" "API"
	kill_tcp_port "$PREVIEW_PORT" "preview"
fi
for m in 20241 20242 20243 20244 20245; do
	kill_tcp_port "$m" "cloudflared-metrics"
done

SERVER_PID=""
CLIENT_PID=""
CF_PID=""
TAIL_PID=""
CF_LOG=""

cleanup() {
	local ec=$?
	trap - EXIT INT TERM
	[[ -n "${CF_LOG}" ]] && rm -f "${CF_LOG}"
	[[ -n "${TAIL_PID:-}" ]] && kill "${TAIL_PID}" 2>/dev/null || true
	[[ -n "${CF_PID:-}" ]] && kill "${CF_PID}" 2>/dev/null || true
	[[ -n "${CLIENT_PID:-}" ]] && kill "${CLIENT_PID}" 2>/dev/null || true
	[[ -n "${SERVER_PID:-}" ]] && kill "${SERVER_PID}" 2>/dev/null || true
	wait 2>/dev/null || true
	exit "${ec}"
}
trap cleanup EXIT INT TERM

wait_http() {
	local url=$1
	local name=$2
	local max=${3:-90}
	local i=0
	while ((i < max)); do
		if curl -sf "$url" >/dev/null 2>&1; then
			return 0
		fi
		sleep 1
		((i++)) || true
	done
	die "Timed out waiting for $name ($url)"
}

API_URL="http://127.0.0.1:${TUNNEL_API_PORT}/api/ping"

if [[ "$MODE" == "dev" ]]; then
	TUNNEL_HTTP_PORT="$VITE_PORT"
	CLIENT_URL="http://127.0.0.1:${TUNNEL_HTTP_PORT}/"
	FRONTEND_LABEL="Vite dev"

	info "Starting Bun API (${YLW}.env.development${RST}) on port ${YLW}${TUNNEL_API_PORT}${RST} …"
	(
		cd "$ROOT/server"
		exec env PORT="$TUNNEL_API_PORT" "$BUN" --env-file .env.development src/index.ts
	) &
	SERVER_PID=$!

	wait_http "$API_URL" "API" 90
	info "API is up."

	info "Starting ${FRONTEND_LABEL} (${YLW}tunnel${RST} mode, ${YLW}--host${RST}) …"
	(
		cd "$ROOT/client"
		export TUNNEL_API_PORT
		if [[ -f node_modules/vite/bin/vite.js ]] && command -v node >/dev/null 2>&1; then
			exec node node_modules/vite/bin/vite.js dev --host --port "$TUNNEL_HTTP_PORT" --mode tunnel
		else
			exec env TUNNEL_API_PORT="$TUNNEL_API_PORT" "$BUN" run dev -- --host --port "$TUNNEL_HTTP_PORT" --mode tunnel
		fi
	) &
	CLIENT_PID=$!
else
	TUNNEL_HTTP_PORT="$PREVIEW_PORT"
	CLIENT_URL="http://127.0.0.1:${TUNNEL_HTTP_PORT}/"
	FRONTEND_LABEL="Vite preview (production build)"

	info "Building client (${YLW}vite build --mode tunnel${RST}) …"
	(
		cd "$ROOT/client"
		export TUNNEL_API_PORT
		exec "$BUN" run build -- --mode tunnel
	)

	info "Starting Bun API (${YLW}.env.production${RST}) on port ${YLW}${TUNNEL_API_PORT}${RST} …"
	(
		cd "$ROOT/server"
		exec env PORT="$TUNNEL_API_PORT" "$BUN" --env-file .env.production src/index.ts
	) &
	SERVER_PID=$!

	wait_http "$API_URL" "API" 90
	info "API is up."

	info "Starting ${FRONTEND_LABEL} on port ${YLW}${TUNNEL_HTTP_PORT}${RST} …"
	(
		cd "$ROOT/client"
		export TUNNEL_API_PORT
		if [[ -f node_modules/vite/bin/vite.js ]] && command -v node >/dev/null 2>&1; then
			exec node node_modules/vite/bin/vite.js preview --host --port "$TUNNEL_HTTP_PORT"
		else
			exec env TUNNEL_API_PORT="$TUNNEL_API_PORT" "$BUN" run preview -- --host --port "$TUNNEL_HTTP_PORT"
		fi
	) &
	CLIENT_PID=$!
fi

wait_http "$CLIENT_URL" "$FRONTEND_LABEL" 120

info "Checking frontend → API proxy …"
if ! curl -sf "http://127.0.0.1:${TUNNEL_HTTP_PORT}/api/ping" | grep -q '"ok"'; then
	die "GET http://127.0.0.1:${TUNNEL_HTTP_PORT}/api/ping must return {\"ok\":true}."
fi
info "Proxy OK."

CF_PUBLIC_URL=""

export TUNNEL_TRANSPORT_PROTOCOL="${TUNNEL_TRANSPORT_PROTOCOL:-http2}"
CF_LOG="$(mktemp)"
CLOUDFLARED_LOGLEVEL="${CLOUDFLARED_LOGLEVEL:-info}"
info "Using ${YLW}TUNNEL_TRANSPORT_PROTOCOL=${TUNNEL_TRANSPORT_PROTOCOL}${RST} (default ${YLW}http2${RST} = TCP; set ${YLW}auto${RST} for QUIC)."
info "Starting ${YLW}cloudflared${RST} (log level ${YLW}${CLOUDFLARED_LOGLEVEL}${RST})."

"$CLOUDFLARED" tunnel \
	--url "http://127.0.0.1:${TUNNEL_HTTP_PORT}" \
	--edge-ip-version 4 \
	--retries 10 \
	--no-autoupdate \
	--loglevel "$CLOUDFLARED_LOGLEVEL" \
	>>"$CF_LOG" 2>&1 &
CF_PID=$!

tail -f "$CF_LOG" &
TAIL_PID=$!

REGISTERED=0
for _ in $(seq 1 240); do
	if grep -q "Registered tunnel connection" "$CF_LOG" 2>/dev/null; then
		REGISTERED=1
		break
	fi
	if ! kill -0 "$CF_PID" 2>/dev/null; then
		kill "$TAIL_PID" 2>/dev/null || true
		TAIL_PID=""
		echo ""
		cat "$CF_LOG"
		die "cloudflared exited before connecting — check outbound TCP 443 (and UDP if using QUIC) to Cloudflare."
	fi
	sleep 0.5
done

if [[ "$REGISTERED" -ne 1 ]]; then
	kill "$TAIL_PID" 2>/dev/null || true
	TAIL_PID=""
	cat "$CF_LOG"
	die "Timed out waiting for Registered tunnel connection in cloudflared logs."
fi

CF_PUBLIC_URL=$(grep -oE 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' "$CF_LOG" | head -1 || true)
if [[ -z "$CF_PUBLIC_URL" ]]; then
	kill "$TAIL_PID" 2>/dev/null || true
	TAIL_PID=""
	cat "$CF_LOG"
	die "Could not parse trycloudflare.com URL from cloudflared output."
fi

echo ""
CF_HOST="${CF_PUBLIC_URL#https://}"
CF_HOST="${CF_HOST#http://}"
CF_HOST="${CF_HOST%%/*}"

info "Tunnel is up. Optional check: public hostname DNS + HTTPS (HTTP ${YLW}000${RST} = no TCP/TLS response yet — can happen for a minute)."

sleep 5

DNS_READY=0
for _ in $(seq 1 45); do
	if getent ahosts "$CF_HOST" >/dev/null 2>&1 || getent hosts "$CF_HOST" >/dev/null 2>&1; then
		DNS_READY=1
		break
	fi
	sleep 1
done
if [[ "$DNS_READY" -ne 1 ]]; then
	warn "DNS for ${CF_HOST} is not resolving here yet — the link can still work in a browser once DNS propagates."
fi

edge_http_code() {
	curl --ipv4 --http1.1 --noproxy '*' \
		-sS -o /dev/null -w "%{http_code}" \
		--connect-timeout 20 --max-time 45 \
		"${CF_PUBLIC_URL}/" 2>/dev/null || echo 000
}

EDGE_OK=0
LAST_CODE=""
for attempt in $(seq 1 40); do
	code=$(edge_http_code)
	[[ "$code" =~ ^[0-9]{3}$ ]] || code=000
	if [[ "$code" =~ ^[23][0-9][0-9]$ ]] || [[ "$code" =~ ^4[0-9][0-9]$ ]]; then
		EDGE_OK=1
		info "Edge check OK (HTTP ${code})."
		break
	fi
	if [[ "$code" != "$LAST_CODE" ]] || ((attempt == 1)) || ((attempt % 12 == 0)); then
		note "try ${attempt}/40: HTTP ${code} — ${YLW}000${RST} usually means DNS/proxy; wait or open the URL in a browser."
	fi
	LAST_CODE=$code
	sleep 2
done

echo ""
info "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
info "Open this URL: ${GRN}${CF_PUBLIC_URL}${RST}"
info "(${MODE}: ${FRONTEND_LABEL} on :${TUNNEL_HTTP_PORT} → API on :${TUNNEL_API_PORT})"
if [[ "$EDGE_OK" -ne 1 ]]; then
	warn "Automated curl check did not get a stable HTTP code — try the link in a browser. Wait 30–60s if you see ${YLW}1033${RST}."
fi
info "Press Ctrl+C to stop API, frontend, and cloudflared."
info "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

wait "$CF_PID"
