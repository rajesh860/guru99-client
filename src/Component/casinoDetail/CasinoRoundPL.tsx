import { useGetCasinoRoundPlQuery } from "../../../store/service/userServices/userServices"
import { useCasinoPushActive, pushAwareInterval, useRoundPlWanted, useCasinoSnapWait } from "../../utils/eventsSocket"

/* eslint-disable @typescript-eslint/no-explicit-any -- round-pl book shape is untyped */

// 2026-12-06 (user): casino P/L sky jaisa — per-runner round P/L backend ke
// /casino/round-pl?game&roundId se. Response: { book: { "<runner>": pl }, totalBets }.
// book[runnerName] = net P/L agar wo runner jeete. RTK same {game,roundId} ko dedupe karta.
const CasinoRoundPL = ({ game, roundId, name }: { game: string; roundId: string; name: string }) => {
  const casinoPush = useCasinoPushActive() // socket CASINO_* → no polling
  const casinoWait = useCasinoSnapWait(game) // page-load data comes over the socket
  const roundPlWanted = useRoundPlWanted(game, roundId) // new round: fetch only after a socket signal
  const { data } = useGetCasinoRoundPlQuery(
    { game, roundId },
    { skip: !game || !roundId || !roundPlWanted || casinoWait, pollingInterval: pushAwareInterval(casinoPush, 1500), refetchOnMountOrArgChange: !casinoPush },
  )
  const d: any = data
  if (!d?.totalBets) return null
  const pl = d.book?.[name]
  if (pl == null) return null
  const color = pl > 0 ? "#00e676" : pl < 0 ? "#ff5252" : "#9aa3b2"
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color }}>
      {pl > 0 ? "+" : ""}{Number(pl).toFixed(2)}
    </span>
  )
}

export default CasinoRoundPL
