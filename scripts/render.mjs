// Build-time content pipeline: profile.json + content/blog/*.md → HTML.
// Runs inside the Vite plugin (dev + build). No client-side templating.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import { marked } from 'marked'

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const CONTENT = path.join(ROOT, 'content')
const PUBLIC = path.join(ROOT, 'public')
const SITE = 'https://knowmenamit.com'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function loadProfile() {
  return JSON.parse(fs.readFileSync(path.join(CONTENT, 'profile.json'), 'utf8'))
}

export function loadPosts() {
  const dir = path.join(CONTENT, 'blog')
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8'))
      return { slug: f.replace(/\.md$/, ''), ...data, html: marked.parse(content) }
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date))
}

const fmtDate = (d) => new Date(d).toISOString().slice(0, 10)

// ---------- section templates ----------

function heroHtml(p) {
  const r = p.hero.manifestRow
  const pad = (s, n) => esc(s) + ' '.repeat(Math.max(1, n - s.length))
  return `
<div class="term" role="group" aria-label="Mission console introduction">
  <div class="term-titlebar" aria-hidden="true"><span class="term-dots"><i></i><i></i><i></i></span>namit@mission-control:~</div>
  <div class="term-body">
    <p class="term-line"><span class="prompt" aria-hidden="true">$</span> <span class="cmd" data-type>whoami</span></p>
    <h1 class="term-name">${esc(p.name)} <span class="accent">— ${esc(p.title)}</span></h1>
    <p class="term-line"><span class="prompt" aria-hidden="true">$</span> <span class="cmd" data-type>telemetry crew/namit --wide</span></p>
    <pre class="term-table" tabindex="-1">${pad('CALLSIGN', 10)}${pad('ROLE', 28)}${pad('STATION', 22)}${pad('T+', 5)}STATUS
${pad(r.callsign, 10)}${pad(r.role, 28)}${pad(r.station, 22)}${pad(r.missionTime, 5)}<span class="ok">${esc(r.status)}</span></pre>
    <p class="term-summary">${esc(p.summary)}</p>
  </div>
</div>
<p class="uptime-badge"><span class="ok-dot" aria-hidden="true"></span>99.99% availability · <span data-uptime>8.0</span> years on mission</p>`
}

function aboutHtml(p) {
  const a = p.about
  return `
<article class="panel">
  <h3 class="panel-title">$ cat /crew/namit/bio</h3>
  <p>${esc(a.bio)}</p>
</article>
<article class="panel">
  <h3 class="panel-title">${esc(a.currentRole.heading)}</h3>
  <dl class="teams">
    ${a.currentRole.teams.map((t) => `<div class="team"><dt>${esc(t.name)}</dt><dd>${esc(t.desc)}</dd></div>`).join('\n    ')}
  </dl>
</article>
<article class="panel panel-philosophy">
  <h3 class="panel-title">operating principles</h3>
  ${a.philosophy.map((ph) => `<blockquote><p class="principle">${esc(ph.principle)}</p><p class="principle-detail">${esc(ph.detail)}</p></blockquote>`).join('\n  ')}
</article>`
}

function skillsHtml(p) {
  const groups = {}
  for (const n of p.skills.nodes) (groups[n.group] ||= []).push(n)
  return `
<div class="skill-scroll">
${Object.entries(groups).map(([g, nodes]) => `
<div class="skill-group">
  <h3 class="skill-group-title">${esc(p.skills.groups[g] || g)}</h3>
  <ul class="skill-list" role="list">
    ${nodes.map((n) => `<li><button class="skill-btn" data-skill="${esc(n.id)}" aria-pressed="false" aria-describedby="skd-${esc(n.id)}">${esc(n.label)}<span class="skill-level">${esc(n.level)}</span></button><span class="visually-hidden" id="skd-${esc(n.id)}">${esc(n.context)}</span></li>`).join('\n    ')}
  </ul>
</div>`).join('')}
</div>
<div class="skill-detail" data-skill-detail hidden>
  <p class="skill-detail-head"><span data-sd-label></span> <span class="skill-level" data-sd-level></span></p>
  <p class="skill-detail-body" data-sd-context></p>
</div>`
}

function projectsHtml(p) {
  const todoMark = (s) => esc(s).replace(/TODO:/g, '<mark class="todo">TODO:</mark>')
  return p.projects.map((pr, i) => `
<div class="pm-slot${i % 2 ? ' pm-right' : ''}">
  <article class="pm-card" aria-labelledby="pm-${esc(pr.id)}">
    <header class="pm-head">
      <span class="pm-id">${esc(pr.id)}</span>
      <h3 id="pm-${esc(pr.id)}" class="pm-title">${esc(pr.title)}</h3>
      <ul class="pm-stack" role="list">${pr.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </header>
    <div class="pm-section"><h4>Situation</h4><p>${esc(pr.problem)}</p></div>
    <div class="pm-section"><h4>Maneuver</h4><p>${esc(pr.action)}</p></div>
    <div class="pm-section pm-impact"><h4>Outcome</h4><p>${todoMark(pr.impact)}</p></div>
  </article>
</div>`).join('\n')
}

function blogHtml(posts) {
  return `
<ol class="runbook-list" role="list">
  ${posts.map((post) => `
  <li class="runbook">
    <a class="runbook-link" href="/blog/${esc(post.slug)}/">
      <span class="sev sev-${post.sev}">SEV-${post.sev}</span>
      <span class="runbook-main">
        <span class="runbook-title">${esc(post.title)}</span>
        <span class="runbook-summary">${esc(post.summary)}</span>
      </span>
      <span class="runbook-meta"><time datetime="${fmtDate(post.date)}">${fmtDate(post.date)}</time> · ${post.readTime} min</span>
    </a>
  </li>`).join('\n')}
</ol>
<p class="runbook-note">SEV-1 = deep dive · SEV-3 = quick pass. Flight logs are written after the pager stops.</p>`
}

function contactHtml(p) {
  const l = p.links
  return `
<p class="contact-note">${esc(p.contact.note)}</p>
<form class="hail-form" method="POST" action="${esc(p.contact.formAction)}" data-mailto="${esc(l.email)}">
  <div class="field"><label for="f-name">callsign</label><input id="f-name" name="name" type="text" autocomplete="name" required placeholder="Jane Doe"></div>
  <div class="field"><label for="f-email">return channel</label><input id="f-email" name="email" type="email" autocomplete="email" required placeholder="jane@company.com"></div>
  <div class="field"><label for="f-msg">transmission</label><textarea id="f-msg" name="message" rows="5" required placeholder="Role, team, and what you'd like to talk about…"></textarea></div>
  <button class="btn-transmit" type="submit">▲ Transmit hail</button>
  <p class="form-status" role="status" data-form-status></p>
</form>
<ul class="contact-links" role="list">
  <li><a href="${esc(l.linkedin)}" rel="me noopener" target="_blank">linkedin/namit-tiwari-devops</a></li>
  <li><a href="${esc(l.github)}" rel="me noopener" target="_blank">github/namctl</a></li>
  <li><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></li>
</ul>`
}

function jsonLd(p) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.name,
    jobTitle: p.title,
    description: p.summary,
    worksFor: { '@type': 'Organization', name: p.org },
    url: SITE,
    email: `mailto:${p.links.email}`,
    sameAs: [p.links.linkedin, p.links.github],
    knowsAbout: p.skills.nodes.map((n) => n.label),
  })
}

// ---------- index injection ----------

export function renderIndex(html) {
  const p = loadProfile()
  const posts = loadPosts()
  const slots = {
    hero: heroHtml(p),
    about: aboutHtml(p),
    skills: skillsHtml(p),
    projects: projectsHtml(p),
    blog: blogHtml(posts),
    contact: contactHtml(p),
    jsonld: `<script type="application/ld+json">${jsonLd(p)}</script>`,
  }
  return html.replace(/<!--inject:(\w+)-->/g, (m, key) => slots[key] ?? m)
}

// ---------- standalone blog pages + sitemap + fonts ----------

function blogPageHtml(post, p) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(post.title)} — ${esc(p.name)}</title>
<meta name="description" content="${esc(post.summary)}">
<meta property="og:title" content="${esc(post.title)}">
<meta property="og:description" content="${esc(post.summary)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${SITE}/blog/${esc(post.slug)}/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/jetbrains-mono-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/blog.css">
</head>
<body>
<nav class="rb-nav"><a href="/#blog">← flight logs</a><span class="rb-cluster">stn/knowmenamit · low orbit</span></nav>
<main class="rb-page">
  <p class="rb-meta"><span class="sev sev-${post.sev}">SEV-${post.sev}</span> <time datetime="${fmtDate(post.date)}">${fmtDate(post.date)}</time> · ${post.readTime} min read</p>
  <h1>${esc(post.title)}</h1>
  <article class="rb-body">
${post.html}
  </article>
  <footer class="rb-footer"><a href="/#blog">← all flight logs</a> · <a href="/#contact">hail the station</a></footer>
</main>
</body>
</html>`
}

export function writeStaticAssets() {
  const p = loadProfile()
  const posts = loadPosts()

  // blog pages
  for (const post of posts) {
    const dir = path.join(PUBLIC, 'blog', post.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), blogPageHtml(post, p))
  }

  // sitemap
  const urls = ['/', ...posts.map((post) => `/blog/${post.slug}/`)]
  fs.writeFileSync(
    path.join(PUBLIC, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
      .join('\n')}\n</urlset>\n`
  )

  // fonts (copied out of node_modules so plain public/ pages can use them too)
  const fontDir = path.join(PUBLIC, 'fonts')
  fs.mkdirSync(fontDir, { recursive: true })
  const fonts = [
    ['@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'archivo-var.woff2'],
    ['@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', 'jetbrains-mono-var.woff2'],
  ]
  for (const [src, dst] of fonts) {
    const from = path.join(ROOT, 'node_modules', src)
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(fontDir, dst))
  }
}
