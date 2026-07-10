import './styles/main.css'
import { detectTier } from './js/tier.js'
import { initReveal } from './js/reveal.js'
import { initForm } from './js/form.js'
import { initNav } from './js/nav.js'

const html = document.documentElement
html.dataset.js = ''

const tier = detectTier()
html.dataset.tier = tier

initReveal()
initForm()
initNav()

if (tier !== 'static') {
  // Lazy-init the 3D hero after first paint so text content wins the LCP race.
  const boot = () =>
    import('./js/hero3d.js')
      .then((m) => m.initHero(tier))
      .catch((err) => {
        console.warn('[hero3d] WebGL init failed, falling back to static tier', err)
        html.dataset.tier = 'static'
      })
  if (document.readyState === 'complete') boot()
  else window.addEventListener('load', boot, { once: true })
}

// dev-only: jump to a scroll fraction (?at=0.42) or section (?at=skills) for screenshots
if (import.meta.env.DEV) {
  const at = new URLSearchParams(location.search).get('at')
  if (at) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        const target = /^[\d.]+$/.test(at)
          ? (document.documentElement.scrollHeight - innerHeight) * parseFloat(at)
          : (document.getElementById(at)?.getBoundingClientRect().top ?? 0) + window.scrollY - 80
        window.scrollTo({ top: target, behavior: 'instant' })
      }, 300)
    })
  }
}
