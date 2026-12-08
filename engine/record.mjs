// Records one flow of a project pack as a real 60fps screen capture of a headed Chromium inside Xvfb.
// The flow's `export const device` picks the viewport: phone (default), android or browser.
// Usage: node record.mjs <projectDir> <flow>
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { loadProject, injectPage } from './lib.mjs'

const HERE = new URL('.', import.meta.url).pathname
const [projectDir, flow] = process.argv.slice(2)
const flowFile = `${resolve(projectDir ?? '.')}/flows/${flow}.mjs`
if (!flow || !existsSync(flowFile)) throw new Error(`usage: node record.mjs <projectDir> <flow>  (missing ${flowFile})`)
const flowModule = await import(flowFile)
const project = await loadProject(projectDir, flowModule.device)
const { width: CSS_W, height: CSS_H, dpr: DPR, mobile } = project.view
const KEY = process.env.PROMO_KEY || `${project.name}-${flow}`
const RAW = `${HERE}raw`
const CHECK = `${project.dir}/check`
mkdirSync(RAW, { recursive: true })
mkdirSync(CHECK, { recursive: true })

const DISPLAY = process.env.DISPLAY_NUM ?? ':77'
const WINDOW = [CSS_W + 200, CSS_H + 160]
const SCREEN = [WINDOW[0] * DPR, WINDOW[1] * DPR]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const xvfb = spawn('Xvfb', [DISPLAY, '-screen', '0', `${SCREEN[0]}x${SCREEN[1]}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' })
await sleep(800)

const profile = `${HERE}profile-${Date.now()}`
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  ...project.contextOptions,
  env: { ...process.env, DISPLAY },
  ignoreDefaultArgs: ['--enable-automation'],
  args: [
    '--no-sandbox',
    '--kiosk',
    `--force-device-scale-factor=${DPR}`,
    '--window-position=0,0',
    `--window-size=${WINDOW[0]},${WINDOW[1]}`,
    '--hide-scrollbars',
    '--disable-infobars',
    '--no-first-run',
    '--noerrdialogs',
    '--disable-features=Translate,OverlayScrollbar',
    '--disable-gpu-vsync',
  ],
})

let ffmpeg = null
const events = []
let t0 = 0
let bar = 'dark'
const stamp = (type, extra = {}) => events.push({ t: Date.now() - t0, type, ...extra })

try {
  const page = context.pages()[0] ?? (await context.newPage())
  page.setDefaultTimeout(15000)
  await injectPage(context, project)

  async function reveal(locator) {
    const box = await locator.boundingBox()
    if (!box) return
    const top = mobile ? 70 : 40
    const bottom = CSS_H - (mobile ? 130 : 60)
    let delta = 0
    if (box.y + box.height > bottom) delta = box.y + box.height - bottom + 40
    else if (box.y < top) delta = box.y - top - 40
    if (Math.abs(delta) < 1) return
    const scroller = await locator.evaluate((el) => (el.closest('dialog[open]') ? 'dialog[open]' : ''))
    await page.evaluate(([sel, d, ms]) => window.__smoothScroll(sel || null, d, ms), [scroller, delta, Math.min(900, 380 + Math.abs(delta))])
    await sleep(220)
  }

  const say = (text) => text && stamp('say', { text })
  const t = (texts) => (typeof texts === 'string' ? texts : texts[project.locale] ?? texts[project.locale.split('-')[0]] ?? Object.values(texts)[0])

  async function tap(locator, { hold = 110, after = 520, zoom = false, say: caption } = {}) {
    await locator.waitFor({ state: 'visible' })
    await reveal(locator)
    let box = await locator.boundingBox()
    for (let i = 0; i < 20; i += 1) {
      await sleep(50)
      const next = await locator.boundingBox()
      if (next && Math.abs(next.x - box.x) < 0.5 && Math.abs(next.y - box.y) < 0.5) break
      box = next
    }
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    say(caption)
    await page.evaluate(([x, y]) => window.__touchDown(x, y), [x, y])
    stamp('tap', zoom ? { x, y, zoom: zoom === true ? 1.3 : zoom } : { x, y })
    await sleep(hold)
    if (mobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await page.evaluate(() => window.__touchUp())
    await sleep(after)
  }

  async function start(path = project.start, ready = project.ready) {
    await page.goto(new URL(path, project.origin).href, { waitUntil: 'networkidle' })
    if (typeof ready === 'function') await ready(page)
    else if (ready?.text) await page.getByText(ready.text).first().waitFor()
    else if (ready?.selector) await page.locator(ready.selector).first().waitFor()
    await page.waitForTimeout(400)
    const size = await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio])
    if (size[0] !== CSS_W || size[1] !== CSS_H || size[2] !== DPR) throw new Error(`unexpected viewport ${size}`)
    bar = await page.evaluate(() => {
      for (let el = document.elementFromPoint(innerWidth / 2, 8); el; el = el.parentElement) {
        const [r, g, b, a = 1] = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number)
        if (a > 0.5) return 0.299 * r + 0.587 * g + 0.114 * b < 140 ? 'light' : 'dark'
      }
      return 'dark'
    })
    await sleep(1200)
    await page.evaluate(() => window.__sync(true))
    await sleep(300)
    await page.evaluate(() => window.__sync(false))
    t0 = Date.now()
    stamp('start')
    await sleep(1100)
  }

  async function type(locator, text, { say: caption } = {}) {
    await tap(locator, { after: 350, say: caption })
    await page.keyboard.type(text, { delay: 55 })
    await sleep(450)
    await page.evaluate(() => document.activeElement?.blur())
    await sleep(300)
  }

  const mark = (name, focus) => {
    if (focus?.say) say(focus.say)
    const { say: _, ...spot } = focus ?? {}
    stamp(name, focus && 'x' in spot ? { focus: spot } : {})
  }
  const scroll = (delta, ms = 900, selector = null) =>
    page.evaluate(([sel, d, t]) => window.__smoothScroll(sel, d, t), [selector, delta, ms])

  const core = { page, context, project, start, tap, type, reveal, scroll, mark, say, t, sleep }
  const extra = project.setup ? (await project.setup(core)) ?? {} : {}

  ffmpeg = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'x11grab', '-draw_mouse', '0', '-framerate', '60', '-video_size', `${SCREEN[0]}x${SCREEN[1]}`, '-i', `${DISPLAY}.0+0,0`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'yuv444p',
    `${RAW}/${KEY}.mkv`,
  ], { stdio: ['pipe', 'inherit', 'inherit'] })

  await flowModule.default({ ...core, ...extra })
  if (!events.some((e) => e.type === 'start')) throw new Error('flow never called start()')
  if (!events.some((e) => e.type === 'end')) stamp('end')
} catch (err) {
  const page = context.pages()[0]
  await page?.screenshot({ path: `${CHECK}/error-${flow}.png` }).catch(() => {})
  console.error('FAILED at url', page?.url())
  console.error('visible text:', (await page?.locator('body').innerText().catch(() => ''))?.slice(0, 600))
  console.error(`screenshot: ${CHECK}/error-${flow}.png`)
  console.error(err)
  // 75 = worth recording again (network, navigation timeout, crashed page); anything else is a flow bug.
  process.exitCode = /net::ERR_|Navigation timeout|page\.goto: Timeout|Target (page, context or browser )?(has been )?closed|crashed|ECONNRESET/i.test(String(err?.message)) ? 75 : 1
} finally {
  if (ffmpeg) {
    ffmpeg.stdin.write('q')
    await new Promise((resolve) => ffmpeg.on('close', resolve))
  }
  await context.close().catch(() => {})
  xvfb.kill()
  rmSync(profile, { recursive: true, force: true })
}

if (process.exitCode) process.exit()
writeFileSync(`${RAW}/${KEY}.json`, JSON.stringify(events, null, 2))
writeFileSync(`${RAW}/${KEY}.info.json`, JSON.stringify({ device: project.device, theme: project.theme, bar }))
console.log('events', events.map((e) => `${e.type}@${e.t}`).join(' '))
