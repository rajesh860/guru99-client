/**
 * Relay-aware API / WebSocket base (2026-12-11).
 *
 * guru98 build sets VITE_RELAY_HOST=r1.guru98.co. API + WebSocket traffic then goes through
 * our own Mumbai relay (relay-mumbai-1) instead of the page's host. The page itself can sit
 * behind Cloudflare, but Jio users' API calls stay in India (Cloudflare sends Jio to Singapore).
 *
 * If the relay can't be reached, we fall back to the original VITE_API_BASE_URL /
 * VITE_WS_BASE_URL for RELAY_DOWN_MS in this tab, then try the relay again.
 * Builds without VITE_RELAY_HOST behave exactly as before.
 */

const ORIGINAL_API: string = import.meta.env.VITE_API_BASE_URL || ""
const ORIGINAL_WS: string = import.meta.env.VITE_WS_BASE_URL || ""
const RELAY_HOST: string = String(import.meta.env.VITE_RELAY_HOST || "").trim()

// sessionStorage: survives the 401 handler's localStorage.clear() and is per-tab
const DOWN_KEY = "_rt"
const RELAY_DOWN_MS = 10 * 60 * 1000

function relayMarkedDown(): boolean {
  try {
    return Number(sessionStorage.getItem(DOWN_KEY) || 0) > Date.now()
  } catch {
    return false
  }
}

export function relayActive(): boolean {
  return !!RELAY_HOST && !relayMarkedDown()
}

export function apiBase(): string {
  return relayActive() ? `https://${RELAY_HOST}/api` : ORIGINAL_API
}

export function wsBase(): string {
  return relayActive() ? `wss://${RELAY_HOST}` : ORIGINAL_WS
}

export function markRelayDown(_reason: string): void {
  if (!relayActive()) return
  try {
    sessionStorage.setItem(DOWN_KEY, String(Date.now() + RELAY_DOWN_MS))
  } catch {
    /* private mode etc. — relay stays on, nothing else to do */
  }
}

/** RTK Query error that means "could not reach the server at all" (not an HTTP error). */
function isNetworkFailure(error: unknown): boolean {
  const status = (error as { status?: unknown } | undefined)?.status
  return status === "FETCH_ERROR" || status === "TIMEOUT_ERROR"
}

function isReadOnly(args: unknown): boolean {
  if (typeof args === "string") return true
  const method = String((args as { method?: string } | undefined)?.method || "GET").toUpperCase()
  return method === "GET" || method === "HEAD"
}

/**
 * Run an RTK Query base query against apiBase(). If the relay is unreachable, mark it down
 * and — only for GET/HEAD — retry once on the direct API. Writes (bet place, login …) are never
 * re-sent automatically: the request may already have reached the server, and a silent retry
 * could place a bet twice.
 */
export async function withRelayFallback<R extends { error?: unknown }>(
  args: unknown,
  run: (baseUrl: string) => Promise<R>,
): Promise<R> {
  const viaRelay = relayActive()
  const result = await run(apiBase())
  if (viaRelay && result?.error && isNetworkFailure(result.error)) {
    markRelayDown("api")
    if (isReadOnly(args)) return run(apiBase())
  }
  return result
}

/** Call right after `new WebSocket(...)`: if a relay socket never opens, switch to direct. */
export function watchRelaySocket(ws: WebSocket): void {
  if (!RELAY_HOST || !ws.url.includes(RELAY_HOST)) return
  let opened = false
  ws.addEventListener("open", () => {
    opened = true
  })
  const onFail = () => {
    if (!opened) markRelayDown("websocket")
  }
  ws.addEventListener("error", onFail)
  ws.addEventListener("close", onFail)
}

/** Early check at startup so the first screens already use a working route. */
export function probeRelay(): void {
  if (!relayActive()) return
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 2500)
  fetch(`https://${RELAY_HOST}/api/health`, { signal: ctrl.signal, cache: "no-store" })
    .then(r => {
      if (!r.ok) markRelayDown(`health ${r.status}`)
    })
    .catch(() => markRelayDown("health"))
    .finally(() => clearTimeout(timer))
}
