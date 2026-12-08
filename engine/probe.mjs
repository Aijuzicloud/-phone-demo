// Opens a page exactly as the recorder sees it and lists what a flow can tap, with ready-to-paste locators.
// Usage: node probe.mjs <projectDir> <path> [--device phone|android|browser] [--click "<visible text>"]...
// Writes <projectDir>/check/probe-<slug>.png and .txt; also reports text overflowing the screen.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { loadProject, injectPage } from './lib.mjs'

const args = process.argv.slice(2)
const clicks = []
let device
for (let i = 2; i < args.length; i += 1) {
  if (args[i] === '--click') clicks.push(args[++i])
  else if (args[i] === '--device') device = args[++i]
}
const project = await loadProject(args[0], device)
device = project.device
const path = args[1] ?? project.start
const slug = [['phone', 'android'].includes(device) ? '' : device, path, ...clicks].filter(Boolean).join('_').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'home'
const CHECK = `${project.dir}/check`
mkdirSync(CHECK, { recursive: true })

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
const context = await browser.newContext(project.contextOptions)
const page = await context.newPage()
await injectPage(context, project)
const noop = async () => {}
const core = { page, context, project, start: noop, tap: (l) => l.click(), type: (l, t) => l.fill(t), reveal: noop, scroll: noop, mark: () => {}, sleep: (ms) => page.waitForTimeout(ms) }
if (project.setup) await project.setup(core)

await page.goto(new URL(path, project.origin).href, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
for (const text of clicks) {
  await page.getByText(text, { exact: true }).first().click()
  await page.waitForTimeout(900)
}

const report = await page.evaluate(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const roleOf = (el) =>
    el.getAttribute('role') ||
    ({ A: 'link', BUTTON: 'button', SELECT: 'combobox', TEXTAREA: 'textbox' }[el.tagName] ??
      (el.tagName === 'INPUT' ? ({ checkbox: 'checkbox', radio: 'radio', button: 'button', submit: 'button' }[el.type] ?? 'textbox') : ''))
  const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim()
  const items = []
  for (const el of document.querySelectorAll('a[href], button, input, textarea, select, [role=button], [role=tab], [role=switch], [role=link], [role=checkbox]')) {
    if (!visible(el) || el.closest('#__touch, #__sync')) continue
    const r = el.getBoundingClientRect()
    const role = roleOf(el)
    const name = clean(el.getAttribute('aria-label') || el.innerText || el.value || '')
    const placeholder = el.getAttribute('placeholder')
    const cls = [...el.classList].slice(0, 3).join('.')
    items.push({ role, name: name.slice(0, 40), placeholder, tag: el.tagName.toLowerCase(), cls, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) })
  }
  const headings = [...document.querySelectorAll('h1, h2, h3, [role=heading]')].filter(visible).map((h) => clean(h.innerText)).filter(Boolean)
  const overflow = []
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || !el.childNodes.length || el.closest('#__touch, #__sync')) continue
    const r = el.getBoundingClientRect()
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    if (!hasText) continue
    const s = getComputedStyle(el)
    const clipped = el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis' && s.overflowX !== 'visible'
    if (r.right > innerWidth + 1 || r.left < -1 || clipped) overflow.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${clean(el.innerText).slice(0, 30)}"`)
  }
  return { url: location.pathname, headings, items, overflow, height: document.scrollingElement.scrollHeight }
})

const counts = {}
for (const it of report.items) counts[`${it.role}|${it.name}`] = (counts[`${it.role}|${it.name}`] ?? 0) + 1
const locator = (it) => {
  if (it.placeholder && it.role === 'textbox') return `page.getByPlaceholder(${JSON.stringify(it.placeholder)})`
  if (it.role && it.name) {
    const head = it.name.split(' ')[0].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    const base = it.name.length > 16
      ? `page.getByRole('${it.role}', { name: /^${head}/ })`
      : `page.getByRole('${it.role}', { name: ${JSON.stringify(it.name)}, exact: true })`
    return counts[`${it.role}|${it.name}`] > 1 ? `${base}.first()  // ${counts[`${it.role}|${it.name}`]} matches` : base
  }
  return `page.locator('${it.tag}${it.cls ? '.' + it.cls : ''}').first()`
}
const lines = [
  `url: ${report.url}   page height: ${report.height}px (screen ${project.view.height}px, ${device})`,
  `headings: ${report.headings.join(' | ') || '-'}`,
  '',
  `tappable (x,y = centre in screen px; y > ${project.view.height - 130} needs scrolling, tap() does it):`,
  ...report.items.map((it) => `  [${String(it.x).padStart(3)},${String(it.y).padStart(4)}] ${locator(it)}`),
  '',
  report.overflow.length ? `OVERFLOW (text wider than its box or the screen):\n  ${report.overflow.slice(0, 20).join('\n  ')}` : 'overflow: none',
]
writeFileSync(`${CHECK}/probe-${slug}.txt`, lines.join('\n') + '\n')
await page.screenshot({ path: `${CHECK}/probe-${slug}.png`, fullPage: true })
console.log(lines.join('\n'))
console.log(`\nscreenshot: ${CHECK}/probe-${slug}.png`)
await browser.close()
