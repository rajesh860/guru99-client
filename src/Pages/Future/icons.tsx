/* Animated SVG icon set for the Future home page. Motion is CSS (see future.scss, .fzi-*),
   so it stops automatically under prefers-reduced-motion. All decorative → aria-hidden. */
type P = { size?: number; className?: string }
const base = (size = 22) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true as const })

export const Radar = ({ size, className = "" }: P) => (
  <svg {...base(size)} className={`fzi fzi-radar ${className}`}>
    <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity=".35" />
    <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeOpacity=".35" />
    <g className="sweep">
      <path d="M12 12 L12 2.5 A9.5 9.5 0 0 1 20.2 7.2 Z" fill="currentColor" fillOpacity=".35" />
      <line x1="12" y1="12" x2="12" y2="2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </g>
    <circle className="blip" cx="16.5" cy="8" r="1.4" fill="currentColor" />
  </svg>
)

export const Pulse = ({ size, className = "" }: P) => (
  <svg {...base(size)} className={`fzi fzi-pulse ${className}`}>
    <path d="M1.5 12h5l2-5 3.5 10 2.5-7 1.5 2h6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Chip = ({ size, className = "" }: P) => (
  <svg {...base(size)} className={`fzi fzi-chip ${className}`}>
    <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.4" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <rect key={a} x="11" y="2.2" width="2" height="3" rx=".6" fill="currentColor" transform={`rotate(${a} 12 12)`} />
    ))}
  </svg>
)

export const Bolt = ({ size, className = "" }: P) => (
  <svg {...base(size)} className={`fzi fzi-bolt ${className}`}>
    <path d="M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" fill="currentColor" fillOpacity=".18" />
  </svg>
)

export const Arrow = ({ size = 18, className = "" }: P) => (
  <svg {...base(size)} className={`fzi ${className}`}>
    <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Wallet = ({ size = 18, className = "" }: P) => (
  <svg {...base(size)} className={`fzi ${className}`}>
    <rect x="2.5" y="5.5" width="19" height="14" rx="3" stroke="currentColor" strokeWidth="1.7" />
    <path d="M16 12.5h5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M5 5.5 15.5 2.8 17 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
)

/* dock icons */
export const IcHome = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M3.5 11 12 4l8.5 7v8.5a1 1 0 0 1-1 1h-4.5v-6h-6v6H4.5a1 1 0 0 1-1-1z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
)
export const IcPlay = ({ size = 22 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" /><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" /></svg>
)
export const IcCards = ({ size = 22 }: P) => (
  <svg {...base(size)}><rect x="3" y="5" width="11" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" transform="rotate(-8 8.5 12.5)" /><rect x="10" y="4" width="11" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" transform="rotate(8 15.5 11.5)" /></svg>
)
export const IcLedger = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
)
export const IcUser = ({ size = 22 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" /><path d="M4 20.5c1.5-4 4.5-6 8-6s6.5 2 8 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
)
