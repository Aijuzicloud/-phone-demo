import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const CSS_W = 390
export const CSS_H = 844
export const DPR = 2

/** Reads <dir>/project.json (+ optional setup.mjs) and normalises it. */
export async function loadProject(dirArg) {
  if (!dirArg) throw new Error('missing project dir')
  const dir = resolve(dirArg)
  const file = `${dir}/project.json`
  if (!existsSync(file)) throw new Error(`no project.json in ${dir}`)
  const cfg = JSON.parse(readFileSync(file, 'utf8'))
  for (const key of ['name', 'origin']) if (!cfg[key]) throw new Error(`project.json: "${key}" is required`)
  const data = cfg.data ?? { mode: 'live' }
  const contextOptions = {
    viewport: { width: CSS_W, height: CSS_H },
    deviceScaleFactor: DPR,
    isMobile: true,
    hasTouch: true,
    locale: cfg.locale ?? 'zh-CN',
    colorScheme: 'light',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  }
  if (data.storageState) contextOptions.storageState = resolve(dir, data.storageState)
  const setupFile = `${dir}/setup.mjs`
  const setup = existsSync(setupFile) ? (await import(setupFile)).default : null
  if (data.mode === 'mock' && !setup) throw new Error('data.mode "mock" needs setup.mjs that installs context.route handlers')
  return {
    ...cfg,
    dir,
    data,
    setup,
    start: cfg.start ?? '/',
    ready: cfg.ready ?? null,
    out: cfg.out ?? `${dir}/videos`,
    contextOptions,
  }
}

/** Data routing + touch dot, sync marker, smooth scroll, and the project's CSS fixes. Call before the first goto. */
export async function injectPage(context, project) {
  if (project.data.mode === 'har') {
    await context.routeFromHAR(resolve(project.dir, project.data.har), { url: project.data.match ?? '**/api/**', notFound: 'fallback' })
  }
  await context.addInitScript(TOUCH_SCRIPT, { css: project.css ?? '', hide: project.hide ?? [] })
}

const TOUCH_SCRIPT = ({ css: projectCss, hide }) => {
  const css = document.createElement('style')
  css.textContent = `
    *, *::before, *::after { cursor: none !important; }
    ::-webkit-scrollbar { display: none !important; }
    html { scrollbar-width: none; }
    ${hide.length ? `${hide.join(', ')} { display: none !important; }` : ''}
    ${projectCss}
    #__touch, #__sync {
      position: fixed; inset: auto; margin: 0; padding: 0; border: 0; overflow: visible;
      pointer-events: none; background: transparent;
    }
    #__touch { width: 46px; height: 46px; left: 0; top: 0; }
    #__touch i {
      position: absolute; inset: 0; border-radius: 50%;
      background: rgba(60, 64, 72, 0.32);
      box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.55), 0 1px 6px rgba(0, 0, 0, 0.12);
      opacity: 0; transform: scale(0.55);
      transition: transform 160ms cubic-bezier(.2,.8,.2,1), opacity 140ms ease-out;
    }
    #__touch.down i { opacity: 1; transform: scale(0.86); }
    #__touch.up i { opacity: 0; transform: scale(1.22); transition: transform 260ms ease-out, opacity 260ms ease-out; }
    #__sync { inset: 0; width: 100vw; height: 100vh; background: #ff00ff; }
  `
  const mount = () => {
    document.head.appendChild(css)
    const dot = document.createElement('div')
    dot.id = '__touch'
    dot.popover = 'manual'
    dot.appendChild(document.createElement('i'))
    document.body.appendChild(dot)
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount, { once: true })
  const lift = (el) => {
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  }
  window.__touchDown = (x, y) => {
    const dot = document.getElementById('__touch')
    dot.style.left = `${x - 23}px`
    dot.style.top = `${y - 23}px`
    dot.className = ''
    lift(dot)
    void dot.offsetWidth
    dot.className = 'down'
  }
  window.__touchUp = () => {
    document.getElementById('__touch').className = 'up'
  }
  window.__sync = (on) => {
    let el = document.getElementById('__sync')
    if (!el) {
      el = document.createElement('div')
      el.id = '__sync'
      el.popover = 'manual'
      document.body.appendChild(el)
    }
    if (on) lift(el)
    else el.hidePopover()
  }
  window.__smoothScroll = (selector, delta, ms) =>
    new Promise((resolve) => {
      const el = selector ? document.querySelector(selector) : document.scrollingElement
      const from = el.scrollTop
      const to = Math.min(el.scrollHeight - el.clientHeight, from + delta)
      const start = performance.now()
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
      const step = (now) => {
        const t = Math.min(1, (now - start) / ms)
        el.scrollTop = from + (to - from) * ease(t)
        if (t < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
}
