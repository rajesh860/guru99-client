import { Route, Routes, Navigate, useParams, useLocation } from "react-router-dom"
import { Suspense, lazy, useEffect } from "react"
import "./App.scss"
import CommonLodding from "./Component/CommonLodding"
import ProtectedRoute from "./Component/ProtectedRoute"
import NewLoginPage from "./Pages/Login/NewLoginPage"
import "slick-carousel/slick/slick.css"
import "slick-carousel/slick/slick-theme.css"
import LayoutOld from "./Component/LayoutOld"
import { ThemeProvider } from "./context/ThemeContext"
import Maintenance from "./Pages/Maintenance/Maintenance"
import ComingSoon from "./Component/casinoDetail/ComingSoon"

// Set to true to lock the entire site and show only the maintenance page.
const MAINTENANCE_MODE = false

const Dashboard = lazy(() => import("./Pages/Dashboard/Dashboard"))
const FutureHome = lazy(() => import("./Pages/Future/FutureHome"))
const Layout = lazy(() => import("./Component/Layout"))
const Inpaly = lazy(() => import("./Pages/InPlay/Inpaly"))
const TermsConditions = lazy(
  () => import("./Pages/TermsConditions/TermsConditions"),
)
const GameDeatils = lazy(() => import("./Pages/GameDetails/GameDeatils"))
const GameDeatilsRoute = () => { const { id } = useParams(); return <GameDeatils key={id} /> }
const Complete = lazy(() => import("./Pages/Complete/Complete"))
const CricketResult = lazy(() => import("./Pages/Complete/CricketResult"))
const Ledger = lazy(() => import("./Pages/Ledger/Ledger"))
const CasinoLedger = lazy(() => import("./Pages/CasinoLedger/CasinoLedger"))
const Statement = lazy(() => import("./Pages/Statement/Statement"))
const Profile = lazy(() => import("./Pages/Profile/Profile"))
const ChangePassword = lazy(
  () => import("./Pages/ChangePassword/ChangePassword"),
)
const Casino = lazy(() => import("./Pages/Casino/Casino"))
const CasinoDetail = lazy(() => import("./Pages/Casino/CasinoDetail"))
const Matka = lazy(() => import("./Pages/matka"))
// Dice and Roulette are disabled (see routes below, which now render
// ComingSoon) — these lazy imports are unused while that's the case, kept
// here commented so re-enabling is a two-line flip.
// const DicePage    = lazy(() => import("./Pages/Dice/DicePage"))
const AviatorGame = lazy(() => import("./Pages/Aviator/AviatorGame"))
// const RouletteGame = lazy(() => import("./Component/casinoDetail/Roulette/Roulette"))
const MatkaDetail = lazy(() => import("./Pages/matkaDetail"))
const AllCasinoResults = lazy(() => import("./Pages/AllCasinoResults/AllCasinoResults"))
const LudoList = lazy(() => import("./Component/casinoDetail/Ludo/LudoList"))
const LudoPlay = lazy(() => import("./Component/casinoDetail/Ludo/LudoPlay"))

const Loading = () => (
  <>
    <CommonLodding />
  </>
)

const ScrollToTop = () => {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

const App = () => {
  useEffect(() => {
    document.title = window.location.hostname.toLowerCase().includes("guru98") ? "Guru98" : "Guru99"
  }, [])
  if (MAINTENANCE_MODE) {
    return (
      <ThemeProvider>
        <div className="App">
          <Routes>
            <Route path="*" element={<Maintenance />} />
          </Routes>
        </div>
      </ThemeProvider>
    )
  }

  return (
    <ThemeProvider>
      <div className="App">
        {/* global animated ambient shapes (sab pages ke bg me) */}
        <div className="gx-ambient" aria-hidden>
          <span className="sh box-dot b1" />
          <span className="sh box-dash b2" />
          <span className="sh ring r1" />
          <span className="sh ring r2" />
          <span className="sh plus p1" />
          <span className="sh plus p2" />
          <span className="sh square q1" />
          <span className="sh pegboard pg1" />
        </div>
        <ScrollToTop />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<NewLoginPage />} />
            <Route path="/login" element={<NewLoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/tc" element={<TermsConditions />} />
              {/* new futuristic home (3D + GSAP + Motion) — full-screen, own top bar + dock */}
              <Route path="/future" element={<FutureHome />} />
              <Route path="/" element={<Layout />}>
                <Route path="/main" element={<Dashboard />} />
                <Route path="/satta-matka" element={<Matka />} />
                {/* Dice and Roulette disabled for now — show Coming Soon instead of the real game */}
                <Route path="/dice" element={<ComingSoon />} />
                <Route path="/aviator" element={<AviatorGame />} />
                <Route path="/roulette" element={<ComingSoon />} />
                <Route path="/satta-matka/:gameName" element={<MatkaDetail />} />
                {/* Casino routes — list + detail active, others blocked */}
                <Route path="/casino-list"       element={<Casino />} />
                <Route path="/casino/detail/:id" element={<CasinoDetail />} />
                <Route path="/casino/:id"        element={<Navigate to="/main" replace />} />
                <Route path="/lucky7/:id"        element={<Navigate to="/main" replace />} />
                <Route path="/casino-bets"       element={<Navigate to="/main" replace />} />
                <Route path="/ludo"      element={<LudoList />} />
                <Route path="/ludo/play" element={<LudoPlay />} />
                <Route path="/inplay" element={<Inpaly />} />
                <Route path="/complete" element={<Complete />} />
                <Route path="/ledger" element={<Ledger />} />
                <Route path="/casino-ledger/:game/:date" element={<CasinoLedger />} />
                <Route path="/statement" element={<Statement />} />
                <Route path="/all-casino-result/:gameType" element={<AllCasinoResults />} />
                <Route path="/cricket/:id/:gmid/:bid/:scoreKey?" element={<GameDeatilsRoute />} />
                <Route path="/cricketResult/:id" element={<CricketResult />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path='/' element={<LayoutOld />} >
                <Route path="/profile" element={<Profile />} />
                  <Route path="/password" element={<ChangePassword />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </div>
    </ThemeProvider>
  )
}

export default App
