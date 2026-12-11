import "./dash.scss"
import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { MdLiveTv, MdScoreboard } from "react-icons/md"
import { Swiper, SwiperSlide } from "swiper/react"
import { Autoplay, EffectFade } from "swiper/modules"
import "swiper/css"
import "swiper/css/effect-fade"
import moment from "moment"
import { useActiveMatchQuery } from "../../../store/service/odds/oddsServices"
import type { MatchItem } from "../../../store/service/odds/odds"
import { useGetSbBootstrapQuery } from "../../../store/service/cricketScore/cricketScoreService"
import { parseMatchTime, hasStarted, useNow } from "../../utils/matchLive"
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

/* ---------- quick-access (static nav) ---------- */
type Quick = { label: string; img: string; scene: string; link: string; badge?: string; btype?: string; desc?: string; meta?: string }
const QUICK: Quick[] = [
  { label: "Aviator",   img: imgAviator,   scene: "sc-aviator",  link: "/aviator",     badge: "4.82x", btype: "amber", desc: "Cash out before it flies away!", meta: "🔥 Trending" },
  { label: "Roulette",  img: imgRoulette,  scene: "sc-roulette", link: "/roulette",    badge: "+36x",  btype: "amber", desc: "Spin the wheel, win up to 36x", meta: "⭐ 4.8 rating" },
  { label: "Ludo",      img: imgLudo,      scene: "sc-ludo",     link: "/ludo",        badge: "Live",  btype: "red",   desc: "Roll the dice & win real cash", meta: "🟢 Live now" },
  { label: "Casino",    img: imgCasino,    scene: "sc-casino",   link: "/casino-list",                                 desc: "Live dealer tables 24×7",      meta: "🎰 100+ games" },
  { label: "Matka",     img: imgMatka,     scene: "sc-matka",    link: "/satta-matka", badge: "₹50",   btype: "amber", desc: "Pick your lucky number",        meta: "💰 Big payouts" },
  { label: "Statement", img: imgStatement, scene: "sc-stmt",     link: "/statement",   badge: "P&L",   btype: "green", desc: "Track your wins & losses",      meta: "📊 Full history" },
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
  if (s.includes("football") || s.includes("soccer")) return { ill: imgFootball, acc: "#EF4444", si: "⚽" }
  if (s.includes("tennis")) return { ill: imgTennis, acc: "#16A34A", si: "🎾" }
  return { ill: imgCricket, acc: "#E0A526", si: "🏏" }
}
const initial = (name: string) => ((name || "").trim().charAt(0) || "?").toUpperCase()

/* Team logo — bilkul match-detail scoreboard wala asli source: apne server ke
   /sbscore/{gmid}/bootstrap (allpanel) se homeTeam/awayTeam.logo. Franchise (DC/SW)
   + country dono aate hain, upcoming match pe bhi. Na mile / image toote → initial. */
const Logo = ({ src, name, bg }: { src?: string | null; name: string; bg: string }) => {
  const [broken, setBroken] = useState(false)
  const showImg = !!src && !broken
  return (
    <span className={`lg ${showImg ? "hasimg" : ""}`} style={{ background: showImg ? "#fff" : bg }}>
      {showImg
        ? <img src={src!} alt="" loading="lazy" onError={() => setBroken(true)} />
        : initial(name)}
    </span>
  )
}
/* dono team logos — allpanel bootstrap (scorecard source) se */
const TeamLogos = ({ m, t1Name, t2Name, acc }: { m: MatchItem; t1Name: string; t2Name: string; acc: string }) => {
  const hasBoth = !!(m.team1Logo && m.team2Logo)
  const { data: boot } = useGetSbBootstrapQuery(String(m.gmid), { skip: !m.gmid || hasBoth })
  const det: any = boot?.score?.event?.detail
  const t1Src = m.team1Logo || det?.homeTeam?.logo || null
  const t2Src = m.team2Logo || det?.awayTeam?.logo || null
  return (
    <div className="gx-logos">
      <Logo src={t1Src} name={t1Name} bg={acc} />
      {t2Name && <Logo src={t2Src} name={t2Name} bg="#475569" />}
    </div>
  )
}
const parseTeams = (ev: string) => {
  const p = (ev || "").split(" v ")
  return p.length === 2 ? { t1: p[0].trim(), t2: p[1].trim() } : { t1: (ev || "").trim(), t2: "" }
}
const fmtOdd = (v: number | undefined | null, susp: boolean) =>
  susp ? "—" : v && v > 0 ? v.toFixed(2) : "-"

const Wave = () => (
  <span className="gx-wave"><span /><span /><span /><span /></span>
)

/* live match: dono current batsmen (striker + non-striker) — photo + runs/balls, scorecard/bootstrap se */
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
    typeof r === "number" || typeof r === "string"
      ? r
      : r.id ?? r.playerId ?? r.playerID ?? r.player?.id ?? r.player?.playerId
  return refs
    .map((r) => {
      const p = players.find((x: any) => String(x?.id) === String(idOf(r)))
      if (!p?.photo) return null
      return {
        photo: p.photo,
        runs: Number(r?.runs ?? 0),
        balls: Number(r?.balls ?? 0),
        name: r?.name || p?.name || "",
        onStrike: !!r?.onStrike,
      } as Bat
    })
    .filter(Boolean) as Bat[]
}

/* ---------- live match row (real API) ---------- */
const MatchRow = ({ m, i, now }: { m: MatchItem; i: number; now: number }) => {
  const showLive = m.isLive || hasStarted(m.matchTime, now)
  const art = sportArt(m.sportName)
  // live match → on-strike batsman ki photo (scorecard se), 25s poll for freshness
  const { data: liveBoot } = useGetSbBootstrapQuery(String(m.gmid), {
    skip: !showLive || !m.gmid,
    pollingInterval: 25000,
    skipPollingIfUnfocused: true,
  })
  const bats = showLive ? batsmen(liveBoot) : []
  // dono batsmen bari-bari (har 2.6s pe switch)
  const [bi, setBi] = useState(0)
  useEffect(() => {
    if (bats.length < 2) return
    const t = setInterval(() => setBi((x) => (x + 1) % bats.length), 2600)
    return () => clearInterval(t)
  }, [bats.length])
  const cur = bats.length ? bats[bi % bats.length] : null
  const batImg = cur?.photo || null
  const parsed = parseTeams(m.eventName)
  const hasTeams = (m.eventName || "").includes(" v ")
  const t1Name = hasTeams ? (m.odds?.team1?.name || parsed.t1) : (m.eventName || "").trim()
  const t2Name = hasTeams ? (m.odds?.team2?.name || parsed.t2) : ""
  const t1 = m.odds?.team1
  const susp = (o: any) => !o || o.status !== "ACTIVE"

  const date = moment(parseMatchTime(m.matchTime)).utcOffset(330).format("DD MMM")
  const time = moment(parseMatchTime(m.matchTime)).utcOffset(330).format("hh:mm A")
  const to = `/cricket/${m.beventId}/${m.gmid}/${m.bid}`


  return (
    <Link className="gx-match" to={to} style={{ "--acc": art.acc } as React.CSSProperties}>
      <div className="tstrip">
        <span className="tt"><span className="clk">🕐</span>{date}, {time}</span>
        <span className={`stt ${showLive ? "live" : ""}`}>
          {showLive ? (<><span className="gx-eq"><i /><i /><i /><i /></span>LIVE</>) : "Upcoming"}
        </span>
      </div>
      <div className={`gx-ill ${batImg ? "gx-ill-bat" : ""}`} aria-hidden>
        {batImg ? (
          <>
            <img key={batImg} className="gx-batimg" src={batImg} alt="" />
            <span key={`r${bi}`} className="gx-batrun">
              {cur!.runs}{cur!.onStrike ? "*" : ""}<small>({cur!.balls})</small>
            </span>
          </>
        ) : (
          <img src={art.ill} alt="" style={{ animationDelay: `${i * 0.5}s` }} />
        )}
      </div>
      <div className="top"><span className="si">{art.si}</span>{m.sportName || "Cricket"}{showLive && <Wave />}</div>
      <div className="midrow">
        <TeamLogos m={m} t1Name={t1Name} t2Name={t2Name} acc={art.acc} />
        <div className="mid-tx">
          <div className="teams">{t2Name ? `${t1Name} vs ${t2Name}` : t1Name}</div>
          <div className="score">{showLive ? <span className="lv">● In-Play</span> : `Starts ${time}`}</div>
        </div>
      </div>
      <div className="foot">
        <div className="gx-badges">
          {m.odds?.hasBookmaker && <span className="gb bm" title="Bookmaker">B</span>}
          {m.odds?.hasFancy && <span className="gb fn" title="Fancy">F</span>}
          {m.hasTV && <span className="gb tv" title="Live TV"><MdLiveTv /></span>}
          <span className="gb sc" title="Scorecard"><MdScoreboard /></span>
        </div>
        <div className="odds">
          <span className="gx-od back"><small>Back</small>{fmtOdd(t1?.back, susp(t1))}</span>
          <span className="gx-od lay"><small>Lay</small>{fmtOdd(t1?.lay, susp(t1))}</span>
        </div>
      </div>
    </Link>
  )
}

const Dashboard = () => {
  const { data, isLoading } = useActiveMatchQuery()
  const now = useNow()

  const live = data?.data?.live || []
  const upcoming = data?.data?.upcoming || []
  const matches = [...live, ...upcoming].slice(0, 8)

  const [fi, setFi] = useState(0)
  const feat = QUICK[fi] || QUICK[0]

  return (
    <div className="gx">
      {/* featured strip — left text + right single rotating circle (full-width) */}
      <div className="gx-feat">
        <div className="gx-feat-fx" aria-hidden>
          <span className="fs box a" /><span className="fs box b" /><span className="fs ring a" /><span className="fs ring b" />
          <span className="fs plus a" /><span className="fs plus b" /><span className="fs plus c" /><span className="fs sq a" /><span className="fs sq b" />
        </div>
        <div className="gx-feat-l">
          <span className="eyebrow"><i className="dot" />FEATURED{feat.meta && <em>· {feat.meta}</em>}</span>
          <h4 key={feat.label}>{feat.label}</h4>
          <p className="sub" key={feat.desc}>{feat.desc || "Tap & play instantly"}</p>
          <Link to={feat.link} className="playbtn">Play Now <span>›</span></Link>
        </div>
        <Swiper
          className="gx-feat-r"
          modules={[Autoplay, EffectFade]}
          effect="fade"
          fadeEffect={{ crossFade: true }}
          slidesPerView={1}
          loop
          speed={700}
          allowTouchMove={false}
          autoplay={{ delay: 2200, disableOnInteraction: false }}
          onSlideChange={(s) => setFi(s.realIndex)}
        >
          {QUICK.map((q) => (
            <SwiperSlide key={q.label}>
              <Link to={q.link} className="gx-q">
                <span className="ring">
                  {q.badge && <span className={`badge ${q.btype}`}>{q.badge}</span>}
                  <span className={`in ${q.scene}`}><img src={q.img} alt={q.label} /></span>
                </span>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* live matches (real API) */}
      <div className="gx-sh gx-sh-live">
        <div className="l"><span className="sh-ic">🏏</span><h3>LIVE MATCHES <em>EXCHANGE</em></h3></div>
        <Link to="/inplay">See all ›</Link>
      </div>

      {isLoading && (
        <div className="gx-skel">
          <span /><span /><span />
        </div>
      )}
      {!isLoading && matches.length === 0 && (
        <div className="gx-empty">🏏 Abhi koi live match nahi</div>
      )}
      {matches.map((m, i) => <MatchRow key={m.gmid} m={m} i={i} now={now} />)}

      {/* live casino & mini games */}
      <div className="gx-sh gx-sh-casino">
        <div className="l"><span className="sh-ic">🎰</span><h3>LIVE CASINO <em>& MINI GAMES</em></h3></div>
        <Link to="/casino-list">See all ›</Link>
      </div>
      <div className="gx-casino">
        {CASINO.map((c) => (
          <Link to="/casino-list" className="gx-cc" key={c.name}>
            <img className="art" src={c.img} alt={c.name} />
            <div className="shade" />
            {c.live && <span className="bd"><span className="d" />LIVE</span>}
          </Link>
        ))}
      </div>
    </div>
  )
}

export default Dashboard
