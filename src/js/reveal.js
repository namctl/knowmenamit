// Scroll-in reveals. Elements are only hidden once JS runs (html[data-js]),
// so content is always visible without JS. Static tier shows everything.
const TARGETS = '.focus-card, .xp, .proj-card, .post, .skill-group, .contact-form, .contact-links, .section h2, .section-label, .section-lede, .metric, .about-bio'

export function initReveal() {
  const els = [...document.querySelectorAll(TARGETS)]
  els.forEach((el) => el.classList.add('rv'))

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        const el = en.target
        const siblings = [...el.parentElement.children].filter((c) => c.classList.contains('rv'))
        el.style.transitionDelay = `${(siblings.indexOf(el) % 5) * 70}ms`
        el.classList.add('in')
        io.unobserve(el)
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -5% 0px' }
  )
  els.forEach((el) => io.observe(el))
}
