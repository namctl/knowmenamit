# knowmenamit.com — maintainer notes for Claude

Personal site of Namit Tiwari (Site Reliability Architect). One-page 3D scrollytelling
portfolio, theme **"Orbital Operations"**: scrolling flies a camera through a wheel-shaped
orbital station above a holographic planet. Vite + vanilla JS + Three.js + GSAP
ScrollTrigger. Static output, no backend.

## The one rule that must survive every edit

The **presentation layer speaks spaceflight, never Kubernetes**. Namit's audience includes
recruiters who don't know what a pod is; the site was deliberately rethemed away from K8s
jargon in July 2026. Chrome/framing vocabulary: deck/ · sys/ · log/ · comms/, mission
control, crew module, constellation, mission log (MSN-xx), flight logs, "hail the station",
approach %, T+ mission time. The *content* (skills, projects, blog posts) may freely name
Kubernetes, Istio, EKS, etc. — that's his real expertise. Don't reintroduce kubectl/ns/pods
into HUD text, section headers, form labels, or the hero console.

## Editing content (the common request — no code needed)

- `content/profile.json` — name, bio, philosophy, skills graph (nodes/edges/hover context),
  the five mission debriefs (`problem`/`action`/`impact` render as Situation/Maneuver/Outcome),
  contact links, `careerStart` (drives the live uptime counters).
- `content/blog/*.md` — flight-log posts. Front-matter: `title`, `sev` (1 = deep dive,
  3 = quick pass), `date`, `summary`, `readTime`. Both current posts are **dummy templates**.
- Open TODOs from Namit: impact metrics in `profile.json` are marked `TODO:` (they render as
  visible amber marks — intentional until he supplies numbers), and `contact.formAction`
  needs a real Formspree ID (until then the form falls back to mailto).

`scripts/render.mjs` (wired into Vite, dev + build) injects profile.json into `index.html`
via `<!--inject:xxx-->` slots, renders each post to `/blog/<slug>/`, and regenerates the
sitemap. Section templates (hero console, cards, form) live there, not in index.html.
In dev, `content/` edits hot-reload.

## Commands

```bash
npm run dev                 # http://localhost:5173
npm run build               # → dist/
npm run preview             # serve dist/
npx wrangler deploy         # Cloudflare, serves ./dist (wrangler.jsonc)
node scripts/shoot.mjs --out shot.png --at 0.31   # screenshot any scroll fraction or --at <#id>
node scripts/debug-path.mjs                       # dump camera keyframe fractions
```

**Always verify visual changes with shoot.mjs screenshots** — hero (`--at 0` default),
`--at 0.33` (constellation), `--at 0.5` (a mission card), `--at 0.985` (departure shot),
plus `--w 390 --h 844` for mobile. It forces `?tier=full` because headless Chrome uses
SwiftShader, which the site would otherwise downgrade to static.

## Architecture

- Three rendering tiers (`src/js/tier.js`): full / lite (<768px or coarse pointer) /
  static (reduced-motion, no WebGL, or software GL — no canvas at all). Preview with
  `?tier=full|lite|static`. All text is real DOM; the 3D canvas is `aria-hidden`
  decoration, so SEO/screen readers/no-JS see everything. Keep it that way.
- `src/js/scene/layout.js` — **single source of truth for world coordinates** (module ring,
  hub, constellation core, satellites, relay, planet). Geometry and camera both import it;
  never hardcode positions elsewhere.
- `src/js/scene/station.js` — all station geometry + boot animation + per-frame update.
- `src/js/scene/skillsGraph.js` — force-directed constellation (layout computed once at init).
- `src/js/scene/cameraPath.js` — camera spline built from **actual DOM section offsets**
  (resize-safe, rebuilt on ScrollTrigger refresh). Gotcha: for mission cards, the look
  target is pulled toward the card's side so the satellite lands on the *empty* half —
  `cardOnLeft ? -7.5 : +7.5`. That sign was once inverted; if satellites hide behind
  cards, that line is the suspect.
- `src/js/scene/index.js` — renderer, scroll→camera, raycast hover, HUD boot log lines.
- `src/js/hud.js` — bottom status bar; sector names come from each section's `data-ns`.
- `src/styles/main.css` — design tokens. Palette: `--space #060B16`, `--solar #FFD27A`
  (gold, primary accent), `--horizon #8FC7FF` (earthlight blue, secondary), ok/warn/crit.
  `public/blog.css` duplicates the tokens for standalone blog pages — keep them in sync.

## Generated vs committed

`public/blog/`, `public/fonts/`, `public/sitemap.xml`, and `dist/` are **gitignored** and
rebuilt on every dev/build (fonts are copied out of node_modules). `public/og.png` and
`public/favicon.svg` are committed sources — if the hero look changes materially, regenerate
og.png: `node scripts/shoot.mjs --out public/og.png --w 1200 --h 630 --wait 5000` (dev
server must be running on :5199, or pass `--url`).

## Quality floor (don't regress)

Lighthouse was 98/100/100/100. The 3D layer lazy-loads after first paint so text wins LCP.
Reduced motion is fully respected (static tier + CSS). Keyboard focus is visible everywhere;
the skills rail buttons mirror the 3D raycast state. Test at 390px width before shipping
layout changes.
