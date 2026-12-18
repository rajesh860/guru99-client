/**
 * Server push for wallet / bets / team-P&L (backend /ws/events?token=<JWT>).
 *
 *   connected       → push is live: stop polling these endpoints
 *   WALLET_UPDATED  { data: { id, userId, fullName, rateDifference, balance, exposure, … } } — sent on
 *                   connect (snapshot) and on every change → written straight into the
 *                   /wallet/user-info cache. No /wallet/user-info call at all while push works.
 *   BETS_CHANGED    → refetch my-bets (MatchBets tag)
 *   TEAM_PL_CHANGED → refetch team-pl (MatchBets tag)
 *   CASINO_BETS_CHANGED { game, data? }            → data: written into /casino/my-bets cache; else refetch
 *   CASINO_ROUND_PL_CHANGED { game, roundId, data? } → data: written into /casino/round-pl cache; else refetch
 *   Casino pages register their game → socket reconnects with ?game=<game> and the server sends both
 *   as a snapshot right after `connected`, so the page needs no my-bets / round-pl API call at all.
 *
 * Fallbacks keep old behaviour: no snapshot within WALLET_WAIT_MS → normal API call; socket down /
 * old backend → normal polling.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useDispatch } from "react-redux"
import { userList } from "../../store/service/userServices/userServices"
import { wsBase } from "./apiBase"
import {
  getCasinoEpoch,
  getCasinoGame,
  getRoundsVersion,
  isCasinoPush,
  isCasinoSnapDone,
  isPushActive,
  isRoundSignalled,
  isWalletReady,
  markCasinoSnapDone,
  markRoundSignalled,
  registerCasinoGame,
  setCasinoPush,
  setPushActive,
  setWalletReady,
  subscribePush,
} from "./pushState"

const WALLET_WAIT_MS = 2000
// after `connected` on a ?game= socket, how long to wait for the casino snapshot before using the API
const CASINO_SNAP_GRACE_MS = 700
// hard cap for a casino page waiting on the snapshot (socket slow / down)
const CASINO_WAIT_MAX_MS = 2500

/** REST /casino/my-bets also carries `data` (= bets) and pagination.totalPages — pages read `.data`. */
function normalizeCasinoBets(d: any) {
  if (!d || typeof d !== "object" || !Array.isArray(d.bets)) return d
  const p = d.pagination
  return {
    ...d,
    data: Array.isArray(d.data) ? d.data : d.bets,
    pagination: p ? { ...p, totalPages: p.totalPages ?? Math.ceil((p.total ?? 0) / (p.limit || 20)) } : p,
  }
}

export function usePushActive(): boolean {
  return useSyncExternalStore(subscribePush, isPushActive)
}

/** Casino my-bets / round-pl push confirmed (first CASINO_* event, or `connected.features` has "casino"). */
export function useCasinoPushActive(): boolean {
  return useSyncExternalStore(subscribePush, isCasinoPush)
}

/** True while we are still waiting (≤ WALLET_WAIT_MS) for the socket's wallet snapshot. */
export function useWalletWait(enabled: boolean): boolean {
  const ready = useSyncExternalStore(subscribePush, isWalletReady)
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    if (!enabled || ready) return
    const t = setTimeout(() => setTimedOut(true), WALLET_WAIT_MS)
    return () => clearTimeout(t)
  }, [enabled, ready])
  return enabled && !ready && !timedOut
}

/**
 * Casino push live → fetch round-pl only for the round that was open when the component mounted
 * (bets may already exist) and for rounds the server signalled (CASINO_ROUND_PL_CHANGED). A fresh
 * round has no bets, so its P/L would be empty — no call needed.
 */
export function useRoundPlWanted(game: string, roundId: string): boolean {
  const casinoPush = useCasinoPushActive()
  useSyncExternalStore(subscribePush, getRoundsVersion)
  const firstRound = useRef<string>("")
  if (!firstRound.current && roundId) firstRound.current = roundId
  if (!casinoPush) return true
  return !roundId || roundId === firstRound.current || isRoundSignalled(game, roundId)
}

/**
 * Casino page: registers `game` (socket reconnects with ?game= → server sends my-bets + round-pl) and
 * returns true while waiting for that snapshot. Queries pass it as `skip`, so no API call is made
 * unless the snapshot doesn't come (old backend / socket down → API after a short wait).
 */
export function useCasinoSnapWait(game: string): boolean {
  useEffect(() => (game ? registerCasinoGame(game) : undefined), [game])
  const done = useSyncExternalStore(subscribePush, () => (game ? isCasinoSnapDone(game) : true))
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    if (!game || done) return
    const t = setTimeout(() => setTimedOut(true), CASINO_WAIT_MAX_MS)
    return () => clearTimeout(t)
  }, [game, done])
  return !!game && !done && !timedOut
}

/** Push confirmed (fetch on load + on push only). Unknown/old backend/socket down → normal. */
export function pushAwareInterval(active: boolean, normalMs: number): number {
  return active ? 0 : normalMs
}

/** Mount once for logged-in pages (Layout). Keeps one socket per tab. */
export function useEventsSocket(): void {
  const dispatch = useDispatch()

  useEffect(() => {
    let ws: WebSocket | null = null
    let stopped = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let betsTimer: ReturnType<typeof setTimeout> | undefined
    let walletTimer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    let hadConnection = false
    let walletSeenThisConn = false
    let resyncOnOpen = true // false for our own reconnect to switch ?game= (nothing was missed)
    let connGame = "" // ?game= of the current socket
    let casinoSnapSeen = false
    // snapshot = my-bets + round-pl (any order) → only when both are in (or 250ms after the first) do pages stop waiting
    const snapParts = new Set<string>()
    let snapPartTimer: ReturnType<typeof setTimeout> | undefined
    const snapPart = (g: string, part: string) => {
      casinoSnapSeen = true
      snapParts.add(part)
      clearTimeout(snapPartTimer)
      if (snapParts.size >= 2) markCasinoSnapDone(g)
      else snapPartTimer = setTimeout(() => markCasinoSnapDone(g), 250)
    }
    let casinoSnapTimer: ReturnType<typeof setTimeout> | undefined

    const refetchWallet = () =>
      dispatch(userList.endpoints.getUserBalance.initiate(undefined, { forceRefetch: true, subscribe: false }) as any)

    // several bet events can arrive together — refetch once
    const refetchBets = () => {
      clearTimeout(betsTimer)
      betsTimer = setTimeout(() => dispatch(userList.util.invalidateTags(["MatchBets"])), 300)
    }

    const applyWallet = (data: Record<string, unknown>) => {
      const patch = dispatch(
        userList.util.updateQueryData("getUserBalance", undefined, draft => {
          if (draft?.data) Object.assign(draft.data, data)
        }) as any,
      ) as unknown as { patches?: unknown[] }
      if (!patch?.patches?.length) {
        // nothing cached yet (page load) → create the cache entry from the snapshot, no API call
        dispatch(userList.util.upsertQueryData("getUserBalance", undefined, { success: true, data } as any) as any)
      }
      setWalletReady(true)
    }

    const upsertCasinoBets = (game: string, data: any) =>
      dispatch(userList.util.upsertQueryData("getCasinoMyBets", { game }, normalizeCasinoBets(data)) as any)
    const upsertRoundPl = (game: string, roundId: string, data: any) => {
      dispatch(userList.util.upsertQueryData("getCasinoRoundPl", { game, roundId }, data) as any)
      // some pages keep the round id as a number — RTK caches that as a different key
      if (/^\d+$/.test(roundId) && Number.isSafeInteger(Number(roundId)))
        dispatch(userList.util.upsertQueryData("getCasinoRoundPl", { game, roundId: Number(roundId) as any }, data) as any)
    }

    const connect = () => {
      if (stopped) return
      const token = localStorage.getItem("client-token")
      if (!token) {
        retryTimer = setTimeout(connect, 5000)
        return
      }
      walletSeenThisConn = false
      casinoSnapSeen = false
      snapParts.clear()
      clearTimeout(casinoSnapTimer)
      clearTimeout(snapPartTimer)
      connGame = getCasinoGame()
      const gameQs = connGame ? `&game=${encodeURIComponent(connGame)}` : ""
      ws = new WebSocket(`${wsBase()}/ws/events?token=${encodeURIComponent(token)}${gameQs}`)

      ws.onopen = () => {
        attempt = 0
        if (hadConnection && resyncOnOpen) {
          // missed while disconnected: bets now; wallet only if the server doesn't send its snapshot
          dispatch(userList.util.invalidateTags(["MatchBets", "CasinoBets", "CasinoRoundPL"]))
          clearTimeout(walletTimer)
          walletTimer = setTimeout(() => {
            if (!walletSeenThisConn) refetchWallet()
          }, WALLET_WAIT_MS)
        }
        hadConnection = true
        resyncOnOpen = true
      }

      ws.onmessage = ev => {
        let msg: { type?: string; data?: Record<string, unknown>; game?: string; roundId?: string | number; features?: string[] }
        try {
          msg = JSON.parse(String(ev.data))
        } catch {
          return
        }
        switch (msg.type) {
          case "WALLET_UPDATED":
            setPushActive(true)
            walletSeenThisConn = true
            if (msg.data && typeof msg.data === "object") applyWallet(msg.data)
            else refetchWallet()
            break
          case "BETS_CHANGED":
          case "TEAM_PL_CHANGED":
            setPushActive(true)
            refetchBets()
            break
          case "CASINO_BETS_CHANGED":
            setPushActive(true)
            setCasinoPush(true)
            // a bet settled/placed → Completed list (only fetched if its tab is open)
            if (msg.game) dispatch(userList.util.invalidateTags([{ type: "CasinoCompleted", id: msg.game }]))
            if (msg.game && msg.data && typeof msg.data === "object") {
              upsertCasinoBets(msg.game, msg.data) // full data → no API call
              if (msg.game === connGame) {
                snapPart(msg.game, "bets")
              }
            } else if (msg.game) {
              dispatch(userList.util.invalidateTags([{ type: "CasinoBets", id: msg.game }]))
            } // no game + data = all-games snapshot on a non-casino page → nothing to do
            break
          case "CASINO_ROUND_PL_CHANGED":
            setPushActive(true)
            setCasinoPush(true)
            if (msg.game && msg.roundId) {
              const rid = String(msg.roundId)
              markRoundSignalled(msg.game, rid)
              if (msg.data && typeof msg.data === "object") {
                upsertRoundPl(msg.game, rid, msg.data)
                if (msg.game === connGame) snapPart(msg.game, "rpl")
              }
              else dispatch(userList.util.invalidateTags([{ type: "CasinoRoundPL", id: msg.game }]))
            } else if (msg.game) {
              dispatch(userList.util.invalidateTags([{ type: "CasinoRoundPL", id: msg.game }]))
            }
            break
          case "connected": // new backend greets on connect → push is live
            setPushActive(true)
            // live backend (12-11 12:28 UTC) sends CASINO_* pushes → casino polling off as well
            setCasinoPush(true)
            if (connGame) {
              // snapshot follows `connected` within ms; if it doesn't, let the page use the API
              const g = connGame
              casinoSnapTimer = setTimeout(() => {
                if (!casinoSnapSeen) markCasinoSnapDone(g)
              }, CASINO_SNAP_GRACE_MS)
            }
            break
          default:
            break // ping etc.
        }
      }

      ws.onclose = () => {
        ws = null
        if (stopped) return
        // while disconnected, go back to normal polling
        setPushActive(false)
        setCasinoPush(false)
        attempt += 1
        const delay = Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4))
        retryTimer = setTimeout(connect, delay)
      }

      ws.onerror = () => {
        /* onclose handles retry */
      }
    }

    connect()

    // a casino page opened (new game) → reconnect with ?game= so the server sends its snapshot
    let lastEpoch = getCasinoEpoch()
    const unsubCasino = subscribePush(() => {
      const e = getCasinoEpoch()
      if (e === lastEpoch) return
      lastEpoch = e
      if (!getCasinoGame() || stopped) return
      resyncOnOpen = false
      clearTimeout(retryTimer)
      if (ws) {
        ws.onclose = null
        ws.close(1000)
        ws = null
      }
      connect()
    })

    return () => {
      stopped = true
      unsubCasino()
      clearTimeout(casinoSnapTimer)
      clearTimeout(snapPartTimer)
      clearTimeout(retryTimer)
      clearTimeout(betsTimer)
      clearTimeout(walletTimer)
      setPushActive(false)
      setCasinoPush(false)
      setWalletReady(false)
      if (ws) {
        ws.onclose = null
        ws.close(1000)
      }
    }
  }, [dispatch])
}
