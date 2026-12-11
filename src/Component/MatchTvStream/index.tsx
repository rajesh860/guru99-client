import React, { useEffect, useState } from "react"
import { isDemoUser, DemoTvBlocked } from "../../utils/demo"

// Match live TV — sky99 ke match-TV pipeline se.
// 2026-11-27: pehle yahan apna /hls-start (provider=allpanel, CONVERT) +
// SkyCasinoStream (`match-<gmid>` convert HLS) flow tha — lekin match-TV ab
// DIRECT GLIVE url (convert-free) pe chala gaya, to convert HLS KHAALI = black
// screen. Aur har client viewer ka /hls-start alag convert capture start kar
// deta (load bomb). Ab seedha iframe https://sky99.co/tv/<matchId> — sky99 client
// ka TV player jo hls-start -> DIRECT GLIVE -> ping sab khud (ek shared capture)
// handle karta. Match se pehle countdown (start time sky99 score API / guru list se).
// LOCAL-DEV: sky99.co/tv only opens for an allowed Origin (drpapaya.app), 403s on
// localhost -> dev uses the vite proxy (/mtv, vite.config.ts) which spoofs it.
const MATCH_TV_URL = import.meta.env.DEV ? "/mtv" : "https://sky99.co/tv"
const SKY99_API = "https://api.sky99.co/api"
const PRESTART_MS = 5 * 60 * 1000 // start se 5 min pehle TV (server bhi 5 min pehle pre-warm)
// 2026-10-31: tournament winner market (jaise "WBBL") ka koi live video nahi hota —
// naam me "A v B" nahi hai to TV try hi nahi karte, seedha message.
const isOutright = (name: string) => !!name && !/\s(v|vs)\.?\s/i.test(name)

interface MatchTvStreamProps {
  gmid: string
  eventName: string
  fallbackSrc?: string
}

// guru list ka matchTime "10/4/2026 9:00:00 PM" (IST) -> epoch ms
function parseIstMatchTime(s?: string): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec((s || "").trim())
  if (!m) return null
  let h = Number(m[4]) % 12
  if (m[7].toUpperCase() === "PM") h += 12
  const utc = Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2]), h, Number(m[5]), Number(m[6] || 0))
  return utc - (5 * 60 + 30) * 60 * 1000
}

function fmtCountdown(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(t / 86400)
  const h = Math.floor((t % 86400) / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`
}

export default function MatchTvStream(props: MatchTvStreamProps) {
  // demo login pe match TV nahi
  if (isDemoUser()) return <DemoTvBlocked />
  return <MatchTvStreamInner {...props} />
}

function MatchTvStreamInner({ gmid, eventName }: MatchTvStreamProps) {
  const [startAt, setStartAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    setStartAt(null)
  }, [gmid])

  // Match start time
  useEffect(() => {
    if (!gmid) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const r = await fetch(`${SKY99_API}/cricket-scores/live?beventId=${encodeURIComponent(gmid)}`)
        const d = await r.json()
        const st = Number((d?.data ?? d)?.score?.startTime)
        if (!cancelled && st > 0) {
          setStartAt(st)
          return
        }
      } catch {
        /* guru list try karo */
      }
      try {
        const base = (import.meta as any).env?.VITE_API_BASE_URL || ""
        const r = await fetch(`${base}/client/matches`)
        const d = (await r.json())?.data || {}
        const all = [...(d.live || []), ...(d.upcoming || [])]
        const m = all.find((x: any) => String(x?.gmid) === String(gmid) || String(x?.beventId) === String(gmid))
        const st = parseIstMatchTime(m?.matchTime)
        if (!cancelled && st) setStartAt(st)
      } catch {
        /* start time nahi mila — seedha TV try hoga */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [gmid])

  const notStartedYet = startAt != null && now < startAt - PRESTART_MS

  // Countdown tick (sirf jab match abhi shuru nahi hua)
  useEffect(() => {
    if (!notStartedYet) return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [notStartedYet])

  if (isOutright(eventName)) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#000",
          color: "rgba(255,255,255,0.75)",
          fontSize: 13,
          textAlign: "center",
          padding: 8,
        }}
      >
        Is market ka Live TV nahi hai — TV match ke page pe chalegi
      </div>
    )
  }

  if (notStartedYet) {
    const left = (startAt as number) - now
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          background: "#000",
          color: "rgba(255,255,255,0.75)",
          fontSize: 13,
          textAlign: "center",
          padding: 8,
        }}
      >
        <div style={{ fontSize: 12, letterSpacing: 1, textTransform: "uppercase", opacity: 0.7 }}>Match starts in</div>
        <div style={{ fontSize: 30, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums" }}>
          {fmtCountdown(left)}
        </div>
        <div style={{ fontSize: 11, opacity: 0.6 }}>Live TV match shuru hote hi yahan chalegi</div>
      </div>
    )
  }

  const src = `${MATCH_TV_URL}/${encodeURIComponent(gmid)}${eventName ? `?name=${encodeURIComponent(eventName)}` : ""}`
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: "#000" }}>
      <iframe
        src={src}
        title="Live TV"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}
