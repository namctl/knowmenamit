# knowmenamit.com — maintainer notes for Claude

Personal site of Namit Tiwari (Principal Infrastructure & Reliability Engineer).
**v2 "Boring by design"**: a plain-English, recruiter-readable portfolio — conventional
top nav and scannable sections — with one signature 3D element: the **self-healing
cluster** in the hero (nodes fail red, shrink out, respawn green; a live counter ticks).
Vite + vanilla JS + Three.js. Static output, no backend. The v1 space-station
scrollytelling theme was retired in July 2026 because non-technical visitors couldn't
parse it; don't reintroduce metaphor-first navigation or jargon chrome.

## The one rule that must survive every edit

**Anyone — recruiter, family, non-engineer — must be able to scan the page.** Plain
section names (About / Experience / Projects / Skills / Blog / Contact), real company
names and dates, impact numbers stated in plain words. Technical terms are fine inside
content (that's his expertise); framing/chrome copy stays jargon-free. Color rules:
teal = interactive/machine, amber = impact numbers only, green = tiny status dots only.

## Editing content (the common request — no code needed)

- `content/profile.json` — everything: hero copy, metrics band, bio, focus cards,
  experience timeline (companies → roles → bullets → award), project cards, skill
  groups, education, contact. Rendered at build time by `scripts/render.mjs` via
  `<!--inject:xxx-->` slots in `index.html`; template markup lives in render.mjs.
- `content/blog/*.md` — posts. Front-matter: `title`, `sev` (1 = "Deep dive",
  3 = "Quick read"), `date`, `summary`, `readTime`. Both current posts are **dummy
  templates** Namit will replace as he starts writing.
- `public/Namit_Tiwari_Resume.pdf` — the committed résumé served by the Download
  buttons; replace the file to update it.
- Open TODO: `contact.formAction` needs a real Formspree ID (until then the form
  falls back to mailto).

In dev, `content/` edits hot-reload. Blog pages render to `/blog/<slug>/`; sitemap
regenerates on every build.

## Commands

```bash
npm run dev                 # http://localhost:5173
npm run build               # → dist/
npm run preview             # serve dist/
npx wrangler deploy         # Cloudflare, serves ./dist (wrangler.jsonc)
node scripts/shoot.mjs --out shot.png                      # hero screenshot
node scripts/shoot.mjs --out shot.png --at experience      # any section id or fraction
node scripts/shoot.mjs --out shot.png --w 390 --h 844      # mobile
```

**Always verify visual changes with shoot.mjs screenshots** (hero, one content
section, mobile). It targets :5199 by default (`npm run preview -- --port 5199`)
and forces `?tier=full` because headless Chrome's SwiftShader would otherwise be
downgraded to the static tier.

## Architecture

- Three rendering tiers (`src/js/tier.js`): full / lite (<768px or coarse pointer:
  smaller lattice, fewer packets, DPR 1.5) / static (reduced motion, no WebGL, or
  software GL — canvas hidden, an inline SVG fallback shows instead). Preview with
  `?tier=full|lite|static`. All text is real DOM; the canvas is `aria-hidden`
  decoration. Keep it that way.
- `src/js/hero3d.js` — the entire 3D layer (lazy-loaded after `load` so text wins
  LCP): jittered lattice of instanced boxes, nearest-neighbour edges, additive
  packet points, the fail→respawn state machine, drag-to-rotate with inertia.
  Pauses rendering off-screen and in hidden tabs. The healed counter writes into
  `[data-heal-count]` and un-hides `[data-scene-caption]`.
- `src/js/nav.js` — IntersectionObserver active-section highlight in the top nav.
- `src/js/reveal.js` — scroll-in reveals, JS-gated (`html[data-js]`) so no-JS
  visitors see everything.
- `src/styles/main.css` — all tokens at the top: `--bg #0B0F14`, `--teal #3FD9C0`
  (primary accent — matches the résumé PDF's brand), `--amber #FFB454` (numbers),
  `--faint` is contrast-tuned (AA) — don't darken it. `public/blog.css` duplicates
  the tokens for standalone blog pages — keep them in sync.
- Fonts: self-hosted variable Archivo (display uses `font-stretch` 112–118%) +
  JetBrains Mono, copied from node_modules into `public/fonts/` by render.mjs.
  No external requests anywhere.

## Generated vs committed

`public/blog/`, `public/fonts/`, `public/sitemap.xml`, and `dist/` are gitignored
and rebuilt every dev/build. Committed sources: `public/og.png`, `public/favicon.svg`,
`public/Namit_Tiwari_Resume.pdf`, `public/robots.txt`. If the hero changes materially,
regenerate og.png:
`node scripts/shoot.mjs --out public/og.png --w 1200 --h 630 --wait 5000 --url "http://localhost:5199/?tier=full"`.

## Quality floor (don't regress)

Lighthouse 99 / 100 / 100 / 100 (perf / a11y / best-practices / SEO) against the
production build. 3D lazy-loads after first paint. Reduced motion fully respected.
Keyboard focus visible everywhere. Test at 390px width before shipping layout changes.
