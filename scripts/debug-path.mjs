import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader'] })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await page.goto('http://localhost:5199/', { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const info = await page.evaluate(() => {
  const max = document.documentElement.scrollHeight - innerHeight
  const out = { max, vh: innerHeight, sections: {} }
  for (const s of document.querySelectorAll('.section'))
    out.sections[s.id] = { top: Math.round(s.getBoundingClientRect().top + scrollY), h: s.offsetHeight, centerP: +((s.getBoundingClientRect().top + scrollY + s.offsetHeight/2 - innerHeight/2)/max).toFixed(3) }
  out.slots = [...document.querySelectorAll('.pm-slot')].map(el => +((el.getBoundingClientRect().top + scrollY + el.offsetHeight/2 - innerHeight/2)/max).toFixed(3))
  return out
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
