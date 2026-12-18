import "./dash.scss"
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties, PointerEvent as RPointerEvent } from "react"
import { Link } from "react-router-dom"
import { MdLiveTv, MdScoreboard } from "react-icons/md"
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import moment from "moment"
import { useActiveMatchQuery } from "../../../store/service/odds/oddsServices"
import type { MatchItem } from "../../../store/service/odds/odds"
import { useGetSbBootstrapQuery } from "../../../store/service/cricketScore/cricketScoreService"
import { parseMatchTime, hasStarted, useNow } from "../../utils/matchLive"
import { Radar, Chip, Arrow } from "../Future/icons"
import imgAviator from "./assets/aviator.png"
import imgRoulette from "./assets/roulette.png"
import imgLudo from "./assets/ludo.png"
import imgCasino from "./assets/casino.png"
import imgMatka from "./assets/matka.png"
import imgStatement from "./assets/statement.png"
import imgCricket from "./assets/cricket.png"
import imgFootball from "./assets/football.png"
import imgTennis from "./assets/tennis.png"
import casTeen from "./assets/casino-teen.png"
import casAndar from "./assets/casino-andar.png"
import casDragon from "./assets/casino-dragon.png"
import casLucky7 from "./assets/casino-lucky7.png"

gsap.registerPlugin(ScrollTrigger)

const HeroOrb = lazy(() => import("./HeroOrb"))

const FONT_HREF = "https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&display=swap"
const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/* ---------- quick-access (static nav) ---------- */
type Quick = { label: string; img: string; link: string; badge?: string; btype?: string; desc?: string; meta?: string; hue: string }
const QUICK: Quick[] = [
  { label: "Aviator",   img: imgAviator,   link: "/aviator",     badge: "4.82x", btype: "amber", desc: "Cash out before it flies away!", meta: "Trending",     hue: "#e11d48" },
  { label: "Roulette",  img: imgRoulette,  link: "/roulette",    badge: "+36x",  btype: "amber", desc: "Spin the wheel, win up to 36x", meta: "4.8 rating",   hue: "#059669" },
  { label: "Ludo",      img: imgLudo,      link: "/ludo",        badge: "Live",  btype: "red",   desc: "Roll the dice & win real cash", meta: "Live now",     hue: "#0891b2" },
  { label: "Casino",    img: imgCasino,    link: "/casino-list",                                 desc: "Live dealer tables 24×7",      meta: "100+ games",   hue: "#7c3aed" },
  { label: "Matka",     img: imgMatka,     link: "/satta-matka", badge: "₹50",   btype: "amber", desc: "Pick your lucky number",        meta: "Big payouts",  hue: "#d97706" },
  { label: "Statement", img: imgStatement, link: "/statement",   badge: "P&L",   btype: "green", desc: "Track your wins & losses",      meta: "Full history", hue: "#2563eb" },
]

/* ---------- casino strip (static promo tiles) ---------- */
type Casino = { name: string; img: string; live?: boolean }
const CASINO: Casino[] = [
  { name: "Teen Patti 20-20", img: casTeen, live: true },
  { name: "Andar Bahar", img: casAndar, live: true },
  { name: "Dragon Tiger", img: casDragon, live: true },
  { name: "Lucky 7", img: casLucky7, live: true },
]

/* ---------- helpers ---------- */
const sportArt = (sport: string) => {
  const s = (sport || "").toLowerCase()
  if (s.includes("football") || s.includes("soccer")) return { ill: imgFootball, acc: "#EF4444" }
  if (s.includes("tennis")) return { ill: imgTennis, acc: "#16A34A" }
  return { ill: imgCricket, acc: "#7c3aed" }
}
const initial = (name: string) => ((name || "").trim().charAt(0) || "?").toUpperCase()

/* Team logo — same source as the match-detail scoreboard: /sbscore/{gmid}/bootstrap (allpanel)
   homeTeam/awayTeam.logo. Missing / broken image → initial. */
const Logo = ({ src, name, bg }: { src?: string | null; name: string; bg: string }) => {
  const [broken, setBroken] = useState(false)
  const showImg = !!src && !broken
  return (
    <span className={`nx-lg ${showImg ? "hasimg" : ""}`} style={{ background: showImg ? "#fff" : bg }}>
      {showImg ? <img src={src!} alt="" loading="lazy" onError={() => setBroken(true)} /> : initial(name)}
    </span>
  )
}
const TeamLogos = ({ m, t1Name, t2Name, acc }: { m: MatchItem; t1Name: string; t2Name: string; acc: string }) => {
  const hasBoth = !!(m.team1Logo && m.team2Logo)
  const { data: boot } = useGetSbBootstrapQuery(String(m.gmid), { skip: !m.gmid || hasBoth })
  const det: any = boot?.score?.event?.detail
  const t1Src = m.team1Logo || det?.homeTeam?.logo || null
  const t2Src = m.team2Logo || det?.awayTeam?.logo || null
  return (
    <div className="nx-logos">
      <Logo src={t1Src} name={t1Name} bg={acc} />
      {t2Name && <Logo src={t2Src} name={t2Name} bg="#475569" />}
    </div>
  )
}
const parseTeams = (ev: string) => {
  const p = (ev || "").split(" v ")
  return p.length === 2 ? { t1: p[0].trim(), t2: p[1].trim() } : { t1: (ev || "").trim(), t2: "" }
}
const fmtOdd = (v: number | undefined | null, susp: boolean) => (susp ? "—" : v && v > 0 ? v.toFixed(2) : "-")

/* live match: both current batsmen (striker + non-striker) — photo + runs/balls, from scorecard bootstrap */
type Bat = { photo: string; runs: number; balls: number; name: string; onStrike: boolean }
const batsmen = (boot: any): Bat[] => {
  const sd: any = boot?.score?.sportDetails
  if (!sd) return []
  let refs: any[] = []
  if (Array.isArray(sd.currentBatters) && sd.currentBatters.length) refs = sd.currentBatters
  else {
    if (sd.striker) refs.push(sd.striker)
    if (sd.nonStriker) refs.push(sd.nonStriker)
  }
  if (!refs.length) return []
  const det: any = boot?.score?.event?.detail
  const players = [...(det?.homeTeam?.players || []), ...(det?.awayTeam?.players || [])]
  const idOf = (r: any) =>
    typeof r === "number" || typeof r === "string" ? r : r.id ?? r.playerId ?? r.playerID ?? r.player?.id ?? r.player?.playerId
  return refs
    .map((r) => {
      const p = players.find((x: any) => String(x?.id) === String(idOf(r)))
      if (!p?.photo) return null
      return { photo: p.photo, runs: Number(r?.runs ?? 0), balls: Number(r?.balls ?? 0), name: r?.name || p?.name || "", onStrike: !!r?.onStrike } as Bat
    })
    .filter(Boolean) as Bat[]
}

/* small inline icons (no emoji) */
const Clock = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
const Ball = ({ c }: { c: string }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9" fill={c} />
    <path d="M7 5.5c2.5 3.5 2.5 9.5 0 13M17 5.5c-2.5 3.5-2.5 9.5 0 13" stroke="#fff" strokeWidth="1.3" fill="none" strokeDasharray="2 1.6" />
  </svg>
)
const Spark = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
    <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="currentColor" />
  </svg>
)

/* odds cell — number slides + flashes when the price moves */
const Odd = ({ kind, v, susp }: { kind: "back" | "lay"; v?: number; susp: boolean }) => {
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
    <span className={`nx-od ${kind} ${dir ?? ""} ${susp ? "susp" : ""}`}>
      <small>{kind === "back" ? "Back" : "Lay"}</small>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.b key={String(v)} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}>
          {fmtOdd(v, susp)}
        </motion.b>
      </AnimatePresence>
    </span>
  )
}

/* pointer-driven 3D tilt (mouse only) */
const useTilt = (max = 6) => {
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rotateX = useSpring(useTransform(my, [0, 1], [max, -max]), { stiffness: 220, damping: 18 })
  const rotateY = useSpring(useTransform(mx, [0, 1], [-max, max]), { stiffness: 220, damping: 18 })
  const onPointerMove = (e: RPointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }
  const onPointerLeave = () => {
    mx.set(0.5)
    my.set(0.5)
  }
  return { style: { rotateX, rotateY }, onPointerMove, onPointerLeave }
}

/* ---------- live match card (real API) ---------- */
const MatchRow = ({ m, i, now }: { m: MatchItem; i: number; now: number }) => {
  const showLive = m.isLive || hasStarted(m.matchTime, now)
  const art = sportArt(m.sportName)
  // live match → batsmen photos (scorecard), 25s poll for freshness
  const { data: liveBoot } = useGetSbBootstrapQuery(String(m.gmid), {
    skip: !showLive || !m.gmid,
    pollingInterval: 25000,
    skipPollingIfUnfocused: true,
  })
  const bats = showLive ? batsmen(liveBoot) : []
  // both batsmen in turn (switch every 2.6s)
  const [bi, setBi] = useState(0)
  useEffect(() => {
    if (bats.length < 2) return
    const t = setInterval(() => setBi((x) => (x + 1) % bats.length), 2600)
    return () => clearInterval(t)
  }, [bats.length])
  const cur = bats.length ? bats[bi % bats.length] : null
  const parsed = parseTeams(m.eventName)
  const hasTeams = (m.eventName || "").includes(" v ")
  const t1Name = hasTeams ? m.odds?.team1?.name || parsed.t1 : (m.eventName || "").trim()
  const t2Name = hasTeams ? m.odds?.team2?.name || parsed.t2 : ""
  const t1 = m.odds?.team1
  const susp = (o: any) => !o || o.status !== "ACTIVE"
  const date = moment(parseMatchTime(m.matchTime)).utcOffset(330).format("DD MMM")
  const time = moment(parseMatchTime(m.matchTime)).utcOffset(330).format("hh:mm A")
  const to = `/cricket/${m.beventId}/${m.gmid}/${m.bid}`
  const tilt = useTilt(5)

  return (
    <motion.div className="nx-reveal nx-mwrap" style={{ ...tilt.style, "--acc": art.acc } as never} onPointerMove={tilt.onPointerMove} onPointerLeave={tilt.onPointerLeave}>
      <Link className={`nx-match ${showLive ? "is-live" : ""}`} to={to}>
        <span className="nx-edge" aria-hidden />
        <img className="nx-wm" src={art.ill} alt="" aria-hidden style={{ animationDelay: `${i * 0.5}s` }} />

        <TeamLogos m={m} t1Name={t1Name} t2Name={t2Name} acc={art.acc} />

        <div className="nx-mmid">
          <span className="sp"><Ball c={art.acc} />{m.sportName || "Cricket"}</span>
          <div className="teams">{t2Name ? <>{t1Name} <em>vs</em> {t2Name}</> : t1Name}</div>
          <div className="nx-mmeta">
            <AnimatePresence mode="wait" initial={false}>
              {cur ? (
                <motion.span key={cur.photo} className="bat" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.25 }}>
                  <img src={cur.photo} alt="" />
                  <b>{cur.runs}{cur.onStrike ? "*" : ""}</b><small>({cur.balls})</small>
                </motion.span>
              ) : showLive ? (
                <motion.span key="ip" className="ip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>In-Play</motion.span>
              ) : null}
            </AnimatePresence>
            <div className="nx-badges">
              {m.odds?.hasBookmaker && <span className="gb bm" title="Bookmaker">B</span>}
              {m.odds?.hasFancy && <span className="gb fn" title="Fancy">F</span>}
              {m.hasTV && <span className="gb tv" title="Live TV"><MdLiveTv /></span>}
              <span className="gb sc" title="Scorecard"><MdScoreboard /></span>
            </div>
          </div>
        </div>

        <div className="nx-mright">
          {showLive ? (
            <span className="nx-live"><span className="eq"><i /><i /><i /><i /></span>LIVE</span>
          ) : (
            <span className="nx-time"><Clock />{date} · {time}</span>
          )}
          <div className="nx-odds">
            <Odd kind="back" v={t1?.back} susp={susp(t1)} />
            <Odd kind="lay" v={t1?.lay} susp={susp(t1)} />
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

const QuickTile = ({ q, active, onHover }: { q: Quick; active: boolean; onHover: () => void }) => {
  const tilt = useTilt(10)
  return (
    <motion.div
      className={`nx-qt nx-reveal ${active ? "on" : ""}`}
      style={{ ...tilt.style, "--hue": q.hue } as never}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onPointerEnter={onHover}
      whileTap={{ scale: 0.95 }}
    >
      <Link to={q.link} aria-label={q.label}>
        <span className="halo" aria-hidden />
        {q.badge && <span className={`bd ${q.btype}`}>{q.badge}</span>}
        <img src={q.img} alt="" />
        <b>{q.label}</b>
      </Link>
    </motion.div>
  )
}

const Dashboard = () => {
  const { data, isLoading } = useActiveMatchQuery()
  const now = useNow()
  const root = useRef<HTMLDivElement>(null)
  const reduced = useMemo(prefersReduced, [])

  const live = data?.data?.live || []
  const upcoming = data?.data?.upcoming || []
  const matches = [...live, ...upcoming].slice(0, 8)

  // featured game — auto-rotates every 2.6s, pauses while the user is on the card
  const [fi, setFi] = useState(0)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold || reduced) return
    const t = setInterval(() => setFi((x) => (x + 1) % QUICK.length), 2600)
    return () => clearInterval(t)
  }, [hold, reduced])
  const feat = QUICK[fi] || QUICK[0]

  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return
    const l = document.createElement("link")
    l.rel = "stylesheet"
    l.href = FONT_HREF
    document.head.appendChild(l)
  }, [])

  // GSAP: intro + scroll reveals
  useLayoutEffect(() => {
    if (!root.current || reduced) return
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "expo.out" } })
        .from(".nx-hero", { y: 30, opacity: 0, scale: 0.97, duration: 0.9 })
        .from(".nx-hero-l > *", { y: 24, opacity: 0, stagger: 0.08, duration: 0.8 }, "-=0.6")
        .from(".nx-hero-r", { opacity: 0, duration: 0.8 }, "-=0.9")
        .from(".nx-hero-r .feat-art", { scale: 0.6, rotate: -12, duration: 1.1 }, "<")
      gsap.utils.toArray<HTMLElement>(".nx-sh").forEach((h) => {
        gsap.from(h.querySelector(".ln"), { scaleX: 0, transformOrigin: "left", duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 92%" } })
      })
    }, root)
    return () => ctx.revert()
  }, [reduced])

  // reveal items that mount (incl. match cards after data arrives). Each run re-collects every item
  // not revealed yet, so items whose trigger was killed by a re-run are picked up again.
  useEffect(() => {
    if (!root.current || reduced) return
    const els = Array.from(root.current.querySelectorAll<HTMLElement>(".nx-reveal:not([data-done])"))
    if (!els.length) return
    gsap.set(els, { opacity: 0, y: 40 })
    const triggers = ScrollTrigger.batch(els, {
      start: "top 95%",
      once: true,
      onEnter: (b) => {
        b.forEach((el) => (el as HTMLElement).setAttribute("data-done", "1"))
        gsap.to(b, { y: 0, opacity: 1, stagger: 0.07, duration: 0.9, ease: "expo.out", overwrite: true })
      },
    })
    ScrollTrigger.refresh()
    return () => triggers.forEach((t) => t.kill())
  }, [matches.length, reduced])

  return (
    <div className="nx" ref={root}>
      {/* featured — rotating game over a live 3D orb */}
      <section className="nx-hero" style={{ "--hue": feat.hue } as CSSProperties} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}>
        <div className="nx-hero-bg" aria-hidden>
          <span className="blob a" /><span className="blob b" /><span className="grid" />
        </div>
        {/* cricket strip along the bottom: grass, floodlight, ball bowled → stumps → bails fly */}
        <div className="nx-pitch" aria-hidden>
          <span className="grass" />
          <span className="flood" />
          <span className="crease" />
          <span className="stumps">
            <i className="st" /><i className="st" /><i className="st" />
            <i className="bail b1" /><i className="bail b2" />
            <i className="puff" />
          </span>
          <span className="ball"><i /></span>
        </div>
        <div className="nx-hero-l">
          <span className="eyebrow"><i className="dot" />FEATURED</span>
          <AnimatePresence mode="wait">
            <motion.div key={feat.label} className="txt" initial={{ opacity: 0, y: 16, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(6px)" }} transition={{ duration: 0.4 }}>
              <div className="ttl">{feat.label}</div>
              <p className="sub">{feat.desc || "Tap & play instantly"}</p>
              {feat.meta && <span className="meta"><Spark />{feat.meta}</span>}
            </motion.div>
          </AnimatePresence>
          <div className="dots" role="tablist" aria-label="Featured games">
            {QUICK.map((q, i) => (
              <button key={q.label} role="tab" aria-selected={i === fi} aria-label={q.label} className={i === fi ? "on" : ""} onClick={() => setFi(i)}>
                {i === fi && <motion.span layoutId="nx-dot" className="fill" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              </button>
            ))}
          </div>
        </div>
        <div className="nx-hero-r">
          {!reduced && (
            <Suspense fallback={null}>
              <HeroOrb />
            </Suspense>
          )}
          <AnimatePresence mode="wait">
            <motion.div key={feat.label} className="feat-art" initial={{ opacity: 0, scale: 0.6, rotate: -15, y: 20 }} animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }} exit={{ opacity: 0, scale: 0.7, rotate: 12, y: -10 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
              <Link to={feat.link} aria-label={feat.label}>
                <img src={feat.img} alt="" />
                {feat.badge && <span className={`badge ${feat.btype}`}>{feat.badge}</span>}
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* quick access — all games */}
      <div className="nx-quick">
        {QUICK.map((q, i) => (
          <QuickTile key={q.label} q={q} active={i === fi} onHover={() => setFi(i)} />
        ))}
      </div>

      {/* live matches (real API) */}
      <div className="nx-sh">
        <h3><span className="ic live"><Radar size={20} /></span>LIVE MATCHES <em>EXCHANGE</em></h3>
        <Link to="/inplay" className="all">See all <Arrow size={14} /></Link>
        <span className="ln" />
      </div>

      {isLoading && (
        <div className="nx-skel"><span /><span /><span /></div>
      )}
      {!isLoading && matches.length === 0 && <div className="nx-empty">Abhi koi live match nahi</div>}
      <div className="nx-matches">
        {matches.map((m, i) => <MatchRow key={m.gmid} m={m} i={i} now={now} />)}
      </div>

      {/* live casino & mini games */}
      <div className="nx-sh">
        <h3><span className="ic cas"><Chip size={20} /></span>LIVE CASINO <em>& MINI GAMES</em></h3>
        <Link to="/casino-list" className="all">See all <Arrow size={14} /></Link>
        <span className="ln" />
      </div>
      <div className="nx-casino">
        {CASINO.map((c) => (
          <motion.div key={c.name} className="nx-reveal nx-cc" whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
            <Link to="/casino-list" aria-label={c.name}>
              <img className="art" src={c.img} alt="" loading="lazy" />
              <span className="shine" aria-hidden />
              {c.live && <span className="bd"><span className="d" />LIVE</span>}
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export default Dashboard
