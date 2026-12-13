// Mid-weight enemies and elites: run with `node --test tests/*.test.mjs` (needs Playwright's Chromium).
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

/** A campaign run with no waves spawning, the ship safe at the arena's middle. */
async function quietRun(page) {
  await page.evaluate(() => {
    const ns = window.__ns
    ns.newRun(0)
    ns.screen = 'playing'
    Object.assign(ns.G, { queue: [], groupT: 999, banner: null })
    ns.G.enemies.length = 0
    ns.G.P.inv = 9999
  })
}
/** Spawn an enemy in play (no warm-up) at an offset from the ship. */
const spawnAt = (page, type, dx, dy, extra = {}) =>
  page.evaluate(
    ({ type, dx, dy, extra }) => {
      const ns = window.__ns
      const e = Object.assign(ns.spawnEnemy(type, ns.G.P.x + dx, ns.G.P.y + dy), { spawnT: 0 }, extra)
      return ns.G.enemies.indexOf(e)
    },
    { type, dx, dy, extra }
  )
const enemy = (page, i) => page.evaluate((i) => { const e = window.__ns.G.enemies[i]; return { hp: e.hp, maxHp: e.maxHp, shut: e.shut, plates: e.plates, dead: !!e.dead } }, i)

test('a Hermit shuts while aimed at, and Tail Gun shots from behind still hit it', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const i = await spawnAt(page, 'hermit', 250, 0, { speed: 0, fireCd: 99 })
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(900)
  let h = await enemy(page, i)
  assert.equal(h.shut, 1, 'shut while aimed at')
  assert.equal(h.hp, h.maxHp, 'bullets glance off the shell')
  await page.evaluate((i) => {
    const ns = window.__ns
    ns.applyCard({ kind: 'mod', id: 'tailgun' })
    Object.assign(ns.G.enemies[i], { x: ns.G.P.x - 250, y: ns.G.P.y })
  }, i)
  await page.waitForTimeout(1200)
  await page.keyboard.up('ArrowRight')
  h = await enemy(page, i)
  assert.ok(h.shut < 0.5, 'open while the ship aims away')
  assert.ok(h.hp < h.maxHp, 'Tail Gun shots hit it from behind')
  assert.deepEqual(errors, [])
  await context.close()
})

test('an open Hermit fires a fan of five bullets at the ship', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  await spawnAt(page, 'hermit', 300, 0, { speed: 0, fireCd: 0.05 })
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => window.__ns.G.ebullets.length), 5)
  assert.deepEqual(errors, [])
  await context.close()
})

test('a Carapace takes a third of small hits, a big hit knocks a plate off, and with no plates every hit counts', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const i = await spawnAt(page, 'carapace', 300, 0, { speed: 0 })
  const hit = (amt) => page.evaluate(({ i, amt }) => { const ns = window.__ns; const e = ns.G.enemies[i]; const before = e.hp; ns.damage(e, amt, false); return before - e.hp }, { i, amt })
  assert.ok(Math.abs((await hit(1.5)) - 0.5) < 1e-9, 'a small hit deals a third')
  assert.equal((await enemy(page, i)).plates, 4)
  assert.equal(await hit(5), 5, 'a big hit deals all of it')
  assert.equal((await enemy(page, i)).plates, 3, 'and knocks a plate off')
  await page.evaluate((i) => (window.__ns.G.enemies[i].plates = 0), i)
  assert.equal(await hit(1.5), 1.5, 'no plates: full damage')
  assert.deepEqual(errors, [])
  await context.close()
})

test('killing one pylon makes its mate rebuild it, unless both die', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const alive = () => page.evaluate(() => window.__ns.G.enemies.filter((e) => e.type === 'pylon' && !e.dead).length)
  await page.evaluate(() => {
    const ns = window.__ns
    window.__game.TUNING.mid.pylon.rebuild = 0.3
    const pair = ns.spawnPylons(ns.G.P.x, ns.G.P.y - 250)
    pair.members.forEach((m) => (m.spawnT = 0))
    ns.kill(pair.members[0])
    window.__pair = pair
  })
  assert.equal(await alive(), 1)
  await page.waitForTimeout(1000)
  assert.equal(await alive(), 2, 'the mate rebuilt it')
  await page.evaluate(() => window.__pair.members.forEach((m) => window.__ns.kill(m)))
  await page.waitForTimeout(800)
  assert.equal(await alive(), 0, 'with both dead, nothing rebuilds')
  assert.deepEqual(errors, [])
  await context.close()
})

test('a pylon beam hurts the ship that touches it', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const before = await page.evaluate(() => {
    const ns = window.__ns
    const P = ns.G.P
    // The ship sits at the pair's middle, so the beam crosses it however the pair turns.
    ns.spawnPylons(P.x, P.y).members.forEach((m) => (m.spawnT = 0))
    P.inv = 0
    return P.hp
  })
  await page.waitForTimeout(300)
  assert.ok((await page.evaluate(() => window.__ns.G.P.hp)) < before)
  assert.deepEqual(errors, [])
  await context.close()
})

test('elites join waves 3, 5 and 7, and two of different kinds join waves 8 and 9', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const elites = await page.evaluate(() => {
    const ns = window.__ns
    const out = []
    for (let n = 1; n <= 9; n++) {
      ns.startWave(n)
      out.push(ns.G.queue.filter((g) => g.elite).map((g) => g.elite))
    }
    return out
  })
  assert.deepEqual(elites.map((k) => k.length), [0, 0, 1, 0, 1, 0, 1, 2, 2])
  assert.notEqual(elites[7][0], elites[7][1], 'wave 8 brings two different elites')
  assert.deepEqual(errors, [])
  await context.close()
})

test('Hermits, Pylons and Carapaces join the waves they are due', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const seen = await page.evaluate(() => {
    const ns = window.__ns
    const types = new Set()
    for (let i = 0; i < 200; i++) {
      ns.startWave(8)
      for (const g of ns.G.queue) if (g.type) types.add(g.type)
    }
    ns.G.wave = 3
    ns.startWave(3)
    let early = false
    for (let i = 0; i < 200; i++) {
      ns.startWave(3)
      if (ns.G.queue.some((g) => ['hermit', 'pylon', 'carapace'].includes(g.type))) early = true
    }
    return { types: [...types], early }
  })
  for (const t of ['hermit', 'pylon', 'carapace']) assert.ok(seen.types.includes(t), `${t} by wave 8`)
  assert.equal(seen.early, false, 'none of them before wave 4')
  assert.deepEqual(errors, [])
  await context.close()
})

test('the first Hermit of a run shows a note on how to beat it, and only the first', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const notes = await page.evaluate(() => {
    const ns = window.__ns
    ns.spawnGroup({ type: 'hermit', count: 1, pattern: 'random' })
    const first = ns.G.synNote?.text
    ns.G.synNote = null
    ns.spawnGroup({ type: 'hermit', count: 1, pattern: 'random' })
    return [first, ns.G.synNote?.text ?? null]
  })
  assert.deepEqual(notes, ['HERMIT', null])
  assert.deepEqual(errors, [])
  await context.close()
})

test('no more than two pairs of pylons are alive at once', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const pairs = await page.evaluate(() => {
    const ns = window.__ns
    for (let i = 0; i < 3; i++) ns.spawnGroup({ type: 'pylon', count: 2, pattern: 'random' })
    return new Set(ns.G.enemies.filter((e) => e.type === 'pylon' && !e.dead).map((e) => e.pair)).size
  })
  assert.equal(pairs, 2)
  assert.deepEqual(errors, [])
  await context.close()
})

test('Gravity Rounds slides nearby enemies toward a hit over several frames, with a ring closing in', async () => {
  const { context, page, errors } = await open()
  await quietRun(page)
  const t = await spawnAt(page, 'carapace', 250, 0, { speed: 0 })
  const n = await spawnAt(page, 'carapace', 250, -110, { speed: 0 })
  await page.waitForTimeout(100) // into the enemy grid that nearby lookups use
  const steps = await page.evaluate(
    ({ t, n }) =>
      new Promise((done) => {
        const ns = window.__ns
        const T = ns.G.enemies[t]
        const N = ns.G.enemies[n]
        const ys = [N.y]
        ns.gravityPull(T, T.x, T.y)
        const rings = ns.fx.rings.filter((r) => r.to != null).map((r) => ({ r: r.r, to: r.to }))
        const tick = () => {
          ys.push(N.y)
          if (ys.length < 40) requestAnimationFrame(tick)
          else done({ ys, rings, pull: window.__game.TUNING.mods.gravity.pull })
        }
        requestAnimationFrame(tick)
      }),
    { t, n }
  )
  const moves = steps.ys.slice(1).map((y, i) => y - steps.ys[i])
  const total = steps.ys.at(-1) - steps.ys[0]
  assert.ok(total > steps.pull * 0.8 && total < steps.pull * 1.2, `moved ${total}px toward the hit`)
  assert.ok(Math.max(...moves) < steps.pull / 2, `no single jump: ${moves.map((m) => m.toFixed(1))}`)
  assert.ok(moves.filter((m) => m > 0.5).length >= 4, 'the slide lasts several frames')
  assert.equal(steps.rings.length, 1, 'one ring closes in on the hit')
  assert.ok(steps.rings[0].r > steps.rings[0].to, 'the ring starts wide and shrinks')
  assert.deepEqual(errors, [])
  await context.close()
})
