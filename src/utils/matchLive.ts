import { useEffect, useState } from 'react'

// 2026-11-17: match card pe LIVE ab time ke hisaab se — start time aa gaya (<= abhi) to LIVE.
// API time "11/17/2026 5:00:00 PM" (IST, AM/PM) ya ISO. Plain string ko hamesha IST (+05:30) maan ke
// parse karte hain, taaki kisi bhi device timezone pe sahi rahe.
const US_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i
const IST_OFFSET = 330 * 60000

export const parseMatchTime = (v: unknown): number => {
  if (v == null || v === '') return NaN
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v
  if (v instanceof Date) return v.getTime()
  const s = String(v).trim()
  const m = s.match(US_RE)
  if (m) {
    const [, mo, d, y, hh, mi, ss, ap] = m
    let h = Number(hh) % (ap ? 12 : 24)
    if (ap && ap.toUpperCase() === 'PM') h += 12
    return Date.UTC(Number(y), Number(mo) - 1, Number(d), h, Number(mi), Number(ss || 0)) - IST_OFFSET
  }
  const n = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/)
  if (n) {
    const [, y, mo, d, h, mi, ss] = n
    return Date.UTC(+y, +mo - 1, +d, +h, +mi, +(ss || 0)) - IST_OFFSET
  }
  return new Date(s).getTime()
}

/** start time aa chuka (<= now)? */
export const hasStarted = (v: unknown, now: number = Date.now()): boolean => {
  const t = parseMatchTime(v)
  return Number.isFinite(t) && t <= now
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isMatchLive = (match: any, timeKey = 'matchTime', now: number = Date.now()): boolean => {
  if (!match) return false
  const st = String(match.status || '').toUpperCase()
  if (/CLOSED|COMPLETED|FINISHED|SETTLED|ABANDON/.test(st)) return false
  if (match.isLive === true || match.isInPlay === true || match.inPlay === true || match.iplay === true) return true
  return hasStarted(match[timeKey] ?? match.matchTime ?? match.startTime ?? match.openDate, now)
}

// har 30s re-render — taaki time aate hi bina refresh ke LIVE ho jaaye
export const useNow = (ms = 30000): number => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}
