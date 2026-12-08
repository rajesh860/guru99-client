import React, { useState, useEffect } from "react"
import "../teenPatti/styles.scss"
import { FaArrowRight, FaLock } from "react-icons/fa"
import BackBtn from "../../BackBtn/BackBtn"
import {
  useBetPlaceMutation,
  useCasinoResultQuery,
} from "../../../../store/service/casino/casinoServices"
import { Link, useParams, useNavigate } from "react-router-dom"
import { LetterAndColorById } from "../resultCommon"
import ResultModal from "./ResultModalDt"
import BetModal from "../../betPlaceModal2/BetModal"
import { useOdds } from "../../Casino_Data/UseOdds"
import { tableIdtoUrl, videoIdById } from "../../Casino_Data/Constant"
import cardBack from "../../../../public/casino/cardBack.png"
import snackbarUtil from "../../../utils/Snackbar"
import "./styles.scss"
import BetHistoryTable from "../../betHistoryTable/BetHistoryTable"

interface SelectedPlayerType {
  gstatus: string
  max: number
  mid: string
  min: number
  nat: string
  nation: string
  pnl: number
  rate: string
  sid: string
  isBack: boolean
}
const formatTimestamp = (timestamp: number) => {
  if (!timestamp) return "--:--:--"

  const date = new Date(timestamp)

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
}

import { getCardImage } from "../../../utils/cardImage"
import CasinoVideo from "../CasinoVideo"

const DragonTiger2 = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [first, setFirst] = useState("")
  const [openMod, setOpenMod] = useState(false)
  const [betModalVisible, setBetModalVisible] = useState(false)
  const [countdown, setCountdown] = useState("00:00")

  // Transform bet data for BetHistoryTable
  const transformBetHistory = (betsData: any[]) => {
    return (
      betsData?.map((bet: any) => ({
        team: bet.selectionName || "N/A",
        mode: bet.back ? "BACK" : "LAY",
        rate: bet.odds ? parseFloat(bet.odds).toFixed(2) : "0.00",
        amount: bet.stake ? parseFloat(bet.stake).toFixed(2) : "0.00",
        result: bet.pnl > 0 ? "Win" : bet.pnl < 0 ? "Loss" : "Not Declare",
        dateTime: bet.timeStamp
          ? new Date(bet.timeStamp).toLocaleString()
          : "N/A",
      })) || []
    )
  }

  const [selectedPlayer, setSelectedPlayer] =
    useState<SelectedPlayerType | null>(null)

  const slug = tableIdtoUrl[id]
  const { odds: data } = useOdds(slug)

  // Cards guru WS se.
  const cardOf = (key: string) => data?.t1?.[0]?.[key]

  // Last results — 247idhub result endpoint `casino/result/meta-<slug>` → [{result, mid}] (1=D,21=T,41=L)
  const [resultReponse, setResultReponse] = useState<any[]>([])
  useEffect(() => {
    const cleanSlug = (slug || "").toString().replace(/^meta-/, "")
    if (!cleanSlug) return
    const fetchResults = () => {
      fetch(`${import.meta.env.VITE_ODDS_API}/betfair_api/casino/result/meta-${cleanSlug}`)
        .then((r) => r.json())
        .then((r) => { if (Array.isArray(r)) setResultReponse(r.slice(0, 10)) })
        .catch(() => {})
    }
    fetchResults()
    const t = setInterval(fetchResults, 5000)
    return () => clearInterval(t)
  }, [slug])

  const [trigger, { data: betPlaceResponse, isLoading }] = useBetPlaceMutation()

  const handleRateClick = (item: SelectedPlayerType) => {
    console.log("Rate clicked:", item)

    // Check if betting option is suspended
    if (item?.gstatus !== "OPEN") {
      console.log("Betting option is suspended, modal will not open")
      snackbarUtil.error("This betting option is currently suspended")
      return
    }

    setSelectedPlayer({ ...item, isBack: true })
    setBetModalVisible(true)
  }

  // Removed useCasinoResultQuery

  // Liability API removed - set as null
  const liblity = { data: [] }

  const handleClick = val => {
    setFirst(val)
    if (val) setOpenMod(true)
  }

  // Bet place response handler
  useEffect(() => {
    if (betPlaceResponse) {
      if (betPlaceResponse?.success ?? betPlaceResponse?.status) {
        snackbarUtil.success(betPlaceResponse?.message)
        setBetModalVisible(false)
      } else {
        snackbarUtil.error(betPlaceResponse?.message)
      }
    }
  }, [betPlaceResponse])

  // Autotime-based countdown
  useEffect(() => {
    if (!data?.t1?.[0]?.autotime) {
      setCountdown("00:00")
      return
    }

    const autoTimeSeconds = parseInt(data.t1[0].autotime)
    if (autoTimeSeconds <= 0) {
      setCountdown("00:00")
      return
    }

    let remainingTime = autoTimeSeconds
    setCountdown(
      `${Math.floor(remainingTime / 60)
        .toString()
        .padStart(2, "0")}:${(remainingTime % 60).toString().padStart(2, "0")}`,
    )

    const timer = setInterval(() => {
      remainingTime -= 1
      if (remainingTime <= 0) {
        setCountdown("00:00")
        clearInterval(timer)
      } else {
        setCountdown(
          `${Math.floor(remainingTime / 60)
            .toString()
            .padStart(
              2,
              "0",
            )}:${(remainingTime % 60).toString().padStart(2, "0")}`,
        )
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [data?.t1?.[0]?.autotime])

  return (
    <>
      <BackBtn to="/casino-list" name="BACK TO CASINO MENU" />

      <div className="teenpatti-container dragon-tiger-container">
        <div className="left-col">
          {/* <div className="header">
            <div className="left">
              Dragon Tiger
              <span>
                <FaArrowRight />
                RULES
              </span>
            </div>
            <div className="secondary-heading center">
              Round ID: {data?.t1[0]?.mid}
            </div>
            <div className="right secondary-heading">
              Time: {formatTimestamp(data?.Time)}
            </div>
          </div> */}
          <div className="round-id-header">
            <div className="left">Round: {data?.t1[0]?.mid}</div>
            <div className="right">
              <button>Live Tv</button>
            </div>
          </div>
          <div className="game-section">
            <div
              className="timer"
              style={{
                //   background: countdown === "00:00" ? "#dc3545" : "#28a745",
                transition: "background-color 0.3s ease",
                color: "white",
                padding: "8px 16px",
                borderRadius: "20px",
                fontWeight: "bold",
                fontSize: "16px",
              }}
            >
              {countdown === "00:00" ? "BETTING CLOSED" : `Time: ${countdown}`}
            </div>
            <CasinoVideo qnId={videoIdById[id] || "3035"} title="DragonTiger Stream" />

            <div className="card-area-box">
              <img src={getCardImage(cardOf("C1"))} alt="Dragon card" />
              <img src={getCardImage(cardOf("C2"))} alt="Tiger card" />
              {/* <div className="top">
                <div className="player">Dragon</div>
              </div>
              <div className="bottom">
                <div className="player">Tiger</div>
      </div> */}
            </div>

            {/* Bet History Table */}
            <BetHistoryTable
              data={transformBetHistory(betsResponse?.data)}
              roundId={id}
            />
          </div>{" "}
          <div className="last-result">
            <div className="left">Last Result</div>
            <div
              className="right"
              onClick={() => navigate(`/all-casino-result/${(slug || "").toString().replace(/^meta-/, "")}`)}
              style={{ cursor: "pointer" }}
            >
              View All
            </div>
          </div>
          <div className="result-circles">
            {resultReponse?.map((r: any, i: number) => {
              return (
                <div
                  key={i}
                  className="circle"
                  style={{
                    background:
                      LetterAndColorById?.[id]?.[r?.result]?.color || "#ccc",
                  }}
                  onClick={() => handleClick(r?.mid)}
                  title={`ID: ${id}, Result: ${r?.result}, Data: ${JSON.stringify(r)}`}
                >
                  {LetterAndColorById?.[id]?.[r?.result]?.label ||
                    r?.result ||
                    "?"}
                </div>
              )
            })}
          </div>
          <div className="dragon-tiger">
            <div className="top-bar">
              <span>MIN: 100</span>
              <span>MAX: 25000</span>
            </div>

            {/* Main betting options */}
            <div className="cards">
              <div className="card">
                <div
                  className="count"
                  style={{
                    color:
                      liblity?.data?.find(
                        item =>
                          item?.sid ===
                          data?.t2?.find(t => t.nat === "Dragon")?.sid,
                      )?.liability > 0
                        ? "green"
                        : "red",
                  }}
                >
                  {liblity?.data?.find(
                    item =>
                      item?.sid ===
                      data?.t2?.find(t => t.nat === "Dragon")?.sid,
                  )?.liability || 0}
                </div>
                <button
                  className={`btn ${data?.t2?.find(t => t.nat === "Dragon")?.gstatus !== "OPEN" ? "suspended" : ""}`}
                  onClick={() => {
                    const dragonOption = data?.t2?.find(t => t.nat === "Dragon")
                    if (dragonOption?.gstatus === "OPEN") {
                      handleRateClick(dragonOption)
                    }
                  }}
                  style={{
                    position: "relative",
                    cursor: data?.t2?.find(t => t.nat === "Dragon")?.gstatus === "OPEN"
                      ? "pointer"
                      : "not-allowed",
                  }}
                >
                  DRAGON
                  {data?.t2?.find(t => t.nat === "Dragon")?.gstatus !== "OPEN" && (
                    <div
                      className="overlay"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "inherit",
                      }}
                    >
                      <FaLock color="white" size={16} />
                    </div>
                  )}
                </button>
                <div className="odds">
                  {data?.t2?.find(t => t.nat === "Dragon")?.rate || "0.00"}
                </div>
              </div>

              <div className="card">
                <div
                  className="count"
                  style={{
                    color:
                      liblity?.data?.find(
                        item =>
                          item?.sid ===
                          data?.t2?.find(t => t.nat === "Tie")?.sid,
                      )?.liability > 0
                        ? "green"
                        : "red",
                  }}
                >
                  {liblity?.data?.find(
                    item =>
                      item?.sid === data?.t2?.find(t => t.nat === "Tie")?.sid,
                  )?.liability || 0}
                </div>
                <button
                  className={`btn ${data?.t2?.find(t => t.nat === "Tie")?.gstatus !== "OPEN" ? "suspended" : ""}`}
                  onClick={() => {
                    const tieOption = data?.t2?.find(t => t.nat === "Tie")
                    if (tieOption?.gstatus === "OPEN") {
                      handleRateClick(tieOption)
                    }
                  }}
                  style={{
                    position: "relative",
                    cursor: data?.t2?.find(t => t.nat === "Tie")?.gstatus === "OPEN"
                      ? "pointer"
                      : "not-allowed",
                  }}
                >
                  TIE
                  {data?.t2?.find(t => t.nat === "Tie")?.gstatus !== "OPEN" && (
                    <div
                      className="overlay"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "inherit",
                      }}
                    >
                      <FaLock color="white" size={16} />
                    </div>
                  )}
                </button>
                <div className="odds">
                  {data?.t2?.find(t => t.nat === "Tie")?.rate || "0.00"}
                </div>
              </div>

              <div className="card">
                <div
                  className="count"
                  style={{
                    color:
                      liblity?.data?.find(
                        item =>
                          item?.sid ===
                          data?.t2?.find(t => t.nat === "Tiger")?.sid,
                      )?.liability > 0
                        ? "green"
                        : "red",
                  }}
                >
                  {liblity?.data?.find(
                    item =>
                      item?.sid === data?.t2?.find(t => t.nat === "Tiger")?.sid,
                  )?.liability || 0}
                </div>
                <button
                  className={`btn ${data?.t2?.find(t => t.nat === "Tiger")?.gstatus !== "OPEN" ? "suspended" : ""}`}
                  onClick={() => {
                    const tigerOption = data?.t2?.find(t => t.nat === "Tiger")
                    if (tigerOption?.gstatus === "OPEN") {
                      handleRateClick(tigerOption)
                    }
                  }}
                  style={{
                    position: "relative",
                    cursor: data?.t2?.find(t => t.nat === "Tiger")?.gstatus === "OPEN"
                      ? "pointer"
                      : "not-allowed",
                  }}
                >
                  TIGER
                  {data?.t2?.find(t => t.nat === "Tiger")?.gstatus !== "OPEN" && (
                    <div
                      className="overlay"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "inherit",
                      }}
                    >
                      <FaLock color="white" size={16} />
                    </div>
                  )}
                </button>
                <div className="odds">
                  {data?.t2?.find(t => t.nat === "Tiger")?.rate || "0.00"}
                </div>
              </div>
            </div>

            {/* Additional Dragon betting options */}
            {/* <div className="additional-bets" style={{ marginTop: '20px' }}>
        <h4>Dragon Side Bets</h4>
        <div className="side-bets-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
          {['Dragon Even', 'Dragon Odd', 'Dragon Red', 'Dragon Black'].map((betType) => {
            const betOption = data?.t2?.find(t => t.nat === betType);
            const liability = liblity?.data?.find(item => item?.sid === betOption?.sid)?.liability || 0;
            return (
              <div key={betType} className="side-bet-card" style={{ border: '1px solid #ccc', padding: '10px', textAlign: 'center' }}>
                <div className="count" style={{ color: liability > 0 ? "green" : "red" }}>
                  {liability}
                </div>
                <button 
                  className={`btn ${!betOption?.gstatus ? 'suspended' : ''}`}
                  onClick={() => handleRateClick(betOption)}
                  style={{ position: 'relative', width: '100%', fontSize: '12px' }}
                >
                  {betType.replace('Dragon ', '')}
                  {!betOption?.gstatus && (
                    <div className="overlay" style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(0, 0, 0, 0.7)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'inherit'
                    }}>
                      <FaLock color="white" size={12} />
                    </div>
                  )}
                </button>
                <div className="odds" style={{ fontSize: '12px' }}>{betOption?.rate || "0.00"}</div>
              </div>
            );
          })}
        </div>
      </div> */}

            {/* Additional Tiger betting options */}
            {/* <div className="additional-bets" style={{ marginTop: '20px' }}>
        <h4>Tiger Side Bets</h4>
        <div className="side-bets-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
          {['Tiger Even', 'Tiger Odd', 'Tiger Red', 'Tiger Black'].map((betType) => {
            const betOption = data?.t2?.find(t => t.nat === betType);
            const liability = liblity?.data?.find(item => item?.sid === betOption?.sid)?.liability || 0;
            return (
              <div key={betType} className="side-bet-card" style={{ border: '1px solid #ccc', padding: '10px', textAlign: 'center' }}>
                <div className="count" style={{ color: liability > 0 ? "green" : "red" }}>
                  {liability}
                </div>
                <button 
                  className={`btn ${!betOption?.gstatus ? 'suspended' : ''}`}
                  onClick={() => handleRateClick(betOption)}
                  style={{ position: 'relative', width: '100%', fontSize: '12px' }}
                >
                  {betType.replace('Tiger ', '')}
                  {!betOption?.gstatus && (
                    <div className="overlay" style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(0, 0, 0, 0.7)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'inherit'
                    }}>
                      <FaLock color="white" size={12} />
                    </div>
                  )}
                </button>
                <div className="odds" style={{ fontSize: '12px' }}>{betOption?.rate || "0.00"}</div>
              </div>
            );
          })}
        </div>
      </div> */}

            {/* Pair betting option */}
            {/* <div className="additional-bets" style={{ marginTop: '20px' }}>
        <h4>Special Bets</h4>
        <div className="special-bet" style={{ display: 'flex', justifyContent: 'center' }}>
          {(() => {
            const betOption = data?.t2?.find(t => t.nat === "Pair");
            const liability = liblity?.data?.find(item => item?.sid === betOption?.sid)?.liability || 0;
            return (
              <div className="side-bet-card" style={{ border: '1px solid #ccc', padding: '10px', textAlign: 'center', width: '200px' }}>
                <div className="count" style={{ color: liability > 0 ? "green" : "red" }}>
                  {liability}
                </div>
                <button 
                  className={`btn ${!betOption?.gstatus ? 'suspended' : ''}`}
                  onClick={() => handleRateClick(betOption)}
                  style={{ position: 'relative', width: '100%' }}
                >
                  PAIR
                  {!betOption?.gstatus && (
                    <div className="overlay" style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(0, 0, 0, 0.7)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'inherit'
                    }}>
                      <FaLock color="white" size={16} />
                    </div>
                  )}
                </button>
                <div className="odds">{betOption?.rate || "0.00"}</div>
              </div>
            );
          })()}
        </div>
      </div> */}
          </div>
          {/* Bet History Table */}
          <BetHistoryTable
            data={transformBetHistory(betsResponse?.data)}
            roundId={id}
          />
        </div>
      </div>

      {betModalVisible && (
        <BetModal
          onClose={() => setBetModalVisible(false)}
          selectedPlayer={selectedPlayer}
          matchId={id}
        />
      )}
      <ResultModal
        setOpen={setOpenMod}
        open={openMod}
        tableId={id}
        mid={first}
      />
    </>
  )
}

export default DragonTiger2
