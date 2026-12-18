import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react"
import { withRelayFallback } from "../../../src/utils/apiBase"

export const scorecardApi = createApi({
  reducerPath: "scorecardApi",
  baseQuery: (args, api, extraOptions) =>
    withRelayFallback(args, baseUrl => fetchBaseQuery({ baseUrl })(args, api, extraOptions)),
  endpoints: builder => ({
    getScorecard: builder.query({
      query: (eventId: string) => `/t10score?marketId=${eventId}`,
    }),
  }),
})

export const { useGetScorecardQuery } = scorecardApi
