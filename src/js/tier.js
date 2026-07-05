// Rendering tiers:
//   full   — desktop, WebGL, motion OK: full cluster, bloom-free glow, cursor trail
//   lite   — small screens / coarse pointers: reduced geometry + particle counts
//   static — reduced motion or no WebGL: no canvas at all, same content
export function detectTier() {
  // manual override for previewing tiers: ?tier=full|lite|static
  const forced = new URLSearchParams(location.search).get('tier')
  if (['full', 'lite', 'static'].includes(forced)) return forced

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static'

  let gl = null
  try {
    const c = document.createElement('canvas')
    gl = c.getContext('webgl2') || c.getContext('webgl')
  } catch {
    return 'static'
  }
  if (!gl) return 'static'

  // software rasterizers (SwiftShader, llvmpipe) technically "support" WebGL
  // but render at slideshow speed — those visitors get the static site
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
    if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return 'static'
  } catch {
    /* renderer string unavailable — assume hardware */
  }

  if (window.innerWidth < 768 || matchMedia('(pointer: coarse)').matches) return 'lite'
  return 'full'
}
