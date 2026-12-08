import React, { useEffect, useRef, useState } from "react"
import Hls from "hls.js"
import WebRtcStream from "./WebRtcStream"

// Casino live "TV" sourced from sky99's HLS pipeline (owner-authorized
// cross-brand reuse — see project notes). Mirrors sky99's own NanoStream
// component 1:1 (same hls.js config/recovery logic), just pointed at
// sky99's real public domain instead of same-origin, since this app is
// deployed on a different domain (guru99.co / guru98.co).
const SKY99_HLS_BASE = "https://tv.sky99.co"

interface SkyCasinoStreamProps {
  game: string
  className?: string
  poster?: string
  muted?: boolean
}

function HlsCasinoStream({ game, className, poster, muted = true }: SkyCasinoStreamProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [needsUnmute, setNeedsUnmute] = useState(false)
  const [debugText, setDebugText] = useState("")

  // 2026-09-25: casino-fallback/hls-ping/hls-stop keepalive hataya — ye
  // match-TV server pe 1ex99 ka bhaari browser-capture chalu karta tha. Ab
  // sky99 relay saare casino games 24x7 HLS pe deta hai, kisi trigger ki
  // zaroorat nahi.

  useEffect(() => {
    const video = videoRef.current
    if (!video || !game) return undefined

    const legacySrc = `${SKY99_HLS_BASE}/hls/${game}/index.m3u8`
    video.muted = muted

    let hls: Hls | null = null
    let destroyed = false
    let hiddenAt = 0

    const tryPlay = () => {
      video.play().catch(() => {
        if (!video.muted) {
          video.muted = true
          setNeedsUnmute(true)
          video.play().catch(() => {})
        }
      })
    }

    // 2026-10-17: iPhone (Safari/Chrome dono WebKit) pe hls.js ManagedMediaSource
    // ke saath match TV "kuch second chale, 1 sec atke" karta tha (iOS khud loading
    // roakta hai, chhota live buffer khaali ho jaata). Match TV ka ABR (/mhls) static
    // HLS hai (cookie nahi chahiye) — iPhone pe Apple ka NATIVE player use karo.
    // Casino (/hls, mediamtx cookieCheck) hls.js pe hi rehta hai.
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    const isMatchTvGame = String(game).startsWith("match-")
    // 2026-10-20: Chromium (Chrome 155+) bhi canPlayType("...mpegurl") = "maybe" deta hai lekin ye stream
    // native me chalti nahi (black) — DevTools iPhone emulation / Chromium pe native mat lo. userAgentData
    // sirf Chromium me hota hai (UA override ke baad bhi); Safari + iOS (sab WebKit) me nahi.
    const isChromium = typeof (navigator as any).userAgentData !== "undefined"
    let useNativeIOS = isMatchTvGame && isIOS && !isChromium && !!video.canPlayType("application/vnd.apple.mpegurl")
    const NATIVE_LIVE_OFFSET_S = 6 // native player ko live edge se itna peeche rakho (buffer bacha rahe)
    const NATIVE_DIRECT_OFFSET_S = 12 // direct /ghls/ (40s window) pe native ko itna peeche
    // 2026-10-17: Android/baaki phone (hls.js) pe match TV ko bada buffer — mobile net ke
    // 1-2s jhatke chhupane ke liye (latency ~6s -> ~9s, sirf phone, sirf match TV).
    const isMobile = isIOS || /Android|Mobile/i.test(navigator.userAgent)
    const mobileMatch = isMatchTvGame && isMobile

    const seekLive = () => {
      try {
        // direct: live-edge pe mat kudo (buffer gir jaata) — buffer ke end se prebuffer peeche
        if (directSrc && !useNativeIOS && video.buffered.length) {
          const target = video.buffered.end(video.buffered.length - 1) - DIRECT_PREBUFFER_S
          if (target > video.currentTime + 1) video.currentTime = target
          return
        }
        if (hls && Number.isFinite(hls.liveSyncPosition)) {
          video.currentTime = hls.liveSyncPosition as number
        } else if (video.seekable && video.seekable.length) {
          const end = video.seekable.end(video.seekable.length - 1)
          const nativeOff = directSrc ? NATIVE_DIRECT_OFFSET_S : NATIVE_LIVE_OFFSET_S
          const target = useNativeIOS ? Math.max(video.seekable.start(0), end - nativeOff) : end
          // native: agar pehle se live ke paas (offset ke andar) hain to seek mat karo — har seek = rebuffer
          if (useNativeIOS && end - video.currentTime <= nativeOff + 2) return
          video.currentTime = target
        } else if (video.buffered.length) {
          video.currentTime = video.buffered.end(video.buffered.length - 1)
        }
      } catch {
        /* ignore */
      }
    }

    // 2026-10-11: match TV ABR (480p + 360p) — mobile pe dheema net ho to player 360p pe
    // chala jaata hai, rukta nahi. ABR manifest na mile to purana /hls/ stream (fallback).
    const isMatchTv = String(game).startsWith("match-")
    const abrSrc = `${SKY99_HLS_BASE}/mhls/${game}/master.m3u8`
    let useLegacy = !isMatchTv

    // 2026-10-18: match TV pehle GLIVE ka asli stream (H264 30fps, bina capture/encode) —
    // tv.sky99.co/glive/ proxy sirf Referer jodta hai. URL ~30 min me expire hota hai ->
    // expiry se pehle / error pe naya URL. 3 baar fail -> purana mhls (capture) stream.
    const matchId = isMatchTv ? String(game).slice("match-".length) : ""
    const DIRECT_MAX_FAILS = 3
    let directSrc: string | null = null
    let directFails = 0
    let directExpiryTimer: ReturnType<typeof setTimeout> | undefined
    let directOkTimer: ReturnType<typeof setTimeout> | undefined
    let startSeq = 0
    const fetchDirect = async (): Promise<string | null> => {
      try {
        const r = await fetch(`${SKY99_HLS_BASE}/api/glive-url?beventId=${encodeURIComponent(matchId)}`, { cache: "no-store" })
        const d = await r.json()
        return d?.url || null
      } catch {
        return null
      }
    }
    const directFailed = () => {
      directSrc = null
      directFails++
      clearTimeout(directOkTimer)
      restart()
    }
    const curSrc = () => directSrc || (useLegacy ? legacySrc : abrSrc)

    // Direct stream: play tabhi jab aage itna buffer jama ho (hls.js paused me bhi naye
    // segment laata rehta hai) — net ke jhatke isi buffer me chhup jaate hain.
    const DIRECT_PREBUFFER_S = isMobile ? 6 : 4
    let bufferGate: ReturnType<typeof setInterval> | null = null
    const playWhenBuffered = (need: number) => {
      if (bufferGate) clearInterval(bufferGate)
      const t0 = Date.now()
      bufferGate = setInterval(() => {
        if (destroyed) {
          if (bufferGate) clearInterval(bufferGate)
          return
        }
        const ahead = video.buffered.length ? video.buffered.end(video.buffered.length - 1) - video.currentTime : 0
        if (ahead >= need || Date.now() - t0 > 15000) {
          if (bufferGate) clearInterval(bufferGate)
          bufferGate = null
          tryPlay()
        }
      }, 200)
    }

    const start = async () => {
      if (destroyed) return
      const mySeq = ++startSeq
      if (hls) {
        try {
          hls.destroy()
        } catch {
          /* ignore */
        }
        hls = null
      }
      clearTimeout(directExpiryTimer)
      if (bufferGate) clearInterval(bufferGate)
      bufferGate = null
      if (isMatchTv && !directSrc && directFails < DIRECT_MAX_FAILS) {
        directSrc = await fetchDirect()
        if (destroyed || mySeq !== startSeq) return
      }
      if (directSrc) {
        // expiry (e= ya t= <unix s>, CDN ke hisaab se) se 90s pehle naye URL pe chale jao (fail count nahi badhta)
        const sp = new URL(directSrc).searchParams
        const exp = Number(sp.get("e") || sp.get("t") || 0) * 1000
        if (exp) {
          directExpiryTimer = setTimeout(() => {
            directSrc = null
            restart()
          }, Math.max(10000, exp - Date.now() - 90000))
        }
      }

      if (useNativeIOS || (!Hls.isSupported() && video.canPlayType("application/vnd.apple.mpegurl"))) {
        video.src = curSrc()
        // 2026-10-20: native HLS 6s me shuru na ho (Chromium "maybe" bolta hai par chalata nahi — DevTools
        // iPhone emulation me black screen) aur hls.js chal sakta hai -> hamesha ke liye hls.js pe.
        if (useNativeIOS && Hls.isSupported()) {
          setTimeout(() => {
            if (destroyed || mySeq !== startSeq || video.readyState >= 2) return
            useNativeIOS = false
            try { video.removeAttribute("src"); video.load() } catch { /* ignore */ }
            restart()
          }, 6000)
        }
        // 2026-10-18: iPhone native player live-edge se sirf 1-2s peeche chalta tha (asli viewer
        // data: buffer 0.6 / -0.3s, picture atakti). /ghls/ me 40s window hai — load hote hi 12s
        // peeche le jao, native wahan se aage load karta rehta hai (~10s buffer, Android jaisa).
        video.addEventListener(
          "loadedmetadata",
          () => {
            if (directSrc && directSrc.includes("/ghls/") && video.seekable.length) {
              const end = video.seekable.end(video.seekable.length - 1)
              try {
                video.currentTime = Math.max(video.seekable.start(0), end - NATIVE_DIRECT_OFFSET_S)
              } catch {
                /* ignore */
              }
            }
            tryPlay()
          },
          { once: true },
        )
        if (directSrc) {
          video.addEventListener(
            "error",
            () => {
              if (mySeq === startSeq && directSrc) directFailed()
            },
            { once: true },
          )
        }
        return
      }
      if (Hls.isSupported()) {
        hls = new Hls({
          lowLatencyMode: false,
          // 2026-10-09 shaam: wapas sab devices pe 5s (user: jaise pehle smooth thi)
          // 2026-10-18: direct — /ghls/ (server copy-remux, 40s window) pe 8-10s peeche (lamba
          // buffer); /glive/ (CDN ki apni 3s playlist) pe 3s se zyada ho hi nahi sakta. Max
          // latency bada taaki hls.js khud live-edge pe kood ke buffer na gira de.
          liveSyncDuration: directSrc
            ? directSrc.includes("/ghls/")
              ? mobileMatch
                ? 10
                : 10
              : 3
            : mobileMatch
              ? 10
              : isMatchTv
                ? 10
                : 5,
          liveMaxLatencyDuration: directSrc ? 22 : mobileMatch ? 22 : isMatchTv ? 22 : 15, // 2026-11-26e: balanced (box healthy)
          maxLiveSyncPlaybackRate: isMatchTv ? 1.1 : 1, // 2026-11-26e: effective catch-up (position hold)
          // direct: source me chhota timestamp-hole ho to turant kood jao (default ~2s ruk ke koodta)
          ...(directSrc ? { maxBufferHole: 0.5, highBufferWatchdogPeriod: 1 } : {}),
          abrEwmaDefaultEstimate: 600000, // pehle kam bitrate maan ke shuru (360p), net achha ho to 480p
          maxBufferLength: directSrc ? 40 : mobileMatch ? 40 : isMatchTv ? 40 : 20, // 2026-11-26e: balanced
          backBufferLength: 10,
          manifestLoadingRetryDelay: 500,
          manifestLoadingMaxRetry: 15,
          manifestLoadingMaxRetryTimeout: 4000,
          fragLoadingMaxRetry: 8,
          levelLoadingMaxRetry: 8,
          // Cross-origin embed (guru99.co/guru98.co -> sky99.co) — MediaMTX
          // ka cookieCheck mechanism cookie roundtrip zaroori maangta hai
          // (bina cookie ke 400 deta hai), isliye credentials hamesha
          // 'include' chahiye. Ye tabhi kaam karta hai jab server wildcard
          // "*" ki jagah is specific origin ko explicitly allow kare +
          // Access-Control-Allow-Credentials bheje (sky99 backend
          // hlsAllowOrigins me guru99.co/guru98.co add kiya gaya hai) —
          // warna browser credentialed request ko CORS error de ke reject
          // kar deta (wildcard+credentials spec-incompatible hai).
          xhrSetup: (xhr) => {
            xhr.withCredentials = true
          },
          fetchSetup: (context) => new Request(context.url, { ...context, credentials: "include" }),
        })
        hls.loadSource(curSrc())
        hls.attachMedia(video)
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (directSrc) playWhenBuffered(DIRECT_PREBUFFER_S)
          else tryPlay()
          // direct 60s theek chala -> fail count reset
          if (directSrc) {
            clearTimeout(directOkTimer)
            directOkTimer = setTimeout(() => {
              directFails = 0
            }, 60000)
          }
        })
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return
          if (directSrc) {
            directFailed()
            return
          }
          const isManifestIssue = /manifest/i.test(data.details || "")
          if (isManifestIssue) {
            if (isMatchTv && !useLegacy) useLegacy = true
            restart()
          } else if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            try {
              hls?.startLoad()
              seekLive()
              tryPlay()
            } catch {
              restart()
            }
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            try {
              hls?.recoverMediaError()
            } catch {
              restart()
            }
          } else {
            restart()
          }
        })
      } else {
        video.src = curSrc()
      }
    }

    const restart = () => {
      if (!destroyed) start()
    }

    const resync = () => {
      const away = hiddenAt ? Date.now() - hiddenAt : 0
      hiddenAt = 0
      if (away > 8000) {
        restart()
        return
      }
      try {
        hls?.startLoad()
      } catch {
        /* ignore */
      }
      seekLive()
      tryPlay()
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now()
      } else {
        resync()
      }
    }

    let stallTimer: ReturnType<typeof setTimeout> | null = null
    let stallEscalateTimer: ReturnType<typeof setTimeout> | null = null
    const onWaiting = () => {
      if (stallTimer) clearTimeout(stallTimer)
      if (stallEscalateTimer) clearTimeout(stallEscalateTimer)
      // direct: ruk ke 3s buffer jama karo, phir chalao (baar-baar micro-atakne se behtar)
      if (directSrc && !bufferGate && !useNativeIOS && video.readyState >= 1) {
        video.pause()
        playWhenBuffered(3)
      }
      stallTimer = setTimeout(() => {
        if (document.visibilityState !== "visible") return
        seekLive()
        tryPlay()
        stallEscalateTimer = setTimeout(() => {
          if (!destroyed && document.visibilityState === "visible") restart()
        }, 4000)
      }, 4000)
    }
    const onPlaying = () => {
      if (stallTimer) clearTimeout(stallTimer)
      if (stallEscalateTimer) clearTimeout(stallEscalateTimer)
    }

    const DRIFT_CHECK_MS = 5000
    const DRIFT_THRESHOLD_S = mobileMatch ? 22 : isMatchTv ? 22 : 10 // 2026-11-26e: balanced
    let driftStuckCount = 0
    const driftInterval = setInterval(() => {
      if (destroyed || document.visibilityState !== "visible") return
      try {
        let liveEdge: number | null = null
        if (hls && Number.isFinite(hls.liveSyncPosition)) liveEdge = hls.liveSyncPosition as number
        else if (video.seekable && video.seekable.length) liveEdge = video.seekable.end(video.seekable.length - 1)
        if (liveEdge == null) return
        const drift = liveEdge - video.currentTime
        if (drift > DRIFT_THRESHOLD_S) {
          driftStuckCount++
          if (driftStuckCount >= 2) {
            driftStuckCount = 0
            restart()
            return
          }
          seekLive()
          tryPlay()
        } else {
          driftStuckCount = 0
        }
      } catch {
        /* ignore */
      }
    }, DRIFT_CHECK_MS)

    // 2026-10-06: "Frozen" check — server recovery ke baad player purane stream
    // pe atak jaata tha (na 'waiting', na live-edge badhta) — sirf refresh se
    // chalti. Visible tab me 10s tak time na badhe to fresh restart.
    let lastT = -1
    let lastAdvanceAt = Date.now()
    const frozenInterval = setInterval(() => {
      if (destroyed) return
      if (document.visibilityState !== "visible") {
        lastAdvanceAt = Date.now()
        return
      }
      const t = video.currentTime
      if (t !== lastT) {
        lastT = t
        lastAdvanceAt = Date.now()
        return
      }
      if (Date.now() - lastAdvanceAt > 10000) {
        lastAdvanceAt = Date.now()
        restart()
      }
    }, 2000)

    // 2026-11-26: ghls auto-upgrade — match TV mhls (Chrome-capture) pe shuru hua to
    // har 20s /glive-url check karo; ghls (direct source, zero-hitch) ready hote hi
    // khud switch (reload ki zaroorat nahi).
    let ghlsUpgradeTimer: any = null
    if (isMatchTv) {
      ghlsUpgradeTimer = setInterval(async () => {
        if (destroyed || directSrc || directFails >= DIRECT_MAX_FAILS) return
        if (document.visibilityState !== "visible") return
        const u = await fetchDirect()
        if (u && !destroyed && !directSrc) { directSrc = u; restart() }
      }, 20000)
    }

    const onPause = () => {
      if (bufferGate) return // direct buffer jama ho raha hai
      if (document.visibilityState === "visible" && !destroyed) tryPlay()
    }

    start()
    document.addEventListener("visibilitychange", onVisibility)
    video.addEventListener("waiting", onWaiting)
    video.addEventListener("playing", onPlaying)
    video.addEventListener("pause", onPause)

    // 2026-10-18: asli viewers ka match-TV data — har 20s ek beacon (picture >300ms ruki,
    // buffering, kam se kam buffer, fps, stream type, device) -> tv.sky99.co tvstats log.
    // URL me ?tvdebug=1 -> video pe live overlay.
    const tvDebug = /[?&]tvdebug=1/.test(window.location.search)
    const st = { freezes: 0, worstMs: 0, waiting: 0, frames: 0, minBuf: 99 }
    let lastFrameAt = 0
    let rvfcHandle = 0
    const anyVideo = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number) => void) => number
      cancelVideoFrameCallback?: (h: number) => void
    }
    const onFrame = (now: number) => {
      if (lastFrameAt && !video.paused && document.visibilityState === "visible") {
        const gap = now - lastFrameAt
        if (gap > 300) {
          st.freezes++
          if (gap > st.worstMs) st.worstMs = Math.round(gap)
        }
      }
      lastFrameAt = now
      st.frames++
      if (anyVideo.requestVideoFrameCallback) rvfcHandle = anyVideo.requestVideoFrameCallback(onFrame)
    }
    if (isMatchTv && anyVideo.requestVideoFrameCallback) rvfcHandle = anyVideo.requestVideoFrameCallback(onFrame)
    const onWaitStat = () => {
      st.waiting++
    }
    video.addEventListener("waiting", onWaitStat)
    const srcKind = () => (directSrc ? (directSrc.includes("/ghls/") ? "ghls" : "glive") : useLegacy ? "hls" : "mhls")
    let statTicks = 0
    const statsInterval = setInterval(() => {
      if (!isMatchTv || destroyed) return
      const ahead = video.buffered.length ? video.buffered.end(video.buffered.length - 1) - video.currentTime : 0
      if (!video.paused && ahead < st.minBuf) st.minBuf = ahead
      statTicks++
      if (tvDebug) {
        setDebugText(
          `${srcKind()} buf ${ahead.toFixed(1)}s | ruki ${st.freezes} (max ${st.worstMs}ms) | wait ${st.waiting} | ${video.videoWidth}x${video.videoHeight}`,
        )
      }
      if (statTicks % 20 !== 0) return
      if (document.visibilityState === "visible" && !video.paused) {
        const q = new URLSearchParams({
          b: matchId,
          s: srcKind(),
          f: String(st.freezes),
          w: String(st.worstMs),
          wt: String(st.waiting),
          fps: (st.frames / 20).toFixed(1),
          mb: st.minBuf === 99 ? "-1" : st.minBuf.toFixed(1),
          d: isMobile ? "m" : "d",
        })
        const u = `${SKY99_HLS_BASE}/api/tv-stats?${q}`
        try {
          if (!navigator.sendBeacon?.(u)) fetch(u, { mode: "no-cors", keepalive: true }).catch(() => {})
        } catch {
          /* ignore */
        }
      }
      st.freezes = 0
      st.worstMs = 0
      st.waiting = 0
      st.frames = 0
      st.minBuf = 99
    }, 1000)

    return () => {
      destroyed = true
      if (stallTimer) clearTimeout(stallTimer)
      if (stallEscalateTimer) clearTimeout(stallEscalateTimer)
      clearTimeout(directExpiryTimer)
      clearTimeout(directOkTimer)
      if (bufferGate) clearInterval(bufferGate)
      clearInterval(driftInterval)
      clearInterval(frozenInterval)
      if (ghlsUpgradeTimer) clearInterval(ghlsUpgradeTimer)
      clearInterval(statsInterval)
      video.removeEventListener("waiting", onWaitStat)
      if (rvfcHandle && anyVideo.cancelVideoFrameCallback) anyVideo.cancelVideoFrameCallback(rvfcHandle)
      document.removeEventListener("visibilitychange", onVisibility)
      video.removeEventListener("waiting", onWaiting)
      video.removeEventListener("playing", onPlaying)
      video.removeEventListener("pause", onPause)
      try {
        hls?.destroy()
      } catch {
        /* ignore */
      }
      try {
        video.removeAttribute("src")
        video.load()
      } catch {
        /* ignore */
      }
    }
  }, [game, muted])

  return (
    <>
      <video ref={videoRef} className={className} poster={poster} autoPlay muted={muted} playsInline controls={false} />
      {debugText && (
        <div
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            zIndex: 3,
            background: "rgba(0,0,0,.7)",
            color: "#0f0",
            font: "11px monospace",
            padding: "2px 6px",
            borderRadius: 3,
            pointerEvents: "none",
          }}
        >
          {debugText}
        </div>
      )}
      {needsUnmute && (
        <button
          onClick={() => {
            if (videoRef.current) videoRef.current.muted = false
            setNeedsUnmute(false)
          }}
          style={{
            position: "absolute",
            bottom: 8,
            left: 8,
            zIndex: 2,
            background: "rgba(0,0,0,.6)",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "4px 10px",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          🔇 Tap for sound
        </button>
      )}
    </>
  )
}

// 2026-10-08: casino aur match TV dono pehle WebRTC (~1s latency), fail ho to HLS.
// Match TV ka WHEP path sky99.co/webrtc/match-<id>-rtc (WebRtcStream me).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WebRtc: any = WebRtcStream

function isMobileDevice() {
  if (typeof navigator === "undefined") return false
  const ua = navigator.userAgent || ""
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

function SkyCasinoStreamInner(props: SkyCasinoStreamProps) {
  // 2026-10-09: match TV hamesha HLS (phone 5s, laptop 3s buffer). Laptop pe WebRTC frames
  // 16/50ms uneven spacing pe dikhata tha = beech-beech ke jhatke. Casino WebRTC hi.
  const isMatch = String(props.game || "").startsWith("match-")
  const canRtc = typeof window !== "undefined" && "RTCPeerConnection" in window && !isMatch
  const [useHls, setUseHls] = useState(!canRtc)
  if (useHls) return <HlsCasinoStream {...props} />
  return <WebRtc {...props} onFail={() => setUseHls(true)} />
}

export default function SkyCasinoStream(props: SkyCasinoStreamProps) {
  return <SkyCasinoStreamInner key={props.game} {...props} />
}
