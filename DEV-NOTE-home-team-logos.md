# Home match-card team logos — source & ops note

**Frontend done. Koi dev/backend code nahi.** Logos apne hi server ke `/sbscore`
nginx proxy (allpanel bootstrap) se aate hain — bilkul match-detail scoreboard jaisa.

## Kaise kaam karta hai (frontend)
- `src/Pages/Dashboard/Dashboard.tsx` → `TeamLogos` har match ke liye
  `GET /sbscore/{gmid}/bootstrap` (same-origin) fetch karta hai
  (`store/service/cricketScore/cricketScoreService.ts` → `getSbBootstrap`).
- JSON se: `score.event.detail.homeTeam.logo` → left circle,
  `score.event.detail.awayTeam.logo` → right circle.
- gmid pe key (NOT beventId). Upcoming match pe bhi logo milta hai.
- Logo na mile / image toote → team ka initial letter fallback.
- Agar backend kabhi `/client/matches` me `team1Logo`/`team2Logo` bhej de to wo
  directly use hote hain (tab /sbscore fetch skip) — optional, abhi zaroori nahi.

## Ops — guru98.co pe ek include chahiye
`/sbscore/{gmid}/bootstrap` status (2026-12-08):
- 2xbat.co / hitwicket.co / bmxpro.co → **JSON** (proxy OK, logos aayenge).
- guru98.co → **HTML** (SPA fallback; `/sbscore` include us server block me missing).

Guru98.co pe logos ke liye nginx server block me add karo (Vultr 65.20.81.213,
`/etc/nginx/sites-enabled/guru-others`, guru98.co block):
```
include /etc/nginx/snippets/sbscore.conf;
```
(snippet CloudFront `dzfytm4o128av.cloudfront.net/v1/events/...` ko proxy karta hai —
client blocks me pehle se hai; guru98 block me add karna hai.) `nginx -t && reload`.
Verify: `curl https://guru98.co/sbscore/852627143/bootstrap` = JSON.

> Note: cross-domain fallback `https://2xbat.co/sbscore/...` CORS-restricted hai
> (ACAO = cloudfront, `*` nahi), isliye guru98 ko apna same-origin proxy chahiye.
