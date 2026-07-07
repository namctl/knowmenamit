// Telemetry cursor trail: short-lived earthlight segments that decay like a
// downlink signal. 2D canvas overlay, desktop pointers only, ~zero cost idle.
export function initTrail() {
  const host = document.getElementById('trail')
  const canvas = document.createElement('canvas')
  host.append(canvas)
  const ctx = canvas.getContext('2d')

  function size() {
    canvas.width = window.innerWidth * devicePixelRatio
    canvas.height = window.innerHeight * devicePixelRatio
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  }
  size()
  window.addEventListener('resize', size)

  const pts = []
  let raf = null
  let last = 0

  window.addEventListener(
    'pointermove',
    (e) => {
      const now = performance.now()
      if (now - last < 24) return
      last = now
      pts.push({ x: e.clientX, y: e.clientY, born: now, label: Math.random() < 0.06 ? Math.random().toString(16).slice(2, 6) : null })
      if (pts.length > 24) pts.shift()
      if (raf == null) raf = requestAnimationFrame(draw)
    },
    { passive: true }
  )

  function draw() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    const now = performance.now()
    let alive = false
    ctx.lineWidth = 1
    ctx.font = '9px "JetBrains Mono Var", monospace'
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i]
      const age = (now - p.born) / 900
      if (age >= 1) continue
      alive = true
      const a = (1 - age) * 0.35
      ctx.strokeStyle = `rgba(143, 199, 255, ${a})`
      ctx.beginPath()
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      if (p.label) {
        ctx.fillStyle = `rgba(143, 199, 255, ${a * 0.9})`
        ctx.fillText(`tx=${p.label}`, p.x + 8, p.y - 6)
      }
    }
    if (alive) raf = requestAnimationFrame(draw)
    else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      raf = null
    }
  }
}
