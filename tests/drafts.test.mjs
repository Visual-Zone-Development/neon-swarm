// Drafts and the mods that change them: run with `node --test tests/*.test.mjs` (needs Playwright's Chromium).
// Plays on a Deck-sized window with the keyboard (Enter = A, Backspace = B), plus one tablet tap.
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

/** A campaign (or Endless) run on a ship, safe from the swarm, playing. */
async function startRun(page, { ship = 0, endless = false, wave } = {}) {
  await page.evaluate(
    ({ ship, endless, wave }) => {
      const ns = window.__ns
      ns.newRun(ship, endless)
      ns.screen = 'playing'
      ns.G.P.inv = 9999
      if (wave) ns.G.wave = wave
    },
    { ship, endless, wave }
  )
}
const screen = (page) => page.evaluate(() => window.__ns.screen)
const draft = (page) => page.evaluate(() => window.__ns.G.draft && { kind: window.__ns.G.draft.kind, route: !!window.__ns.G.draft.route, cards: window.__ns.G.draft.cards })
const pastLock = (page) => page.waitForTimeout(600) // a draft ignores input for its first moment
const giveMod = (page, id) => page.evaluate((id) => window.__ns.applyCard({ kind: 'mod', id }), id)

test('offers a fusion only once both of its mods are owned', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  const offered = () => page.evaluate(() => window.__ns.buildPool().some((c) => c.id === 'comet'))
  assert.equal(await offered(), false)
  await giveMod(page, 'afterimage')
  assert.equal(await offered(), false)
  await giveMod(page, 'graze')
  assert.equal(await offered(), true)
  assert.deepEqual(errors, [])
  await context.close()
})

test('skipping a draft gives a reroll and score, then offers the route choice', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { wave: 3 })
  const before = await page.evaluate(() => ({ rerolls: window.__ns.G.rerolls, score: window.__ns.G.score, mult: window.__ns.G.mult }))
  await page.evaluate(() => window.__ns.queueDrafts())
  await pastLock(page)
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(100)
  const after = await page.evaluate(() => ({ rerolls: window.__ns.G.rerolls, score: window.__ns.G.score }))
  assert.equal(after.rerolls, before.rerolls + 1)
  assert.equal(after.score, before.score + 500 * before.mult)
  assert.equal(await screen(page), 'draft')
  assert.equal((await draft(page)).route, true)
  assert.deepEqual(errors, [])
  await context.close()
})

test('choosing a hot wave makes the next wave hot and the draft after it rare or better', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { wave: 3 })
  await page.evaluate(() => window.__ns.openRoute())
  await pastLock(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__ns.screen === 'playing')
  assert.deepEqual(await page.evaluate(() => [window.__ns.G.wave, window.__ns.G.hot]), [4, true])
  await page.evaluate(() => window.__ns.queueDrafts())
  const d = await draft(page)
  assert.equal(d.kind, 'hot')
  assert.ok(d.cards.length > 0 && d.cards.every((c) => c.rarity >= 1), JSON.stringify(d.cards))
  assert.deepEqual(errors, [])
  await context.close()
})

test('taking the next wave as planned keeps it normal', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { wave: 3 })
  await page.evaluate(() => window.__ns.openRoute())
  await pastLock(page)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__ns.screen === 'playing')
  assert.deepEqual(await page.evaluate(() => [window.__ns.G.wave, window.__ns.G.hot]), [4, false])
  assert.deepEqual(errors, [])
  await context.close()
})

test('an elite core flies to the ship and earns a bounty draft after the wave', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { wave: 3 })
  await page.evaluate(() => {
    const e = window.__ns.spawnElite('gunship')
    e.spawnT = 0
    window.__ns.kill(e)
  })
  await page.waitForFunction(() => window.__ns.G.bounty === 1, null, { timeout: 4000 })
  await page.evaluate(() => window.__ns.queueDrafts())
  assert.equal((await draft(page)).kind, 'normal')
  await pastLock(page)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  const d = await draft(page)
  assert.equal(d.kind, 'bounty')
  assert.ok(d.cards.every((c) => c.rarity >= 1))
  assert.deepEqual(errors, [])
  await context.close()
})

test('Wide Draft deals four cards instead of three', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  await giveMod(page, 'wide')
  await page.evaluate(() => window.__ns.openDraft())
  assert.equal((await draft(page)).cards.length, 4)
  assert.deepEqual(errors, [])
  await context.close()
})

test('Tail Gun fires every shot backwards as well', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  await giveMod(page, 'tailgun')
  await page.keyboard.down('ArrowRight') // arrows aim and fire during play
  await page.waitForTimeout(300)
  await page.keyboard.up('ArrowRight')
  const dirs = await page.evaluate(() => window.__ns.G.bullets.map((b) => Math.sign(Math.round(b.vx))))
  assert.ok(dirs.includes(1) && dirs.includes(-1), JSON.stringify(dirs))
  assert.deepEqual(errors, [])
  await context.close()
})

test('the draft SKIP button answers a tap on a tablet', async () => {
  const { context, page, errors } = await open(TABLET)
  await startRun(page, { endless: true })
  const rerolls = await page.evaluate(() => {
    window.__ns.G.drafted = 1 // no Supply Drop after this one
    window.__ns.openDraft()
    return window.__ns.G.rerolls
  })
  await pastLock(page)
  const at = await page.evaluate(() => {
    const r = window.__game.draftButtons.skip
    const v = window.__game.view
    const b = document.getElementById('game').getBoundingClientRect()
    return { x: b.left + ((r.x + r.w / 2 + v.x) / v.w) * b.width, y: b.top + ((r.y + r.h / 2 + v.y) / v.h) * b.height }
  })
  await page.touchscreen.tap(at.x, at.y)
  await page.waitForFunction(() => window.__ns.screen === 'playing', null, { timeout: 2000 })
  assert.equal(await page.evaluate(() => window.__ns.G.rerolls), rerolls + 1)
  assert.deepEqual(errors, [])
  await context.close()
})

test('an Endless draft deals three upgrade cards, as the campaign does', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { endless: true })
  await page.evaluate(() => {
    window.__game.TUNING.pact.chance = 0
    window.__ns.G.drafted = 1 // no Supply Drop after this one
    window.__ns.openDraft()
  })
  const cards = (await draft(page)).cards
  assert.equal(cards.length, 3)
  assert.ok(cards.every((c) => ['wlevel', 'plevel', 'passive', 'stat', 'mod'].includes(c.kind)), JSON.stringify(cards))
  assert.deepEqual(errors, [])
  await context.close()
})

test('holding a beacon charges it and banks a bonus draft, and leaving it drains the charge', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { endless: true })
  await page.evaluate(() => {
    const ns = window.__ns
    window.__game.TUNING.beacon.fill = 1.5
    ns.spawnBeacon()
    ns.G.beacon.charge = 0.5 // half charged, with the ship far away
  })
  await page.waitForTimeout(400)
  const drained = await page.evaluate(() => window.__ns.G.beacon.charge)
  assert.ok(drained < 0.5, `drains outside the ring: ${drained}`)
  await page.evaluate(() => {
    const { G } = window.__ns
    G.P.x = G.beacon.x
    G.P.y = G.beacon.y
  })
  await page.waitForFunction(() => window.__ns.G.beacon === null, null, { timeout: 4000 })
  assert.deepEqual(await page.evaluate(() => [window.__ns.G.pending, window.__ns.G.bonus]), [1, ['beacon']])
  assert.deepEqual(errors, [])
  await context.close()
})

test('a normal draft can offer a pact in place of its last card', async () => {
  const { context, page, errors } = await open()
  await startRun(page, { wave: 3 })
  await page.evaluate(() => (window.__game.TUNING.pact.chance = 1))
  await page.evaluate(() => window.__ns.queueDrafts())
  const cards = (await draft(page)).cards
  assert.equal(cards.length, 3)
  assert.equal(cards.at(-1).kind, 'pact')
  assert.deepEqual(errors, [])
  await context.close()
})

/** Start pact `id` and let it run out after `secs` of play. */
async function runPact(page, id, secs = 0.3) {
  await page.evaluate(
    ({ id, secs }) => {
      window.__ns.applyCard({ kind: 'pact', id })
      window.__ns.G.pact.t = secs
    },
    { id, secs }
  )
}

test('Overheat Pact raises the weapon two levels once it runs out', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  await runPact(page, 'overheat', 0.5)
  assert.equal(await page.evaluate(() => window.__ns.G.P.weapons[0].lvl), 1)
  await page.waitForFunction(() => window.__ns.G.pact === null, null, { timeout: 3000 })
  assert.equal(await page.evaluate(() => window.__ns.G.P.weapons[0].lvl), 3)
  assert.deepEqual(errors, [])
  await context.close()
})

test('Brittle Pact drops max HP to 1, then gives it back with one more and a full heal', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  const maxHp = await page.evaluate(() => window.__ns.G.P.maxHp)
  await runPact(page, 'brittle')
  assert.deepEqual(await page.evaluate(() => [window.__ns.G.P.maxHp, window.__ns.G.P.hp]), [1, 1])
  await page.waitForFunction(() => window.__ns.G.pact === null, null, { timeout: 3000 })
  assert.deepEqual(await page.evaluate(() => [window.__ns.G.P.maxHp, window.__ns.G.P.hp]), [maxHp + 1, maxHp + 1])
  assert.deepEqual(errors, [])
  await context.close()
})

test('Blackout Pact blocks bombs while it runs', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  await runPact(page, 'blackout', 30)
  const bombs = await page.evaluate(() => window.__ns.G.P.bombs)
  await page.keyboard.press('KeyC') // bomb
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.__ns.G.P.bombs), bombs)
  assert.deepEqual(errors, [])
  await context.close()
})

test('a pact pays nothing if the ship dies before it runs out', async () => {
  const { context, page, errors } = await open()
  await startRun(page)
  await runPact(page, 'overheat', 0.3)
  await page.evaluate(() => (window.__ns.G.P.alive = false))
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(() => window.__ns.G.P.weapons[0].lvl), 1)
  assert.deepEqual(errors, [])
  await context.close()
})

/** Tap the middle of a rect given in the draft's menu-box coordinates, or a point inside it. */
async function tapRect(page, r, at = { x: 0.5, y: 0.5 }) {
  const p = await page.evaluate(
    ({ r, at }) => {
      const v = window.__game.view
      const b = document.getElementById('game').getBoundingClientRect()
      return { x: b.left + ((r.x + r.w * at.x + v.x) / v.w) * b.width, y: b.top + ((r.y + r.h * at.y + v.y) / v.h) * b.height }
    },
    { r, at }
  )
  await page.touchscreen.tap(p.x, p.y)
}

test('tapping the band at the foot of the selected card picks it, with no separate PICK button', async () => {
  const { context, page, errors } = await open(TABLET)
  await startRun(page)
  const id = await page.evaluate(() => {
    window.__ns.G.drafted = 1
    window.__ns.openDraft()
    const d = window.__ns.G.draft
    return d.cards[d.sel].id
  })
  await pastLock(page)
  const r = await page.evaluate(() => window.__game.draftCardRect(window.__ns.G.draft.sel, window.__ns.G.draft.cards.length, true))
  await tapRect(page, { x: r.x, y: r.y + r.h - 16, w: r.w, h: 1 })
  await page.waitForFunction(() => !window.__ns.G.draft || window.__ns.G.draft.route, null, { timeout: 2000 }) // played on, or the route choice
  const owned = await page.evaluate(() => {
    const P = window.__ns.G.P
    return [...P.mods, ...P.weapons.map((w) => w.id), ...P.passives.map((p) => p.id), ...P.statPicks]
  })
  assert.ok(owned.includes(id), `${id} in ${owned}`)
  assert.deepEqual(errors, [])
  await context.close()
})

test('the Reroll button deals new cards with a tap and spends a reroll', async () => {
  const { context, page, errors } = await open(TABLET)
  await startRun(page)
  const before = await page.evaluate(() => {
    window.__ns.G.rerolls = 2
    window.__ns.G.drafted = 1
    window.__ns.openDraft()
    return window.__ns.G.draft.cards
  })
  await pastLock(page)
  await tapRect(page, await page.evaluate(() => window.__game.draftButtons.reroll))
  await page.waitForFunction(() => window.__ns.G.rerolls === 1, null, { timeout: 2000 })
  assert.notDeepEqual(await page.evaluate(() => window.__ns.G.draft.cards), before)
  assert.equal(await screen(page), 'draft')
  assert.deepEqual(errors, [])
  await context.close()
})

test('a draft with no cards left moves on with Continue', async () => {
  const { context, page, errors } = await open(TABLET)
  await startRun(page)
  await page.evaluate(() => {
    window.__ns.G.drafted = 1
    window.__ns.openDraft()
    window.__ns.G.draft.cards = []
  })
  await pastLock(page)
  await tapRect(page, await page.evaluate(() => window.__game.draftButtons.pick))
  await page.waitForFunction(() => !window.__ns.G.draft || window.__ns.G.draft.route, null, { timeout: 2000 }) // played on, or the route choice
  assert.deepEqual(errors, [])
  await context.close()
})
