import type { CSSProperties } from "react"
// 2026-11-19: demo login (Login with DEMO ID) pe match TV + casino TV nahi chalana (user).
// Demo login pe flag set hota hai, normal login pe hat jata hai; logout pe localStorage.clear() se bhi.
export const DEMO_FLAG = "is-demo"
export const isDemoUser = () => {
  try { return localStorage.getItem(DEMO_FLAG) === "1" } catch { return false }
}

export const DemoTvBlocked = ({ style }: { style?: CSSProperties }) => (
  <div style={{ width: "100%", height: "100%", minHeight: 160, display: "flex", alignItems: "center", justifyContent: "center", background: "#000", color: "rgba(255,255,255,0.75)", fontSize: 13, textAlign: "center", padding: 12, ...style }}>
    Demo ID pe Live TV available nahi hai
  </div>
)
