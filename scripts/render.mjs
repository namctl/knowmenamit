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

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const isoDate = (d) => new Date(d).toISOString().slice(0, 10)
// sev survives from v1 front-matter: 1 = deep dive, 3 = quick read
const postKind = (sev) => (sev <= 1 ? 'Deep dive' : sev === 2 ? 'Field notes' : 'Quick read')

// ---------- section templates ----------

function heroHtml(p) {
  return `
<p class="hero-eyebrow">${esc(p.name)} · ${esc(p.location)}</p>
<h1 class="hero-headline">${esc(p.hero.headline)}</h1>
<p class="hero-sub">${esc(p.hero.sub)}</p>
<div class="hero-ctas">
  <a class="btn btn-primary" href="#experience">See my work</a>
  <a class="btn btn-ghost" href="${esc(p.resumeFile)}" download>Download résumé</a>
</div>
<p class="hero-caption" data-scene-caption hidden><span class="live-dot" aria-hidden="true"></span>${esc(p.hero.sceneCaption)} <span class="heal-count" data-heal-count></span></p>`
}

function metricsHtml(p) {
  return `
<ul class="metrics" role="list" aria-label="Career impact numbers">
  ${p.metrics.map((m) => `<li class="metric"><span class="metric-value">${esc(m.value)}</span><span class="metric-label">${esc(m.label)}</span></li>`).join('\n  ')}
</ul>`
}

function aboutHtml(p) {
  return `
<div class="about-bio">
  ${p.about.bio.map((para) => `<p>${esc(para)}</p>`).join('\n  ')}
</div>
<ul class="focus-grid" role="list">
  ${p.about.focus.map((f) => `<li class="focus-card"><h3>${esc(f.name)}</h3><p>${esc(f.desc)}</p></li>`).join('\n  ')}
</ul>`
}

function experienceHtml(p) {
  return `
<ol class="xp-list" role="list">
${p.experience.map((x) => `
  <li class="xp">
    <div class="xp-when"><span class="xp-period">${esc(x.roles[x.roles.length - 1].period.split(' — ')[0])} — ${esc(x.roles[0].period.split(' — ')[1])}</span></div>
    <div class="xp-body">
      <h3 class="xp-company">${esc(x.company)}</h3>
      <p class="xp-domain">${esc(x.domain)}</p>
      <ul class="xp-roles" role="list">
        ${x.roles.map((r) => `<li><span class="xp-role">${esc(r.title)}</span><span class="xp-role-period">${esc(r.period)}</span></li>`).join('\n        ')}
      </ul>
      <p class="xp-summary">${esc(x.summary)}</p>
      <ul class="xp-bullets">
        ${x.bullets.map((b) => `<li>${esc(b)}</li>`).join('\n        ')}
      </ul>
      ${x.award ? `<p class="xp-award">🏆 ${esc(x.award)}</p>` : ''}
    </div>
  </li>`).join('\n')}
</ol>
<p class="xp-edu">🎓 ${esc(p.education.degree)} — ${esc(p.education.school)} (${esc(p.education.period)})</p>`
}

function projectsHtml(p) {
  return `
<ul class="proj-grid" role="list">
${p.projects.map((pr) => `
  <li class="proj-card">
    <p class="proj-tag">${esc(pr.tag)}</p>
    <h3 class="proj-title">${esc(pr.title)}</h3>
    <p class="proj-desc">${esc(pr.desc)}</p>
    <p class="proj-impact">${esc(pr.impact)}</p>
    <ul class="proj-stack" role="list">${pr.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
  </li>`).join('\n')}
</ul>`
}

function skillsHtml(p) {
  return `
<div class="skill-groups">
${p.skills.map((g) => `
  <div class="skill-group">
    <h3 class="skill-group-name">${esc(g.group)}</h3>
    <ul class="skill-chips" role="list">${g.items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
  </div>`).join('\n')}
</div>`
}

function blogHtml(posts) {
  if (!posts.length) return '<p class="blog-empty">First post is on its way.</p>'
  return `
<ol class="post-list" role="list">
  ${posts.map((post) => `
  <li class="post">
    <a class="post-link" href="/blog/${esc(post.slug)}/">
      <span class="post-main">
        <span class="post-kind">${postKind(post.sev ?? 3)}</span>
        <span class="post-title">${esc(post.title)}</span>
        <span class="post-summary">${esc(post.summary)}</span>
      </span>
      <span class="post-meta"><time datetime="${isoDate(post.date)}">${fmtDate(post.date)}</time> · ${post.readTime} min read</span>
    </a>
  </li>`).join('\n')}
</ol>`
}

function contactHtml(p) {
  const l = p.links
  return `
<p class="contact-note">${esc(p.contact.note)}</p>
<form class="contact-form" method="POST" action="${esc(p.contact.formAction)}" data-mailto="${esc(l.email)}">
  <div class="field"><label for="f-name">Name</label><input id="f-name" name="name" type="text" autocomplete="name" required placeholder="Jane Doe"></div>
  <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required placeholder="jane@company.com"></div>
  <div class="field"><label for="f-msg">Message</label><textarea id="f-msg" name="message" rows="5" required placeholder="Role, team, and what you'd like to talk about…"></textarea></div>
  <button class="btn btn-primary" type="submit">Send message</button>
  <p class="form-status" role="status" data-form-status></p>
</form>
<ul class="contact-links" role="list">
  <li><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></li>
  <li><a href="${esc(l.linkedin)}" rel="me noopener" target="_blank">LinkedIn</a></li>
  <li><a href="${esc(l.github)}" rel="me noopener" target="_blank">GitHub</a></li>
  <li><a href="${esc(p.resumeFile)}" download>Résumé (PDF)</a></li>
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
    knowsAbout: p.skills.flatMap((g) => g.items),
  })
}

// ---------- index injection ----------

export function renderIndex(html) {
  const p = loadProfile()
  const posts = loadPosts()
  const slots = {
    hero: heroHtml(p),
    metrics: metricsHtml(p),
    about: aboutHtml(p),
    experience: experienceHtml(p),
    projects: projectsHtml(p),
    skills: skillsHtml(p),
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
<link rel="preload" href="/fonts/archivo-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/blog.css">
</head>
<body>
<nav class="post-nav"><a href="/#blog">← All posts</a><span class="post-nav-name"><a href="/">${esc(p.name)}</a></span></nav>
<main class="post-page">
  <p class="post-page-meta"><span class="post-kind">${postKind(post.sev ?? 3)}</span> <time datetime="${isoDate(post.date)}">${fmtDate(post.date)}</time> · ${post.readTime} min read</p>
  <h1>${esc(post.title)}</h1>
  <article class="post-body">
${post.html}
  </article>
  <footer class="post-footer"><a href="/#blog">← All posts</a> · <a href="/#contact">Get in touch</a></footer>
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
