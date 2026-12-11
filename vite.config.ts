import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
      port: 5175,
    host: true,
    allowedHosts: true,
    proxy: {
      // 2026-11-18 dev-tunnel: ek hi ngrok URL pe guru admin /admin pe (admin DEV_BASE=/admin/ se 5176 pe)
      "/admin": { target: "http://localhost:5176", changeOrigin: true, ws: true },
      // LOCAL-DEV allpanel scoreboard: /sbscore/<gmid>/bootstrap -> cloudfront /v1/events/<gmid>/...
      // (home match-card team logos + scorecard). Prod me nginx snippet yahi proxy karta hai.
      // Origin/Referer hatao — cloudfront in headers ke saath 403 deta hai.
      "/sbscore": {
        target: "https://dzfytm4o128av.cloudfront.net",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/sbscore/, "/v1/events"),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.removeHeader("origin")
            proxyReq.removeHeader("referer")
          })
        },
      },
      "/bg": {
        target: "https://guru99.co",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/bg/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.removeHeader("origin")
            proxyReq.removeHeader("referer")
          })
        },
      },
      "/mycricket": {
        target: "https://api.mycricketapi.com",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/mycricket/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("referer", "https://www.cricketguru.com/")
            proxyReq.setHeader("origin", "https://www.cricketguru.com")
            proxyReq.setHeader("authorization", "Basic Y3JpYzM2MGRldmxpdmU6Y0g0YkhzZ3hubkNoODVKclVnOGo=")
            proxyReq.setHeader("platform", "93")
            proxyReq.setHeader("version", "5.10.2")
            proxyReq.setHeader("cache-control", "no-cache, no-store, must-revalidate")
            proxyReq.setHeader("pragma", "no-cache, no-store, must-revalidate")
            proxyReq.setHeader("if-modified-since", "0")
            proxyReq.setHeader("user-agent", "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36")
            proxyReq.setHeader("timestamp", String(Date.now()))
          })
        },
      },
      "/cricbuzz": {
        target: "https://www.cricbuzz.com",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/cricbuzz/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("referer", "https://www.cricbuzz.com/live-cricket-scores/151107")
            proxyReq.setHeader("origin", "https://www.cricbuzz.com")
          })
        },
      },
      // LOCAL-DEV casino TV (2026-12-04): tv.sky99.co page sirf allowed referer (guru98.co) pe
      // khulta, localhost pe 403. Dev me CasinoVideo "/xtv/<game>" kholta hai -> yahan se
      // tv.sky99.co/casino/<game> (Referer guru98.co). Page ki same-origin files (/casino/hls.min.js,
      // /hls/, /webrtc/) bhi yahin se, Referer = tv page (jaisa prod iframe me hota). Sirf `vite dev`.
      "^/xtv/": {
        target: "https://tv.sky99.co",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/xtv\//, "/casino/"),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.removeHeader("origin")
            proxyReq.setHeader("referer", "https://guru98.co/")
          })
          // tv page ka CSP frame-ancestors localhost allow nahi karta -> dev me hatao
          proxy.on("proxyRes", (proxyRes) => {
            delete proxyRes.headers["content-security-policy"]
            delete proxyRes.headers["x-frame-options"]
          })
        },
      },
      "^/casino/hls\\.min\\.js": { target: "https://tv.sky99.co", changeOrigin: true, secure: true },
      // LOCAL-DEV match TV (2026-12-09): sky99.co/tv/<gmid> sirf allowed Origin (drpapaya.app)
      // pe khulta, localhost pe blocked. Dev me MatchTvStream "/mtv/<gmid>" kholta hai -> yahan
      // se sky99.co/tv/<gmid> (Origin drpapaya.app). Sirf `vite dev`; prod me nginx yahi karta hai.
      "^/mtv/": {
        target: "https://sky99.co",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/mtv\//, "/tv/"),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.removeHeader("referer")
            proxyReq.setHeader("origin", "https://drpapaya.app")
          })
          proxy.on("proxyRes", (proxyRes) => {
            delete proxyRes.headers["content-security-policy"]
            delete proxyRes.headers["x-frame-options"]
          })
        },
      },
      "^/(hls|webrtc)/": {
        target: "https://tv.sky99.co",
        changeOrigin: true,
        secure: true,
        cookieDomainRewrite: "",
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            const game = (req.url || "").split("/")[2] || "teen20"
            proxyReq.setHeader("referer", `https://tv.sky99.co/casino/${game}`)
            proxyReq.setHeader("origin", "https://tv.sky99.co")
          })
          proxy.on("proxyRes", (proxyRes) => {
            const loc = proxyRes.headers.location
            if (loc) proxyRes.headers.location = loc.replace(/^https:\/\/tv\.sky99\.co/, "")
          })
        },
      },
      "/socket2": {
        target: "https://socket2.bet99expro.com",
        changeOrigin: true,
        ws: true,
        secure: true,
        rewrite: path => path.replace(/^\/socket2/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("origin", "https://bet99expro.com")
          })
          proxy.on("proxyReqWs", (proxyReq) => {
            proxyReq.setHeader("origin", "https://bet99expro.com")
          })
        },
      },
    },
  },
  build: {
    outDir: "build",
    sourcemap: true,
  }
})
