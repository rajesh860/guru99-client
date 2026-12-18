import "./future.scss"
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { SplitText } from "gsap/SplitText"
import moment from "moment"
import { useActiveMatchQuery } from "../../../store/service/odds/oddsServices"
import { useGetUserBalanceQuery } from "../../../store/service/userServices/userServices"
import type { MatchItem } from "../../../store/service/odds/odds"
import { parseMatchTime, hasStarted, useNow } from "../../utils/matchLive"
import { Radar, Pulse, Chip, Bolt, Arrow, Wallet, IcHome, IcPlay, IcCards, IcLedger, IcUser } from "./icons"
import imgAviator from "../Dashboard/assets/aviator.png"
import imgRoulette from "../Dashboard/assets/roulette.png"
import imgLudo from "../Dashboard/assets/ludo.png"
import imgCasino from "../Dashboard/assets/casino.png"
import imgMatka from "../Dashboard/assets/matka.png"
import imgStatement from "../Dashboard/assets/statement.png"
import casTeen from "../Dashboard/assets/casino-teen.png"
import casAndar from "../Dashboard/assets/casino-andar.png"
import casDragon from "../Dashboard/assets/casino-dragon.png"
import casLucky7 from "../Dashboard/assets/casino-lucky7.png"

gsap.registerPlugin(ScrollTrigger, SplitText)

const Scene3D = lazy(() => import("./Scene3D"))

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&family=Russo+One&display=swap"

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/* ---------------- static content ---------------- */
type Game = { key: string; label: string; tag: string; img: string; link: string; size: "xl" | "md" | "sm"; hue: string; soon?: boolean }
const GAMES: Game[] = [
  { key: "aviator", label: "Aviator", tag: "Cash out before it flies", img: imgAviator, link: "/aviator", size: "xl", hue: "#f43f5e" },
  { key: "casino", label: "Live Casino", tag: "Dealer tables 24×7", img: imgCasino, link: "/casino-list", size: "md", hue: "#a78bfa" },
  { key: "ludo", label: "Ludo", tag: "Roll & win", img: imgLudo, link: "/ludo", size: "sm", hue: "#22d3ee" },
  { key: "matka", label: "Matka", tag: "Pick your number", img: imgMatka, link: "/satta-matka", size: "sm", hue: "#fbbf24" },
  { key: "roulette", label: "Roulette", tag: "Coming soon", img: imgRoulette, link: "/roulette", size: "sm", hue: "#34d399", soon: true },
  { key: "stmt", label: "Statement", tag: "Your P&L", img: imgStatement, link: "/statement", size: "sm", hue: "#60a5fa" },
]
const TABLES = [
  { name: "Teen Patti 20-20", img: casTeen },
  { name: "Andar Bahar", img: casAndar },
  { name: "Dragon Tiger", img: casDragon },
  { name: "Lucky 7", img: casLucky7 },
]

/* ---------------- helpers ---------------- */
const parseTeams = (ev: string) => {
  const p = (ev || "").split(" v ")
  return p.length === 2 ? { t1: p[0].trim(), t2: p[1].trim() } : { t1: (ev || "").trim(), t2: "" }
}
const initials = (n: string) =>
  (n || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
const fmtOdd = (v: number | undefined | null, susp: boolean) => (susp ? "—" : v && v > 0 ? v.toFixed(2) : "-")
const fmtMoney = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* number that tweens to its new value (GSAP) */
const CountUp = ({ value, format = (n: number) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) => {
  const ref = useRef<HTMLSpanElement>(null)
  const cur = useRef({ v: 0 })
  useEffect(() => {
    if (!ref.current) return
    if (prefersReduced()) {
      cur.current.v = value
      ref.current.textContent = format(value)
      return
    }
    const tw = gsap.to(cur.current, {
      v: value,
      duration: 1.4,
      ease: "power3.out",
      onUpdate: () => {
        if (ref.current) ref.current.textContent = format(cur.current.v)
      },
    })
    return () => {
      tw.kill()
    }
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref}>{format(0)}</span>
}

/* odds cell — flashes green/red when the price moves */
const OddCell = ({ kind, v, susp }: { kind: "back" | "lay"; v?: number; susp: boolean }) => {
  const prev = useRef<number | undefined>(v)
  const [dir, setDir] = useState<"up" | "down" | null>(null)
  useEffect(() => {
    if (prev.current !== undefined && v !== undefined && v !== prev.current) {
      setDir(v > prev.current ? "up" : "down")
      const t = setTimeout(() => setDir(null), 900)
      prev.current = v
      return () => clearTimeout(t)
    }
    prev.current = v
  }, [v])
  return (
    <span className={`fz-odd ${kind} ${dir ?? ""} ${susp ? "susp" : ""}`}>
      <small>{kind === "back" ? "Back" : "Lay"}</small>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.b
          key={String(v)}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
        >
          {fmtOdd(v, susp)}
        </motion.b>
      </AnimatePresence>
    </span>
  )
}

/* 3D tilt wrapper (pointer-driven, springy) */
const Tilt = ({ children, className = "", max = 10, style }: { children: ReactNode; className?: string; max?: number; style?: CSSProperties }) => {
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [max, -max]), { stiffness: 220, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-max, max]), { stiffness: 220, damping: 18 })
  const gx = useTransform(mx, (v) => `${v * 100}%`)
  const gy = useTransform(my, (v) => `${v * 100}%`)
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }
  const reset = () => {
    mx.set(0.5)
    my.set(0.5)
  }
  return (
    <motion.div
      className={`fz-tilt ${className}`}
      style={{ rotateX: rx, rotateY: ry, "--gx": gx, "--gy": gy, ...style } as never}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      {children}
    </motion.div>
  )
}

/* ---------------- live match holo card ---------------- */
const MatchCard = ({ m, now }: { m: MatchItem; now: number }) => {
  const live = m.isLive || hasStarted(m.matchTime, now)
  const parsed = parseTeams(m.eventName)
  const hasTeams = (m.eventName || "").includes(" v ")
  const t1 = hasTeams ? m.odds?.team1?.name || parsed.t1 : (m.eventName || "").trim()
  const t2 = hasTeams ? m.odds?.team2?.name || parsed.t2 : ""
  const o = m.odds?.team1
  const susp = !o || o.status !== "ACTIVE"
  const when = moment(parseMatchTime(m.matchTime)).utcOffset(330)
  return (
    <Tilt className={`fz-match ${live ? "is-live" : ""}`} max={8}>
      <Link to={`/cricket/${m.beventId}/${m.gmid}/${m.bid}`} className="fz-match-in" aria-label={`${t1}${t2 ? ` vs ${t2}` : ""}`}>
        <span className="fz-glare" aria-hidden />
        <div className="fz-mtop">
          <span className="sport">{m.sportName || "Cricket"}</span>
          {live ? (
            <span className="fz-live">
              <i /> LIVE
            </span>
          ) : (
            <span className="fz-when">
              {when.format("DD MMM")} · {when.format("hh:mm A")}
            </span>
          )}
        </div>
        <div className="fz-teams">
          <div className="team">
            <span className="orb a">{initials(t1)}</span>
            <span className="nm">{t1}</span>
          </div>
          {t2 && (
            <>
              <span className="vs">VS</span>
              <div className="team">
                <span className="orb b">{initials(t2)}</span>
                <span className="nm">{t2}</span>
              </div>
            </>
          )}
        </div>
        <div className="fz-mfoot">
          <div className="tags">
            {m.odds?.hasBookmaker && <span title="Bookmaker">BM</span>}
            {m.odds?.hasFancy && <span title="Fancy">FN</span>}
            {m.hasTV && <span title="Live TV">TV</span>}
          </div>
          <div className="odds">
            <OddCell kind="back" v={o?.back} susp={susp} />
            <OddCell kind="lay" v={o?.lay} susp={susp} />
          </div>
        </div>
        {live && <Pulse className="fz-mpulse" size={120} />}
      </Link>
    </Tilt>
  )
}

/* Aviator tile has its own animated asset: plane rides a curve while the multiplier climbs */
const AviatorFx = () => {
  const [mult, setMult] = useState(1)
  useEffect(() => {
    if (prefersReduced()) return
    let raf = 0
    let start = performance.now()
    const tick = (t: number) => {
      const s = (t - start) / 1000
      const v = Math.exp(s * 0.28)
      if (v > 9.99) start = t
      setMult(v > 9.99 ? 1 : v)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="fz-avfx" aria-hidden>
      <svg viewBox="0 0 300 160" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fzav" x1="0" x2="1">
            <stop offset="0" stopColor="#f43f5e" stopOpacity="0" />
            <stop offset="1" stopColor="#f43f5e" stopOpacity=".9" />
          </linearGradient>
        </defs>
        <path className="trail" d="M0 158 C 120 150, 210 110, 300 12" stroke="url(#fzav)" strokeWidth="3" fill="none" />
        <path d="M0 158 C 120 150, 210 110, 300 12 L300 160 L0 160Z" fill="#f43f5e" fillOpacity=".08" />
      </svg>
      <span className="mult">{mult.toFixed(2)}x</span>
    </div>
  )
}

/* ---------------- bottom dock ---------------- */
const DOCK = [
  { to: "/future", label: "Home", Icon: IcHome },
  { to: "/inplay", label: "In-Play", Icon: IcPlay },
  { to: "/casino-list", label: "Casino", Icon: IcCards },
  { to: "/ledger", label: "Ledger", Icon: IcLedger },
  { to: "/profile", label: "Profile", Icon: IcUser },
]
const Dock = () => {
  const { pathname } = useLocation()
  return (
    <nav className="fz-dock" aria-label="Main">
      {DOCK.map(({ to, label, Icon }) => {
        const on = pathname === to
        return (
          <Link key={to} to={to} className={`fz-dock-i ${on ? "on" : ""}`} aria-current={on ? "page" : undefined}>
            {on && <motion.span layoutId="fz-dock-pill" className="pill" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
            <Icon />
            <span className="lb">{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

/* ================= page ================= */
const FutureHome = () => {
  const root = useRef<HTMLDivElement>(null)
  const reduced = useMemo(prefersReduced, [])
  const now = useNow()
  const token = localStorage.getItem("client-token")

  const { data, isLoading } = useActiveMatchQuery(undefined, { pollingInterval: 20000, skipPollingIfUnfocused: true })
  const { data: bal } = useGetUserBalanceQuery(undefined, { skip: !token, pollingInterval: 30000, skipPollingIfUnfocused: true })

  const live = data?.data?.live || []
  const upcoming = data?.data?.upcoming || []
  const matches = [...live, ...upcoming].slice(0, 10)
  const liveCount = [...live, ...upcoming].filter((m) => m.isLive || hasStarted(m.matchTime, now)).length
  const balance = bal?.data?.balance ?? 0
  const exposure = bal?.data?.exposure ?? 0
  const site = window.location.hostname.includes("guru98") ? "GURU98" : "GURU99"

  // fonts (Russo One + Chakra Petch) — only for this page
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return
    const l = document.createElement("link")
    l.rel = "stylesheet"
    l.href = FONT_HREF
    document.head.appendChild(l)
  }, [])

  // pointer glow (CSS vars, no re-render)
  useEffect(() => {
    const el = root.current
    if (!el || reduced) return
    const mv = (e: PointerEvent) => {
      el.style.setProperty("--px", `${e.clientX}px`)
      el.style.setProperty("--py", `${e.clientY}px`)
    }
    window.addEventListener("pointermove", mv, { passive: true })
    return () => window.removeEventListener("pointermove", mv)
  }, [reduced])

  // GSAP choreography: hero intro + scroll reveals
  useLayoutEffect(() => {
    if (!root.current) return
    const ctx = gsap.context(() => {
      if (reduced) return
      const split = new SplitText(".fz-h1 .ln", { type: "chars", charsClass: "ch" })
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } })
      tl.from(".fz-top", { y: -40, opacity: 0, duration: 0.8 })
        .from(".fz-eyebrow", { y: 20, opacity: 0, duration: 0.6 }, "-=0.4")
        .from(split.chars, { yPercent: 120, rotateX: -90, opacity: 0, stagger: 0.025, duration: 1.1 }, "-=0.3")
        .from(".fz-sub", { y: 24, opacity: 0, duration: 0.8 }, "-=0.7")
        .from(".fz-cta .fz-btn", { y: 30, opacity: 0, scale: 0.9, stagger: 0.1, duration: 0.8 }, "-=0.6")
        .from(".fz-stat", { y: 30, opacity: 0, stagger: 0.08, duration: 0.7 }, "-=0.6")
        .from(".fz-dock", { y: 100, opacity: 0, duration: 0.9 }, "-=0.8")

      // neon sheen sweeping across the headline, forever
      gsap.to(".fz-h1", { "--sheen": "220%", duration: 3.2, ease: "none", repeat: -1, repeatDelay: 1.4 })

      ScrollTrigger.batch(".fz-reveal", {
        start: "top 88%",
        once: true,
        onEnter: (els) =>
          gsap.fromTo(els, { y: 60, opacity: 0, rotateX: -12 }, { y: 0, opacity: 1, rotateX: 0, stagger: 0.09, duration: 1, ease: "expo.out", overwrite: true }),
      })
      gsap.utils.toArray<HTMLElement>(".fz-sec-h").forEach((h) => {
        gsap.from(h.querySelector(".bar"), { scaleX: 0, transformOrigin: "left", duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 90%" } })
      })
      gsap.to(".fz-hero-in", { yPercent: -18, opacity: 0.25, ease: "none", scrollTrigger: { trigger: ".fz-hero", start: "top top", end: "bottom top", scrub: true } })
    }, root)
    return () => ctx.revert()
  }, [reduced])

  // reveal targets mount later (after data); refresh trigger positions
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 120)
    return () => clearTimeout(t)
  }, [matches.length])

  const tickerItems = matches.length
    ? matches.map((m) => ({ id: m.gmid, text: m.eventName, live: m.isLive || hasStarted(m.matchTime, now) }))
    : [{ id: 0, text: "Live cricket exchange · Casino · Aviator · Matka", live: false }]

  return (
    <div className="fz" ref={root}>
      <div className="fz-bg" aria-hidden>
        <div className="fz-grid" />
        <div className="fz-aurora a" />
        <div className="fz-aurora b" />
      </div>
      {!reduced && (
        <Suspense fallback={null}>
          <Scene3D />
        </Suspense>
      )}
      <div className="fz-glow" aria-hidden />

      {/* top bar */}
      <header className="fz-top">
        <Link to="/future" className="fz-brand" aria-label={`${site} home`}>
          <span className="mk" aria-hidden>
            <span />
          </span>
          {site.slice(0, -2)}
          <em>{site.slice(-2)}</em>
        </Link>
        <Link to="/statement" className="fz-wallet" aria-label="Wallet balance">
          <Wallet />
          <span className="amt">
            <small>Balance</small>₹<CountUp value={balance} format={fmtMoney} />
          </span>
          <span className="exp">
            <small>Expo</small>
            {fmtMoney(exposure)}
          </span>
        </Link>
      </header>

      {/* hero */}
      <section className="fz-hero">
        <div className="fz-hero-in">
          <span className="fz-eyebrow">
            <span className="dot" />
            {liveCount > 0 ? `${liveCount} MATCH${liveCount > 1 ? "ES" : ""} LIVE NOW` : "EXCHANGE OPEN 24×7"}
          </span>
          <h1 className="fz-h1">
            <span className="ln">PLAY THE</span>
            <span className="ln neon">FUTURE</span>
          </h1>
          <p className="fz-sub">Live cricket exchange, real-time odds, dealer casino and instant games, all in one place.</p>
          <div className="fz-cta">
            <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
              <Link to="/inplay" className="fz-btn pri">
                <Bolt size={18} /> Enter Exchange <Arrow />
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
              <Link to="/casino-list" className="fz-btn ghost">
                <Chip size={18} /> Live Casino
              </Link>
            </motion.div>
          </div>
          <div className="fz-stats">
            <div className="fz-stat">
              <b>
                <CountUp value={liveCount} />
              </b>
              <span>Live now</span>
            </div>
            <div className="fz-stat">
              <b>
                <CountUp value={live.length + upcoming.length} />
              </b>
              <span>Markets</span>
            </div>
            <div className="fz-stat">
              <b>24×7</b>
              <span>Casino</span>
            </div>
          </div>
        </div>
      </section>

      {/* ticker */}
      <div className="fz-ticker" aria-hidden>
        <div className="trk">
          {[0, 1].map((k) => (
            <div className="grp" key={k}>
              {tickerItems.map((t) => (
                <span key={`${k}-${t.id}`} className={t.live ? "lv" : ""}>
                  {t.live && <i />}
                  {t.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* live matches */}
      <section className="fz-sec">
        <div className="fz-sec-h">
          <h2>
            <Radar className="c-cyan" /> Live Exchange
          </h2>
          <Link to="/inplay" className="more">
            See all <Arrow size={14} />
          </Link>
          <span className="bar" />
        </div>
        {isLoading && (
          <div className="fz-row">
            {[0, 1, 2].map((i) => (
              <div className="fz-skel" key={i} />
            ))}
          </div>
        )}
        {!isLoading && matches.length === 0 && <div className="fz-empty">No live or upcoming matches right now.</div>}
        {matches.length > 0 && (
          <div className="fz-row">
            {matches.map((m) => (
              <div className="fz-reveal fz-cell" key={m.gmid}>
                <MatchCard m={m} now={now} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* games bento */}
      <section className="fz-sec">
        <div className="fz-sec-h">
          <h2>
            <Bolt className="c-rose" /> Instant Games
          </h2>
          <span className="bar" />
        </div>
        <div className="fz-bento">
          {GAMES.map((g, i) => (
            <div key={g.key} className={`fz-reveal fz-gcell ${g.size}`}>
              <Tilt className="fz-game" style={{ "--hue": g.hue } as CSSProperties}>
                <Link to={g.link} className="fz-game-in" aria-label={g.label}>
                  <span className="fz-holo" aria-hidden />
                  <span className="fz-glare" aria-hidden />
                  {g.key === "aviator" && <AviatorFx />}
                  <img className="art" src={g.img} alt="" style={{ animationDelay: `${i * -0.7}s` }} />
                  <div className="tx">
                    <b>{g.label}</b>
                    <span>{g.tag}</span>
                  </div>
                  {g.soon ? <span className="soon">SOON</span> : <span className="go"><Arrow size={16} /></span>}
                </Link>
              </Tilt>
            </div>
          ))}
        </div>
      </section>

      {/* casino tables */}
      <section className="fz-sec">
        <div className="fz-sec-h">
          <h2>
            <Chip className="c-violet" /> Live Tables
          </h2>
          <Link to="/casino-list" className="more">
            All tables <Arrow size={14} />
          </Link>
          <span className="bar" />
        </div>
        <div className="fz-tables">
          {TABLES.map((t) => (
            <motion.div key={t.name} className="fz-reveal fz-table" whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
              <Link to="/casino-list" aria-label={t.name}>
                <img src={t.img} alt="" loading="lazy" />
                <span className="shade" />
                <span className="lv">
                  <i /> LIVE
                </span>
                <b>{t.name}</b>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="fz-foot">
        <span>18+ only · Play responsibly</span>
        <Link to="/main">Classic view</Link>
      </footer>

      <Dock />
    </div>
  )
}

export default FutureHome
