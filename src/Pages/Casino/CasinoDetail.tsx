import { useParams } from "react-router-dom"
import TeenPattiGame from "../../Component/casinoDetail/teenPatti"
import DragonTigerGame from "../../Component/casinoDetail/DragonTiger/DragonTiger20"
import AaaGame from "../../Component/casinoDetail/Aaa/index"
import Lucky7Game from "../../Component/casinoDetail/Lucky7/Lucky7"
import ComingSoon from "../../Component/casinoDetail/ComingSoon"
import CasinoMaintenance from "../../Component/casinoDetail/CasinoMaintenance"
import { LIVE_CASINO_MAINTENANCE } from "./liveCasinoMaintenance"

// Sirf ye tableId playable hain; baaki sab maintenance pe.
// Wapas chalu karne ke liye yahan id add karo: teen20=51, dt20=52, aaa=62
// (Lucky7=53, 32Cards=55, DTL=61, AndarBahar=54/57 abhi maintenance pe)
// 2026-12-04 (user): sirf Teen Patti 20 live; dt20/aaa maintenance pe
const ENABLED_CASINO = ["51", "52", "53", "62"] // 2026-12-07 user: +lucky7 B (53); teen20+dt20+aaa pehle se

const CasinoDetail = () => {
  const { id } = useParams()

  // live casino maintenance: koi bhi table khole to Coming Soon screen
  if (LIVE_CASINO_MAINTENANCE) return <ComingSoon />

  // whitelist gate: whitelist me nahi hai (ya id hi nahi) to maintenance screen
  if (!id || !ENABLED_CASINO.includes(id)) return <CasinoMaintenance />

  if (id === "51")  return <TeenPattiGame />
  if (id === "52")  return <DragonTigerGame />
  if (id === "53")  return <Lucky7Game />
  if (id === "62")  return <AaaGame />

  // yahan tak sirf whitelisted id aati hai; fallback
  return <ComingSoon />
}

export default CasinoDetail
