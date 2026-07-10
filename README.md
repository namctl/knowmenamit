# knowmenamit.com

Personal site of **Namit Tiwari — Principal Infrastructure & Reliability Engineer**.

v2, "Boring by design": a plain-English portfolio anyone can scan — About,
Experience, Projects, Skills, Blog, Contact — with one signature 3D element:
a **self-healing cluster** in the hero. Nodes fail, traffic keeps flowing, a
replacement grows back in, and a live counter ticks up. That's the job, animated.

Stack: **Vite + vanilla JS + Three.js**. Static output — host it anywhere.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # → dist/
npm run preview    # serve dist/ locally
```

## Editing content (no code required)

All copy lives in `content/`, not in components:

| File | What it controls |
|---|---|
| `content/profile.json` | Hero copy, metrics band, bio, focus cards, experience timeline, project cards, skill groups, education, contact links |
| `content/blog/*.md` | Blog posts. Front-matter: `title`, `sev` (1 = deep dive, 3 = quick read), `date`, `summary`, `readTime` |
| `public/Namit_Tiwari_Resume.pdf` | The résumé served by the Download buttons |

The build pipeline (`scripts/render.mjs`, wired into Vite) injects `profile.json`
into the page, renders each markdown post to a static page under `/blog/<slug>/`,
and regenerates `sitemap.xml`. In dev, edits to `content/` hot-reload.

**TODO**: replace `TODO_FORM_ID` in `contact.formAction` with a real
[Formspree](https://formspree.io) form ID (until then the form falls back to `mailto:`).

## Rendering tiers

The site self-selects one of three tiers (`src/js/tier.js`):

- **full** — desktop, hardware WebGL: 4³ node lattice, 36 traffic packets
- **lite** — < 768px or coarse pointer: 3³ lattice, 18 packets, DPR capped at 1.5
- **static** — `prefers-reduced-motion`, no WebGL, or a software rasterizer:
  no canvas, an inline SVG takes its place, same content

Preview any tier with `?tier=full|lite|static`. All text is real DOM (the 3D
layer is `aria-hidden` decoration), so SEO / screen readers / no-JS see everything.

## Dev tools

```bash
npm run preview -- --port 5199                    # shoot.mjs targets :5199
node scripts/shoot.mjs --out shot.png             # hero screenshot
node scripts/shoot.mjs --out shot.png --at blog   # any section id or scroll fraction
node scripts/shoot.mjs --out shot.png --w 390 --h 844
```

(Uses `playwright-core` + your installed Chrome; headless Chrome renders via
SwiftShader, so `shoot.mjs` forces `?tier=full`.)

Lighthouse (against the production build): **99 / 100 / 100 / 100**
(performance / accessibility / best practices / SEO).

## Deploy — Cloudflare + knowmenamit.com

Current setup: `npx wrangler deploy` serves `./dist` as static assets
(`wrangler.jsonc`). Run `npm run build` first.

Alternatively, Cloudflare Pages connected to this repo: framework preset
**Vite**, build command `npm run build`, output directory `dist`, then add
`knowmenamit.com` as a custom domain.

## Repo map

```
content/            ← everything you'd ever edit
  profile.json
  blog/*.md
scripts/
  render.mjs        ← content → HTML pipeline (runs inside Vite)
  shoot.mjs         ← screenshot harness (dev)
src/
  main.js           ← entry: tier detection, lazy 3D init
  styles/main.css   ← design tokens + all styling
  js/
    hero3d.js       ← the self-healing cluster (all of the 3D)
    nav.js          ← active-section highlight in the top nav
    reveal.js       ← scroll-in reveals (IntersectionObserver)
    form.js         ← contact form (Formspree / mailto fallback)
    tier.js         ← full / lite / static selection
public/             ← favicon, og.png, résumé PDF, robots.txt
                      (+ generated: fonts, blog pages, sitemap)
```

Generated files (`public/blog/`, `public/fonts/`, `public/sitemap.xml`) are
gitignored and rebuilt on every dev start / build.
