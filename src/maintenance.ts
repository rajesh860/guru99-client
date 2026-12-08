// Maintenance screen — jab MAINTENANCE on ho, React app ki jagah ye full-page
// screen dikhti hai (video + message, koi timer nahi).
// Band karne ke liye MAINTENANCE = false karke redeploy karo.

interface MaintenanceOptions {
  logo: string
  accent: string
  name: string
}

const CSS = `
.mt{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#050b1a;color:#fff;font-family:'Segoe UI',system-ui,-apple-system,Arial,sans-serif;text-align:center}
.mt__video{display:block;width:100%;max-width:300px;aspect-ratio:16/9;object-fit:cover;margin:0 auto 14px;-webkit-mask-image:radial-gradient(ellipse 50% 50% at center,#000 65%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at center,#000 65%,transparent 100%)}
.mt__shade{position:absolute;inset:0;background:radial-gradient(600px 400px at 50% 0%,color-mix(in srgb,var(--mt-accent) 22%,transparent),transparent 70%),radial-gradient(ellipse at center,#14244a 0%,#050b1a 75%)}
.mt__card{position:relative;width:min(560px,calc(100% - 32px));padding:30px 24px 30px;border-radius:22px;background:#101b30;border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.45);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:mt-in .9s cubic-bezier(.2,.8,.2,1) both}
.mt__logo{max-height:56px;max-width:180px;margin:0 auto 18px;display:block;filter:drop-shadow(0 4px 14px rgba(0,0,0,.4))}
.mt__pill{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--mt-accent);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14)}
.mt__dot{width:8px;height:8px;border-radius:50%;background:var(--mt-accent);box-shadow:0 0 0 0 var(--mt-accent);animation:mt-pulse 1.8s ease-out infinite}
.mt__title{margin:18px 0 12px;font-size:clamp(26px,5.5vw,38px);font-weight:800;line-height:1.15}
.mt__title span{color:var(--mt-accent)}
.mt__text{margin:0 auto;max-width:430px;font-size:15px;line-height:1.65;color:rgba(255,255,255,.78)}
.mt__bar{position:relative;height:4px;margin:28px auto 22px;max-width:300px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden}
.mt__bar::after{content:'';position:absolute;top:0;bottom:0;width:40%;border-radius:4px;background:linear-gradient(90deg,transparent,var(--mt-accent),transparent);animation:mt-slide 1.8s ease-in-out infinite}
.mt__thanks{font-size:13px;color:rgba(255,255,255,.6)}
.mt__cd{display:flex;justify-content:center;gap:10px;margin:22px auto 6px}
.mt__cd-box{min-width:64px;padding:10px 6px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14)}
.mt__cd-num{display:block;font-size:28px;font-weight:800;line-height:1;color:var(--mt-accent);font-variant-numeric:tabular-nums}
.mt__cd-lbl{display:block;margin-top:6px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.6)}
.mt__cd-cap{font-size:12px;color:rgba(255,255,255,.6);letter-spacing:.06em}
@keyframes mt-in{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
@keyframes mt-spin{to{transform:rotate(360deg)}}
@keyframes mt-pulse{70%{box-shadow:0 0 0 10px transparent}100%{box-shadow:0 0 0 0 transparent}}
@keyframes mt-slide{from{left:-40%}to{left:100%}}
@media (prefers-reduced-motion:reduce){.mt__dot,.mt__bar::after,.mt__card{animation:none}}
`


// 2026-12-01: 1 ghante ka countdown — fixed time tak (refresh pe reset nahi). Khatam hone pe har minute reload.
export const MAINTENANCE_UNTIL = '2026-11-30T19:45:00Z'
function startCountdown(root: HTMLElement) {
  const end = new Date(MAINTENANCE_UNTIL).getTime()
  const el = (id: string) => root.querySelector('[data-cd="' + id + '"]')
  const pad = (n: number) => String(n).padStart(2, '0')
  let reloadAt = 0
  const tick = () => {
    const left = Math.max(0, end - Date.now())
    const s = Math.floor(left / 1000)
    const h = el('h'), m = el('m'), sec = el('s'), cap = el('cap')
    if (h) h.textContent = pad(Math.floor(s / 3600))
    if (m) m.textContent = pad(Math.floor((s % 3600) / 60))
    if (sec) sec.textContent = pad(s % 60)
    if (left <= 0) {
      if (cap) cap.textContent = 'Almost done — back any moment'
      if (!reloadAt) reloadAt = Date.now() + 60000
      else if (Date.now() >= reloadAt) window.location.reload()
    }
  }
  tick()
  setInterval(tick, 1000)
}

export function showMaintenance(root: HTMLElement, { logo, accent, name }: MaintenanceOptions) {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  document.title = `${name} — Under Maintenance`
  root.innerHTML = `
    <div class="mt" style="--mt-accent:${accent}">
      <div class="mt__shade"></div>
      <div class="mt__card">
        ${logo ? `<img class="mt__logo" src="${logo}" alt="${name}" onerror="this.remove()" />` : ''}
        <video class="mt__video" src="/maintenance.mp4" autoplay muted loop playsinline preload="auto"></video>
        <div class="mt__pill"><span class="mt__dot"></span>Scheduled Maintenance</div>
        <h1 class="mt__title">We're <span>upgrading</span> your experience</h1>
        <p class="mt__text">${name} is getting faster, smoother and more secure. We'll be back very shortly — your account and balance are completely safe.</p>
        <div class="mt__cd">
          <div class="mt__cd-box"><span class="mt__cd-num" data-cd="h">01</span><span class="mt__cd-lbl">Hours</span></div>
          <div class="mt__cd-box"><span class="mt__cd-num" data-cd="m">00</span><span class="mt__cd-lbl">Minutes</span></div>
          <div class="mt__cd-box"><span class="mt__cd-num" data-cd="s">00</span><span class="mt__cd-lbl">Seconds</span></div>
        </div>
        <div class="mt__cd-cap" data-cd="cap">We'll be back in</div>
        <div class="mt__bar"></div>
        <div class="mt__thanks">Thank you for your patience 🙏</div>
      </div>
    </div>`
  startCountdown(root)
}
