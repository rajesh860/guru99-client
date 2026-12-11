import { NavLink, useLocation } from "react-router-dom"
import { useLayoutEffect, useRef, useState } from "react"
import {
  MdReceiptLong,
  MdMenuBook,
  MdHome,
  MdSportsScore,
  MdPersonOutline,
} from "react-icons/md"
import type { IconType } from "react-icons"
import "./BottomTabBar.scss"

type Tab = { to: string; label: string; short: string; Icon: IconType; end?: boolean }

const TABS: Tab[] = [
  { to: "/statement", label: "Statement",      short: "Statement", Icon: MdReceiptLong },
  { to: "/ledger",    label: "My Ledger",       short: "Ledger",    Icon: MdMenuBook },
  { to: "/main",      label: "Home",            short: "Home",      Icon: MdHome, end: true },
  { to: "/complete",  label: "Completed Game",  short: "Complete",  Icon: MdSportsScore },
  { to: "/profile",   label: "My Profile",      short: "Profile",   Icon: MdPersonOutline },
]

// Hide the bottom nav on immersive pages (match-detail, casino game screens)
const HIDE_ON = ["/cricket/", "/casino/detail/", "/aviator", "/ludo/play"]

const BottomTabBar = () => {
  const location = useLocation()
  const barRef = useRef<HTMLDivElement>(null)
  const [ind, setInd] = useState<{ x: number; w: number; show: boolean }>({ x: 0, w: 0, show: false })

  // Sliding highlight: measure the active tab and move the glow pill under it.
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const active = bar.querySelector<HTMLElement>("a.btb-item.active")
    if (!active) {
      setInd((p) => ({ ...p, show: false }))
      return
    }
    setInd({ x: active.offsetLeft, w: active.offsetWidth, show: true })
  }, [location.pathname])

  const hidden = HIDE_ON.some((p) => location.pathname.startsWith(p))
  if (hidden) return null

  return (
    <nav className="btb" ref={barRef} aria-label="Account navigation">
      <span
        className="btb-glow"
        aria-hidden
        style={{
          transform: `translateX(${ind.x + ind.w / 2}px)`,
          opacity: ind.show ? 1 : 0,
        }}
      />
      {TABS.map(({ to, label, short, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `btb-item${isActive ? " active" : ""}`}
          title={label}
        >
          <span className="btb-ico">
            <Icon />
          </span>
          <span className="btb-label">{short}</span>
          <span className="btb-dot" aria-hidden />
        </NavLink>
      ))}
    </nav>
  )
}

export default BottomTabBar
