// Capture final desktop and mobile evidence from the running game.
// Exit codes: 0 success, 75 temporary browser/navigation failure, 1 script or rendering defect.
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) {
  console.error('Set CAPTURE_URL and CAPTURE_DIR.')
  process.exit(1)
}

const runtimeDir = process.env.OMGITHUB_PLAYWRIGHT_DIR || join(process.env.HOME, '.local/share/omgithub-playwright')
const configPath = join(runtimeDir, process.platform === 'darwin' ? 'metal.json' : 'linux.json')
let config = { browser: { launchOptions: {} } }
try { config = JSON.parse(readFileSync(configPath, 'utf8')) } catch {}
if (process.platform === 'linux' && !process.env.DISPLAY) {
  try { process.env.DISPLAY = ':' + readFileSync(join(runtimeDir, 'display'), 'utf8').trim() } catch {}
}

let chromium
try {
  const require = createRequire(join(runtimeDir, 'package.json'))
  ;({ chromium } = require('playwright'))
} catch (error) {
  console.error(`Unable to load Playwright from ${runtimeDir}: ${error.message}`)
  process.exit(1)
}

const transient = (error) => {
  if (error && typeof error === 'object') error.exitCode ||= 75
  return error
}
const isTransientStatus = (status) => !status || [408, 429, 500, 502, 503, 504].includes(status)

mkdirSync(output, { recursive: true })
let browser
try {
  browser = await chromium.launch({ ...config.browser?.launchOptions, timeout: 30000 }).catch(error => { throw transient(error) })

  const targets = [
    { name: 'desktop', viewport: { width: 1440, height: 900 }, mobile: false },
    { name: 'mobile', viewport: { width: 390, height: 844 }, mobile: true },
  ]

  for (const { name, viewport, mobile } of targets) {
    const context = await browser.newContext({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
    }).catch(error => { throw transient(error) })
    const page = await context.newPage()
    page.setDefaultTimeout(30000)
    const failures = []
    page.on('pageerror', error => {
      console.error(`[${name}] pageerror: ${error.message}`)
      failures.push(`pageerror: ${error.message}`)
    })
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        console.error(`[${name}] HTTP ${response.status()}: ${response.url()}`)
        failures.push(`HTTP ${response.status()}: ${response.url()}`)
      }
    })

    const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(error => { throw transient(error) })
    if (!response || !response.ok()) {
      const status = response?.status()
      console.error(`[${name}] HTTP ${status} loading ${url}`)
      const error = new Error(`HTTP ${status} loading preview`)
      error.exitCode = isTransientStatus(status) ? 75 : 1
      throw error
    }

    await page.locator('#begin').waitFor({ state: 'visible', timeout: 30000 }).catch(error => { throw transient(error) })
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 15000 }).catch(() => {})

    const lobby = await page.evaluate(() => ({
      title: document.title,
      hero: document.querySelector('#hname')?.textContent?.trim() || '',
      faces: document.querySelectorAll('#roster .face').length,
      skills: document.querySelectorAll('#skillList .skill').length,
    }))
    if (!/NIBIRU/i.test(lobby.title) || lobby.faces < 6 || lobby.skills !== 4 || !lobby.hero) {
      throw new Error(`[${name}] Lobby did not render correctly: ${JSON.stringify(lobby)}`)
    }

    // Enter a real match through the primary call-to-action and verify the arena is live.
    await page.locator('#begin').click({ timeout: 10000 }).catch(error => { throw transient(error) })
    await page.waitForFunction(() => {
      const arena = document.querySelector('#arena')
      const lobbyEl = document.querySelector('#lobby')
      return arena && !arena.hidden && lobbyEl && lobbyEl.hidden
    }, null, { timeout: 15000 }).catch(error => { throw transient(error) })
    await page.waitForFunction(() => {
      const clock = document.querySelector('#clock')
      return clock && clock.textContent.trim() !== '00:00'
    }, null, { timeout: 15000 }).catch(error => { throw transient(error) })

    const battle = await page.evaluate(() => {
      const canvas = document.querySelector('#world')
      let colored = 0, total = 0
      try {
        const ctx = canvas?.getContext('2d')
        if (ctx && canvas.width && canvas.height) {
          const stepX = Math.max(1, Math.floor(canvas.width / 48))
          const stepY = Math.max(1, Math.floor(canvas.height / 30))
          for (let y = 0; y < canvas.height; y += stepY) {
            for (let x = 0; x < canvas.width; x += stepX) {
              const d = ctx.getImageData(x, y, 1, 1).data
              total++
              if (d[3] > 0 && d[0] + d[1] + d[2] > 24) colored++
            }
          }
        }
      } catch {}
      const visible = (selector) => {
        const el = document.querySelector(selector)
        if (!el || el.hidden) return false
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        return r.width > 4 && r.height > 4 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0
      }
      return {
        canvas: canvas ? `${canvas.width}x${canvas.height}` : 'none',
        litRatio: total ? +(colored / total).toFixed(2) : 0,
        stick: visible('#stick'),
        attack: visible('#attack'),
        casts: [...document.querySelectorAll('#casts .skill')].filter(el => el.getBoundingClientRect().width > 4).length,
        touch: document.body.classList.contains('touch'),
      }
    })
    console.log(`Capture ${name}: hero=${lobby.hero} faces=${lobby.faces} canvas=${battle.canvas} lit=${battle.litRatio} casts=${battle.casts} stick=${battle.stick} attack=${battle.attack} touch=${battle.touch}`)

    if (battle.litRatio < 0.2) failures.push(`battle canvas appears blank (lit ratio ${battle.litRatio})`)
    if (battle.casts < 4) failures.push(`battle skill bar missing (casts=${battle.casts})`)
    if (mobile && (!battle.stick || !battle.attack)) failures.push(`mobile touch controls missing (stick=${battle.stick}, attack=${battle.attack})`)

    // Let the match breathe so units, HUD and effects are visible in the evidence.
    await page.waitForTimeout(1800)
    const file = join(output, `final-${name}.png`)
    await page.screenshot({ path: file, timeout: 30000 }).catch(error => {
      if (error?.name === 'TimeoutError' || !browser.isConnected()) throw transient(error)
      throw error
    })
    const bytes = statSync(file).size
    if (bytes < 24000) failures.push(`screenshot too small (${bytes} bytes): ${file}`)
    console.log(`Captured final-${name}.png (${bytes} bytes)`)

    if (failures.length) throw new Error(`[${name}] Rendering checks failed: ${failures.join('; ')}`)
    await context.close()
  }
} catch (error) {
  console.error(error?.message || error)
  process.exitCode = error?.exitCode || 1
} finally {
  await browser?.close().catch(error => {
    console.error(error)
    process.exitCode ||= 75
  })
}
