// A phone as the controller (phone-pads.js): run with `node --test tests/*.test.mjs` (needs Playwright's Chromium).
// (needs Playwright's Chromium). The game fills the screen with no bars and sees more of the arena on
// a wider or taller screen; what decides difficulty stays 1280×800, and the menus stay centred.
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
const TV = { viewport: { width: 1920, height: 1080 } }
const TABLET_4_3 = { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }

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

async function open(options) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.goto(`${base}index.html?debug`)
  await page.waitForFunction(() => window.__game && window.__ns)
  return { context, page, errors }
}

const frames = (page, n = 6) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
async function key(page, code) {
  await page.keyboard.down(code)
  await frames(page, 2)
  await page.keyboard.up(code)
  await frames(page, 2)
}
/** A phone's pad, fed straight into input as phone-pads.js does, without a relay. */
async function addPhonePad(page, state) {
  await page.evaluate((s) => {
    window.__phoneState = s
    window.__phonePad = window.__kitPhones.input.addPad(() => window.__phoneState)
  }, { connected: true, x: 0, y: 0, aimX: 0, aimY: 0, held: [], ...state })
}
async function startRun(page, endless = false) {
  await page.evaluate((endless) => {
    window.__ns.newRun(0, endless)
    window.__ns.screen = 'playing'
  }, endless)
  await frames(page, 4)
}

test('Settings, not the title, offers the phone controller, which shows the card and goes back to Settings', async () => {
  const { context, page, errors } = await open(DECK)
  const ids = await page.evaluate(() => window.__game.titleMenu.items.map((i) => i.id))
  assert.deepEqual(ids, ['campaign', 'endless', 'howto', 'settings'])
  await page.evaluate(() => window.__game.titleMenu.select('settings'))
  await frames(page, 30) // past the title's menu lock
  await key(page, 'Enter')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'settings')
  const entry = await page.evaluate(() => window.__ns.settingsScreen.menu.items.find((i) => i.id === 'phones')?.label)
  assert.equal(entry, 'Phone controller')
  await page.evaluate(() => window.__ns.settingsScreen.menu.select('phones'))
  await key(page, 'Enter')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'phones')
  assert.equal(await page.evaluate(() => window.__game.state.screen), 'settings')
  // Drawing the card opens the room (it fails here without a relay, which is fine for this test).
  assert.notEqual(await page.evaluate(() => window.__ns.phones.status), 'idle')
  await frames(page, 20)
  await key(page, 'Backspace')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'settings')
  await frames(page, 20)
  await key(page, 'Backspace')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'title')
  assert.deepEqual(errors, [])
  await context.close()
})

test('the pause menu reaches the phone controller through Settings, and Back returns to Settings', async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page)
  await key(page, 'Escape')
  const ids = await page.evaluate(() => window.__ns.pauseMenu.items.map((i) => i.id))
  assert.ok(!ids.includes('phones'), ids.join(', '))
  await page.evaluate(() => window.__ns.pauseMenu.select('settings'))
  await key(page, 'Enter')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'settings')
  await page.evaluate(() => window.__ns.settingsScreen.menu.select('phones'))
  await key(page, 'Enter')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'phones')
  await frames(page, 20)
  await key(page, 'Backspace')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'settings')
  await frames(page, 20)
  await key(page, 'Backspace')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'paused')
  assert.deepEqual(errors, [])
  await context.close()
})

test('every Settings row fits inside the 1280×800 box, left of the title and description column', async () => {
  const { context, page, errors } = await open(DECK)
  const rows = await page.evaluate(() => {
    const m = window.__ns.settingsScreen.menu
    return m.items.map((_, i) => m.rect(i))
  })
  const last = rows[rows.length - 1]
  assert.ok(rows[0].y >= 0 && last.y + last.h <= 800, `rows run from ${rows[0].y} to ${last.y + last.h}`)
  // The column on the right (title and description) is centred at 1010 and 400 wide.
  for (const r of rows) assert.ok(r.x >= 0 && r.x + r.w <= 810, `a row reaches ${r.x + r.w}, into the description column`)
  assert.deepEqual(errors, [])
  await context.close()
})

test('Settings has a Graphics row (Low or High) that starts on Low on a device the app calls slow', async () => {
  const { context, page, errors } = await open(DECK)
  const row = await page.evaluate(() => window.__ns.settingsScreen.menu.items.find((i) => i.id === 'quality'))
  assert.equal(row?.label, 'Graphics')
  assert.deepEqual(row.options.map((o) => o.value), ['low', 'high'])
  assert.equal(row.value, 'high')
  // Switching to Low mid-run rebuilds the grid and keeps playing.
  await startRun(page)
  await page.evaluate(() => {
    const it = window.__ns.settingsScreen.menu.items.find((i) => i.id === 'quality')
    it.value = 'low'
    it.onChange('low')
  })
  await frames(page, 6)
  assert.equal(await page.evaluate(() => window.__game.settings.data.quality), 'low')
  await context.close()
  const tv = await browser.newContext(DECK)
  await tv.addInitScript(() => (window.pushplay = { device: { kind: 'tv', performance: 'low' } }))
  const p2 = await tv.newPage()
  const errors2 = []
  p2.on('pageerror', (err) => errors2.push(err))
  await p2.goto(`${base}index.html?debug`)
  await p2.waitForFunction(() => window.__game && window.__ns)
  assert.equal(await p2.evaluate(() => window.__game.settings.data.quality), 'low')
  assert.equal(await p2.evaluate(() => window.__ns.settingsScreen.menu.items.find((i) => i.id === 'quality').value), 'low')
  await startRun(p2)
  await frames(p2, 6)
  assert.deepEqual(errors, [])
  assert.deepEqual(errors2, [])
  await tv.close()
})

test('a phone is the whole controller on every screen, with play labels in play and menu labels elsewhere', async () => {
  const { context, page, errors } = await open(DECK)
  const controls = () => page.evaluate(() => window.__ns.phoneControls)
  let c = await controls()
  assert.equal(c.layout, 'gamepad')
  assert.deepEqual(c.labels, { a: 'OK', b: 'Back', x: 'Banish', y: 'Reroll' })
  assert.ok(!c.hide.includes('y'), 'Y is shown')
  await startRun(page)
  c = await controls()
  assert.equal(c.layout, 'gamepad', 'the same layout in play, so nothing moves under the thumbs')
  assert.deepEqual(c.labels, { lt: 'Power', rt: 'Bomb', x: 'Power' })
  assert.notEqual(c.pause, false, 'the pause button (Start) is shown')
  await key(page, 'Escape')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'paused')
  assert.equal((await controls()).labels.a, 'OK')
  await page.evaluate(() => (window.__ns.screen = 'title'))
  await frames(page, 2)
  await startRun(page, true)
  c = await controls()
  assert.equal(c.layout, 'gamepad')
  assert.deepEqual(c.labels, { lt: 'Power', rt: 'Bomb', x: 'Power', y: 'Upgrade' })
  assert.deepEqual(errors, [])
  await context.close()
})

async function tapPhone(page, button) {
  await page.evaluate((b) => (window.__phoneState = { ...window.__phoneState, held: [b] }), button)
  await frames(page, 3)
  await page.evaluate(() => (window.__phoneState = { ...window.__phoneState, held: [] }))
  await frames(page, 3)
}

test("a phone's Y opens a banked Endless upgrade without leaving play", async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page, true)
  await addPhonePad(page, {})
  await frames(page, 2)
  await page.evaluate(() => (window.__ns.G.pending = 1))
  await tapPhone(page, 'y')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'draft')
  assert.equal(await page.evaluate(() => window.__ns.G.pending), 0)
  assert.deepEqual(errors, [])
  await context.close()
})

test("a phone's Start pauses play", async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page)
  await addPhonePad(page, {})
  await frames(page, 2)
  await tapPhone(page, 'start')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'paused')
  assert.deepEqual(errors, [])
  await context.close()
})

test("a phone's left stick moves the ship and its right stick aims and fires", async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page)
  const before = await page.evaluate(() => ({ x: window.__ns.G.P.x }))
  await addPhonePad(page, { x: 1, y: 0, aimX: 0, aimY: -1 })
  await frames(page, 30)
  const after = await page.evaluate(() => ({ x: window.__ns.G.P.x, aim: window.__ns.G.P.aim, mode: window.__game.inputMode }))
  assert.ok(after.x > before.x + 40, `the ship moved right: ${before.x} → ${after.x}`)
  assert.ok(Math.abs(after.aim + Math.PI / 2) < 0.05, `aiming up: ${after.aim}`)
  assert.equal(after.mode, 'gamepad')
  assert.deepEqual(errors, [])
  await context.close()
})

test("a phone's RT drops a bomb", async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page)
  const bombs = await page.evaluate(() => window.__ns.G.P.bombs)
  await addPhonePad(page, {})
  await frames(page, 2)
  await page.evaluate(() => (window.__phoneState = { ...window.__phoneState, held: ['rt'] }))
  await frames(page, 3)
  await page.evaluate(() => (window.__phoneState = { ...window.__phoneState, held: [] }))
  await frames(page, 3)
  assert.equal(await page.evaluate(() => window.__ns.G.P.bombs), bombs - 1)
  assert.deepEqual(errors, [])
  await context.close()
})

test('the pause menu opens a banked Endless upgrade, and has no Upgrade item without one', async () => {
  const { context, page, errors } = await open(DECK)
  await startRun(page, true)
  await key(page, 'Escape')
  let items = await page.evaluate(() => window.__ns.pauseMenu.items.map((i) => i.id))
  assert.ok(!items.includes('upgrade'), items.join(', '))
  await key(page, 'Escape') // resume
  assert.equal(await page.evaluate(() => window.__ns.screen), 'playing')
  await page.evaluate(() => (window.__ns.G.pending = 2))
  await key(page, 'Escape')
  const labels = await page.evaluate(() => window.__ns.pauseMenu.items.map((i) => i.label))
  assert.equal(labels[1], 'Upgrade ×2')
  await key(page, 'ArrowDown')
  await key(page, 'Enter')
  assert.equal(await page.evaluate(() => window.__ns.screen), 'draft')
  assert.equal(await page.evaluate(() => window.__ns.G.pending), 1)
  await frames(page, 30) // past the draft's menu lock
  await key(page, 'Escape') // pausing from the draft
  assert.equal(await page.evaluate(() => window.__ns.screen), 'paused')
  items = await page.evaluate(() => window.__ns.pauseMenu.items.map((i) => i.id))
  assert.ok(!items.includes('upgrade'), `no Upgrade item when paused from the draft: ${items.join(', ')}`)
  assert.deepEqual(errors, [])
  await context.close()
})
