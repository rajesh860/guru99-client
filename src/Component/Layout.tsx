import Header from "./Header/Header"
import Menu from "./Menu/Menu"
import Footer from "./Footer/Footer"
import BottomNav from "./BottomNav/BottomNav"
import BottomTabBar from "./BottomTabBar/BottomTabBar"
import { Outlet } from "react-router-dom"

const Layout = () => {
  return (
    <>
      <Header />
      <Menu />
      {/* <BottomNav /> */}
      <div className="contant_old" style={{ lineHeight: "1.3" }}>
        <div className="content">
          <Outlet />
        </div>
      </div>
      <Footer />
      <BottomTabBar />
    </>
  )
}

export default Layout
