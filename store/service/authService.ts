import type { BaseQueryFn, FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { createApi } from "@reduxjs/toolkit/query/react";
import { dynamicBaseQuery } from "./dynamicBaseQuery";

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: dynamicBaseQuery as BaseQueryFn<string | { url: string; method: string; body?: any }, unknown, FetchBaseQueryError>,
  endpoints: (build) => ({
    login: build.mutation<LoginResponse, LoginRequestBody>({
      query: (body) => ({
        url: "/auth/login",
        method: "POST",
        body,
      }),
    }),
    // Demo ID — sirf appUrl, password nahi (backend 2026-10-26)
    demoLogin: build.mutation<LoginResponse, { appUrl: string }>({
      query: (body) => ({
        url: "/auth/demo-login",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const { useLoginMutation, useDemoLoginMutation } = authApi;