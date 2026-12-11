import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import "./ResultModal.scss"
import { useGetCasinoResultByRoundIdMutation } from "../../../store/service/casino/casinoServices"
import ResultModalContent3Card from "./teenPatti/ResultModalContent3Card"
import AndarBaharResult from "./andarBhar/AndarBaharResult"
import AAAResult from "./AAAResult"

// Casino RESULT source = oexch (247idhub retire ho gaya). oexch round-API cards
// OBJECT shape me deta hai ({ "Player A": [...], "Player B": [...] }); modal ko
// comma-string chahiye. CORS: api.sky99.co guru98.co origin ko allow karta hai.
const SKY_OEXCH_API = "https://api.sky99.co"

interface ResultModalProps {
  mid: string
  tableId: string
  open: boolean
  setOpen: (open: boolean) => void
}

const ResultModal = ({ mid, tableId, open, setOpen }: ResultModalProps) => {
  const { id } = useParams<{ id: string }>()
  const [trigger, { data, isLoading }] = useGetCasinoResultByRoundIdMutation()

  // teen20 (id 51/57): cards/result ab oexch se lete hain (247idhub dead).
  const isTeen20 = id === "51" || id === "57"
  const [teen20Data, setTeen20Data] = useState<{ data: any[] } | null>(null)
  const [teen20Loading, setTeen20Loading] = useState(false)

  // Fetch result when mid changes
  useEffect(() => {
    if (!mid) return
    if (isTeen20) {
      // oexch raw cards = correct (no suit-rotation); image host accepts them directly.
      setTeen20Loading(true)
      setTeen20Data(null)
      fetch(`${SKY_OEXCH_API}/api/casino/round/teen20/${mid}`)
        .then(r => r.json())
        .then(j => {
          const pa: string[] = j?.cards?.["Player A"] || []
          const pb: string[] = j?.cards?.["Player B"] || []
          // ResultModalContent3Card: cardArr[0,2,4]=Player A, [1,3,5]=Player B
          const cards = [pa[0], pb[0], pa[1], pb[1], pa[2], pb[2]]
            .filter(Boolean)
            .join(",")
          setTeen20Data({
            data: [
              {
                mid: j?.roundId ?? mid,
                win: j?.winner === "Player A" ? "1" : "2",
                cards,
              },
            ],
          })
        })
        .catch(() => setTeen20Data({ data: [] }))
        .finally(() => setTeen20Loading(false))
    } else {
      trigger(mid)
    }
  }, [mid, isTeen20, trigger])

  // Lock body scroll when modal is open
  useEffect(() => {
    document.body.classList.toggle("modal-open-sus", open)
  }, [open])

  // Close modal on ESC
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    if (open) window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [open, setOpen])

  if (!open) return null

  return (
    <div className="modal-overlay" onClick={() => setOpen(false)}>
      <div
        className="modal-container"
        onClick={e => e.stopPropagation()} // Prevent closing on inner click
      >
        <div className="modal-header">
          <div className="game-name">{`Result`}</div>
          <button
            type="button"
            className="close-btn"
            aria-label="Close"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          {(isLoading || teen20Loading) && <p>Loading result...</p>}

          {isTeen20 && teen20Data?.data && (
            <ResultModalContent3Card result={teen20Data.data} />
          )}

          {/* Add other components here */}
          {id === "54" && data?.data && <AndarBaharResult result={data.data} />}
          {/* {id === "52" && data?.data && <DRAGONRules result={data.data} />} */}
          {["54", "55", "53"].includes(id || "") && data?.data && (
            <AAAResult id={id!} result={data.data} />
          )}
          {/* {id === "61" && data?.data && <DTLResult id={id!} result={data.data} />} */}
        </div>
      </div>
    </div>
  )
}

export default ResultModal
