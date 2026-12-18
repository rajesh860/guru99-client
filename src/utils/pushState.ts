/**
 * Shared push state (no imports — safe to use from RTK services and React code).
 *   pushActive  — server confirmed /ws/events push (`connected` greeting or any event)
 *   walletReady — wallet snapshot arrived over the socket (page-load /wallet/user-info not needed)
 */
let pushActive = false
let walletReady = false
// casino push (CASINO_BETS_CHANGED / CASINO_ROUND_PL_CHANGED) confirmed by the server
let casinoPush = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

export const isPushActive = () => pushActive
export const isWalletReady = () => walletReady
export const isCasinoPush = () => casinoPush
export function setCasinoPush(v: boolean) {
  if (casinoPush === v) return
  casinoPush = v
  emit()
}
export function setPushActive(v: boolean) {
  if (pushActive === v) return
  pushActive = v
  emit()
}
export function setWalletReady(v: boolean) {
  if (walletReady === v) return
  walletReady = v
  emit()
}
export function subscribePush(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

// rounds for which the server said CASINO_ROUND_PL_CHANGED (key game:roundId) — round-pl is fetched
// for the round open at page load, then only for signalled rounds (a fresh round has no bets).
const signalledRounds = new Set<string>()
let roundsVersion = 0
export const getRoundsVersion = () => roundsVersion
export const isRoundSignalled = (game: string, roundId: string) => signalledRounds.has(`${game}:${roundId}`)
export function markRoundSignalled(game: string, roundId: string) {
  const k = `${game}:${roundId}`
  if (signalledRounds.has(k)) return
  signalledRounds.add(k)
  if (signalledRounds.size > 200) signalledRounds.delete(signalledRounds.values().next().value!)
  roundsVersion++
  emit()
}

// ── casino page snapshot (backend sends my-bets + round-pl on connect when ?game= is in the URL) ──
// Casino pages register their game; the socket reconnects with ?game=<game> to receive the snapshot.
const casinoGames = new Map<string, number>()
let casinoGame = ""
let casinoEpoch = 0
export const getCasinoGame = () => casinoGame
export const getCasinoEpoch = () => casinoEpoch
// games whose snapshot arrived (or the server sent none) → pages stop waiting and use cache / API
const casinoSnapDone = new Set<string>()
export const isCasinoSnapDone = (game: string) => casinoSnapDone.has(game)
export function markCasinoSnapDone(game: string) {
  if (casinoSnapDone.has(game)) return
  casinoSnapDone.add(game)
  emit()
}
export function registerCasinoGame(game: string): () => void {
  const n = casinoGames.get(game) ?? 0
  casinoGames.set(game, n + 1)
  if (n === 0) {
    casinoGame = game
    casinoEpoch++ // first component of this game page → socket reconnects with ?game=
    emit()
  }
  return () => {
    const left = (casinoGames.get(game) ?? 1) - 1
    if (left > 0) {
      casinoGames.set(game, left)
      return
    }
    casinoGames.delete(game)
    casinoSnapDone.delete(game) // next visit waits for a fresh snapshot
    if (casinoGame === game) casinoGame = casinoGames.keys().next().value ?? ""
    emit()
  }
}
