import {fetchBaseQuery, type FetchBaseQueryError } from "@reduxjs/toolkit/query";
import {type BaseQueryFn, type FetchArgs,type FetchBaseQueryMeta } from "@reduxjs/toolkit/query/react";
import snackbarUtil from "../../src/utils/Snackbar";
import { withRelayFallback } from "../../src/utils/apiBase";

interface ErrorResponse {
  message: string;
}

function isErrorResponse(data: any): data is ErrorResponse {
  return data && typeof data.message === 'string';
}

export const dynamicBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  const rawBaseQuery = (baseUrl: string) => fetchBaseQuery({
    baseUrl,
    prepareHeaders: (headers) => {
      const token = localStorage.getItem("client-token");
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      // When VITE_API_BASE_URL is an ngrok tunnel (local dev backend shared via
      // ngrok), ngrok's free-tier interstitial "visit site" warning page serves
      // in place of the real API response unless this header is set — it has no
      // CORS headers of its own, so the browser reports it as a CORS failure.
      // Harmless to send against a real domain; the backend already allows this
      // header (confirmed in its own CORS config).
      headers.set("ngrok-skip-browser-warning", "true");
      return headers;
    },
  });

  const result = await withRelayFallback(args, baseUrl =>
    rawBaseQuery(baseUrl)(args, api, extraOptions as FetchBaseQueryMeta)
  );
  if (result?.error) {
    const status = result.error.status;
    
    // Handle 401 Unauthorized - Auto logout and redirect
    // if (status === 401) {
    //   console.log("401 Unauthorized - Logging out user from dynamicBaseQuery")
    //   localStorage.removeItem("client-token")
    //   localStorage.removeItem("user")
    //   localStorage.removeItem("userToken")
    //   localStorage.clear()
    //   window.location.href = "/login"
    //   return {
    //     error: {
    //       status: 401,
    //       data: { message: "Session expired. Please login again." }
    //     }
    //   }
    // }
    
    // Handle 400 Bad Request
    if (status === 400) {
      const errorData = result.error.data;
      if (isErrorResponse(errorData)) {
        snackbarUtil.error(errorData.message);
      } else {
        snackbarUtil.error('An unexpected error occurred.');
      }
    }
  }
  return result;
};
