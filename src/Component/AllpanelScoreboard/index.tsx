// 2026-10-29: allpanel (riceexch / allpanelexch9) jaisa EXACT scoreboard.
// Allpanel panel khud yahi karta hai: SCOREBOARD_EMBED_CONFIG.scoreboardEmbedOrigin + "/embed/<gmid>?theme=light"
// ka iframe + "scoreboard:resize" postMessage se auto-height. Embed CloudFront pe hai (Cloudflare nahi,
// login nahi), frame-ancestors * aur allowPublicFraming:true hai — isliye guru domain pe bhi chalta hai.
// Jis match ka data embed pe nahi (e.g. WBBL → "Score unavailable", height < 100) wahan `fallback` dikhao.
import { useEffect, useRef, useState, type ReactNode } from "react"

const EMBED_ORIGIN = "https://dzfytm4o128av.cloudfront.net"
const UNAVAILABLE_MAX_H = 100 // "Score unavailable" box: mobile 48px, desktop 71px; asli scoreboard 130px+

// Panel ka fallbackEmbedHeight (jab tak iframe apni height na bheje)
const fallbackHeight = (w: number) => (!Number.isFinite(w) || w <= 0 ? 180 : w <= 480 ? 130 : w <= 768 ? 162 : w < 1100 ? 180 : 240)

interface Props {
  gmid: string | number
  theme?: "light" | "dark"
  accent?: string // project ka brand color (frame border)
  fallback?: ReactNode
  // 2026-10-31: parent ko batao kab fallback chahiye — purani score APIs sirf tab poll hon
  onUnavailableChange?: (unavailable: boolean) => void
}

const AllpanelScoreboard = ({ gmid, theme = "light", accent, fallback = null, onUnavailableChange }: Props) => {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    setHeight(null)
    setUnavailable(false)
    const frame = frameRef.current
    if (!frame) return
    let tries = 0
    let connected = false
    let timer: number | undefined
    let naTimer: number | undefined

    const connect = () => {
      if (connected || !frame.contentWindow) return
      frame.contentWindow.postMessage({ type: "scoreboard:resize:connect", version: 1 }, EMBED_ORIGIN)
      if (++tries < 20) timer = window.setTimeout(connect, 500)
    }
    const onMessage = (e: MessageEvent) => {
      const d = e.data
      if (e.origin !== EMBED_ORIGIN || e.source !== frame.contentWindow) return
      if (!d || typeof d !== "object" || d.type !== "scoreboard:resize" || d.version !== 1) return
      const h = Number(d.height)
      if (!Number.isInteger(h) || h < 48 || h > 1400) return
      connected = true
      window.clearTimeout(timer)
      setHeight(h)
      // Chhoti height thodi der tike to hi "unavailable" maano (loading state me flip na ho)
      window.clearTimeout(naTimer)
      if (h < UNAVAILABLE_MAX_H) naTimer = window.setTimeout(() => setUnavailable(true), 2500)
      else setUnavailable(false)
    }
    const onLoad = () => { tries = 0; connected = false; connect() }

    window.addEventListener("message", onMessage)
    frame.addEventListener("load", onLoad)
    connect()
    return () => {
      window.removeEventListener("message", onMessage)
      frame.removeEventListener("load", onLoad)
      window.clearTimeout(timer)
      window.clearTimeout(naTimer)
    }
  }, [gmid, theme])

  useEffect(() => { onUnavailableChange?.(!gmid || unavailable) }, [gmid, unavailable, onUnavailableChange])

  if (!gmid) return <>{fallback}</>

  const w = boxRef.current?.getBoundingClientRect().width ?? window.innerWidth
  const h = height ?? fallbackHeight(w)

  return (
    <>
      {unavailable && fallback}
      <div
        ref={boxRef}
        style={unavailable
          ? { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0, pointerEvents: "none" }
          : {
              width: "100%", marginBottom: "12px", borderRadius: "8px", overflow: "hidden",
              background: theme === "dark" ? "#0b1220" : "#fff",
              border: accent ? `1px solid ${accent}` : undefined,
              boxShadow: accent ? `0 0 0 1px ${accent}33, 0 4px 10px rgba(0,0,0,0.25)` : undefined,
            }}
      >
        <iframe
          ref={frameRef}
          key={`${gmid}-${theme}`}
          src={`${EMBED_ORIGIN}/embed/${encodeURIComponent(String(gmid))}?theme=${theme}`}
          title="Scoreboard"
          loading="eager"
          referrerPolicy="no-referrer"
          style={{ width: "100%", height: `${h}px`, border: 0, display: "block" }}
        />
      </div>
    </>
  )
}

export default AllpanelScoreboard
