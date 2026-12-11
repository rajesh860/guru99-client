import React from "react"
import "./styles.scss"
import ThemeSwitcher from "../ThemeSwitcher/ThemeSwitcher"

const Footer = () => {
  return (
    <>
      <div className="footer">
        <h4>Copy Right  @<span style={{textTransform:"uppercase"}}>{window.location.hostname}</span> 2025</h4>
      </div>
      {/* 2026-12-08: white theme forced — theme-switcher FAB hata diya */}
      {false && (
        <div className="theme-switcher-fixed">
          <ThemeSwitcher />
        </div>
      )}
    </>
  )
}

export default Footer
