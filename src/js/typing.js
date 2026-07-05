// Types the hero terminal commands, then reveals their output blocks.
// The full text is already in the DOM (SEO/no-JS); this only animates it in.
export function initTyping(tier) {
  const body = document.querySelector('.term-body')
  if (!body || tier === 'static' || window.scrollY > 100) return

  const steps = [...body.children]
  const plan = []
  for (const el of steps) {
    const cmd = el.querySelector('[data-type]')
    plan.push(cmd ? { el, cmd, text: cmd.textContent } : { el })
  }

  // hide everything, then replay in order
  for (const s of plan) {
    s.el.style.opacity = '0'
    if (s.cmd) s.cmd.textContent = ''
  }

  let i = 0
  function next() {
    const s = plan[i++]
    if (!s) return
    s.el.style.transition = 'opacity 0.25s'
    s.el.style.opacity = '1'
    if (!s.cmd) {
      setTimeout(next, 260)
      return
    }
    s.cmd.classList.add('caret')
    let c = 0
    const iv = setInterval(() => {
      s.cmd.textContent = s.text.slice(0, ++c)
      if (c >= s.text.length) {
        clearInterval(iv)
        setTimeout(() => {
          s.cmd.classList.remove('caret')
          next()
        }, 240)
      }
    }, 34)
  }
  setTimeout(next, 350)
}
