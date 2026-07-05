import './styles/main.css'
import { detectTier } from './js/tier.js'
import { initHud } from './js/hud.js'
import { initTyping } from './js/typing.js'
import { initReveal } from './js/reveal.js'
import { initForm } from './js/form.js'

const html = document.documentElement
html.dataset.js = ''

let tier = detectTier()
html.dataset.tier = tier

const hud = initHud()
initTyping(tier)
initReveal()
initForm()

if (tier !== 'static') {
  // Lazy-init the 3D layer after first paint so text content wins the LCP race.
  const boot = () =>
    import('./js/scene/index.js')
      .then((m) => m.initScene(tier, hud))
      .catch((err) => {
        console.warn('[scene] WebGL init failed, falling back to static tier', err)
        html.dataset.tier = 'static'
      })
  if (document.readyState === 'complete') boot()
  else window.addEventListener('load', boot, { once: true })
}

if (tier === 'full' && matchMedia('(pointer: fine)').matches) {
  import('./js/cursor-trail.js').then((m) => m.initTrail())
}

// dev-only: jump to a scroll fraction (?at=0.42) or section (?at=skills) for screenshots
if (import.meta.env.DEV) {
  const at = new URLSearchParams(location.search).get('at')
  if (at) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        const target = /^[\d.]+$/.test(at)
          ? (document.documentElement.scrollHeight - innerHeight) * parseFloat(at)
          : (document.getElementById(at)?.offsetTop ?? 0) + innerHeight * 0.6
        window.scrollTo({ top: target, behavior: 'instant' })
      }, 300)
    })
  }
}
