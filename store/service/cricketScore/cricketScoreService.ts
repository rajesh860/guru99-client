import { createApi } from "@reduxjs/toolkit/query/react"
import { dynamicBaseQuery } from "../dynamicBaseQuery"

export const cricketScoreApi = createApi({
  reducerPath: "cricketScoreApi",
  baseQuery: dynamicBaseQuery,
  endpoints: builder => ({
    getLiveCricketScore: builder.query({
      query: (beventId: string) => `/cricket-scores/live?beventId=${beventId}`,
    }),
    getBallFeeds: builder.query<any[], { matchKey: string; lastDocId?: string | null }>({
      queryFn: async ({ matchKey, lastDocId = null }) => {
        try {
          const response = await fetch(
            'https://content.crickapi.com/commentary/v1/getBallFeeds',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ matchKey, lastDocId, filters: {} }),
            }
          )
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          return { data: Array.isArray(data) ? data : [] }
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: String(error) } }
        }
      },
    }),
    getBet99Score: builder.query<any, string>({
      queryFn: async (gmid: string) => {
        try {
          const response = await fetch(`https://api.sky99.co/api/bet99-score/${gmid}`)
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          return { data }
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: String(error) } }
        }
      },
    }),
    getT10Score: builder.query<any, string>({
      query: (marketId: string) => `/t10score?marketId=${marketId}`,
    }),
    // allpanel scoreboard bootstrap (same-origin /sbscore nginx proxy). gmid pe key.
    // match-detail scoreboard jaisa hi source → team crests (homeTeam/awayTeam.logo).
    // Same-origin HTML (proxy na ho) aaye to 2xbat.co/sbscore fallback.
    getSbBootstrap: builder.query<any, string>({
      queryFn: async (gmid: string) => {
        if (!gmid) return { data: null }
        const grab = async (url: string) => {
          const r = await fetch(url, { credentials: "omit", cache: "no-store" })
          const ct = r.headers.get("content-type") || ""
          if (!r.ok || !ct.includes("json")) throw new Error("not-json")
          return r.json()
        }
        try {
          return { data: await grab(`/sbscore/${gmid}/bootstrap`) }
        } catch {
          try {
            return { data: await grab(`https://2xbat.co/sbscore/${gmid}/bootstrap`) }
          } catch {
            return { data: null }
          }
        }
      },
    }),
    getCricbuzzLiveScore: builder.query<any, string>({
      queryFn: async (_matchId: string) => {
        try {
          const response = await fetch(`/cricbuzz/api/mcenter/livescore/151107`)
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          return { data }
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: String(error) } }
        }
      },
    }),
    getMyCricketScorecard: builder.query<any, string>({
      queryFn: async (matchId: string) => {
        try {
          const response = await fetch(`/mycricket/api/v4/match/${matchId}/scorecard`)
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          return { data }
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: String(error) } }
        }
      },
    }),
    getCricbuzzScorecard: builder.query<any, string>({
      queryFn: async (_matchId: string) => {
        try {
          const response = await fetch(`/cricbuzz/api/mcenter/scorecard/151107`)
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          return { data }
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: String(error) } }
        }
      },
    }),
  }),
})

export const { useGetLiveCricketScoreQuery, useGetBallFeedsQuery, useGetBet99ScoreQuery, useGetT10ScoreQuery, useGetSbBootstrapQuery, useGetCricbuzzLiveScoreQuery, useGetCricbuzzScorecardQuery, useGetMyCricketScorecardQuery } = cricketScoreApi
