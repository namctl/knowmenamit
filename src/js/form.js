// "Open an incident" form. Posts to Formspree when a real form ID is
// configured in content/profile.json; until then falls back to mailto.
export function initForm() {
  const form = document.querySelector('.incident-form')
  if (!form) return
  const status = form.querySelector('[data-form-status]')

  form.addEventListener('submit', (e) => {
    if (!form.action.includes('TODO_FORM_ID')) return // real Formspree endpoint: let it POST
    e.preventDefault()
    const data = new FormData(form)
    const subject = encodeURIComponent(`[INCIDENT] ${data.get('name')} paged you via knowmenamit.com`)
    const bodyText = encodeURIComponent(`${data.get('message')}\n\n— ${data.get('name')} <${data.get('email')}>`)
    window.location.href = `mailto:${form.dataset.mailto}?subject=${subject}&body=${bodyText}`
    status.textContent = '✓ incident routed to mail client — ack SLA: 24h'
  })
}
