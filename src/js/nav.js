// Highlights the top-nav link for the section currently in view.
export function initNav() {
  const links = new Map(
    [...document.querySelectorAll('.topnav-links a')].map((a) => [a.hash.slice(1), a])
  )
  const sections = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean)

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        links.forEach((a) => a.classList.remove('active'))
        links.get(en.target.id)?.classList.add('active')
      }
    },
    { rootMargin: '-35% 0px -60% 0px' }
  )
  sections.forEach((s) => io.observe(s))
}
