// The ship line-up: run with `node --test tests/*.test.mjs` (needs Playwright's Chromium).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, extname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' }
const DECK = { viewport: { width: 1280, height: 800 } }
const TABLET = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }

let server
let base
let browser

before(async () => {
  server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    try {
      const body = await readFile(join(ROOT, path || 'index.html'))
      res.writeHead(200, { 'content-type': TYPES[extname(path || '.html')] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}/`
  browser = await chromium.launch()
})

after(async () => {
  await browser?.close()
  await new Promise((resolve) => server?.close(resolve))
})

async function open(options = DECK) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.goto(`${base}index.html?debug`)
  await page.waitForFunction(() => window.__game && window.__ns)
  return { context, page, errors }
}

/** The ship shown on the title screen, by name (starting a throwaway run on it to read it). */
const titleShipName = (page) =>
  page.evaluate(() => {
    const ns = window.__ns
    ns.newRun(ns.titleShip)
    const name = ns.G.P.ship.name
    ns.screen = 'title'
    return name
  })

test('the title offers three ships: Interceptor, Bombard and Warden', async () => {
  const { context, page, errors } = await open()
  await page.waitForTimeout(400)
  const seen = []
  for (let i = 0; i < 4; i++) {
    seen.push(await titleShipName(page))
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(80)
  }
  assert.deepEqual(seen, ['Interceptor', 'Bombard', 'Warden', 'Interceptor'])
  assert.deepEqual(errors, [])
  await context.close()
})

test('a save on a ship that was removed starts on the Interceptor', async () => {
  const context = await browser.newContext(DECK)
  await context.addInitScript(() => localStorage.setItem('neon-swarm-save-v1', JSON.stringify({ shipId: 'phantom', best: 1234 })))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.goto(`${base}index.html?debug`)
  await page.waitForFunction(() => window.__game && window.__ns)
  assert.equal(await page.evaluate(() => window.__ns.save.best), 1234, 'the rest of the save is kept')
  assert.equal(await titleShipName(page), 'Interceptor')
  assert.deepEqual(errors, [])
  await context.close()
})

test('no draft offers a removed weapon, ship card or mod', async () => {
  const { context, page, errors } = await open()
  const gone = ['laser', 'homing', 'dronebay', 'edge', 'hive', 'aegis', 'bouncy', 'slipstream', 'momentum', 'greed', 'overdrive', 'chaos']
  for (const ship of [0, 1, 2]) {
    const ids = await page.evaluate((ship) => {
      window.__ns.newRun(ship)
      return window.__ns.buildPool().map((c) => c.id)
    }, ship)
    assert.ok(ids.length > 20, `ship ${ship} has a full pool`)
    assert.deepEqual(ids.filter((id) => gone.includes(id)), [], `ship ${ship}`)
  }
  assert.deepEqual(errors, [])
  await context.close()
})
