import profile from '../../content/profile.json'

const YEAR_MS = 365.25 * 24 * 3600 * 1000

export function initHud() {
  const sections = [...document.querySelectorAll('.section')]
  const nsBtn = document.querySelector('[data-ns-btn]')
  const nsLabel = document.querySelector('[data-ns-label]')
  const menu = document.querySelector('[data-ns-menu]')
  const feed = document.querySelector('[data-feed]')
  const rolloutPct = document.querySelector('[data-rollout]')
  const rolloutBar = document.querySelector('[data-rollout-bar]')
  const rolloutN = document.querySelector('[data-rollout-n]')
  const fpsEl = document.querySelector('[data-fps]')

  // --- namespace menu (the site's only nav) ---
  const closeMenu = () => {
    menu.hidden = true
    nsBtn.setAttribute('aria-expanded', 'false')
  }
  nsBtn.addEventListener('click', () => {
    const open = menu.hidden
    menu.hidden = !open
    nsBtn.setAttribute('aria-expanded', String(open))
    if (open) menu.querySelector('a')?.focus()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      closeMenu()
      nsBtn.focus()
    }
  })
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && e.target !== nsBtn) closeMenu()
  })
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) closeMenu()
  })

  // --- console feed ---
  const ts = () => new Date().toTimeString().slice(0, 8)
  function log(html) {
    const line = document.createElement('span')
    line.className = 'feed-line'
    line.innerHTML = `[${ts()}] ${html}`
    feed.append(line)
    while (feed.children.length > 3) feed.firstChild.remove()
    setTimeout(() => line.remove(), 5000)
  }

  // --- current namespace tracking ---
  let currentIdx = -1
  let maxIdx = 0
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        const idx = Number(en.target.dataset.idx)
        if (idx === currentIdx) continue
        currentIdx = idx
        maxIdx = Math.max(maxIdx, idx)
        const ns = en.target.dataset.ns
        nsLabel.textContent = ns
        rolloutN.textContent = `${maxIdx + 1}/${sections.length}`
        menu.querySelectorAll('a').forEach((a, i) => a.setAttribute('aria-current', String(i === idx)))
        log(`ctx switched → <span class="t">ns/${ns}</span> <span class="ok">✓</span>`)
      }
    },
    { rootMargin: '-45% 0px -45% 0px' }
  )
  sections.forEach((s) => io.observe(s))

  // --- rollout % (scroll progress as a deployment) ---
  let ticking = false
  function onScroll() {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0
      const pct = Math.round(p * 100)
      rolloutPct.textContent = `${pct}%`
      const filled = Math.round(p * 10)
      rolloutBar.textContent = '▓'.repeat(filled) + '░'.repeat(10 - filled)
      ticking = false
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  // --- uptime counters (hero badge ticks like a real uptime counter) ---
  const start = new Date(profile.careerStart).getTime()
  const badge = document.querySelector('[data-uptime]')
  const hudUp = document.querySelector('[data-uptime-hud]')
  function tickUptime() {
    const y = (Date.now() - start) / YEAR_MS
    if (badge) badge.textContent = y.toFixed(window.innerWidth < 768 ? 4 : 8)
    if (hudUp) hudUp.textContent = `${y.toFixed(1)}y`
  }
  tickUptime()
  setInterval(tickUptime, 1000)

  // --- fps (fed by the scene loop) ---
  window.addEventListener('hud:fps', (e) => {
    fpsEl.textContent = String(e.detail)
  })

  return { log }
}
