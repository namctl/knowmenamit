// Dev screenshot harness: drives system Chrome via playwright-core.
// Usage: node scripts/shoot.mjs --out shot.png [--url http://localhost:5199/]
//        [--w 1440] [--h 900] [--at <fraction|#id|selector>] [--wait 3000]
//        [--hover <selector>] [--click <selector>] [--reduced-motion]
import { chromium } from 'playwright-core'

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? def : process.argv[i + 1]
}
const flag = (name) => process.argv.includes(`--${name}`)

// default forces the full 3D tier — headless Chrome uses SwiftShader, which
// the site would otherwise (correctly) downgrade to the static tier
const url = arg('url', 'http://localhost:5199/?tier=full')
const out = arg('out', 'shot.png')
const w = Number(arg('w', 1440))
const h = Number(arg('h', 900))
const at = arg('at', null)
const wait = Number(arg('wait', 3200))
const hover = arg('hover', null)
const click = arg('click', null)

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--hide-scrollbars'],
})
const ctx = await browser.newContext({
  viewport: { width: w, height: h },
  reducedMotion: flag('reduced-motion') ? 'reduce' : 'no-preference',
})
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`)
})
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))

await page.goto(url, { waitUntil: 'networkidle' })

if (at) {
  await page.evaluate((target) => {
    const top = /^[\d.]+$/.test(target)
      ? (document.documentElement.scrollHeight - innerHeight) * parseFloat(target)
      : (document.querySelector(target.startsWith('#') ? target : `#${target}`)?.offsetTop ?? 0) + innerHeight * 0.55
    window.scrollTo({ top, behavior: 'instant' })
  }, at)
}
if (hover) await page.hover(hover).catch((e) => errors.push(`hover failed: ${e.message}`))
if (click) await page.click(click).catch((e) => errors.push(`click failed: ${e.message}`))
await page.waitForTimeout(wait)

await page.screenshot({ path: out })
console.log(`saved ${out}`)
if (errors.length) console.log('console issues:\n' + [...new Set(errors)].join('\n'))
await browser.close()
