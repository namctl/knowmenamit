# knowmenamit.com — "Orbital Operations"

Personal site of **Namit Tiwari — Site Reliability Architect**. The whole site is a
3D approach flight to a wheel-shaped orbital station over a holographic planet:
scroll flies a camera past mission control, docks at the crew module, through a
force-directed constellation of skills, along five mission satellites, down to the
flight-log relay, and out the far side for the full-station money shot.

Stack: **Vite + vanilla JS + Three.js + GSAP ScrollTrigger**. Static output — host it
anywhere.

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
| `content/profile.json` | Name, role, bio, philosophy, skills graph (nodes/edges/tooltips), the five project postmortems, contact links, career start date (drives the uptime counters) |
| `content/blog/*.md` | Flight-log posts. Front-matter: `title`, `sev` (1 = deep dive, 3 = quick tip), `date`, `summary`, `readTime` |

The build pipeline (`scripts/render.mjs`, wired into Vite) injects `profile.json`
into the page, renders each markdown post to a static page under `/blog/<slug>/`,
and regenerates `sitemap.xml`. In dev, edits to `content/` hot-reload.

**TODO markers**: project impact metrics are placeholders — search `profile.json`
for `TODO:` and drop in real numbers. Also replace `TODO_FORM_ID` in
`contact.formAction` with a real [Formspree](https://formspree.io) form ID (until
then the form falls back to a `mailto:`).

## Rendering tiers

The site self-selects one of three tiers (`src/js/tier.js`):

- **full** — desktop, hardware WebGL: full station, 56 service craft, 220 traffic particles, cursor telemetry trail
- **lite** — < 768px or coarse pointer: reduced geometry and particle counts, DPR capped at 1.5
- **static** — `prefers-reduced-motion`, no WebGL, or a *software* GL rasterizer (SwiftShader/llvmpipe): no canvas at all, same content as a clean scrolling page

Preview any tier with `?tier=full|lite|static`. All text is real DOM (the 3D layer
is `aria-hidden` decoration), so SEO/screen readers/no-JS all see the same content.

## Dev tools

```bash
node scripts/shoot.mjs --out shot.png --at 0.31          # screenshot any scroll position
node scripts/shoot.mjs --out shot.png --at about --w 390 --h 844
node scripts/debug-path.mjs                              # dump scroll geometry / camera keyframe fractions
```

(Uses `playwright-core` + your installed Chrome; headless Chrome renders via
SwiftShader, so `shoot.mjs` forces `?tier=full`.)

Lighthouse (against the production build): **98 / 100 / 100 / 100**
(performance / accessibility / best practices / SEO).

## Deploy — Cloudflare Pages + knowmenamit.com

1. Push this directory to a GitHub repo.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Deploy. You get `<project>.pages.dev` immediately.
5. Custom domain: project → **Custom domains → Set up a domain** → `knowmenamit.com`.
   - If the domain's DNS is already on Cloudflare, it auto-creates the CNAME.
   - Otherwise move nameservers to Cloudflare (Pages custom domains require it), or
     CNAME `knowmenamit.com` → `<project>.pages.dev` from your DNS host.
   - Add `www.knowmenamit.com` too and let Cloudflare redirect it (Bulk Redirects or
     a second custom domain).
6. TLS is automatic. Done — it's a static site, there is nothing to keep alive.

**Vercel**: `vercel --prod` (framework auto-detected), then add the domain in project settings.
**S3 + CloudFront**: `aws s3 sync dist/ s3://<bucket> --delete`, point the
distribution at the bucket, set `index.html` as default root object *and* configure
CloudFront Function/error rewrite for `/blog/<slug>/` → `/blog/<slug>/index.html`
(S3 website endpoints handle trailing-slash index documents natively).

## Repo map

```
content/            ← everything you'd ever edit
  profile.json
  blog/*.md
scripts/
  render.mjs        ← content → HTML pipeline (runs inside Vite)
  shoot.mjs         ← screenshot harness (dev)
  debug-path.mjs    ← scroll/camera geometry dump (dev)
src/
  main.js           ← entry: tier detection, lazy 3D init
  styles/main.css   ← design tokens + all styling
  js/
    hud.js          ← bottom status bar: nav, approach %, log feed, mission time
    typing.js       ← hero console boot sequence
    reveal.js       ← scroll-in reveals (IntersectionObserver)
    form.js         ← hail form (Formspree / mailto fallback)
    cursor-trail.js ← telemetry pointer trail
    scene/
      layout.js     ← world coordinates (single source of truth)
      station.js    ← module ring, craft, supply lines, satellites, relay, planet
      glow.js       ← shared sprite texture
      skillsGraph.js← force-directed skills constellation
      cameraPath.js ← scroll-driven camera spline (built from DOM offsets)
      index.js      ← renderer, loop, interactions, ScrollTrigger
public/             ← favicon, og.png, robots.txt (+ generated: fonts, blog pages, sitemap)
```

Generated files (`public/blog/`, `public/fonts/`, `public/sitemap.xml`) are
gitignored and rebuilt on every dev start / build.
