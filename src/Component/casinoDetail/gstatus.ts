// Casino feed me gstatus alag-alag format me aata hai:
//  - WS (guru backend)      : raw string "1" (open) / "0" (suspended)
//  - useOdds (247idhub REST): Number 1/0
//  - kabhi backend normalize : already "OPEN"/"SUSPENDED"
// Saare components `gstatus === "OPEN"` check karte hain, isliye yahan ek hi jagah
// normalize kar dete hain taaki DONO condition ("1" aur "OPEN") handle ho jaayein.
//  "1"/1 -> "OPEN" , "0"/0 -> "SUSPENDED" , baaki (incl. already "OPEN") jaisa hai waisa.
export const normGstatus = (g: any): any => {
  if (g === "OPEN" || g === "SUSPENDED") return g
  if (g === "1" || g === 1 || g === true) return "OPEN"
  if (g === "0" || g === 0 || g === false) return "SUSPENDED"
  return g
}

// gameData (WS msg ya REST odds) ki t2 array ke har option ka gstatus normalize karke
// naya object deta hai (immutable). t2 hi bet-options rakhta hai.
export const normGameData = (d: any): any => {
  if (!d || typeof d !== "object") return d
  const fix = (arr: any) =>
    Array.isArray(arr)
      ? arr.map((o: any) =>
          o && typeof o === "object" && "gstatus" in o
            ? { ...o, gstatus: normGstatus(o.gstatus) }
            : o,
        )
      : arr
  return { ...d, t2: fix(d.t2) }
}
