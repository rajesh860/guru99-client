import { useRef } from "react"
import { isDemoUser, DemoTvBlocked } from "../../../utils/demo"

// qnsports table id -> sky99 casino TV game key. Player EK URL pe: https://tv.sky99.co/casino/<game>
// (sabhi projects yahi URL iframe me kholte hain — same-origin HLS, CORS ki dikkat nahi).
// sky99 relay (nano-relay-bet99) inhi tables ko 24x7 scrape karta hai.
// Jo id yahan nahi hai (jaise 3034 = 32 Card B, 3053 = Andar Bahar 20),
// uske liye pehle jaisa qnsports iframe hi dikhta hai.
const QN_TO_SKY: Record<string, string> = {
  "3030": "teen20",
  "3031": "teen1",
  "3032": "lucky7eu",
  "3035": "dt20",
  "3043": "abj",
  "3055": "card32",
  "3056": "aaa",
  "3034": "card32eu", // 2026-09-26: 32 Card B — sky99 relay pe add kiya
  "3053": "ab20", // 2026-10-20: Andar Bahar 20 — sky99 relay pe add kiya
}

// LOCAL-DEV: tv.sky99.co localhost referer pe 403 deta -> dev me vite proxy (/xtv, vite.config.ts).
// Build (prod) me hamesha seedha tv.sky99.co.
const CASINO_TV_URL = import.meta.env.DEV ? "/xtv" : "https://tv.sky99.co/casino"

interface CasinoVideoProps {
  qnId: string | number
  title?: string
  // 2026-12-07: TV ke right-bottom par circular countdown ring overlay (admin jaisa).
  // secsLeft = round me bache seconds (ws autotime se). undefined = ring nahi dikhega.
  secsLeft?: number
}

// ── Circular countdown ring overlay (TV ke right-bottom corner par) ──
// green → amber (≤5s) → red (closed); closed hone pe center me blinking "CLOSED".
function CountdownRing({ secsLeft, maxRef }: { secsLeft: number; maxRef: React.MutableRefObject<number> }) {
  const R = 23
  const CIRC = 2 * Math.PI * R
  if (secsLeft > maxRef.current) maxRef.current = secsLeft
  const total = maxRef.current || secsLeft || 1
  const isClosed = secsLeft <= 0
  const pct = isClosed ? 0 : Math.max(0, Math.min(1, secsLeft / total))
  const urgent = !isClosed && secsLeft <= 5
  const ringColor = isClosed ? "#ef4444" : urgent ? "#f59e0b" : "#22c55e"
  return (
    <div
      className="sky-cd-ring"
      style={{
        position: "absolute", right: 12, bottom: 12, zIndex: 6,
        width: 58, height: 58, borderRadius: "50%",
        display: "grid", placeItems: "center",
        background: "rgba(2,6,23,.55)", backdropFilter: "blur(3px)",
        boxShadow: "0 2px 12px rgba(0,0,0,.55)",
        animation: (urgent || isClosed) ? "skyCdPulse 1s ease-in-out infinite" : "none",
      }}
    >
      <svg width="58" height="58" viewBox="0 0 58 58" style={{ position: "absolute", transform: "rotate(-90deg)" }}>
        <circle cx="29" cy="29" r={R} fill="none" stroke="rgba(148,163,184,.25)" strokeWidth="4" />
        <circle
          cx="29" cy="29" r={R} fill="none" stroke={ringColor} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={CIRC} strokeDashoffset={(1 - pct) * CIRC}
          style={{ transition: "stroke-dashoffset 1s linear, stroke .3s", filter: `drop-shadow(0 0 5px ${ringColor})` }}
        />
      </svg>
      <div style={{ textAlign: "center", lineHeight: 1 }}>
        {isClosed ? (
          <span style={{ color: "#f87171", fontSize: 10, fontWeight: 800, letterSpacing: .3, animation: "skyCdBlink 1s ease-in-out infinite" }}>
            CLOSED
          </span>
        ) : (
          <>
            <div style={{ color: "#f8fafc", fontSize: 18, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{secsLeft}</div>
            <div style={{ color: "#cbd5e1", fontSize: 7, fontWeight: 700, letterSpacing: 1 }}>SEC</div>
          </>
        )}
      </div>
    </div>
  )
}

const CD_KEYFRAMES = `@keyframes skyCdPulse{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,.4)}50%{box-shadow:0 0 0 7px rgba(245,158,11,0)}}@keyframes skyCdBlink{0%,100%{opacity:1}50%{opacity:.25}}`

export default function CasinoVideo({ qnId, title, secsLeft }: CasinoVideoProps) {
  const maxRef = useRef(0)
  // demo login pe casino TV nahi
  if (isDemoUser()) return <DemoTvBlocked />
  const game = QN_TO_SKY[String(qnId)]
  const inner = game ? (
    <iframe
      src={`${CASINO_TV_URL}/${game}?sound=1`}
      title={title}
      className="sky-casino-video"
      style={{ border: 0 }}
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
    />
  ) : (
    <iframe
      src={`https://alpha-g.qnsports.live/route/rih2.php?id=${qnId}`}
      title={title}
      allowFullScreen
    />
  )

  // secsLeft na mile to purana behaviour (bare iframe)
  if (secsLeft === undefined) return inner

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", display: "block" }}>
      <style>{CD_KEYFRAMES}</style>
      {inner}
      <CountdownRing secsLeft={secsLeft} maxRef={maxRef} />
    </div>
  )
}
