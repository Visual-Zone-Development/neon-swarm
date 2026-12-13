// Neon Swarm: twin-stick neon arena roguelite. Clear waves, draft upgrades, beat three bosses.
import { input } from './input.js'
import { createMenu, QUIT_TO_LIBRARY } from './menu.js'
import { fitCanvas } from './fit.js'
import { createAudio } from './audio.js'
import { createSave, createSettings } from './save.js'
import { createSettingsScreen } from './settings.js'
import { drawPrompts } from './prompts.js'
import { connectPhones } from './phone-pads.js'
import { sfx, music, initSfx } from './sfx.js'
import { Grid } from './grid.js'
import { drawGlyph } from './glyphs.js'
import { SS, SHAPES, makeSprite, poly } from './shapes.js'
import { WEAPONS, PASSIVES, STATS, MODS, FUSIONS, ALL_MODS, PACTS, SHIPS, RARITY, MAX_LVL, FAMILIES, FAMILY_TIERS } from './data.js'

// ---------- tuning ----------
// Gameplay numbers live here so balancing is quick.
const TUNING = {
  player: { speed: 330, accel: 14, startBombs: 2, bombMax: 3, magnet: 110, hitInv: 2, shieldInv: 1.2, touchStickRange: 70 },
  enemy: {
    hpPerWave: 0.08, // +8% enemy HP per wave of the campaign
    speedPerWave: 0.02,
    powerHp: 0.4, // enemy HP scales with build power ^ this (lower = upgrades feel stronger)
    powerBudget: 0.2, // wave size scales with build power ^ this
    warmup: 0.75 // seconds an enemy telegraphs before it can hurt you
  },
  wave: { budget: 55, budgetPerWave: 12, budgetPerSector: 50, density: 22, densityPerWave: 2.5, densityMax: 100 },
  multKeepOnHit: 0.5, // a hit halves the multiplier instead of resetting it
  // Mods and fusions added in 1.20 (data.js has their card text: keep the two in step).
  mods: {
    fusionWeight: 4, // how often a fusion comes up once you own both parts (a plain mod is 0.75)
    steady: { dmg: 1.8, movingRate: 0.7 },
    lastStand: { dmg: 2, rate: 2 },
    stakes: { cap: 10, gain: 2 },
    hunted: { score: 1.5, geoms: 1.5, size: 1.25, speed: 1.1 },
    graze: { r: 46, cdCut: 0.35, score: 25 }, // a bullet passing within r of you (without hitting) cuts cd seconds off your ability
    tailDmg: 0.5,
    gravity: { r: 150, pull: 22, ease: 10, ringGap: 0.3 }, // each hit slides enemies within r about pull px toward it, easing out at ease per second; a pull ring shows at most every ringGap s per target
    sparks: { dmg: 1.4, range: 420, perSec: 24 },
    echo: { delay: 0.7, dmg: 0.4 },
    meltdown: { shards: 6, splash: 60 },
    comet: { speedFrac: 0.8, dmg: 30 }, // ramming at this fraction of top speed deals dmg; a kill means no harm
    horizon: { life: 10, range: 480, eatsPerBomb: 25 },
    jackpot: { geomScore: 5, geomsPerBomb: 150 },
    frostbite: { r: 110, freeze: 1.5 }
  },
  // Between campaign waves: take the next one normal, or hot (an extra elite and a bigger swarm) for a
  // rare-or-better draft and a reroll after it. Skipping a draft pays a reroll and score.
  route: { density: 1.3, firstWave: 2, skipScore: 500 },
  // Elites drop a core; collecting it earns a bonus rare-or-better draft after the wave (Endless: a banked upgrade).
  core: { delay: 0.6, speed: 320 },
  // Beacons (Endless): one appears `first` s in, then every `every` s, far from the ship. Standing inside its
  // ring (r) charges it in `fill` s while the swarm grows (density); outside it drains in `drain` s. It leaves
  // after `life` s spent outside it. Full: a banked rare-or-better draft.
  beacon: { first: 70, every: 80, life: 40, r: 150, fill: 6, drain: 10, density: 1.5, minDist: 450, maxDist: 800 },
  // Mid-weight enemies (1.23). Hermit: shut (bullets glance off) while the ship's aim is within shutArc rad
  // of it; open, it fires a fan every fireGap s, never sooner than openDelay s after opening. Pylons: a pair
  // dist px apart turning spin rad/s round a middle that keeps about `hold` px from the ship, so only the
  // turning beam threatens it; the beam hurts; a dead one is rebuilt by its mate after `rebuild` s. At most
  // maxPairs pairs are alive at once. Carapace: a hit under breakAt deals `chip` of its
  // damage, a bigger hit knocks a plate off; with no plates every hit counts in full.
  mid: {
    hermit: { shutArc: 0.52, shutSpeed: 8, fan: 5, spread: 0.2, fireGap: 2, openDelay: 0.6, bulletSpeed: 250 },
    pylon: { dist: [300, 450], spin: 0.35, drift: 38, hold: 220, rebuild: 3, beamW: 8, maxPairs: 2 },
    carapace: { plates: 4, breakAt: 3, chip: 1 / 3 }
  },
  // Campaign elites: how many join each wave of a sector (two are of different kinds where they can be).
  elites: { 3: 1, 5: 1, 7: 1, 8: 2, 9: 2 },
  // Pacts (both modes): the chance that a normal draft offers one, in place of its last card.
  pact: { chance: 0.3, overheatRate: 0.7 },
  // Ship abilities (LT). cd = cooldown in seconds, t = how long it lasts.
  ability: {
    // Barrage (Interceptor): fire-rate burst with piercing bolts; each kill adds killAdd seconds, up to maxAdd.
    barrage: { cd: 9, t: 3, rate: 3, pierce: 1, killAdd: 0.1, maxAdd: 2 },
    turret: { cd: 4, max: 3, life: 25, range: 420, rate: 0.28, dmg: 3.2 },
    detonate: { cd: 0.35 }
  },
  // Nova Mortar (Bombard), per weapon level 1..5. Every enemy in the blast takes dmg (a direct hit adds direct).
  // Kills inside a blast set off a chain blast (chainR + enemy radius, chainDmg), up to `links` steps deep.
  mortar: {
    rate: [1.15, 1.15, 1.05, 0.9, 0.85],
    dmg: [9, 11.5, 11.5, 12.5, 14],
    direct: 6,
    r: [140, 140, 165, 165, 190],
    links: [3, 3, 4, 4, 6],
    chainR: 75,
    chainDmg: 0.6,
    chainDelay: 0.09,
    speed: 720,
    life: 1.5,
    maxBlasts: 160
  },
  // Shield regeneration (seconds). The fastest source you have applies; shields cap at 3.
  shieldRegen: { fortress2: 45, fortress3: 25 },
  geomShieldEvery: 400, // Geom Shield: geoms per shield, and only when you have none
  // Black holes (Geometry Wars 2 style): dormant until shot, then they pull everything in. Swallow too much
  // and they go critical and burst into a swarm; destroy one first for a big explosion.
  well: { overload: 14, critTime: 1.6, swarmBase: 4, swarmMax: 22, killR: 190, killRPer: 8, bonusPer: 100 },
  // Geometry Wars-style multiplier: +1 every `perStep` geoms, capped, and it decays when you stop collecting.
  mult: { perStep: 25, cap: 10, capHarvest: 20, grace: 4, graceHarvest: 8, decayStep: 1 },
  assist: { cone: 0.38, range: 520, autoRange: 640 },
  // Endless mode: one arena, no waves. The threat climbs with time, and geoms fill an XP bar that opens a draft.
  endless: {
    secondsPerWave: 18, // every this many seconds the swarm is as tough as one more campaign wave
    tierSeconds: 120, // "THREAT RISING": new palette and faster enemy bullets
    groupGap: 2, // seconds between spawn groups at the start...
    groupGapMin: 0.55, // ...shrinking to this
    groupGapPerWave: 0.05,
    xpStart: 30, // geoms for the first level-up
    xpGrowth: 1.3, // each level needs this much more...
    xpAdd: 8, // ...plus this many geoms
    supplyEvery: 5, // every 5th upgrade you take is followed by a bonus Supply Drop draft
    eliteFirst: 40, // seconds until the first elite
    eliteGap: 40, // seconds between elite waves at threat 1...
    eliteGapPerTier: 6, // ...minus this per threat level...
    eliteMinGap: 22, // ...but never less than this
    eliteMax: 4, // most elites alive at once
    resumeInv: 1, // invulnerability after closing a draft, so nothing hits you the instant play resumes
    arenaW: 2400, // Arena for both modes, bigger than the 1280x800 screen; the camera follows the ship
    arenaH: 1500,
    camLead: 0.3, // camera looks ahead along your movement by this many seconds of velocity (aiming never moves it)
    camLeadEase: 2.5, // how gently the look-ahead swings when you change direction
    camFollow: 5, // camera follow speed
    spawnMargin: 160, // Endless spawns land within this distance of the visible screen
    camOver: 90, // the camera can look this far past the arena wall, so the ship never sits on the screen edge
    radarRange: 450 // off-screen enemies closer than this get an arrow at the screen edge
  },
  difficulty: [
    { name: 'RELAXED', hp: 2, enemyHp: 0.7, enemySpeed: 0.85, bulletSpeed: 0.75, density: 0.75, inv: 1.5, score: 0.5, desc: '+2 hull, a slower, weaker swarm and longer recovery after a hit. Half score.' },
    { name: 'NORMAL', hp: 0, enemyHp: 1, enemySpeed: 1, bulletSpeed: 1, density: 1, inv: 1, score: 1, desc: 'The intended challenge.' },
    { name: 'HARD', hp: 0, enemyHp: 1.3, enemySpeed: 1.1, bulletSpeed: 1.15, density: 1.15, inv: 0.8, score: 1.5, desc: 'Tougher, faster, denser swarm. 1.5x score.' }
  ]
}

const ID = 'neon-swarm'
// The game is made for 1280×800 (the Steam Deck screen), and fills any other screen shape with no
// bars: fit.js grows the view (W×H) to the screen, so a TV or ultrawide sees more of the arena to
// the sides and a 4:3 tablet more above and below. Never less than 1280×800, never stretched.
// What decides difficulty stays at 1280×800: the boss box and where enemies spawn. Menus keep their
// 1280×800 layout, centred in the view at (OX, OY): draw them with `ui` on (see screenT).
const BW = 1280
const BH = 800
const canvas = document.getElementById('game')
const fit = fitCanvas(canvas, { w: BW, h: BH, letterbox: '#000', fill: true })
const ctx = fit.ctx
let W = fit.w
let H = fit.h
let OX = (W - BW) / 2
let OY = (H - BH) / 2
/** Drawing a menu: screenT() and blit() put 0,0 at the 1280×800 box's corner. */
let ui = false
input.attach(canvas, W, H)
// Device pixels per game unit: the world/screen transforms below set it themselves (camera + shake).
let K = canvas.width / W
fit.onResize(() => {
  W = fit.w
  H = fit.h
  OX = (W - BW) / 2
  OY = (H - BH) / 2
  K = canvas.width / W
  input.attach(canvas, W, H)
  layoutButtons()
  // The title's attract swarm plays in a one-screen arena: the whole view.
  if (!G) setArena(W, H)
})
// R is reroll on the keyboard too (F is the default for y).
input.extendKeys({ KeyR: 'y' })

const FONT = "'Chakra Petch', system-ui, sans-serif"
const LOGO = "'Bungee', 'Chakra Petch', system-ui, sans-serif"
document.fonts?.load(`700 32px 'Chakra Petch'`).catch(() => {})
document.fonts?.load(`600 32px 'Chakra Petch'`).catch(() => {})
document.fonts?.load(`400 32px 'Bungee'`).catch(() => {})

// Arena bounds. The campaign arena is one screen; Endless uses a bigger one (see setArena).
let AW = W
let AH = H
const L = 16
const T = 16
let R = AW - 16
let B = AH - 16
// Camera: top-left of the visible screen in arena coordinates.
const cam = { x: 0, y: 0, lx: 0, ly: 0 }
// Boss arena: during a boss fight the camera locks onto one screen-sized box and walls keep you in it.
const BB = { on: false, x0: L, y0: T, x1: BW - 16, y1: BH - 16, cx: BW / 2, cy: BH / 2 }
function G_bossBox(on) {
  BB.on = on
  if (!on) return
  // Always 1280×800, whatever the screen: a wider view only shows more around it.
  BB.cx = clamp(cam.x + W / 2, BW / 2, AW - BW / 2)
  BB.cy = clamp(cam.y + H / 2, BH / 2, AH - BH / 2)
  BB.x0 = BB.cx - BW / 2 + 16
  BB.x1 = BB.cx + BW / 2 - 16
  BB.y0 = BB.cy - BH / 2 + 16
  BB.y1 = BB.cy + BH / 2 - 16
}
const TAU = Math.PI * 2

// ---------- helpers ----------
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
const rint = (a, b) => Math.floor(rand(a, b + 1))
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
/** A shuffled copy of arr. */
function shuffle(arr) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
function angDiff(a, b) {
  let d = (b - a) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return d
}
function weighted(items, wfn) {
  let total = 0
  for (const it of items) total += wfn(it)
  let r = Math.random() * total
  for (const it of items) {
    r -= wfn(it)
    if (r <= 0) return it
  }
  return items[items.length - 1]
}
function compact(arr) {
  let j = 0
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i]
  arr.length = j
}
function segDist2(px, py, x0, y0, x1, y1) {
  const vx = x1 - x0
  const vy = y1 - y0
  const t = clamp(((px - x0) * vx + (py - y0) * vy) / (vx * vx + vy * vy || 1), 0, 1)
  const dx = x0 + vx * t - px
  const dy = y0 + vy * t - py
  return dx * dx + dy * dy
}
const fmt = (n) => Math.floor(n).toLocaleString('en-US')

// ---------- save data ----------
// neon-swarm-save-v1: same key and shape as before, now through save.js (saved on pause and hide too).
const saveStore = createSave(ID, 1, { best: 0, bestSector: 1, bestWave: 1, totalKills: 0, runs: 0, wins: 0, flags: {}, shipId: 'interceptor', bestEndless: 0, bestTime: 0, endless: false })
const save = saveStore.data
const writeSave = () => saveStore.save()
const unlocked = (flag) => !flag || !!save.flags[flag]
// Difficulty, aiming help and rumble sit next to the runtime's settings (volumes, reduced shake,
// text size) under neon-swarm-settings-v1. Saves from 1.3–1.11 kept them inside the save: move them once.
const settings = createSettings(ID, { diff: 1, assist: 0, rumble: true })
if (save.settings) {
  const old = save.settings
  const d = settings.data
  if (old.diff !== undefined) d.diff = clamp(old.diff, 0, TUNING.difficulty.length - 1)
  if (old.assist !== undefined) d.assist = clamp(old.assist, 0, 2)
  if (old.rumble !== undefined) d.rumble = !!old.rumble
  if (old.reduceFx) d.reducedShake = true
  if (old.music !== undefined) d.music = clamp(old.music / 10, 0, 1)
  if (old.sfx !== undefined) d.sfx = clamp(old.sfx / 10, 0, 1)
  delete save.settings
  settings.save()
  writeSave()
}
const cfg = settings.data
/** Graphics on Low: fewer sparks, a coarser grid and pre-drawn glow (see maxParts, newGrid, glowText). */
const lowGfx = () => cfg.quality === 'low'
const audio = createAudio({ settings })
initSfx(audio)
function rumble(strong, weak, ms) {
  if (!cfg.rumble) return
  for (const pad of navigator.getGamepads?.() ?? []) {
    const act = pad?.vibrationActuator
    if (!act?.playEffect) continue
    act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {})
  }
}

// ---------- glow sprites ----------
const spriteCache = {}
function sprite(key, white = false) {
  const low = lowGfx()
  const k = (white ? key + '!' : key) + (low ? '~' : '')
  return (spriteCache[k] ??= makeSprite(SHAPES[key], white, low))
}

// Camera shake offsets for the current frame.
let shx = 0
let shy = 0
function worldT() {
  ctx.setTransform(K, 0, 0, K, shx * K, shy * K)
}
function screenT() {
  ctx.setTransform(K, 0, 0, K, ui ? OX * K : 0, ui ? OY * K : 0)
}
/** Draw fn as a menu: in the 1280×800 box centred in the view. */
function inUi(fn) {
  const was = ui
  ui = true
  screenT()
  try {
    fn()
  } finally {
    ui = was
  }
}
/** The pointer where the current drawing space has it (menus are offset by OX, OY). */
const uiPointer = () => (ui ? { x: input.pointer.x - OX, y: input.pointer.y - OY } : input.pointer)
function blit(img, x, y, ang = 0, scale = 1, alpha = 1) {
  const s = (scale / SS) * K
  const c = Math.cos(ang) * s
  const n = Math.sin(ang) * s
  ctx.setTransform(c, n, -n, c, (x + shx + (ui ? OX : 0)) * K, (y + shy + (ui ? OY : 0)) * K)
  ctx.globalAlpha = alpha
  ctx.drawImage(img, -img.width / 2, -img.height / 2)
}

// ---------- world ----------
/** A beacon: a gold ring to hold, its charge drawn round the edge, and what to do under it. */
function drawBeacon(b) {
  const C = TUNING.beacon
  worldT()
  const fading = !b.inside && b.charge === 0 && b.life < 5
  const a = Math.min(1, b.t * 2) * (fading ? 0.45 + 0.55 * Math.abs(Math.sin(G.time * 8)) : 1)
  ctx.globalAlpha = a
  ctx.fillStyle = b.inside ? 'rgba(255,201,60,0.12)' : 'rgba(255,201,60,0.06)'
  ctx.beginPath()
  ctx.arc(b.x, b.y, C.r, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,201,60,0.45)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.setLineDash([10, 12])
  ctx.beginPath()
  ctx.arc(b.x, b.y, C.r * 0.7 + Math.sin(G.time * 4) * 5, 0, TAU)
  ctx.stroke()
  ctx.setLineDash([])
  if (b.charge > 0) {
    ctx.strokeStyle = '#ffc93c'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(b.x, b.y, C.r, -Math.PI / 2, -Math.PI / 2 + TAU * b.charge)
    ctx.stroke()
  }
  blit(glyphSprite('beacon', '#ffc93c', 56), b.x, b.y, G.time * 0.6, 1, a)
  worldT()
  ctx.globalAlpha = a
  const busy = b.inside || b.charge > 0
  text(busy ? `CHARGING ${Math.floor(b.charge * 100)}%` : 'BEACON', b.x, b.y + C.r + 36, 28, '#ffc93c', 'center', 700, LOGO)
  text(b.inside ? 'Stay inside · leaving drains it' : 'Fly in and hold the ring', b.x, b.y + C.r + 66, 24, '#ffe9b0', 'center', 600)
  ctx.globalAlpha = 1
}
// The grid is a point every 40 units, a brighter line every 4th; on Low every 80 with every 2nd
// brighter, so the bright lines keep their 160 spacing with a quarter of the points to move and draw.
const newGrid = () => (lowGfx() ? new Grid(L, T, R, B, 80, 2) : new Grid(L, T, R, B, 40))
let grid = newGrid()
/** Resize the arena (and the grid and spatial hash with it). */
function setArena(w, h) {
  if (w === AW && h === AH) return
  AW = w
  AH = h
  R = AW - 16
  B = AH - 16
  grid = newGrid()
  HC = Math.ceil(AW / CELL)
  HR = Math.ceil(AH / CELL)
  cells = Array.from({ length: HC * HR }, () => [])
}
function updateCamera(dt, snap = false) {
  const P = G.P
  const E = TUNING.endless
  // Look ahead where you're flying, eased so a sudden turn doesn't whip the view around.
  const kl = snap ? 1 : Math.min(1, dt * E.camLeadEase)
  const lx = P.alive ? P.vx * E.camLead : 0
  const ly = P.alive ? P.vy * E.camLead : 0
  cam.lx += (lx - cam.lx) * kl
  cam.ly += (ly - cam.ly) * kl
  const o = E.camOver
  // A view bigger than the arena (with its overscan) centres on it.
  let tx = AW - W + o < -o ? (AW - W) / 2 : clamp(P.x + cam.lx - W / 2, -o, AW - W + o)
  let ty = AH - H + o < -o ? (AH - H) / 2 : clamp(P.y + cam.ly - H / 2, -o, AH - H + o)
  if (BB.on) {
    tx = BB.cx - W / 2
    ty = BB.cy - H / 2
  }
  const k = snap ? 1 : Math.min(1, dt * E.camFollow)
  cam.x += (tx - cam.x) * k
  cam.y += (ty - cam.y) * k
}
/** Back to the title screen: drop the run and restore the one-screen arena. */
function toTitle() {
  G_bossBox(false)
  screen = 'title'
  menuLock = 0.4
  G = null
  setArena(W, H)
  cam.x = cam.y = 0
}
const SECTORS = [
  { grid: '#1f4bff', accent: '#3fd8ff', bg: '#02030d', name: 'GRID ALPHA' },
  { grid: '#9b2cff', accent: '#ff5ce1', bg: '#07020e', name: 'VIOLET DRIFT' },
  { grid: '#ff3b1f', accent: '#ffb347', bg: '#0e0302', name: 'CRIMSON CORE' }
]
const BOSS_NAMES = ['HEXACORE', 'THE SERPENT', 'THE EYE']

let screen = 'title' // title | howto | phones | playing | paused | settings | draft | gameover
let G = null
let menuLock = 0
let titleShip = Math.max(0, SHIPS.findIndex((s) => s.id === save.shipId))
let pauseFrom = 'playing' // where Resume goes back to (playing or draft)
let settingsFrom = 'title'
let flash = 0
// The draft is part of a run, How to Play part of the title and the phone screen part of Settings,
// so the outside world sees them as such.
const state = {
  get screen() {
    return screen === 'draft' ? 'playing' : screen === 'howto' ? 'title' : screen === 'phones' ? 'settings' : screen
  }
}
// Title menu (menu.js, drawn in the game's own style in drawTitle). Remembers the last mode you played.
const titleMenu = createMenu(
  [
    { id: 'campaign', label: 'CAMPAIGN' },
    { id: 'endless', label: 'ENDLESS' },
    { id: 'howto', label: 'HOW TO PLAY' },
    { id: 'settings', label: 'SETTINGS' }
  ],
  { x: 140 + 230, y: 316, width: 460, height: 56, gap: 10 }
)
titleMenu.select(save.endless ? 'endless' : 'campaign')
const titleSel = () => titleMenu.items.indexOf(titleMenu.selected)
const pauseMenu = createMenu(
  [
    { id: 'resume', label: 'Resume' },
    { id: 'restart', label: 'Restart' },
    { id: 'settings', label: 'Settings' },
    { id: 'title', label: 'Quit to title' }
  ],
  { x: 400, y: 260, width: 400, height: 56, gap: 12, accent: '#3fd8ff', idle: 'rgba(8,10,22,0.9)' }
)
// Endless: open a banked upgrade from the pause menu, as well as with Y. It helps touch and mouse
// players, who have no Y, and anyone who'd rather pause first. Only in the menu while one is banked.
const PAUSE_UPGRADE = { id: 'upgrade', label: 'Upgrade' }
function syncPauseUpgrade() {
  const items = pauseMenu.items
  const at = items.indexOf(PAUSE_UPGRADE)
  const want = !!(G?.endless && G.pending > 0 && G.P.alive && pauseFrom === 'playing')
  if (want) PAUSE_UPGRADE.label = `Upgrade${G.pending > 1 ? ` ×${G.pending}` : ''}`
  if (want && at < 0) items.splice(1, 0, PAUSE_UPGRADE)
  else if (!want && at >= 0) items.splice(at, 1)
}

// Phones as controllers (phone-pads.js): Settings → Phone controller shows a QR code; the phone that joins is
// one more pad in input.pads, so everything below reads it like a controller. It's the kit's whole
// controller (gamepad: two sticks, A B X Y, the shoulders and Start) on every screen, so nothing moves
// under the player's thumbs; only the labels change. In play the left stick moves, the right aims and
// fires, LT (or X) is the ship's power, RT the bomb, Start pauses and, in Endless, Y opens a banked
// upgrade (only Endless banks them, so only Endless labels Y). On the menus and in the draft A B X Y
// are OK, Back, Banish and Reroll. The game reads no Back button, so the phone shows none. Nothing
// opens a room until the card shows.
const PHONE_THEME = { accent: '#3fd8ff', bg: '#02030d', fg: '#eef0f5', button: '#141a2e', font: 'condensed', radius: 50 }
const PHONE_PLAY = { layout: 'gamepad', labels: { lt: 'Power', rt: 'Bomb', x: 'Power' }, hide: ['select'], theme: PHONE_THEME }
const PHONE_ENDLESS = { ...PHONE_PLAY, labels: { ...PHONE_PLAY.labels, y: 'Upgrade' } }
const PHONE_MENU = { layout: 'gamepad', labels: { a: 'OK', b: 'Back', x: 'Banish', y: 'Reroll' }, hide: ['select'], theme: PHONE_THEME }
// The draft: B skips the cards (for a reroll and score).
const PHONE_DRAFT = { ...PHONE_MENU, labels: { ...PHONE_MENU.labels, b: 'Skip' } }
const phones = connectPhones(input, { controls: PHONE_MENU, max: 1 })
let phoneLayout = PHONE_MENU
/** The play labels during play, the menu labels everywhere else; only sent when they change. */
function syncPhoneLayout() {
  const want = screen === 'draft' && !G?.draft?.route ? PHONE_DRAFT : screen !== 'playing' ? PHONE_MENU : G?.endless ? PHONE_ENDLESS : PHONE_PLAY
  if (want === phoneLayout) return
  phoneLayout = want
  phones.controls(want)
}
/** A phone is connected and is what's being played with (its pad reads as a gamepad). */
const onPhone = () => phones.count > 0 && input.mode === 'gamepad'
const overMenu = createMenu(
  [
    { id: 'again', label: 'RETRY' },
    { id: 'title', label: 'TITLE' }
  ],
  { y: 576, width: 360, height: 56, gap: 12, accent: '#3ddc84', idle: 'rgba(8,10,22,0.9)' }
)
const menuFont = (px = 28) => `700 ${Math.round(px * cfg.textScale)}px ${FONT}`
// On-screen buttons for mouse and touch players during play, in view coordinates: they keep to the
// view's edges (layoutButtons runs again when the screen changes shape).
const PAUSE_BTN = { x: 0, y: 0, w: 56, h: 56 }
const BOMB_BTN = { x: 0, y: 0, w: 150, h: 56 }
const ABILITY_BTN = { x: 0, y: 0, w: 220, h: 56 }
// Endless: opens a banked upgrade. Top centre under the XP bar, away from the thumbs and the other buttons.
const UPGRADE_BTN = { x: 0, y: 98, w: 240, h: 50 }
// Where the two touch sticks rest until a thumb lands (they then follow the thumb). Clear of the
// weapon label, the pause button and the BARRAGE / BOMB buttons.
const STICK_HOME = { move: { x: 210, y: 600 }, aim: { x: 870, y: 600 } }
function layoutButtons() {
  Object.assign(PAUSE_BTN, { x: W / 2 - 28, y: H - 76 })
  Object.assign(BOMB_BTN, { x: W - 48 - 150, y: H - 84 })
  Object.assign(ABILITY_BTN, { x: W - 48 - 220, y: H - 168 })
  UPGRADE_BTN.x = W / 2 - 120
  Object.assign(STICK_HOME.move, { x: 210, y: H - 200 })
  Object.assign(STICK_HOME.aim, { x: W - 410, y: H - 200 })
}
layoutButtons()
// Pause in the draft (a menu, so in the 1280×800 box): the end of the PICK / REROLL / BANISH row.
const DRAFT_PAUSE_BTN = { x: 1120, y: 722, w: 52, h: 48 }
const TITLE_ARROW = { left: { x: 940 - 230, y: 370, w: 80, h: 80 }, right: { x: 940 + 150, y: 370, w: 80, h: 80 } }
const inside = (p, r) => p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
/** A pointer click or tap that ended inside r this frame. */
const tapped = (r) => input.pointer.released && inside(input.pointer, r)
/** Any finger or the mouse button currently down inside r (multitouch aware: another finger may be steering). */
function ptrDown(r) {
  if (input.pointer.down && inside(input.pointer, r)) return true
  for (const p of input.pointers.values()) if (p.down && inside(p, r)) return true
  return false
}
// Every finger's presses and releases, in game coordinates. input.pointer only follows the first
// finger, so a second finger tapping a button while the first one steers needs these.
const fingerQueue = { down: [], up: [] }
const fingers = { down: [], up: [] }
function toGamePoint(e) {
  const r = canvas.getBoundingClientRect()
  return { id: e.pointerId, x: ((e.clientX - r.left) / (r.width || 1)) * W, y: ((e.clientY - r.top) / (r.height || 1)) * H, primary: e.isPrimary !== false }
}
/** Menus are laid out in the 1280×800 box: move every pointer into it (-OX, -OY) and back (+OX, +OY). */
function shiftPointers(dx, dy) {
  if (!dx && !dy) return
  input.pointer.x += dx
  input.pointer.y += dy
  for (const p of input.pointers.values()) {
    p.x += dx
    p.y += dy
  }
  for (const p of [...fingers.down, ...fingers.up]) {
    p.x += dx
    p.y += dy
  }
}
addEventListener('pointerdown', (e) => e.button !== 2 && fingerQueue.down.push(toGamePoint(e)))
addEventListener('pointerup', (e) => e.button !== 2 && fingerQueue.up.push(toGamePoint(e)))
/** Once per frame, before update(): this frame's presses and releases. */
function takeFingers() {
  fingers.down = fingerQueue.down.splice(0)
  fingers.up = fingerQueue.up.splice(0)
}
/** Any finger or the mouse button went down inside r this frame. */
const pressedIn = (r) => fingers.down.some((p) => inside(p, r))
// Fingers that went down on the current screen. A thumb that was steering when the pause menu or
// the game over screen opened must not choose whatever item it lifts off over.
const screenDowns = new Set()
let fingerScreen = ''
function trackFingers() {
  if (screen !== fingerScreen) {
    fingerScreen = screen
    screenDowns.clear()
  }
  for (const p of fingers.down) screenDowns.add(p.id)
}
/** A kit menu that answers only taps that started on its screen, from any finger (the kit's menus only hear the first). */
function menuChoice(menu, dt) {
  const first = fingers.up.find((p) => p.primary)
  if (input.pointer.released && !(first && screenDowns.has(first.id))) input.pointer.released = false
  const choice = menu.update(input, dt)
  if (choice) return choice
  const p = fingers.up.find((f) => !f.primary && screenDowns.has(f.id))
  if (!p) return null
  const i = menu.items.findIndex((it, k) => !it.disabled && !it.type && inside(p, menu.rect(k)))
  if (i < 0) return null
  const id = menu.items[i].id
  menu.select(id)
  if (id !== QUIT_TO_LIBRARY) return id
  globalThis.pushplay?.quit?.()
  return null
}
const touchy = () => input.mode === 'touch' || input.mode === 'mouse'
/** Text for touch players (what's actually on their screen), or the usual text for everyone else. */
const touchText = (touchStr, otherStr) => (input.mode === 'touch' ? touchStr : otherStr)
/** Endless: the UPGRADE button is on screen (mouse and touch, with an upgrade banked). */
const upgradeShown = () => touchy() && screen === 'playing' && !!G?.endless && G.pending > 0 && G.P.alive
/** Draw a tappable panel button; returns true when it was clicked or tapped. */
function button(r, label, color = '#ffffff', hot = false) {
  const hover = input.mode === 'mouse' && inside(uiPointer(), r)
  panel(r.x, r.y, r.w, r.h, hot || hover ? '#ffffff' : color, hot ? 'rgba(20,26,40,0.96)' : 'rgba(8,10,22,0.9)', hot ? 4 : 2)
  text(label, r.x + r.w / 2, r.y + r.h / 2 + 8, 22, '#ffffff')
  return tapped(r)
}
// Keyboard aim: arrows aim during play (WASD moves) and go back to menu navigation elsewhere.
const ARROWS_AIM = { ArrowUp: 'aimUp', ArrowDown: 'aimDown', ArrowLeft: 'aimLeft', ArrowRight: 'aimRight' }
const ARROWS_MOVE = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
let arrowsAim = false
function setArrowsAim(on) {
  if (on === arrowsAim) return
  arrowsAim = on
  input.extendKeys(on ? ARROWS_AIM : ARROWS_MOVE)
}
// Touch: a finger on the left half is the move stick, on the right half the aim stick.
const touchSticks = new Map()
/** The two touch sticks: faint at rest with MOVE / AIM + FIRE under them, solid under a thumb. */
function drawTouchSticks() {
  if (input.mode !== 'touch') return
  const R = TUNING.player.touchStickRange
  screenT()
  for (const side of ['move', 'aim']) {
    let base = STICK_HOME[side]
    let knob = base
    let held = false
    for (const [id, st] of touchSticks) {
      const p = input.pointers.get(id)
      if (st.side !== side || !p?.down) continue
      held = true
      base = st
      const dx = p.x - st.x
      const dy = p.y - st.y
      const k = Math.min(1, R / (Math.hypot(dx, dy) || 1))
      knob = { x: st.x + dx * k, y: st.y + dy * k }
      break
    }
    const color = side === 'move' ? '#3fd8ff' : '#ff5ce1'
    ctx.globalAlpha = held ? 0.7 : 0.35
    ctx.strokeStyle = color
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(base.x, base.y, R, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = color
    ctx.globalAlpha = held ? 0.5 : 0.22
    ctx.beginPath()
    ctx.arc(knob.x, knob.y, 30, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = held ? 0 : 0.6
    if (!held) text(side === 'move' ? 'MOVE' : 'AIM + FIRE', base.x, base.y + R + 30, 20, color)
  }
  ctx.globalAlpha = 1
}
function aimLabel() {
  return { gamepad: 'Right stick', keyboard: 'Arrows', mouse: 'Mouse (hold to fire)', touch: 'Drag right side' }[input.mode] ?? 'Arrows'
}
function moveLabel() {
  return { gamepad: 'Left stick', keyboard: 'WASD', mouse: 'WASD', touch: 'Drag left side' }[input.mode] ?? 'WASD'
}
const fx = { parts: [], rings: [], texts: [] }

function sector() {
  if (G?.endless) return SECTORS[G.tier % SECTORS.length]
  return SECTORS[clamp((G?.sector ?? 1) - 1, 0, 2)]
}
// Campaign wave number 1..30. In Endless it keeps climbing with time.
const gwave = () => (G.endless ? 1 + G.time / TUNING.endless.secondsPerWave : (G.sector - 1) * 10 + G.wave)
/** Enemy HP multiplier from difficulty. */
const hpMul = () => G.diff.enemyHp
const has = (id) => G.P.mods.has(id)
/** Last Stand is on: the mod, and down to the last HP. */
const lastStand = () => has('laststand') && G.P.hp === 1
/** How much bigger the swarm is than the difficulty makes it: Hunted, a hot wave and standing in a beacon. */
const densityMul = () =>
  (has('hunted') ? TUNING.mods.hunted.size : 1) *
  (G.hot ? TUNING.route.density : 1) *
  (G.beacon?.inside ? TUNING.beacon.density : 1)
/** Whether pact `id` is running. */
const pactOn = (id) => G.pact?.id === id
/** Hunted pays 50% more score. */
const huntedMul = () => (has('hunted') ? TUNING.mods.hunted.score : 1)
/** The player's top speed. */
const topSpeed = () => TUNING.player.speed * G.P.stats.speed * (syn('velocity') >= 1 ? 1.1 : 1)
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

function newRun(shipIdx, endless = false) {
  const ship = SHIPS[shipIdx]
  const diff = TUNING.difficulty[cfg.diff]
  setArena(TUNING.endless.arenaW, TUNING.endless.arenaH)
  G_bossBox(false)
  const P = {
    x: AW / 2,
    y: AH / 2,
    vx: 0,
    vy: 0,
    r: 12,
    angle: -Math.PI / 2,
    aim: -Math.PI / 2,
    hp: ship.hp + diff.hp,
    maxHp: ship.hp + diff.hp,
    bombs: ship.noBombs ? 0 : TUNING.player.startBombs,
    bombMax: ship.noBombs ? 0 : TUNING.player.bombMax,
    shield: ship.shield || 0,
    inv: 1,
    alive: true,
    weapons: [{ id: ship.weapon, lvl: 1, cd: 0 }],
    cur: 0,
    passives: ship.passive ? [{ id: ship.passive[0], lvl: ship.passive[1], cd: 0 }] : [],
    stats: { dmg: ship.dmg, rate: 1, bspeed: 1, range: 1, pierce: 0, speed: ship.speed, magnet: TUNING.player.magnet, crit: 0, swarm: 1 },
    abil: { cd: 0, t: 0, dir: 0, hits: null, kills: 0, add: 0 },
    turretBonus: 0,
    statPicks: [],
    shieldT: 0,
    mods: new Set(),
    geomCount: 0,
    killCount: 0,
    bombCharge: 0,
    trail: [],
    trailT: 0,
    hist: [], // Echo: where the ship has been, so the ghost can follow
    ghost: null,
    drones: [],
    bladeAng: 0,
    ship,
    moving: false
  }
  G = {
    P,
    shipIdx,
    diff,
    endless,
    turrets: [],
    syn: {},
    famCount: {},
    synHp: 0,
    synNote: null,
    tier: 0,
    seen: new Set(), // mid-weight enemies met this run (their first sighting shows a note)
    level: 1,
    xp: 0,
    xpNext: TUNING.endless.xpStart,
    drafts: 0,
    pending: 0, // Endless: level-ups banked until the player opens the draft
    drafted: 0,
    sector: 1,
    wave: 0,
    bullets: [],
    ebullets: [],
    enemies: [],
    geoms: [],
    holes: [],
    mines: [],
    eliteT: 0, // Endless: seconds until the next elite
    blasts: [],
    score: 0,
    mult: 1,
    multProg: 0, // geoms toward the next multiplier step
    multT: 0, // seconds since the last geom
    bank: 0,
    kills: 0,
    shake: 0,
    time: 0,
    slowT: 0,
    queue: [],
    groupT: 0,
    waveState: 'fight',
    clearT: 0,
    banner: null,
    boss: null,
    rerolls: 1,
    banishes: 1,
    banished: new Set(),
    draftQueue: [], // drafts still to show after a wave: 'normal', 'supply', 'bounty', 'hot', 'pact', 'beacon'
    hot: false, // this wave is hot (route choice): an extra elite and a bigger swarm
    hotNext: false,
    bounty: 0, // elite cores collected this wave (campaign): each is a bonus draft after it
    bountyBank: 0, // Endless: banked upgrades that open as a bounty draft
    bonus: [], // bonus drafts earned (beacon, pact): after the wave, or banked upgrades in Endless
    beacon: null, // Endless: { x, y, life, charge, inside }
    beaconT: TUNING.beacon.first,
    pact: null, // { id, t, T, hp }
    cores: [],
    sparkT: 0,
    jackpotN: 0,
    bestMult: 1,
    elitesKilled: 0,
    bossesKilled: 0,
    deadT: 0,
    newFlags: [],
    beam: null,
    vacuum: false,
    draft: null,
    win: false
  }
  fx.parts.length = fx.rings.length = fx.texts.length = 0
  cam.x = cam.y = cam.lx = cam.ly = 0
  recomputeSyn(false)
  if (endless) {
    updateCamera(0, true)
    startEndless()
  } else startWave(1)
}

function setFlag(f) {
  if (!save.flags[f]) {
    save.flags[f] = true
    G.newFlags.push(f)
    writeSave()
  }
}

// ---------- particles & effects ----------
// Graphics on Low (Settings; where a TV or a slow device starts) keeps far fewer sparks alive and
// sends out fewer per burst: on a TV the cost is pixels and blending, not script.
const MAXP = 900
const MAXP_LOW = 250
const maxParts = () => (lowGfx() ? MAXP_LOW : MAXP)
const sparks = (n) => (lowGfx() ? Math.max(1, Math.round(n * 0.4)) : n)
function burst(x, y, color, n, speed = 400, life = 0.8) {
  n = sparks(n)
  const max = maxParts()
  for (let i = 0; i < n && fx.parts.length < max; i++) {
    const a = rand(TAU)
    const s = rand(0.2, 1) * speed
    fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 1) * life, max: life, color })
  }
}
function spray(x, y, ang, spread, color, n, speed = 300, life = 0.4) {
  n = sparks(n)
  const max = maxParts()
  for (let i = 0; i < n && fx.parts.length < max; i++) {
    const a = ang + rand(-spread, spread)
    const s = rand(0.4, 1) * speed
    fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1) * life, max: life, color })
  }
}
function ring(x, y, max, color, life = 0.5, w = 4) {
  fx.rings.push({ x, y, r: 4, max, color, life, maxLife: life, w })
}
function popup(x, y, text, color = '#fff', size = 24) {
  fx.texts.push({ x, y, text, color, size, life: 1, max: 1 })
}
function shake(n) {
  if (G && !cfg.reducedShake) G.shake = Math.max(G.shake, n)
}
function flashScreen(n) {
  if (!cfg.reducedShake) flash = Math.max(flash, n)
}

function updateFx(dt) {
  for (const p of fx.parts) {
    p.life -= dt
    if (p.life <= 0) {
      p.dead = true
      continue
    }
    const f = 1 - Math.min(1, dt * 3.2)
    p.vx *= f
    p.vy *= f
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.x < L || p.x > R) p.vx = -p.vx
    if (p.y < T || p.y > B) p.vy = -p.vy
  }
  compact(fx.parts)
  for (const r of fx.rings) {
    r.life -= dt
    r.r += ((r.to ?? r.max) - r.r) * Math.min(1, dt * (r.to != null ? 12 : 8))
    if (r.life <= 0) r.dead = true
  }
  compact(fx.rings)
  for (const t of fx.texts) {
    t.life -= dt
    t.y -= 40 * dt
    if (t.life <= 0) t.dead = true
  }
  compact(fx.texts)
}

// ---------- spatial hash ----------
const CELL = 64
let HC = Math.ceil(W / CELL)
let HR = Math.ceil(H / CELL)
let cells = Array.from({ length: HC * HR }, () => [])
const bigs = []
const segOwners = []
const wells = []
function buildHash() {
  for (const c of cells) c.length = 0
  bigs.length = segOwners.length = wells.length = 0
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0) continue
    if (e.segs) segOwners.push(e)
    if (e.type === 'well') wells.push(e)
    if (e.r > 30) {
      bigs.push(e)
      continue
    }
    const cx = clamp(Math.floor(e.x / CELL), 0, HC - 1)
    const cy = clamp(Math.floor(e.y / CELL), 0, HR - 1)
    cells[cy * HC + cx].push(e)
  }
}
/** Calls fn(e) for live enemies near (x, y); stops early when fn returns true. */
function forNear(x, y, r, fn) {
  const x0 = clamp(Math.floor((x - r - 30) / CELL), 0, HC - 1)
  const x1 = clamp(Math.floor((x + r + 30) / CELL), 0, HC - 1)
  const y0 = clamp(Math.floor((y - r - 30) / CELL), 0, HR - 1)
  const y1 = clamp(Math.floor((y + r + 30) / CELL), 0, HR - 1)
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      for (const e of cells[cy * HC + cx]) if (!e.dead && fn(e)) return true
    }
  }
  for (const e of bigs) if (!e.dead && fn(e)) return true
  return false
}
function segHit(x, y, r) {
  for (const o of segOwners) {
    if (o.dead) continue
    for (const s of o.segs) {
      const dx = s.x - x
      const dy = s.y - y
      const rr = s.r + r
      if (dx * dx + dy * dy < rr * rr) return s
    }
  }
  return null
}
/** Aim assist: the closest enemy inside a narrow cone around the aim direction. */
function assistTarget(x, y, aim) {
  let best = null
  let bs = Infinity
  const range2 = TUNING.assist.range ** 2
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.invuln) continue
    const d2 = (e.x - x) ** 2 + (e.y - y) ** 2
    if (d2 > range2) continue
    const off = Math.abs(angDiff(aim, Math.atan2(e.y - y, e.x - x)))
    if (off > TUNING.assist.cone) continue
    const score = Math.sqrt(d2) * (1 + off * 3)
    if (score < bs) {
      bs = score
      best = e
    }
  }
  return best
}

function nearestEnemy(x, y, maxD) {
  let best = null
  let bd = maxD * maxD
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.invuln) continue
    const d = (e.x - x) ** 2 + (e.y - y) ** 2
    if (d < bd) {
      bd = d
      best = e
    }
  }
  return best
}

// ---------- enemies ----------
const ENEMIES = {
  wanderer: { cost: 1, from: 1, w: 3, group: [8, 14] },
  seeker: { cost: 1, from: 1, w: 3, group: [6, 11] },
  dodger: { cost: 2, from: 2, w: 2, group: [4, 7] },
  splitter: { cost: 3, from: 2, w: 1.6, group: [3, 5] },
  snake: { cost: 5, from: 3, w: 1, group: [1, 3] },
  lancer: { cost: 3, from: 4, w: 1.4, group: [2, 5] },
  tank: { cost: 5, from: 5, w: 1, group: [1, 3] },
  well: { cost: 7, from: 6, w: 0.5, group: [1, 1] },
  spawner: { cost: 8, from: 7, w: 0.5, group: [1, 1] },
  hermit: { cost: 4, from: 4, w: 1.1, group: [2, 3] },
  pylon: { cost: 6, from: 6, w: 0.7, group: [1, 1] }, // a group of pylons is a count of pairs
  carapace: { cost: 6, from: 8, w: 0.8, group: [1, 2] }
}
const BASE = {
  wanderer: { r: 16, hp: 1, score: 25, geoms: 1, speed: 100 },
  seeker: { r: 14, hp: 1.5, score: 50, geoms: 1, speed: 200 },
  dodger: { r: 15, hp: 2.5, score: 100, geoms: 2, speed: 215 },
  splitter: { r: 18, hp: 4, score: 100, geoms: 1, speed: 115 },
  mini: { r: 9, hp: 1, score: 25, geoms: 1, speed: 240 },
  snake: { r: 13, hp: 5, score: 150, geoms: 3, speed: 210 },
  lancer: { r: 15, hp: 3, score: 120, geoms: 2, speed: 150 },
  tank: { r: 22, hp: 12, score: 200, geoms: 3, speed: 70 },
  well: { r: 22, hp: 18, score: 300, geoms: 5, speed: 0 },
  spawner: { r: 24, hp: 14, score: 250, geoms: 4, speed: 40 },
  hermit: { r: 20, hp: 16, score: 200, geoms: 3, speed: 70 },
  pylon: { r: 17, hp: 10, score: 150, geoms: 2, speed: 0 },
  carapace: { r: 24, hp: 24, score: 300, geoms: 4, speed: 95 }
}

// ---------- synergies ----------
const statDef = (id) => STATS.find((s) => s.id === id)
const modDef = (id) => ALL_MODS.find((m) => m.id === id)
/** Family of any draft card. */
function cardFam(c) {
  if (c.kind === 'weapon' || c.kind === 'wlevel') return WEAPONS[c.id].fam
  if (c.kind === 'passive' || c.kind === 'plevel') return PASSIVES[c.id].fam
  if (c.kind === 'stat') return statDef(c.id).fam
  if (c.kind === 'pact') return null
  return modDef(c.id)?.fam
}
/** How many cards of each family the build holds. Maxed weapons and passives count double. */
function famCounts() {
  const P = G.P
  const c = {}
  const add = (f, n = 1) => f && (c[f] = (c[f] || 0) + n)
  for (const w of P.weapons) add(WEAPONS[w.id].fam, w.lvl >= MAX_LVL ? 2 : 1)
  for (const p of P.passives) add(PASSIVES[p.id].fam, p.lvl >= MAX_LVL ? 2 : 1)
  for (const id of P.statPicks) add(statDef(id).fam)
  for (const m of P.mods) add(modDef(m).fam)
  return c
}
const syn = (f) => G.syn[f] || 0
/** How much taking card c adds to its family count (levels only count when they max a weapon or passive). */
function famGain(c) {
  if (c.kind === 'wlevel') return G.P.weapons.find((w) => w.id === c.id).lvl + 1 >= MAX_LVL ? 1 : 0
  if (c.kind === 'plevel') return G.P.passives.find((p) => p.id === c.id).lvl + 1 >= MAX_LVL ? 1 : 0
  return 1
}
const ROMAN = ['', 'I', 'II', 'III']
function recomputeSyn(announce = true) {
  const P = G.P
  G.famCount = famCounts()
  for (const f of Object.keys(FAMILIES)) {
    const t = FAMILY_TIERS.filter((n) => (G.famCount[f] || 0) >= n).length
    const old = G.syn[f] || 0
    G.syn[f] = t
    if (t > old && announce) {
      G.synNote = { text: `SYNERGY  ${FAMILIES[f].name} ${ROMAN[t]}`, sub: FAMILIES[f].bonus[t - 1], color: FAMILIES[f].color, t: 4 }
      sfx.levelUp()
    }
  }
  // Fortress II and III each add 1 max HP, once.
  const hp = P.mods.has('glass') ? 0 : (syn('fortress') >= 2 ? 1 : 0) + (syn('fortress') >= 3 ? 1 : 0)
  if (hp > G.synHp) {
    P.maxHp += hp - G.synHp
    P.hp += hp - G.synHp
    G.synHp = hp
  }
}
// Shared multipliers that synergies and mods feed into.
const swarmMul = () => G.P.stats.swarm * (syn('swarm') >= 3 ? 2.5 : syn('swarm') >= 2 ? 1.6 : 1)
const swarmRate = () => (G.P.mods.has('uplink') ? 1.4 : 1) * (syn('swarm') >= 3 ? 1.5 : 1)
const swarmExtra = () => (syn('swarm') >= 1 ? 1 : 0)
const blastMul = () => (syn('volatile') >= 1 ? 1.4 : 1)
function abilityCdMul() {
  let m = 1
  if (syn('velocity') >= 1) m *= 0.8
  if (syn('velocity') >= 3) m *= 0.625
  return m
}

// How strong the build is compared with a fresh ship (1 = starting power). Enemies scale with it,
// so upgrades still feel good but the swarm keeps the pressure on.
function buildPower() {
  const P = G.P
  const best = P.weapons.length ? Math.max(...P.weapons.map((w) => w.lvl)) : 1
  let passive = 0
  for (const p of P.passives) passive += p.lvl
  const gear = (1 + (best - 1) * 0.3) * (1 + passive * 0.08)
  const mods = 1 + P.mods.size * 0.06
  return P.stats.dmg * P.stats.rate * (1 + P.stats.pierce * 0.15) * (1 + P.stats.crit * 2) * gear * mods * (P.mods.has('glass') ? 1.5 : 1)
}

function spawnEnemy(type, x, y, o = {}) {
  const b = BASE[type] ?? { r: 30, hp: 100, score: 0, geoms: 0, speed: 0 }
  const gw = gwave()
  const e = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: rand(TAU),
    spawnT: o.spawnT ?? TUNING.enemy.warmup,
    hitFlash: 0,
    slow: 0,
    bladeCd: 0,
    t: rand(10),
    r: b.r,
    hp: b.hp * (1 + (gw - 1) * TUNING.enemy.hpPerWave) * G.power ** TUNING.enemy.powerHp * hpMul(),
    score: b.score,
    geoms: b.geoms,
    speed: b.speed * (1 + (gw - 1) * TUNING.enemy.speedPerWave) * G.diff.enemySpeed * (has('hunted') ? TUNING.mods.hunted.speed : 1),
    fireCd: rand(1.5, 3),
    wa: rand(TAU)
  }
  e.maxHp = e.hp
  if (type === 'tank') e.shield = e.hp * 0.8
  if (type === 'hermit') Object.assign(e, { shut: 0, fireCd: rand(1, 2) })
  if (type === 'carapace') e.plates = TUNING.mid.carapace.plates
  if (type === 'well') Object.assign(e, { active: false, absorbed: 0, crit: 0 })
  if (type === 'snake') {
    e.segs = []
    for (let i = 0; i < 12; i++) e.segs.push({ x, y, r: 9 - i * 0.25 })
  }
  if (o.vx) {
    e.vx = o.vx
    e.vy = o.vy
  }
  G.enemies.push(e)
  return e
}

function planWave() {
  if (G.wave === 10) return [{ boss: true }]
  const gw = gwave()
  const TW = TUNING.wave
  let budget = Math.round(
    (TW.budget + G.wave * TW.budgetPerWave + (G.sector - 1) * TW.budgetPerSector) * G.power ** TUNING.enemy.powerBudget * G.diff.density * densityMul()
  )
  const avail = Object.entries(ENEMIES).filter(([, v]) => v.from <= gw)
  const groups = []
  let wellsN = 0
  let spawners = 0
  let pylons = 0
  while (budget > 0) {
    let [type, info] = weighted(avail, ([k, v]) => v.w * ((k === 'well' && wellsN >= 2) || (k === 'spawner' && spawners >= 2) || (k === 'pylon' && pylons >= 1) ? 0 : 1))
    if (groups.length === 0 && info.cost > 2) [type, info] = ['wanderer', ENEMIES.wanderer]
    const count = Math.max(1, Math.min(rint(info.group[0], info.group[1]) + (G.sector - 1), Math.ceil(budget / info.cost)))
    if (type === 'well') wellsN++
    if (type === 'spawner') spawners++
    if (type === 'pylon') pylons++
    groups.push({ type, count, pattern: groups.length === 0 && G.wave === 1 ? 'ring' : pick(['corners', 'ring', 'edge', 'random']) })
    budget -= count * info.cost
  }
  // Elites join waves 3, 5 and 7 of every sector, and two at once waves 8 and 9, spread through the wave.
  const eliteN = TUNING.elites[G.wave] ?? 0
  const kinds = shuffle(Object.keys(ELITES).filter((k) => ELITES[k].from <= gw))
  if (kinds.length) for (let i = 0; i < eliteN; i++) groups.splice(Math.floor((groups.length * (i + 1)) / (eliteN + 1)), 0, { elite: kinds[i % kinds.length] })
  // A hot wave (picked between waves) brings one more elite, early on.
  if (G.hot) {
    let kinds = Object.keys(ELITES).filter((k) => ELITES[k].from <= gw)
    if (!kinds.length) kinds = [Object.keys(ELITES).sort((a, b) => ELITES[a].from - ELITES[b].from)[0]]
    groups.splice(Math.min(1, groups.length), 0, { elite: pick(kinds) })
  }
  return groups
}

function spawnGroup(g) {
  if (g.boss) return spawnBoss()
  if (g.elite) return spawnElite(g.elite)
  const P = G.P
  // The first time a run meets a mid-weight enemy, a note says how to beat it.
  const note = MID_NOTES[g.type]
  if (note && !G.seen.has(g.type)) {
    G.seen.add(g.type)
    G.synNote = { ...note, t: 4 }
  }
  const edge = rint(0, 3)
  // Spawn area: the whole arena, or in Endless the visible screen plus a margin.
  const m = TUNING.endless.spawnMargin
  const [L, T, R, B] = BB.on
    ? [BB.x0, BB.y0, BB.x1, BB.y1]
    : AW > BW
    ? // The 1280×800 middle of the view, whatever the screen's shape, so a TV doesn't change the game.
      [Math.max(16, cam.x + OX - m), Math.max(16, cam.y + OY - m), Math.min(AW - 16, cam.x + OX + BW + m), Math.min(AH - 16, cam.y + OY + BH + m)]
    : [16, 16, AW - 16, AH - 16]
  for (let i = 0; i < g.count; i++) {
    let x
    let y
    if (g.pattern === 'corners') {
      const c = i % 4
      x = (c % 2 ? R - 150 : L + 150) + rand(-30, 30)
      y = (c < 2 ? T + 170 : B - 150) + rand(-30, 30)
    } else if (g.pattern === 'ring') {
      const a = (i / g.count) * TAU + G.time
      x = P.x + Math.cos(a) * 340
      y = P.y + Math.sin(a) * 340
    } else if (g.pattern === 'edge') {
      const t = (i + 0.5) / g.count
      x = edge < 2 ? L + 60 + t * (R - L - 120) : edge === 2 ? L + 50 : R - 50
      y = edge >= 2 ? T + 60 + t * (B - T - 120) : edge === 0 ? T + 50 : B - 50
    } else {
      x = rand(L + 50, R - 50)
      y = rand(T + 50, B - 50)
    }
    x = clamp(x, L + 40, R - 40)
    y = clamp(y, T + 40, B - 40)
    x = clamp(x, 56, AW - 56)
    y = clamp(y, 56, AH - 56)
    for (let tries = 0; tries < 8 && Math.hypot(x - P.x, y - P.y) < 220; tries++) {
      x = rand(L + 50, R - 50)
      y = rand(T + 50, B - 50)
    }
    if (g.type !== 'pylon') spawnEnemy(g.type, x, y)
    else if (pylonPairs() < TUNING.mid.pylon.maxPairs) spawnPylons(x, y)
  }
}
const MID_NOTES = {
  hermit: { text: 'HERMIT', sub: 'Shuts its shell when you aim at it: hit it while it looks away', color: '#ff4fd8' },
  pylon: { text: 'PYLONS', sub: 'Mind the beam. Kill both, or the other rebuilds it', color: '#4dfff3' },
  carapace: { text: 'CARAPACE', sub: 'Small hits chip it. Big hits break its plates', color: '#dfe7ff' }
}
/** How many pairs of pylons have a pylon alive. */
const pylonPairs = () => new Set(G.enemies.filter((e) => e.type === 'pylon' && !e.dead).map((e) => e.pair)).size
/** A pair of pylons round (x, y), joined by a beam. */
function spawnPylons(x, y) {
  const C = TUNING.mid.pylon
  const pair = { x, y, ang: rand(TAU), half: rand(C.dist[0], C.dist[1]) / 2, dir: Math.random() < 0.5 ? 1 : -1, members: [], rebuild: 0, tick: -1 }
  clampPair(pair)
  for (let i = 0; i < 2; i++) pair.members.push(Object.assign(spawnEnemy('pylon', ...pylonSpot(pair, i)), { pair, slot: i, fixed: true }))
  return pair
}
const pylonSpot = (p, i) => [p.x + Math.cos(p.ang + i * Math.PI) * p.half, p.y + Math.sin(p.ang + i * Math.PI) * p.half]
/** Keeps both ends of a pair inside the arena whichever way it turns. */
function clampPair(p) {
  const m = p.half + 30
  p.x = R - L > 2 * m ? clamp(p.x, L + m, R - m) : (L + R) / 2
  p.y = B - T > 2 * m ? clamp(p.y, T + m, B - m) : (T + B) / 2
}
/** Once a frame per pair: turn, drift toward the ship, and rebuild a dead pylon while its mate lives. */
function updatePylonPair(p, dt, sm) {
  const C = TUNING.mid.pylon
  const P = G.P
  p.ang += C.spin * p.dir * dt * sm
  const dx = P.x - p.x
  const dy = P.y - p.y
  const d = Math.hypot(dx, dy) || 1
  // Close in to about `hold` px, and back off if the ship comes nearer than that.
  const way = d > C.hold + 40 ? 1 : d < C.hold - 40 ? -1 : 0
  if (P.alive && way) {
    p.x += (dx / d) * C.drift * way * dt * sm
    p.y += (dy / d) * C.drift * way * dt * sm
  }
  clampPair(p)
  const gone = p.members.findIndex((m) => m.dead)
  if (gone < 0) return
  if (!p.rebuilding) {
    p.rebuilding = true
    p.rebuild = C.rebuild
  }
  p.rebuild -= dt
  if (p.rebuild > 0) return
  p.rebuilding = false
  const [x, y] = pylonSpot(p, gone)
  p.members[gone] = Object.assign(spawnEnemy('pylon', x, y, { spawnT: 0.4 }), { pair: p, slot: gone, fixed: true })
  ring(x, y, 70, '#4dfff3', 0.4, 4)
  sfx.shield()
}
/** Knock one of a Carapace's plates off. */
function shedPlate(e) {
  e.plates--
  spray(e.x, e.y, rand(TAU), 0.6, '#dfe7ff', 10, 340, 0.5)
  ring(e.x, e.y, e.r + 16, '#dfe7ff', 0.25, 4)
  sfx.deflect()
  shake(2)
}

function startWave(n) {
  G.wave = n
  // Hot: chosen between waves. Never a boss wave.
  G.hot = n !== 10 && G.hotNext
  G.hotNext = false
  G.waveState = 'fight'
  G.power = buildPower()
  G.queue = planWave()
  G.sinceSpawn = 0
  G.groupT = n === 10 ? 2.4 : 0.2
  G.vacuum = false
  const boss = n === 10
  G.banner = boss
    ? { text: 'WARNING', sub: BOSS_NAMES[G.sector - 1] + ' APPROACHES', t: 2.6, color: '#ff4040' }
    : G.hot
      ? { text: `HOT WAVE ${n}`, sub: 'AN EXTRA ELITE  ·  A BIGGER SWARM', t: 2.2, color: '#ff7a2f' }
      : { text: `WAVE ${n}`, sub: (n === 1 ? `SECTOR ${G.sector}  ·  ${sector().name}` : `SECTOR ${G.sector}`), t: 2, color: sector().accent }
  music.setIntensity(boss ? 2 : 1)
  if (boss) {
    G_bossBox(true)
    sfx.warning()
    rumble(0.5, 0.3, 500)
  }
}

// ---------- endless mode ----------
function startEndless() {
  G.wave = 1
  G.sector = 1
  G.waveState = 'endless'
  G.power = buildPower()
  G.queue = []
  G.groupT = 1
  G.sinceSpawn = 0
  G.banner = { text: 'ENDLESS', sub: 'THE SWARM NEVER STOPS', t: 2.4, color: sector().accent }
  G.eliteT = TUNING.endless.eliteFirst
  music.setIntensity(1)
}
function swarmTarget() {
  return Math.min(TUNING.wave.densityMax * densityMul(), (TUNING.wave.density + gwave() * TUNING.wave.densityPerWave) * G.diff.density * densityMul())
}
/** One spawn group, picked from every enemy type the current threat allows. */
function endlessGroup(room) {
  const gw = gwave()
  let wellsN = 0
  let spawners = 0
  for (const e of G.enemies) {
    if (e.dead) continue
    if (e.type === 'well') wellsN++
    if (e.type === 'spawner') spawners++
  }
  const avail = Object.entries(ENEMIES).filter(([, v]) => v.from <= gw)
  const pairsFull = pylonPairs() >= TUNING.mid.pylon.maxPairs
  const [type, info] = weighted(avail, ([k, v]) => v.w * ((k === 'well' && wellsN >= 2) || (k === 'spawner' && spawners >= 2) || (k === 'pylon' && pairsFull) ? 0 : 1))
  const count = clamp(rint(info.group[0], info.group[1]) + Math.floor(gw / 10), 1, Math.max(1, Math.ceil(room)))
  return { type, count, pattern: pick(['corners', 'ring', 'edge', 'random']) }
}
function updateEndless(dt) {
  const E = TUNING.endless
  // Threat tiers: a new palette, faster enemy bullets (they use G.sector) and a warning banner.
  const tier = Math.floor(G.time / E.tierSeconds)
  if (tier !== G.tier) {
    G.tier = tier
    G.sector = Math.min(3, tier + 1)
    G.banner = { text: 'THREAT RISING', sub: `THREAT LEVEL ${tier + 1}`, t: 2.2, color: sector().accent }
    sfx.warning()
    rumble(0.5, 0.3, 400)
    grid.force(G.P.x, G.P.y, 40, 900)
    music.setIntensity(tier >= 2 ? 2 : 1)
  }
  G.groupT -= dt
  G.sinceSpawn += dt
  G.straggle = false
  const alive = aliveCount()
  const target = swarmTarget()
  // A group on a timer, or sooner if the swarm has thinned out.
  if (alive < target && (G.groupT <= 0 || (alive < target * 0.4 && G.sinceSpawn > 0.5))) {
    spawnGroup(endlessGroup(target - alive))
    G.sinceSpawn = 0
    G.groupT = Math.max(E.groupGapMin, E.groupGap - gwave() * E.groupGapPerWave)
  }
  // Elites: more often, and in bigger groups, as the threat rises. New kinds join over time.
  G.eliteT -= dt
  if (G.eliteT <= 0) {
    G.eliteT = Math.max(E.eliteMinGap, E.eliteGap - G.tier * E.eliteGapPerTier)
    const kinds = Object.keys(ELITES).filter((k) => ELITES[k].fromT <= G.time)
    const alive = G.enemies.filter((e) => !e.dead && e.elite).length
    const n = Math.min(1 + Math.floor(G.tier / 2), E.eliteMax - alive)
    for (let i = 0; i < n; i++) spawnElite(pick(kinds))
  }
  // Level up from geoms. Upgrades bank up; the player opens the draft with Y (or the UPGRADE button) when it's safe.
  if (G.xp >= G.xpNext) {
    G.xp -= G.xpNext
    G.level++
    G.pending++
    G.xpNext = Math.round(G.xpNext * E.xpGrowth + E.xpAdd)
    sfx.levelUp()
    popup(G.P.x, G.P.y - 40, 'UPGRADE READY', '#d8ff3a', 28)
    ring(G.P.x, G.P.y, 140, '#d8ff3a', 0.5, 4)
  }
  if (G.pending > 0 && G.P.alive && (input.pressed('y') || (upgradeShown() && pressedIn(UPGRADE_BTN)))) {
    G.pending--
    G.drafted++
    openDraft()
  }
}
function resumeEndless() {
  screen = 'playing'
  G.P.inv = Math.max(G.P.inv, TUNING.endless.resumeInv)
  G.power = buildPower()
}

function aliveCount() {
  let n = 0
  for (const e of G.enemies) if (!e.dead) n++
  return n
}

/** Gravity Rounds: start the enemies around a hit sliding toward it. The slide totals about TUNING.mods.gravity.pull px. */
function gravityPull(e, x, y) {
  const GR = TUNING.mods.gravity
  let pulled = false
  forNear(x, y, GR.r, (o) => {
    if (o === e || o.dead || o.fixed || o.boss || o.bossPart || o.elite || o.type === 'well') return false
    const ox = x - o.x
    const oy = y - o.y
    const od = Math.hypot(ox, oy) || 1
    if (od > GR.r || od < e.r + o.r) return false
    const step = Math.min(GR.pull, od - e.r - o.r)
    // The speed that covers step as it eases out; repeated hits add up, but no faster than two pulls' worth.
    o.gvx = (o.gvx || 0) + (ox / od) * step * GR.ease
    o.gvy = (o.gvy || 0) + (oy / od) * step * GR.ease
    const v = Math.hypot(o.gvx, o.gvy)
    const cap = GR.pull * GR.ease * 2
    if (v > cap) {
      o.gvx *= cap / v
      o.gvy *= cap / v
    }
    pulled = true
    return false
  })
  if (pulled && !(G.time - (e.gravAt ?? -9) < GR.ringGap)) {
    e.gravAt = G.time
    fx.rings.push({ x, y, r: GR.r * 0.75, max: GR.r * 0.75, to: e.r, color: '#c08bff', life: 0.28, maxLife: 0.28, w: 3 })
  }
}

function updateEnemies(dt) {
  const P = G.P
  G.enemyTick = (G.enemyTick ?? 0) + 1
  const pullEase = Math.exp(-TUNING.mods.gravity.ease * dt)
  for (const e of G.enemies) {
    if (e.dead) continue
    if (e.spawnT > 0) {
      e.spawnT -= dt
      if (e.spawnT <= 0) grid.force(e.x, e.y, 2.5, 90)
      continue
    }
    // Gravity Rounds' slide, frozen or not: it eases out over about a quarter of a second.
    if (e.gvx || e.gvy) {
      e.x += e.gvx * dt
      e.y += e.gvy * dt
      e.gvx *= pullEase
      e.gvy *= pullEase
      if (Math.abs(e.gvx) + Math.abs(e.gvy) < 4) e.gvx = e.gvy = 0
    }
    if (e.hitFlash > 0) e.hitFlash -= dt
    if (e.bladeCd > 0) e.bladeCd -= dt
    // Frostbite: frozen solid, it neither moves nor fires.
    if (e.freeze > 0) {
      e.freeze -= dt
      continue
    }
    e.t += dt
    let sm = 1
    if (e.slow > 0) {
      e.slow -= dt
      sm = 0.6
    }
    const dx = P.x - e.x
    const dy = P.y - e.y
    const d = Math.hypot(dx, dy) || 1
    const tx = P.alive ? dx / d : 0
    const ty = P.alive ? dy / d : 0
    switch (e.type) {
      case 'wanderer':
        e.angle += dt * 3
        e.wa += rand(-1, 1) * dt * 3
        // The last stragglers of a wave stop drifting and charge.
        if (G.straggle) e.wa += clamp(angDiff(e.wa, Math.atan2(ty, tx)), -2 * dt, 2 * dt)
        e.vx = Math.cos(e.wa) * e.speed
        e.vy = Math.sin(e.wa) * e.speed
        break
      case 'seeker': {
        e.vx += tx * e.speed * 3 * dt
        e.vy += ty * e.speed * 3 * dt
        const s = Math.hypot(e.vx, e.vy)
        if (s > e.speed) {
          e.vx *= e.speed / s
          e.vy *= e.speed / s
        }
        e.angle = 0
        break
      }
      case 'mini': {
        const a = Math.atan2(ty, tx) + Math.sin(e.t * 5) * 0.9
        e.vx += (Math.cos(a) * e.speed - e.vx) * Math.min(1, dt * 4)
        e.vy += (Math.sin(a) * e.speed - e.vy) * Math.min(1, dt * 4)
        e.angle += dt * 6
        break
      }
      case 'dodger': {
        e.vx += (tx * e.speed - e.vx) * Math.min(1, dt * 3)
        e.vy += (ty * e.speed - e.vy) * Math.min(1, dt * 3)
        e.dodge = (e.dodge ?? 0) - dt
        if (e.dodge <= 0) {
          e.dodge = 0.12
          for (const b of G.bullets) {
            const bx = e.x - b.x
            const by = e.y - b.y
            if (bx * bx + by * by > 120 * 120) continue
            if (bx * b.vx + by * b.vy <= 0) continue
            const side = bx * b.vy - by * b.vx > 0 ? 1 : -1
            const bs = Math.hypot(b.vx, b.vy) || 1
            e.vx += (-b.vy / bs) * side * 520
            e.vy += (b.vx / bs) * side * 520
            break
          }
        }
        e.angle += dt * 2
        break
      }
      case 'splitter': {
        const a = Math.atan2(ty, tx) + Math.sin(e.t * 2) * 0.5
        e.vx = Math.cos(a) * e.speed
        e.vy = Math.sin(a) * e.speed
        e.angle += dt * 1.5
        break
      }
      case 'snake': {
        const want = Math.atan2(ty, tx) + Math.sin(e.t * 3) * 0.9
        e.angle += clamp(angDiff(e.angle, want), -3 * dt, 3 * dt)
        e.vx = Math.cos(e.angle) * e.speed
        e.vy = Math.sin(e.angle) * e.speed
        break
      }
      case 'lancer': {
        const want = d > 380 ? 1 : d < 280 ? -1 : 0
        const side = Math.sin(e.t * 0.8) > 0 ? 1 : -1
        e.vx += (tx * want * e.speed - ty * side * e.speed * 0.6 - e.vx) * Math.min(1, dt * 2)
        e.vy += (ty * want * e.speed + tx * side * e.speed * 0.6 - e.vy) * Math.min(1, dt * 2)
        e.angle = Math.atan2(ty, tx)
        e.fireCd -= dt
        if (e.fireCd <= 0 && P.alive) {
          e.fireCd = rand(2, 2.8)
          const n = G.sector >= 2 ? 3 : 1
          for (let i = 0; i < n; i++) eshoot(e.x, e.y, e.angle + (i - (n - 1) / 2) * 0.22, 270 + G.sector * 25)
        }
        break
      }
      case 'tank': {
        e.angle += clamp(angDiff(e.angle, Math.atan2(ty, tx)), -1 * dt, 1 * dt)
        e.vx = Math.cos(e.angle) * e.speed
        e.vy = Math.sin(e.angle) * e.speed
        break
      }
      case 'hermit': {
        // Drifts in, its open side toward the ship. Shut while aimed at; open, it fires a fan.
        const H = TUNING.mid.hermit
        e.vx += (tx * e.speed - e.vx) * Math.min(1, dt * 2)
        e.vy += (ty * e.speed - e.vy) * Math.min(1, dt * 2)
        e.angle = Math.atan2(ty, tx)
        const aimed = P.alive && P.firing && Math.abs(angDiff(P.aim, Math.atan2(e.y - P.y, e.x - P.x))) < H.shutArc
        const was = e.shut > 0.5
        e.shut = clamp(e.shut + (aimed ? 1 : -1) * dt * H.shutSpeed, 0, 1)
        if (was && e.shut <= 0.5) e.fireCd = Math.max(e.fireCd, H.openDelay)
        if (e.shut <= 0.5 && (e.fireCd -= dt) <= 0 && P.alive) {
          e.fireCd = H.fireGap
          for (let i = 0; i < H.fan; i++) eshoot(e.x, e.y, e.angle + (i - (H.fan - 1) / 2) * H.spread, H.bulletSpeed + G.sector * 20)
        }
        break
      }
      case 'pylon': {
        const p = e.pair
        if (p.tick !== G.enemyTick) {
          p.tick = G.enemyTick
          updatePylonPair(p, dt, sm)
        }
        ;[e.x, e.y] = pylonSpot(p, e.slot)
        e.angle += dt * 1.5
        break
      }
      case 'carapace':
        e.vx += (tx * e.speed - e.vx) * Math.min(1, dt * 2)
        e.vy += (ty * e.speed - e.vy) * Math.min(1, dt * 2)
        e.angle += dt * 0.7
        break
      case 'well':
        e.vx = e.vy = 0
        e.angle += dt * (e.active ? 1 : 0.3)
        if (e.active) grid.force(e.x, e.y, -0.5 - e.absorbed * 0.04, 150 + e.absorbed * 6)
        if (e.crit > 0) {
          // Critical: shudder, then burst.
          e.crit -= dt
          e.x += rand(-2, 2)
          e.y += rand(-2, 2)
          if (Math.random() < 0.5) spray(e.x, e.y, rand(TAU), 0.5, '#ffffff', 2, 300, 0.3)
          if (e.crit <= 0) wellOverload(e)
        }
        break
      case 'spawner':
        e.angle += dt * 0.8
        e.wa += rand(-1, 1) * dt
        e.vx = Math.cos(e.wa) * e.speed
        e.vy = Math.sin(e.wa) * e.speed
        e.fireCd -= dt
        if (e.fireCd <= 0) {
          e.fireCd = 3.2
          if (G.enemies.length < 160) {
            for (let i = 0; i < 2; i++) {
              const a = rand(TAU)
              spawnEnemy('seeker', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, { spawnT: 0.3 }).score = 10
            }
            ring(e.x, e.y, 60, '#ff8a1f', 0.4)
          }
        }
        break
      default:
        ;(ELITE_AI[e.type] ?? BOSS_AI[e.type])?.(e, dt, tx, ty, d)
    }
    if (!e.fixed) {
      e.x += e.vx * dt * sm
      e.y += e.vy * dt * sm
      if (e.x < L + e.r) {
        e.x = L + e.r
        e.vx = Math.abs(e.vx)
        e.wa = Math.PI - e.wa
      } else if (e.x > R - e.r) {
        e.x = R - e.r
        e.vx = -Math.abs(e.vx)
        e.wa = Math.PI - e.wa
      }
      if (e.y < T + e.r) {
        e.y = T + e.r
        e.vy = Math.abs(e.vy)
        e.wa = -e.wa
      } else if (e.y > B - e.r) {
        e.y = B - e.r
        e.vy = -Math.abs(e.vy)
        e.wa = -e.wa
      }
    }
    if (e.segs) followSegs(e, e.segGap ?? 0.75)
  }

  // Gentle separation so swarms don't collapse into one blob.
  buildHash()
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.boss || e.bossPart || e.type === 'well' || e.fixed) continue
    forNear(e.x, e.y, e.r, (o) => {
      if (o === e || o.boss || o.bossPart || o.type === 'well') return false
      const dx = e.x - o.x
      const dy = e.y - o.y
      const rr = (e.r + o.r) * 0.9
      const d2 = dx * dx + dy * dy
      if (d2 > rr * rr || d2 < 0.01) return false
      const d = Math.sqrt(d2)
      const push = ((rr - d) / d) * 0.25
      e.x += dx * push
      e.y += dy * push
      return false
    })
  }

  // Active black holes pull on everything.
  for (const w of wells) {
    if (!w.active || w.dead) continue
    const pull = (x, y, range, str) => {
      const dx = w.x - x
      const dy = w.y - y
      const d = Math.hypot(dx, dy) || 1
      if (d > range) return null
      return { x: (dx / d) * str * (1 - d / range), y: (dy / d) * str * (1 - d / range), d }
    }
    if (P.alive) {
      const p = pull(P.x, P.y, 380, 150)
      if (p) {
        P.x += p.x * dt
        P.y += p.y * dt
      }
    }
    for (const e of G.enemies) {
      if (e.dead || e === w || e.boss || e.bossPart || e.elite || e.type === 'well' || e.spawnT > 0) continue
      const p = pull(e.x, e.y, 300, 320)
      if (!p) continue
      e.x += p.x * dt
      e.y += p.y * dt
      if (p.d < w.r) {
        e.dead = true
        w.absorbed++
        w.hp = Math.min(w.hp + 2, w.maxHp * 2)
        w.r = Math.min(w.r + 1.2, 44)
        burst(e.x, e.y, '#ff4040', 8, 200)
        if (w.absorbed >= TUNING.well.overload && !w.crit) {
          w.crit = TUNING.well.critTime
          sfx.warning()
        }
      }
    }
    for (const g of G.geoms) {
      const p = pull(g.x, g.y, 260, 300)
      if (p) {
        g.x += p.x * dt
        g.y += p.y * dt
      }
    }
    for (const b of G.bullets) {
      const dx = w.x - b.x
      const dy = w.y - b.y
      const d2 = dx * dx + dy * dy
      if (d2 > 240 * 240) continue
      const f = (60000 / Math.max(d2, 900)) * dt * 60
      const d = Math.sqrt(d2)
      b.vx += (dx / d) * f
      b.vy += (dy / d) * f
    }
  }
}

function activateWell(w) {
  w.active = true
  ring(w.x, w.y, 160, '#ff3030', 0.5, 5)
  grid.force(w.x, w.y, -8, 260)
  sfx.deflect()
}
/** Overfed black hole: it bursts into a swarm of fast little enemies and shoves you away. */
function wellOverload(w) {
  const T = TUNING.well
  w.dead = true
  const n = Math.min(T.swarmMax, T.swarmBase + w.absorbed)
  for (let i = 0; i < n && G.enemies.length < 200; i++) {
    const a = (i / n) * TAU + rand(0.3)
    const s = rand(280, 460)
    spawnEnemy('mini', w.x + Math.cos(a) * 20, w.y + Math.sin(a) * 20, { spawnT: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s })
  }
  const P = G.P
  const dx = P.x - w.x
  const dy = P.y - w.y
  const d = Math.hypot(dx, dy) || 1
  if (d < 300) {
    P.vx += (dx / d) * 700 * (1 - d / 300)
    P.vy += (dy / d) * 700 * (1 - d / 300)
  }
  for (let i = 0; i < 3; i++) ring(w.x, w.y, 120 + i * 90, i % 2 ? '#ffffff' : '#ff3030', 0.4 + i * 0.15, 6)
  burst(w.x, w.y, '#ff3030', 60, 600)
  grid.force(w.x, w.y, 45, 500)
  shake(18)
  rumble(0.8, 0.6, 350)
  sfx.explode(true)
  popup(w.x, w.y - 40, 'OVERLOAD!', '#ff4060', 30)
}
/** Destroyed black hole: a big blast that wipes out nearby enemies. Worth more the more it swallowed. */
function wellBlast(w) {
  const T = TUNING.well
  const r = T.killR + w.absorbed * T.killRPer
  for (const o of G.enemies) {
    if (o.dead || o === w || o.spawnT > 0) continue
    if ((o.x - w.x) ** 2 + (o.y - w.y) ** 2 > (r + o.r) ** 2) continue
    if (o.boss || o.bossPart || o.elite) damage(o, 20, false)
    else kill(o, { bomb: o.type !== 'well' })
  }
  for (const b of G.ebullets) if ((b.x - w.x) ** 2 + (b.y - w.y) ** 2 < r * r) b.dead = true
  compact(G.ebullets)
  if (w.absorbed) {
    const bonus = w.absorbed * T.bonusPer * G.mult
    G.score += bonus
    popup(w.x, w.y - 50, `+${fmt(bonus)}`, '#ffe866', 32)
  }
  ring(w.x, w.y, r, '#ffffff', 0.5, 8)
  ring(w.x, w.y, r * 0.7, '#ff3030', 0.4, 5)
  grid.force(w.x, w.y, 40, r * 2)
  shake(16)
  sfx.explode(true)
}

function followSegs(e, gap) {
  let px = e.x
  let py = e.y
  let pr = e.r
  for (const s of e.segs) {
    const dx = s.x - px
    const dy = s.y - py
    const d = Math.hypot(dx, dy) || 1
    const want = (pr + s.r) * gap
    if (d > want) {
      s.x = px + (dx / d) * want
      s.y = py + (dy / d) * want
    }
    px = s.x
    py = s.y
    pr = s.r
  }
}

function eshoot(x, y, a, sp, r = 7) {
  if (G.ebullets.length >= 450) return
  sp *= G.diff.bulletSpeed
  G.ebullets.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, life: 7 })
}

// ---------- bosses ----------
function spawnBoss() {
  const s = G.sector
  if (s === 1) {
    const core = spawnEnemy('hexcore', BB.cx, BB.cy - 120, { spawnT: 1.2 })
    Object.assign(core, { r: 62, hp: 750 * hpMul(), maxHp: 750 * hpMul(), score: 5000, geoms: 50, boss: true, invuln: true, rot: 0, name: BOSS_NAMES[0], turrets: [], fireCd: 2, spawnCd: 6 })
    for (let k = 0; k < 6; k++) {
      const t = spawnEnemy('hexturret', core.x, core.y, { spawnT: 1.2 })
      Object.assign(t, { r: 22, hp: 90 * hpMul(), maxHp: 90 * hpMul(), score: 500, geoms: 5, bossPart: true, owner: core, slot: k, fixed: true, fireCd: 1.5 + k * 0.45 })
      t.x = core.x + Math.cos((k * TAU) / 6) * 100
      t.y = core.y + Math.sin((k * TAU) / 6) * 100
      core.turrets.push(t)
    }
    G.boss = core
  } else if (s === 2) {
    const head = spawnEnemy('serpent', BB.x0 + 80, BB.y0 + 80, { spawnT: 1.2 })
    Object.assign(head, { r: 30, hp: 2800 * hpMul(), maxHp: 2800 * hpMul(), score: 9000, geoms: 70, boss: true, name: BOSS_NAMES[1], angle: 0.6, fireCd: 3, spawnCd: 6, ringCd: 4, segs: [], segGap: 0.62 })
    for (let i = 0; i < 34; i++) head.segs.push({ x: head.x, y: head.y, r: 21 - i * 0.32 })
    G.boss = head
  } else {
    const eye = spawnEnemy('eye', BB.cx, BB.cy, { spawnT: 1.4 })
    Object.assign(eye, { r: 78, hp: 7000 * hpMul(), maxHp: 7000 * hpMul(), score: 25000, geoms: 100, boss: true, name: BOSS_NAMES[2], spin: 0, fireCd: 1, wellCd: 6, seekCd: 4, aimCd: 2, tx: BB.cx, ty: BB.cy, phase: 1, look: 0 })
    G.boss = eye
  }
  shake(20)
  grid.force(BB.cx, BB.cy, 25, 600)
}

// ---------- elites ----------
// Mini-bosses: tougher enemies with a health bar and their own attacks. `from` is the campaign wave
// (1-30) or the Endless time in seconds when each one starts to appear.
const ELITES = {
  gunship: { name: 'GUNSHIP', desc: 'Circles you, firing spreads and bullet rings', r: 30, hp: 55, speed: 230, color: '#ff5c8a', from: 3, fromT: 40 },
  brood: { name: 'BROODMOTHER', desc: 'Lays mines and hatches swarmers. Shoot the mines!', r: 34, hp: 75, speed: 70, color: '#c35cff', from: 6, fromT: 90 },
  lance: { name: 'LANCE', desc: 'Keeps its distance and fires a charged beam down the red line', r: 26, hp: 45, speed: 190, color: '#ff3b3b', from: 11, fromT: 150 },
  juggernaut: { name: 'JUGGERNAUT', desc: 'Telegraphs a charge, then rams across the arena', r: 36, hp: 100, speed: 90, color: '#ffa13c', from: 16, fromT: 220 }
}
for (const [k, d] of Object.entries(ELITES)) BASE['e_' + k] = { r: d.r, hp: d.hp, score: 1500, geoms: 16, speed: d.speed }
SHAPES.e_gunship = {
  r: 30,
  color: ELITES.gunship.color,
  draw(g, r) {
    poly(g, 3, r)
    g.stroke()
    g.beginPath()
    g.arc(0, 0, r * 0.4, 0, TAU)
    g.stroke()
  }
}
SHAPES.e_brood = {
  r: 34,
  color: ELITES.brood.color,
  draw(g, r) {
    poly(g, 8, r, Math.PI / 8)
    g.stroke()
    poly(g, 8, r * 0.55, 0)
    g.stroke()
  }
}
SHAPES.e_lance = {
  r: 26,
  color: ELITES.lance.color,
  draw(g, r) {
    g.beginPath()
    g.moveTo(r * 1.3, 0)
    g.lineTo(0, -r * 0.5)
    g.lineTo(-r, 0)
    g.lineTo(0, r * 0.5)
    g.closePath()
    g.stroke()
    g.beginPath()
    g.moveTo(r * 1.3, 0)
    g.lineTo(-r, 0)
    g.stroke()
  }
}
SHAPES.e_juggernaut = {
  r: 36,
  color: ELITES.juggernaut.color,
  draw(g, r) {
    const s = r * 0.7
    g.strokeRect(-s, -s, s * 2, s * 2)
    g.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4
      g.moveTo(Math.cos(a) * s * 1.2, Math.sin(a) * s * 1.2)
      g.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25)
    }
    g.moveTo(r, 0)
    g.lineTo(s, 0)
    g.stroke()
  }
}
function spawnElite(kind) {
  const P = G.P
  const def = ELITES[kind]
  const a = rand(TAU)
  const x = clamp(P.x + Math.cos(a) * 480, L + 80, R - 80)
  const y = clamp(P.y + Math.sin(a) * 380, T + 80, B - 80)
  const e = spawnEnemy('e_' + kind, x, y, { spawnT: 1.4 })
  Object.assign(e, { elite: true, name: def.name, fireCd: 1.5, novaCd: 4, mineCd: 2, hatchCd: 5, tele: 0, charge: 0, state: 'move', dir: rand() < 0.5 ? 1 : -1 })
  G.synNote = { text: `ELITE  ${def.name}`, sub: def.desc, color: def.color, t: 3.5 }
  sfx.warning()
  rumble(0.4, 0.3, 300)
  return e
}
/** Steer toward a target velocity smoothly. */
function steer(e, vx, vy, dt, k = 3) {
  e.vx += (vx - e.vx) * Math.min(1, dt * k)
  e.vy += (vy - e.vy) * Math.min(1, dt * k)
}
const ELITE_AI = {
  e_gunship(e, dt) {
    const P = G.P
    e.orb = (e.orb ?? Math.atan2(e.y - P.y, e.x - P.x)) + dt * 0.7 * e.dir
    const gx = P.x + Math.cos(e.orb) * 320 - e.x
    const gy = P.y + Math.sin(e.orb) * 320 - e.y
    const gd = Math.hypot(gx, gy) || 1
    steer(e, (gx / gd) * e.speed * Math.min(1, gd / 80), (gy / gd) * e.speed * Math.min(1, gd / 80), dt)
    const aim = Math.atan2(P.y - e.y, P.x - e.x)
    e.angle = aim
    if ((e.fireCd -= dt) <= 0) {
      e.fireCd = 1.4
      for (let i = -1; i <= 1; i++) eshoot(e.x, e.y, aim + i * 0.2, 300)
    }
    if ((e.novaCd -= dt) <= 0) {
      e.novaCd = 5
      for (let i = 0; i < 14; i++) eshoot(e.x, e.y, (i / 14) * TAU + e.t, 200)
      ring(e.x, e.y, 90, ELITES.gunship.color, 0.4, 4)
    }
  },
  e_brood(e, dt, tx, ty) {
    const P = G.P
    steer(e, tx * e.speed, ty * e.speed, dt, 1.5)
    e.angle += dt * 0.6
    if ((e.mineCd -= dt) <= 0) {
      e.mineCd = 2.4
      if (G.mines.length < 14) {
        // Lob a mine toward where you are.
        const k = rand(0.45, 0.75)
        const mx = clamp(e.x + (P.x - e.x) * k + rand(-70, 70), L + 20, R - 20)
        const my = clamp(e.y + (P.y - e.y) * k + rand(-70, 70), T + 20, B - 20)
        G.mines.push({ x: mx, y: my, arm: 1.1, life: 9, r: 13 })
        spray(e.x, e.y, Math.atan2(my - e.y, mx - e.x), 0.3, ELITES.brood.color, 6, 300, 0.4)
      }
    }
    if ((e.hatchCd -= dt) <= 0) {
      e.hatchCd = 6
      if (G.enemies.length < 160) for (let i = 0; i < 2; i++) spawnEnemy('mini', e.x + rand(-20, 20), e.y + rand(-20, 20), { spawnT: 0.3 })
    }
  },
  e_lance(e, dt, tx, ty, d) {
    const P = G.P
    if (e.charge > 0) {
      // Charging: stand still, keep the line locked, then fire down it.
      steer(e, 0, 0, dt, 6)
      e.charge -= dt
      if (e.charge <= 0) {
        for (let i = 0; i < 7; i++) eshoot(e.x, e.y, e.aimA, 700 + i * 70, 8)
        e.fireCd = 3.2
        sfx.heavy()
      }
      return
    }
    // Hold a distance of about 460, strafing.
    const want = d < 400 ? -1 : d > 540 ? 1 : 0
    steer(e, tx * e.speed * want - ty * e.speed * 0.5 * e.dir, ty * e.speed * want + tx * e.speed * 0.5 * e.dir, dt)
    e.angle = Math.atan2(ty, tx)
    if ((e.fireCd -= dt) <= 0) {
      e.charge = 0.9
      e.aimA = Math.atan2(P.y - e.y, P.x - e.x)
      e.angle = e.aimA
    }
  },
  e_juggernaut(e, dt, tx, ty) {
    if (e.state === 'charge') {
      e.charge -= dt
      e.vx = Math.cos(e.aimA) * 950
      e.vy = Math.sin(e.aimA) * 950
      spray(e.x, e.y, e.aimA + Math.PI, 0.4, ELITES.juggernaut.color, 2, 300, 0.4)
      const wall = e.x <= L + e.r + 2 || e.x >= R - e.r - 2 || e.y <= T + e.r + 2 || e.y >= B - e.r - 2
      if (e.charge <= 0 || wall) {
        // Impact: a burst of bullets and a shudder.
        e.state = 'move'
        e.fireCd = 3.2
        for (let i = 0; i < 12; i++) eshoot(e.x, e.y, (i / 12) * TAU, 230)
        ring(e.x, e.y, 140, ELITES.juggernaut.color, 0.4, 6)
        grid.force(e.x, e.y, 25, 250)
        shake(8)
        sfx.explode(true)
        e.vx = e.vy = 0
      }
      return
    }
    if (e.state === 'tele') {
      steer(e, 0, 0, dt, 8)
      e.tele -= dt
      if (e.tele <= 0) {
        e.state = 'charge'
        e.charge = 0.9
      }
      return
    }
    steer(e, tx * e.speed, ty * e.speed, dt, 2)
    e.angle = Math.atan2(ty, tx)
    if ((e.fireCd -= dt) <= 0) {
      e.state = 'tele'
      e.tele = 0.9
      e.aimA = Math.atan2(G.P.y - e.y, G.P.x - e.x)
      e.angle = e.aimA
    }
  }
}
// Mines: arm after a moment, then burst into a bullet ring when you come close or when they expire.
// Your shots defuse them.
function updateMines(dt) {
  const P = G.P
  for (const m of G.mines) {
    m.arm -= dt
    m.life -= dt
    const near = P.alive && m.arm <= 0 && (P.x - m.x) ** 2 + (P.y - m.y) ** 2 < 85 * 85
    if (near || m.life <= 0) {
      m.dead = true
      for (let i = 0; i < 10; i++) eshoot(m.x, m.y, (i / 10) * TAU + rand(0.3), 220)
      ring(m.x, m.y, 85, '#ff4060', 0.35, 4)
      sfx.explode(false)
      continue
    }
    for (const b of G.bullets) {
      if (b.dead || (b.x - m.x) ** 2 + (b.y - m.y) ** 2 > (m.r + b.r) ** 2) continue
      b.dead = true
      m.dead = true
      burst(m.x, m.y, '#ff4060', 12, 260)
      G.score += 50 * G.mult
      break
    }
  }
  compact(G.mines)
}
function drawMines() {
  worldT()
  for (const m of G.mines) {
    const armed = m.arm <= 0
    ctx.strokeStyle = '#ff4060'
    ctx.fillStyle = armed ? (Math.floor(G.time * 6) % 2 ? '#ff4060' : '#7a1020') : '#3a0810'
    ctx.lineWidth = 2
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(m.x, m.y, m.r, 0, TAU)
    ctx.fill()
    ctx.stroke()
    if (armed) {
      ctx.globalAlpha = 0.18
      ctx.beginPath()
      ctx.arc(m.x, m.y, 85, 0, TAU)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}
/** Elite telegraphs and health bars, drawn over the enemy. */
function drawEliteOverlay(e) {
  if (e.spawnT > 0) return
  worldT()
  ctx.globalAlpha = 1
  const def = ELITES[e.type.slice(2)]
  if ((e.type === 'e_lance' && e.charge > 0) || (e.type === 'e_juggernaut' && e.state === 'tele')) {
    const k = e.type === 'e_lance' ? 1 - e.charge / 0.9 : 1 - e.tele / 0.9
    ctx.strokeStyle = def.color
    ctx.globalAlpha = 0.25 + k * 0.6
    ctx.lineWidth = 2 + k * 6
    ctx.beginPath()
    ctx.moveTo(e.x, e.y)
    ctx.lineTo(e.x + Math.cos(e.aimA) * 1600, e.y + Math.sin(e.aimA) * 1600)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  const bw = 84
  const x = e.x - bw / 2
  const y = e.y - e.r - 22
  ctx.fillStyle = 'rgba(0,0,0,0.7)'
  ctx.fillRect(x, y, bw, 8)
  ctx.fillStyle = def.color
  ctx.fillRect(x, y, bw * clamp(e.hp / e.maxHp, 0, 1), 8)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.5
  ctx.strokeRect(x, y, bw, 8)
}

const BOSS_AI = {
  hexcore(e, dt) {
    const alive = e.turrets.filter((t) => !t.dead).length
    e.invuln = alive > 0
    e.rot += dt * (alive ? 0.45 : 1.2)
    e.angle = e.rot
    const tx = BB.cx + Math.sin(e.t * 0.3) * 330
    const ty = BB.cy + Math.sin(e.t * 0.47) * 170
    e.vx = (tx - e.x) * 0.6
    e.vy = (ty - e.y) * 0.6
    for (const t of e.turrets) {
      if (t.dead) continue
      const a = e.rot + (t.slot * TAU) / 6
      t.x = e.x + Math.cos(a) * 100
      t.y = e.y + Math.sin(a) * 100
    }
    if (!alive) {
      e.fireCd -= dt
      if (e.fireCd <= 0) {
        e.fireCd = 1.3
        for (let i = 0; i < 14; i++) eshoot(e.x, e.y, e.rot + (i / 14) * TAU, 210)
        ring(e.x, e.y, 120, '#ff8a1f', 0.4)
      }
    }
    e.spawnCd -= dt
    if (e.spawnCd <= 0) {
      e.spawnCd = alive ? 7 : 4.5
      const type = alive ? 'wanderer' : 'seeker'
      for (let i = 0; i < 4; i++) spawnEnemy(type, i % 2 ? BB.x1 - 80 : BB.x0 + 80, i < 2 ? BB.y0 + 80 : BB.y1 - 80, { spawnT: 0.6 })
    }
  },
  hexturret(e, dt, tx, ty) {
    e.angle = Math.atan2(ty, tx)
    e.fireCd -= dt
    if (e.fireCd <= 0) {
      const alive = e.owner.turrets.filter((t) => !t.dead).length
      e.fireCd = 1.4 + alive * 0.3
      eshoot(e.x, e.y, e.angle, 260)
      if (alive <= 3) {
        eshoot(e.x, e.y, e.angle + 0.25, 260)
        eshoot(e.x, e.y, e.angle - 0.25, 260)
      }
    }
  },
  serpent(e, dt, tx, ty) {
    const p2 = e.hp < e.maxHp * 0.5
    let want = Math.atan2(ty, tx) + Math.sin(e.t * 2) * 0.6
    // Steer away from walls.
    const m = 120
    if (e.x < BB.x0 + m || e.x > BB.x1 - m || e.y < BB.y0 + m || e.y > BB.y1 - m) want = Math.atan2(BB.cy - e.y, BB.cx - e.x)
    const turn = p2 ? 3 : 2.2
    e.angle += clamp(angDiff(e.angle, want), -turn * dt, turn * dt)
    const sp = p2 ? 290 : 215
    e.vx = Math.cos(e.angle) * sp
    e.vy = Math.sin(e.angle) * sp
    e.fireCd -= dt
    if (e.fireCd <= 0) {
      e.fireCd = p2 ? 1.6 : 2.6
      const n = p2 ? 7 : 5
      const a = Math.atan2(ty, tx)
      for (let i = 0; i < n; i++) eshoot(e.x, e.y, a + (i - (n - 1) / 2) * 0.2, 280)
    }
    e.ringCd -= dt
    if (p2 && e.ringCd <= 0) {
      e.ringCd = 3.5
      const s = pick(e.segs)
      for (let i = 0; i < 10; i++) eshoot(s.x, s.y, (i / 10) * TAU, 180)
      ring(s.x, s.y, 80, '#7dff7a', 0.4)
    }
    e.spawnCd -= dt
    if (e.spawnCd <= 0) {
      e.spawnCd = 6
      const s = e.segs[e.segs.length - 1]
      for (let i = 0; i < 3; i++) spawnEnemy('dodger', s.x, s.y, { spawnT: 0.4 })
    }
  },
  eye(e, dt, tx, ty) {
    const P = G.P
    const phase = e.hp > e.maxHp * 0.66 ? 1 : e.hp > e.maxHp * 0.33 ? 2 : 3
    if (phase !== e.phase) {
      e.phase = phase
      shake(18)
      sfx.warning()
      ring(e.x, e.y, 400, '#ff4040', 0.8, 8)
      grid.force(e.x, e.y, 30, 500)
      G.ebullets.length = 0
    }
    e.look += clamp(angDiff(e.look, Math.atan2(ty, tx)), -4 * dt, 4 * dt)
    if (Math.hypot(e.tx - e.x, e.ty - e.y) < 20) {
      e.tx = rand(BB.x0 + 220, BB.x1 - 220)
      e.ty = rand(BB.y0 + 200, BB.y1 - 200)
    }
    const a = Math.atan2(e.ty - e.y, e.tx - e.x)
    e.vx = Math.cos(a) * 45
    e.vy = Math.sin(a) * 45
    e.fireCd -= dt
    e.spin += dt * (phase === 3 ? 1.9 : 1.4)
    if (phase === 1) {
      if (e.fireCd <= 0) {
        e.fireCd = e.t % 6 < 4.2 ? 0.1 : 0.4
        if (e.t % 6 < 4.2) for (let k = 0; k < 3; k++) eshoot(e.x, e.y, e.spin + (k * TAU) / 3, 200)
      }
    } else if (phase === 2) {
      if (e.fireCd <= 0) {
        e.fireCd = 1.25
        e.alt = !e.alt
        for (let i = 0; i < 22; i++) eshoot(e.x, e.y, ((i + (e.alt ? 0.5 : 0)) / 22) * TAU, 190)
        ring(e.x, e.y, 160, '#ff4040', 0.4)
      }
      e.wellCd -= dt
      if (e.wellCd <= 0) {
        e.wellCd = 9
        if (G.enemies.filter((o) => !o.dead && o.type === 'well').length < 2) activateWell(spawnEnemy('well', rand(BB.x0 + 150, BB.x1 - 150), rand(BB.y0 + 150, BB.y1 - 150)))
      }
    } else {
      if (e.fireCd <= 0) {
        e.fireCd = 0.09
        for (let k = 0; k < 2; k++) eshoot(e.x, e.y, e.spin * 1.3 + k * Math.PI, 230)
        eshoot(e.x, e.y, -e.spin + Math.PI / 2, 170)
      }
      e.seekCd -= dt
      if (e.seekCd <= 0) {
        e.seekCd = 3.5
        for (let i = 0; i < 3; i++) spawnEnemy('seeker', rand(BB.x0 + 60, BB.x1 - 60), i % 2 ? BB.y0 + 60 : BB.y1 - 60, { spawnT: 0.5 })
      }
    }
    if (phase >= 2 && P.alive) {
      e.aimCd -= dt
      if (e.aimCd <= 0) {
        e.aimCd = phase === 3 ? 1.6 : 2.2
        const aa = Math.atan2(ty, tx)
        for (let i = -1; i <= 1; i++) eshoot(e.x + Math.cos(aa) * 40, e.y + Math.sin(aa) * 40, aa + i * 0.12, 320, 8)
      }
    }
  }
}

// ---------- combat ----------
function dmgMul() {
  const P = G.P
  return (
    P.stats.dmg *
    (P.mods.has('glass') ? 2 : 1) *
    (syn('velocity') >= 2 && P.moving ? 1.3 : 1) *
    (syn('harvest') >= 3 ? 1 + G.mult * 0.05 : 1) *
    (P.mods.has('steady') && !P.moving ? TUNING.mods.steady.dmg : 1) *
    (lastStand() ? TUNING.mods.lastStand.dmg : 1)
  )
}
const barraging = () => G.P.ship.ability === 'barrage' && G.P.abil.t > 0
function fireRate() {
  const P = G.P
  return P.stats.rate * (barraging() ? TUNING.ability.barrage.rate : 1) * (P.mods.has('overclock') ? 1 + Math.min(G.mult, 10) / 10 : 1) * (syn('velocity') >= 2 && P.moving ? 1.2 : 1) * (P.mods.has('steady') && P.moving ? TUNING.mods.steady.movingRate : 1) * (lastStand() ? TUNING.mods.lastStand.rate : 1) * (pactOn('overheat') ? TUNING.pact.overheatRate : 1)
}

function damage(e, amt, canCrit = true) {
  if (e.dead || e.spawnT > 0 || e.invuln) return 0
  let d = amt * dmgMul()
  const pr = syn('precision')
  const crit = G.P.stats.crit + (pr >= 1 ? 0.1 : 0) + (pr >= 3 ? 0.2 : 0)
  if (canCrit && crit > 0 && Math.random() < crit) {
    d *= pr >= 3 ? 6 : pr >= 2 ? 5 : 3
    spray(e.x, e.y, rand(TAU), Math.PI, '#ffe866', 5, 260, 0.3)
  }
  if (e.type === 'well' && !e.active) activateWell(e)
  if (e.type === 'carapace' && e.plates > 0) {
    if (d >= TUNING.mid.carapace.breakAt) shedPlate(e)
    else d *= TUNING.mid.carapace.chip
  }
  e.hp -= d
  e.hitFlash = 0.05
  if (G.P.mods.has('frost')) e.slow = 1
  if (e.hp <= 0) kill(e)
  return d
}

function kill(e, opt = {}) {
  if (e.dead) return
  e.dead = true
  const color = SHAPES[e.type]?.color ?? '#ff4040'
  const big = e.boss
  burst(e.x, e.y, color, big ? 260 : clamp(e.r * 1.6, 14, 42), big ? 800 : 440, big ? 1.6 : 0.8)
  if (e.segs) for (const s of e.segs) burst(s.x, s.y, color, big ? 10 : 4, 300)
  grid.force(e.x, e.y, big ? 45 : e.r > 20 ? 14 : 7, big ? 500 : 120)
  sfx.explode(big || e.r > 20)
  if (e.spawnT > 0) return
  const pts = Math.round(e.score * G.mult * G.diff.score * huntedMul())
  G.score += pts
  if (e.score >= 150) popup(e.x, e.y - e.r, fmt(pts), '#ffffff', e.boss ? 40 : 24)
  const P = G.P
  // Hunted: 50% more geoms (the half geom comes up half the time).
  const ng = has('hunted') ? Math.floor(e.geoms * TUNING.mods.hunted.geoms + Math.random()) : e.geoms
  for (let i = 0; i < ng; i++) {
    if (G.geoms.length > 350) {
      G.bank++
      continue
    }
    const a = rand(TAU)
    const s = rand(40, e.boss ? 500 : 160)
    G.geoms.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 9, a: rand(TAU) })
  }
  G.kills++
  P.killCount++
  if (P.mods.has('vampire') && P.killCount % 120 === 0 && P.hp < P.maxHp) {
    P.hp++
    popup(P.x, P.y - 30, '+1 HP', '#7dff7a')
  }
  if (e.type === 'splitter' && !opt.bomb) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + rand(1)
      spawnEnemy('mini', e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12, { spawnT: 0, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300 })
    }
  }
  if (P.mods.has('fission') && !opt.bomb) {
    // Meltdown (Fission + Chain Reaction): more shards, and each one explodes where it hits.
    const melt = P.mods.has('meltdown')
    const n = melt ? TUNING.mods.meltdown.shards : 4
    for (let i = 0; i < n; i++)
      shoot(e.x, e.y, (i / n) * TAU + rand(1), 700, melt ? 1.6 : 0.8, { life: 0.4, color: melt ? '#ffb347' : '#ffffff', r: 4, noSplit: true, splash: melt ? TUNING.mods.meltdown.splash : 0 })
  }
  // Frostbite (Cryo Rounds + Chain Reaction): a slowed enemy shatters and freezes its neighbours.
  if (P.mods.has('frostbite') && e.slow > 0 && !opt.bomb) {
    const F = TUNING.mods.frostbite
    ring(e.x, e.y, F.r, '#bff4ff', 0.35, 4)
    forNear(e.x, e.y, F.r, (o) => {
      if (o !== e && !o.boss && !o.bossPart && !o.elite && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < (F.r + o.r) ** 2) o.freeze = F.freeze
      return false
    })
  }
  const vol = syn('volatile')
  if (!opt.bomb && (P.mods.has('chain') || (vol >= 2 && Math.random() < (vol >= 3 ? 1 : 0.3)))) G.blasts.push({ x: e.x, y: e.y, r: (70 + e.r) * blastMul(), t: 0.07 })
  // Nova Mortar: a kill inside a blast sets off the next link of the chain.
  if (G.chain > 0 && G.blasts.length < TUNING.mortar.maxBlasts) {
    const M = TUNING.mortar
    G.blasts.push({ x: e.x, y: e.y, r: (M.chainR + e.r) * blastMul(), t: M.chainDelay, dmg: G.chainDmg * M.chainDmg, chain: G.chain - 1, color: '#ff7a2f' })
  }
  // Interceptor rule: kills during a Barrage extend it.
  if (P.ship.ability === 'barrage' && P.abil.t > 0 && P.abil.add < TUNING.ability.barrage.maxAdd) {
    const C = TUNING.ability.barrage
    P.abil.t += C.killAdd
    P.abil.add += C.killAdd
  }
  if (e.type === 'well') wellBlast(e)
  if (e.elite) {
    G.elitesKilled++
    // Its core drifts to you: collect it for a bonus rare-or-better draft.
    G.cores.push({ x: e.x, y: e.y, t: 0, a: 0, color: ELITES[e.type.slice(2)].color })
    popup(e.x, e.y - e.r - 10, `${e.name} DOWN`, ELITES[e.type.slice(2)].color, 28)
    shake(14)
    rumble(0.7, 0.5, 300)
    for (let i = 0; i < 3; i++) ring(e.x, e.y, 80 + i * 70, i % 2 ? '#ffffff' : ELITES[e.type.slice(2)].color, 0.4 + i * 0.15, 5)
  }
  if (e.boss) bossDown(e)
}

function bossDown(e) {
  G.bossesKilled++
  rumble(1, 1, 900)
  G.slowT = 1.4
  shake(40)
  flashScreen(0.8)
  sfx.explode(true)
  setTimeout(() => sfx.explode(true), 250)
  for (let i = 0; i < 5; i++) ring(e.x, e.y, 200 + i * 160, i % 2 ? '#ffffff' : (SHAPES[e.type]?.color ?? '#ff4040'), 0.6 + i * 0.2, 6)
  setFlag(['boss1', 'boss2', 'win'][G.sector - 1])
  for (const o of G.enemies) if (!o.dead) kill(o, { bomb: true })
  G.ebullets.length = 0
  G.boss = null
  G_bossBox(false)
}

function shoot(x, y, a, speed, dmg, o = {}) {
  if (G.bullets.length > 700) return null
  const P = G.P
  const sp = speed * P.stats.bspeed
  // Tail Gun and Echo shots are copies of a gun shot at a fraction of its damage (a mortar shell's too).
  const copy = (G.tailShot ? TUNING.mods.tailDmg : 1) * (G.echoShot ? TUNING.mods.echo.dmg : 1)
  if (copy !== 1 && o.shell) o = { ...o, shell: { ...o.shell, dmg: o.shell.dmg * copy } }
  const b = {
    x,
    y,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    dmg: dmg * (G.gunShot ? (P.ship.gunDmg ?? 1) : 1) * copy,
    r: o.r || 5,
    life: (o.life || 0.9) * P.stats.range,
    pierce: (o.pierce || 0) + P.stats.pierce + (syn('kinetic') >= 1 ? 1 : 0) + (G.gunShot && barraging() ? TUNING.ability.barrage.pierce : 0) + (G.gunShot && P.mods.has('steady') && !P.moving ? 99 : 0),
    bounces: (o.bounces || 0) + (syn('kinetic') >= 2 ? 1 : 0),
    kin3: syn('kinetic') >= 3,
    color: o.color || '#ffe866',
    shell: o.shell || null,
    splash: (o.splash || 0) * blastMul(),
    hits: o.hits || null,
    split: P.mods.has('splitshot') && !o.noSplit,
    w: o.w || 1,
    target: null,
    retarget: 0
  }
  G.bullets.push(b)
  return b
}

/** Nova Mortar shell bursts: everything in the blast takes damage, and kills chain into more blasts. */
function shellBurst(b, direct = null) {
  if (b.dead) return
  b.dead = true
  const S = b.shell
  const r = S.r * blastMul()
  boom(b.x, b.y, r, S.dmg, S.links, '#ff7a2f', direct)
  burst(b.x, b.y, '#ff7a2f', 40, 520, 0.7)
  burst(b.x, b.y, '#ffffff', 16, 360, 0.5)
  ring(b.x, b.y, r * 0.6, '#ffe866', 0.3, 4)
  grid.force(b.x, b.y, 28, r * 1.6)
  shake(9)
  rumble(0.5, 0.4, 160)
  sfx.explode(true)
}
/** One explosion: damages everything in range; with links > 0, its kills set off the next ring of blasts. */
function boom(x, y, r, dmg, links, color, direct = null) {
  ring(x, y, r, color, 0.35, 5)
  const prev = G.chain
  const prevDmg = G.chainDmg
  G.chain = links
  G.chainDmg = dmg
  if (direct) damage(direct, TUNING.mortar.direct, true)
  forNear(x, y, r, (e) => {
    if (e.spawnT <= 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) damage(e, dmg, false)
    return false
  })
  G.chain = prev
  G.chainDmg = prevDmg
}

// Primary weapons. Each fires once and returns its cooldown in seconds.
const WFIRE = {
  blaster(w, a, x, y) {
    const l = w.lvl - 1
    const n = [2, 2, 3, 3, 4][l]
    const dm = [1.15, 1.45, 1.45, 1.45, 1.6][l]
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 10
      shoot(x - Math.sin(a) * off, y + Math.cos(a) * off, a + (i - (n - 1) / 2) * 0.03, 980, dm, { color: barraging() ? '#bff4ff' : '#ffe866' })
    }
    sfx.shoot()
    return [0.09, 0.09, 0.09, 0.075, 0.075][l]
  },
  mortar(w, a, x, y) {
    const l = w.lvl - 1
    const M = TUNING.mortar
    shoot(x, y, a, M.speed, 0, { shell: { r: M.r[l], dmg: M.dmg[l], links: M.links[l] }, life: M.life, r: 11, color: '#ff7a2f', w: 2.4, noSplit: true })
    sfx.heavy()
    sfx.missile()
    shake(3)
    return M.rate[l]
  }
}

function bomb() {
  const P = G.P
  if (P.bombs <= 0 || !P.alive || pactOn('blackout')) {
    sfx.deny()
    return
  }
  P.bombs--
  sfx.bomb()
  rumble(0.9, 0.6, 400)
  shake(28)
  flashScreen(0.5)
  grid.force(P.x, P.y, 50, 900)
  ring(P.x, P.y, 1400, '#ffffff', 0.9, 10)
  ring(P.x, P.y, 900, sector().accent, 0.7, 6)
  for (const e of G.enemies) {
    if (e.dead) continue
    if (e.boss || e.bossPart) {
      if (!e.invuln && e.spawnT <= 0) damage(e, (e.maxHp * 0.05 + 20) / dmgMul(), false)
    } else if (e.elite) {
      if (e.spawnT <= 0) damage(e, (e.maxHp * 0.35) / dmgMul(), false)
    } else kill(e, { bomb: true })
  }
  for (const m of G.mines) burst(m.x, m.y, '#ff4060', 6, 200)
  G.mines.length = 0
  for (const b of G.ebullets) burst(b.x, b.y, '#ff3d6e', 1, 200)
  G.ebullets.length = 0
  if (P.mods.has('singularity')) {
    const hz = P.mods.has('horizon')
    G.holes.push({ x: P.x, y: P.y, life: hz ? TUNING.mods.horizon.life : 5, range: hz ? TUNING.mods.horizon.range : 320, eaten: 0 })
  }
}

// ---------- score multiplier ----------
const multCap = () => (syn('harvest') >= 3 ? TUNING.mult.capHarvest : TUNING.mult.cap) + (has('stakes') ? TUNING.mods.stakes.cap : 0)
function gainMult(n) {
  G.multT = 0
  if (pactOn('drought')) return
  if (G.mult >= multCap()) return
  G.multProg += n
  while (G.multProg >= TUNING.mult.perStep && G.mult < multCap()) {
    G.multProg -= TUNING.mult.perStep
    G.mult++
    G.bestMult = Math.max(G.bestMult, G.mult)
    popup(G.P.x, G.P.y - 40, `×${G.mult}`, '#d8ff3a', 28)
  }
  if (G.mult >= multCap()) G.multProg = 0
}
/** The multiplier slips one step per second once you stop collecting geoms. */
function decayMult(dt) {
  const grace = syn('harvest') >= 2 ? TUNING.mult.graceHarvest : TUNING.mult.grace
  G.multT += dt
  if (G.multT > grace && G.mult > 1) {
    G.mult--
    G.multProg = 0
    G.multT = grace - TUNING.mult.decayStep
  }
}

function hurtPlayer() {
  const P = G.P
  if (P.inv > 0 || !P.alive) return
  if (P.shield > 0) {
    P.shield--
    if (syn('fortress') >= 1) for (let i = 0; i < 24; i++) shoot(P.x, P.y, (i / 24) * TAU, 760, 2.5, { life: 0.8, color: '#8fb3ff', noSplit: true })
    P.inv = TUNING.player.shieldInv * G.diff.inv
    sfx.shield()
    rumble(0.3, 0.6, 180)
    ring(P.x, P.y, 160, '#5ee0ff', 0.5, 6)
    blast(P.x, P.y, 150, false)
    return
  }
  P.hp--
  G.mult = Math.max(1, Math.floor(G.mult * (syn('harvest') >= 2 ? 0.8 : TUNING.multKeepOnHit)))
  if (P.mods.has('stakes')) {
    G.mult = 1
    G.multProg = 0
  }
  if (lastStand() && P.hp > 0) popup(P.x, P.y - 44, 'LAST STAND', '#ff4040', 30)
  P.inv = TUNING.player.hitInv * G.diff.inv
  shake(22)
  rumble(0.8, 0.5, 280)
  sfx.playerHit()
  flashScreen(0.25)
  grid.force(P.x, P.y, 30, 400)
  burst(P.x, P.y, '#ffffff', 40, 500)
  ring(P.x, P.y, 220, '#ff4040', 0.5, 6)
  blast(P.x, P.y, 180)
  if (P.mods.has('nova')) for (let i = 0; i < 32; i++) shoot(P.x, P.y, (i / 32) * TAU, 800, 2, { life: 0.9, color: '#ffffff', noSplit: true })
  if (P.hp <= 0) {
    P.alive = false
    G.deadT = 2.6
    G.slowT = 1.5
    sfx.explode(true)
    rumble(1, 1, 700)
    burst(P.x, P.y, P.ship.glow, 200, 700, 1.6)
    burst(P.x, P.y, '#ffffff', 100, 500, 1.2)
    ring(P.x, P.y, 600, P.ship.glow, 1.2, 8)
    grid.force(P.x, P.y, 60, 700)
  }
}

/** Shockwave around the player after a hit: clears bullets and knocks back the swarm. */
function blast(x, y, r, canKill = true) {
  for (const e of G.enemies) {
    if (e.dead || e.boss || e.bossPart || e.elite) continue
    const dx = e.x - x
    const dy = e.y - y
    const d = Math.hypot(dx, dy) || 1
    if (d > r) continue
    if (canKill && e.hp <= 3 * dmgMul() && e.spawnT <= 0) kill(e, { bomb: true })
    else {
      e.x += (dx / d) * (r - d)
      e.y += (dy / d) * (r - d)
    }
  }
  for (const b of G.ebullets) if (Math.hypot(b.x - x, b.y - y) < r * 1.3) b.dead = true
  compact(G.ebullets)
}

// ---------- ship abilities (LT) ----------
function updateAbility(dt, aiming) {
  const P = G.P
  const A = P.abil
  const id = P.ship.ability
  const C = TUNING.ability[id]
  const press = input.pressed('lt') || input.pressed('x') || pressedIn(ABILITY_BTN)
  if (A.cd > 0) A.cd -= dt
  if (A.t > 0) A.t -= dt
  const ready = A.cd <= 0 && A.t <= 0
  if (id === 'detonate') {
    // Bombard: blow every shell in flight where it is.
    if (press && ready) {
      const shells = G.bullets.filter((b) => b.shell && !b.dead)
      if (shells.length) {
        A.cd = C.cd
        for (const b of shells) shellBurst(b)
        compact(G.bullets)
      } else sfx.deny()
    } else if (press) sfx.deny()
  } else if (press && ready) {
    A.cd = C.cd * abilityCdMul()
    if (id === 'barrage') {
      A.t = C.t
      A.add = 0
      sfx.shield()
      ring(P.x, P.y, 120, P.ship.glow, 0.4, 4)
    } else if (id === 'turret') {
      const max = C.max + swarmExtra() + P.turretBonus
      while (G.turrets.length >= max) G.turrets.shift()
      G.turrets.push({ x: P.x, y: P.y, life: C.life + P.turretBonus * 5, cd: 0, a: P.aim })
      sfx.buy()
      ring(P.x, P.y, 90, P.ship.glow, 0.4, 4)
    }
  } else if (press && !ready) sfx.deny()
}
function updateTurrets(dt) {
  const C = TUNING.ability.turret
  for (const t of G.turrets) {
    t.life -= dt
    if (t.life <= 0) {
      t.dead = true
      burst(t.x, t.y, '#9dff5c', 20, 300)
      continue
    }
    t.cd -= dt
    const e = nearestEnemy(t.x, t.y, C.range)
    if (!e) continue
    t.a = Math.atan2(e.y - t.y, e.x - t.x)
    if (t.cd <= 0) {
      t.cd = C.rate / fireRate() / swarmRate()
      shoot(t.x + Math.cos(t.a) * 14, t.y + Math.sin(t.a) * 14, t.a, 950, C.dmg * swarmMul(), { color: '#9dff5c', r: 5, life: 0.6 })
    }
  }
  compact(G.turrets)
}

// ---------- per-frame play update ----------
/**
 * Move and aim from whatever the player is using: sticks and d-pad/WASD, arrows to aim on a
 * keyboard, the mouse to aim (hold the button to fire), or two touch sticks (left half moves,
 * right half aims and fires). The on-screen buttons are never read as sticks.
 */
function readControls() {
  const P = G.P
  let mx = input.x
  let my = input.y
  let ax = input.aimX
  let ay = input.aimY
  if (input.held('aimLeft')) ax -= 1
  if (input.held('aimRight')) ax += 1
  if (input.held('aimUp')) ay -= 1
  if (input.held('aimDown')) ay += 1
  const onButton = (p) => inside(p, PAUSE_BTN) || inside(p, BOMB_BTN) || inside(p, ABILITY_BTN) || (upgradeShown() && inside(p, UPGRADE_BTN))
  if (input.mode === 'mouse' && input.pointer.active && input.pointer.down && !onButton(input.pointer)) {
    ax = input.pointer.x - (P.x - cam.x)
    ay = input.pointer.y - (P.y - cam.y)
  }
  if (input.mode === 'touch') {
    for (const id of touchSticks.keys()) if (!input.pointers.get(id)?.down) touchSticks.delete(id)
    for (const p of input.pointers.values()) {
      if (!p.down || p.type === 'mouse') continue
      let st = touchSticks.get(p.id)
      if (!st) {
        if (onButton(p)) continue
        touchSticks.set(p.id, (st = { x: p.x, y: p.y, side: p.x < W / 2 ? 'move' : 'aim' }))
      }
      const dx = (p.x - st.x) / TUNING.player.touchStickRange
      const dy = (p.y - st.y) / TUNING.player.touchStickRange
      if (st.side === 'move') {
        mx = dx
        my = dy
      } else {
        ax = dx
        ay = dy
      }
    }
  }
  const ml = Math.hypot(mx, my)
  if (ml > 1) (mx /= ml), (my /= ml)
  const al = Math.hypot(ax, ay)
  const aiming = al > (input.mode === 'mouse' ? 4 : 0.35)
  return { mx, my, aiming, aim: aiming ? Math.atan2(ay, ax) : P.aim }
}

function updatePlayer(dt) {
  const P = G.P
  if (!P.alive) return
  const spd = topSpeed()
  const k = Math.min(1, dt * TUNING.player.accel)
  const ctl = readControls()
  P.vx += (ctl.mx * spd - P.vx) * k
  P.vy += (ctl.my * spd - P.vy) * k
  P.x = clamp(P.x + P.vx * dt, (BB.on ? BB.x0 : L) + P.r, (BB.on ? BB.x1 : R) - P.r)
  P.y = clamp(P.y + P.vy * dt, (BB.on ? BB.y0 : T) + P.r, (BB.on ? BB.y1 : B) - P.r)
  P.moving = Math.hypot(P.vx, P.vy) > 60
  // Echo: the ghost flies where the ship was a moment ago.
  if (P.mods.has('echo')) {
    const delay = TUNING.mods.echo.delay
    P.hist.push({ x: P.x, y: P.y, t: G.time })
    while (P.hist.length > 2 && P.hist[1].t <= G.time - delay) P.hist.shift()
    P.ghost = P.hist[0]
  }
  let aiming = ctl.aiming
  if (aiming) {
    P.aim = ctl.aim
    if (cfg.assist >= 1) {
      const t = assistTarget(P.x, P.y, P.aim)
      if (t) P.aim = Math.atan2(t.y - P.y, t.x - P.x)
    }
  } else if (cfg.assist === 2) {
    // Auto-fire: aim at the nearest enemy while the right stick is idle.
    const t = nearestEnemy(P.x, P.y, TUNING.assist.autoRange)
    if (t) {
      P.aim = Math.atan2(t.y - P.y, t.x - P.x)
      aiming = true
    }
  }
  P.firing = aiming && P.weapons.length > 0
  const face = aiming ? P.aim : P.moving ? Math.atan2(P.vy, P.vx) : P.angle
  P.angle += angDiff(P.angle, face) * Math.min(1, dt * 20)
  if (P.inv > 0) P.inv -= dt
  if (P.moving && fx.parts.length < maxParts()) {
    const ba = Math.atan2(P.vy, P.vx) + Math.PI
    spray(P.x + Math.cos(ba) * 10, P.y + Math.sin(ba) * 10, ba, 0.35, Math.random() < 0.5 ? '#ffb347' : P.ship.glow, 1, 240, 0.35)
  }

  // Weapons.
  for (const w of P.weapons) w.cd = Math.max(w.cd - dt, -0.05)
  if (aiming && P.weapons.length) {
    const mx = P.x + Math.cos(P.aim) * 16
    const my = P.y + Math.sin(P.aim) * 16
    for (const w of P.weapons) {
      G.gunShot = true
      for (let guard = 0; w.cd <= 0 && guard < 3; guard++) {
        w.cd += WFIRE[w.id](w, P.aim, mx, my) / fireRate()
        // Tail Gun fires the same shot backwards; Echo's ghost fires it from where it is.
        if (P.mods.has('tailgun')) {
          G.tailShot = true
          WFIRE[w.id](w, P.aim + Math.PI, P.x - Math.cos(P.aim) * 16, P.y - Math.sin(P.aim) * 16)
          G.tailShot = false
        }
        if (P.ghost) {
          G.echoShot = true
          WFIRE[w.id](w, P.aim, P.ghost.x, P.ghost.y)
          G.echoShot = false
        }
      }
      G.gunShot = false
    }
  } else for (const w of P.weapons) w.cd = Math.max(w.cd, 0)
  // Bomb on the triggers. Space (keyboard 'a') bombs too, but gamepad A doesn't, so a thumb slipping off the aim stick can't waste one.
  if (input.pressed('rt') || (input.pressed('a') && !input.usingGamepad) || pressedIn(BOMB_BTN)) bomb()
  updateAbility(dt, aiming)

  // Passives.
  for (const p of P.passives) {
    const l = p.lvl - 1
    if (p.id === 'orbit') {
      const n = [2, 3, 4, 5, 6][l] + swarmExtra()
      const rad = [70, 74, 78, 82, 88][l]
      const dm = [2, 2.4, 2.8, 3.2, 3.8][l] * swarmMul()
      P.bladeAng += dt * 4
      p.pos = []
      for (let i = 0; i < n; i++) {
        const a = P.bladeAng + (i / n) * TAU
        const bx = P.x + Math.cos(a) * rad
        const by = P.y + Math.sin(a) * rad
        p.pos.push({ x: bx, y: by, a })
        forNear(bx, by, 14, (e) => {
          if (e.spawnT > 0 || e.bladeCd > 0) return false
          if ((e.x - bx) ** 2 + (e.y - by) ** 2 > (e.r + 14) ** 2) return false
          e.bladeCd = 0.18 / swarmRate() / fireRate()
          damage(e, dm)
          spray(bx, by, a + Math.PI / 2, 0.6, '#c38bff', 3, 250, 0.25)
          return false
        })
        for (const b of G.ebullets) if ((b.x - bx) ** 2 + (b.y - by) ** 2 < 20 * 20) b.dead = true
      }
    } else if (p.id === 'drones') {
      const n = [1, 2, 2, 3, 3][l] + swarmExtra()
      const dm = [1.4, 1.4, 1.8, 1.8, 2.2][l] * swarmMul()
      const cd = [0.3, 0.3, 0.3, 0.28, 0.22][l] / swarmRate()
      while (P.drones.length < n) P.drones.push({ x: P.x, y: P.y, cd: rand(0.3), a: 0 })
      P.drones.forEach((dr, i) => {
        const off = P.angle + Math.PI + (i - (n - 1) / 2) * (n > 3 ? 0.7 : 1.1)
        const tx = P.x + Math.cos(off) * 46
        const ty = P.y + Math.sin(off) * 46
        dr.x += (tx - dr.x) * Math.min(1, dt * 8)
        dr.y += (ty - dr.y) * Math.min(1, dt * 8)
        dr.cd -= dt
        const target = nearestEnemy(dr.x, dr.y, 520)
        if (target) {
          dr.a = Math.atan2(target.y - dr.y, target.x - dr.x)
          if (dr.cd <= 0) {
            dr.cd = cd / fireRate()
            shoot(dr.x, dr.y, dr.a, 900, dm, { color: '#66ffd1', r: 4, life: 0.7 })
          }
        } else dr.a += dt
      })
    }
  }

  // Afterimage trail.
  if (P.mods.has('afterimage') || syn('velocity') >= 3) {
    P.trailT -= dt
    if (P.trailT <= 0 && P.moving) {
      P.trailT = 0.04
      P.trail.push({ x: P.x, y: P.y, life: 0.6 })
    }
    for (const t of P.trail) {
      t.life -= dt
      if (t.life <= 0) t.dead = true
      else
        forNear(t.x, t.y, 14, (e) => {
          if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 < (e.r + 12) ** 2) damage(e, 9 * dt, false)
          return false
        })
    }
    compact(P.trail)
  }
  // Shield regeneration from the Fortress synergy.
  const every = syn('fortress') >= 3 ? TUNING.shieldRegen.fortress3 : syn('fortress') >= 2 ? TUNING.shieldRegen.fortress2 : Infinity
  if (every < Infinity && P.shield < 3) {
    P.shieldT += dt
    if (P.shieldT >= every) {
      P.shieldT = 0
      P.shield++
      sfx.shield()
      popup(P.x, P.y - 30, '+SHIELD', '#5ee0ff')
    }
  }
  updateTurrets(dt)
  if (P.mods.has('recharge') && P.bombs < P.bombMax) {
    P.bombCharge += dt
    if (P.bombCharge >= 40) {
      P.bombCharge = 0
      P.bombs++
      popup(P.x, P.y - 30, '+1 BOMB', '#ffffff')
    }
  }
}

function updateBullets(dt) {
  for (const b of G.bullets) {
    if (b.dead) continue
    b.life -= dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.life <= 0) {
      if (b.shell) shellBurst(b)
      b.dead = true
      continue
    }
    let wall = false
    if (b.x < L) (b.x = L), (b.vx = -b.vx), (wall = true)
    else if (b.x > R) (b.x = R), (b.vx = -b.vx), (wall = true)
    if (b.y < T) (b.y = T), (b.vy = -b.vy), (wall = true)
    else if (b.y > B) (b.y = B), (b.vy = -b.vy), (wall = true)
    if (wall) {
      if (b.bounces > 0) {
        b.bounces--
        if (b.kin3) b.dmg *= 1.35
        burst(b.x, b.y, b.color, 2, 150, 0.3)
      } else if (b.shell) {
        shellBurst(b)
        continue
      } else {
        b.dead = true
        burst(b.x, b.y, b.color, 3, 180, 0.3)
        grid.force(b.x, b.y, 1.2, 40)
        continue
      }
    }
    if (segOwners.length && segHit(b.x, b.y, b.r)) {
      if (b.shell) {
        shellBurst(b)
        continue
      }
      b.dead = true
      burst(b.x, b.y, '#ffffff', 3, 200, 0.25)
      sfx.deflect()
      continue
    }
    forNear(b.x, b.y, b.r, (e) => {
      if (e.spawnT > 0) return false
      const dx = e.x - b.x
      const dy = e.y - b.y
      const rr = e.r + b.r
      if (dx * dx + dy * dy > rr * rr) return false
      if (b.hits && b.hits.includes(e)) return false
      if (b.shell) {
        // Shells burst on contact, even on shielded or invulnerable targets: the blast reaches what's around them.
        shellBurst(b, e.invuln ? null : e)
        return true
      }
      if (e.invuln) {
        b.dead = true
        burst(b.x, b.y, '#ffffff', 3, 200, 0.25)
        sfx.deflect()
        return true
      }
      if (e.type === 'hermit' && e.shut > 0.5) {
        // The shut shell: every bullet glances off.
        b.dead = true
        spray(b.x, b.y, Math.atan2(b.y - e.y, b.x - e.x), 0.6, '#ff4fd8', 4, 260, 0.3)
        sfx.deflect()
        return true
      }
      if (e.type === 'tank' && e.shield > 0 && Math.abs(angDiff(e.angle, Math.atan2(b.y - e.y, b.x - e.x))) < 0.85) {
        // The frontal shield soaks hits until it shatters.
        e.shield -= b.dmg * dmgMul()
        b.dead = true
        spray(b.x, b.y, Math.atan2(b.y - e.y, b.x - e.x), 0.6, '#7aa7ff', 4, 260, 0.3)
        sfx.deflect()
        if (e.shield <= 0) {
          burst(e.x + Math.cos(e.angle) * (e.r + 8), e.y + Math.sin(e.angle) * (e.r + 8), '#bcd4ff', 24, 360)
          sfx.explode(false)
        }
        return true
      }
      damage(e, b.dmg)
      sfx.hit()
      // Gravity Rounds: a hit tugs the enemies around it toward the target, bunching the swarm up.
      // The tug is a slide that eases out (updateEnemies moves them), and a ring closes in on the hit to show it.
      if (G.P.mods.has('gravity')) gravityPull(e, b.x, b.y)
      if (b.splash) {
        ring(b.x, b.y, b.splash, b.color, 0.25, 3)
        forNear(b.x, b.y, b.splash, (o) => {
          if (o !== e && o.spawnT <= 0 && (o.x - b.x) ** 2 + (o.y - b.y) ** 2 < (b.splash + o.r) ** 2) damage(o, b.dmg * 0.5, false)
          return false
        })
      }
      spray(b.x, b.y, Math.atan2(-b.vy, -b.vx), 0.7, b.color, 2, 200, 0.25)
      ;(b.hits ??= []).push(e)
      if (b.split) {
        b.split = false
        const a = Math.atan2(b.vy, b.vx)
        const sp = Math.hypot(b.vx, b.vy) / G.P.stats.bspeed
        for (const s of [-0.5, 0.5]) shoot(b.x, b.y, a + s, sp, b.dmg * 0.6, { life: 0.4, color: b.color, r: 4, noSplit: true, hits: [e] })
      }
      if (b.pierce > 0) {
        b.pierce--
        if (b.kin3) b.dmg *= 1.35
        return false
      }
      b.dead = true
      return true
    })
  }
  compact(G.bullets)

  const P = G.P
  const GZ = TUNING.mods.graze
  const grazing = P.mods.has('graze') && P.alive
  for (const b of G.ebullets) {
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.life -= dt
    if (b.life <= 0 || b.x < L - 10 || b.x > R + 10 || b.y < T - 10 || b.y > B + 10) b.dead = true
    else if (P.alive && (b.x - P.x) ** 2 + (b.y - P.y) ** 2 < (b.r + P.r * 0.55) ** 2) {
      b.dead = true
      hurtPlayer()
    } else if (grazing && !b.grazed && (b.x - P.x) ** 2 + (b.y - P.y) ** 2 < (GZ.r + P.r) ** 2) {
      // Graze Engine: a near miss charges the ability and scores.
      b.grazed = true
      P.abil.cd = Math.max(0, P.abil.cd - GZ.cdCut)
      G.score += Math.round(GZ.score * G.mult * huntedMul())
      spray(b.x, b.y, Math.atan2(b.y - P.y, b.x - P.x), 0.6, '#ff5ce1', 3, 220, 0.25)
      sfx.pickup()
    }
  }
  if (P.mods.has('deflect') && G.ebullets.length && G.bullets.length) deflectBullets()
  compact(G.ebullets)
}

/** Deflector Rounds: shots destroy the enemy bullets they touch (bullets bucketed by 64 px cell). */
function deflectBullets() {
  const cells = new Map()
  for (const e of G.ebullets) {
    if (e.dead) continue
    const k = ((e.x >> 6) & 0xffff) * 65536 + ((e.y >> 6) & 0xffff)
    let c = cells.get(k)
    if (!c) cells.set(k, (c = []))
    c.push(e)
  }
  for (const b of G.bullets) {
    if (b.dead) continue
    const cx = b.x >> 6
    const cy = b.y >> 6
    for (let ix = cx - 1; ix <= cx + 1; ix++)
      for (let iy = cy - 1; iy <= cy + 1; iy++) {
        const c = cells.get((ix & 0xffff) * 65536 + (iy & 0xffff))
        if (!c) continue
        for (const e of c) {
          if (e.dead || (e.x - b.x) ** 2 + (e.y - b.y) ** 2 > (e.r + b.r + 4) ** 2) continue
          e.dead = true
          burst(e.x, e.y, '#5ee0ff', 4, 220, 0.25)
        }
      }
  }
}

function updateContacts() {
  const P = G.P
  if (!P.alive) return
  // Comet (Afterimage + Graze Engine): at full speed you ram through small enemies, unharmed.
  const CM = TUNING.mods.comet
  P.comet = P.mods.has('comet') && Math.hypot(P.vx, P.vy) >= topSpeed() * CM.speedFrac
  if (P.comet)
    forNear(P.x, P.y, P.r + 10, (e) => {
      if (e.spawnT > 0 || e.boss || e.bossPart || e.elite || e.type === 'well' || e.invuln) return false
      if ((e.x - P.x) ** 2 + (e.y - P.y) ** 2 > (e.r + P.r + 6) ** 2) return false
      damage(e, CM.dmg, false)
      if (!e.dead) return false
      spray(e.x, e.y, Math.atan2(P.vy, P.vx), 0.8, P.ship.glow, 6, 380, 0.3)
      shake(2)
      return false
    })
  if (P.inv > 0) return
  forNear(P.x, P.y, P.r, (e) => {
    if (e.spawnT > 0 || e.type === 'well' || e.dead) return false
    if ((e.x - P.x) ** 2 + (e.y - P.y) ** 2 < (e.r * 0.85 + P.r * 0.7) ** 2) {
      hurtPlayer()
      return true
    }
    return false
  })
  if (P.inv <= 0 && segOwners.length && segHit(P.x, P.y, P.r * 0.6)) hurtPlayer()
  // A pylon beam hurts to touch.
  const bw = TUNING.mid.pylon.beamW / 2 + P.r * 0.55
  for (const [a, b] of pylonBeams()) if (P.inv <= 0 && segDist2(P.x, P.y, a.x, a.y, b.x, b.y) < bw * bw) hurtPlayer()
  for (const w of wells) if (P.inv <= 0 && Math.hypot(w.x - P.x, w.y - P.y) < w.r * 0.8 + P.r * 0.6) hurtPlayer()
}

function updateGeoms(dt) {
  const P = G.P
  const MS = TUNING.mods.sparks
  G.sparkT = Math.min(MS.perSec, G.sparkT + dt * MS.perSec)
  for (const g of G.geoms) {
    g.life -= dt
    g.a += dt * 3
    if (g.life <= 0) {
      g.dead = true
      continue
    }
    const f = 1 - Math.min(1, dt * 2.5)
    g.vx *= f
    g.vy *= f
    if (P.alive) {
      const dx = P.x - g.x
      const dy = P.y - g.y
      const d = Math.hypot(dx, dy) || 1
      const mag = P.stats.magnet + (syn('harvest') >= 2 ? 100 : 0)
      if (G.vacuum || d < mag) {
        const s = G.vacuum ? 1400 : 900 * (1 - d / mag) + 250
        g.vx += (dx / d) * s * dt * 6
        g.vy += (dy / d) * s * dt * 6
        const v = Math.hypot(g.vx, g.vy)
        const cap = G.vacuum ? 1400 : 700
        if (v > cap) {
          g.vx *= cap / v
          g.vy *= cap / v
        }
      }
      if (d < P.r + 14) {
        g.dead = true
        const maxed = G.mult >= multCap()
        gainMult((syn('harvest') >= 1 ? 3 : 1) * (P.mods.has('stakes') ? TUNING.mods.stakes.gain : 1))
        G.bank++
        if (G.endless) G.xp++
        // Jackpot (Greed + Overclock): at max multiplier geoms score 5x, and every 150 give a bomb.
        const jackpot = P.mods.has('jackpot') && maxed
        G.score += Math.round(10 * G.mult * huntedMul() * (jackpot ? TUNING.mods.jackpot.geomScore : 1))
        if (jackpot && ++G.jackpotN % TUNING.mods.jackpot.geomsPerBomb === 0) giveBomb('JACKPOT')
        // Geom Sparks: each geom zaps the nearest enemy (a few dozen a second at most).
        if (P.mods.has('sparks') && G.sparkT >= 1) {
          const t = nearestEnemy(P.x, P.y, MS.range)
          if (t) {
            G.sparkT--
            shoot(P.x, P.y, Math.atan2(t.y - P.y, t.x - P.x), 1200, MS.dmg, { life: 0.5, color: '#d8ff3a', r: 3, noSplit: true })
          }
        }
        P.geomCount++
        sfx.pickup()
        if (P.mods.has('geomshield') && P.geomCount % TUNING.geomShieldEvery === 0 && P.shield === 0) {
          P.shield++
          sfx.shield()
          popup(P.x, P.y - 30, '+SHIELD', '#5ee0ff')
        }
        continue
      }
    }
    g.x = clamp(g.x + g.vx * dt, L + 6, R - 6)
    g.y = clamp(g.y + g.vy * dt, T + 6, B - 6)
  }
  compact(G.geoms)
}

/** A bomb from a mod (Jackpot, Event Horizon); a shield instead when the bomb bay is full. */
function giveBomb(why) {
  const P = G.P
  if (P.bombs < P.bombMax) {
    P.bombs++
    popup(P.x, P.y - 34, `${why}  +1 BOMB`, '#ffffff', 26)
  } else if (P.shield < 3) {
    P.shield++
    popup(P.x, P.y - 34, `${why}  +SHIELD`, '#5ee0ff', 26)
  }
  sfx.buy()
}

/** Elite cores drift to the ship after a moment; each one collected is a bonus rare-or-better draft. */
function updateCores(dt) {
  const P = G.P
  const C = TUNING.core
  for (const c of G.cores) {
    c.t += dt
    c.a += dt * 2
    if (!P.alive) continue
    const dx = P.x - c.x
    const dy = P.y - c.y
    const d = Math.hypot(dx, dy) || 1
    if (d < P.r + 22) {
      c.dead = true
      if (G.endless) {
        G.pending++
        G.bountyBank++
      } else G.bounty++
      popup(P.x, P.y - 48, 'ELITE CORE', c.color, 30)
      popup(P.x, P.y - 18, G.endless ? 'BONUS UPGRADE BANKED' : 'BONUS DRAFT AFTER THIS WAVE', '#ffffff', 22)
      ring(P.x, P.y, 160, c.color, 0.5, 5)
      sfx.buy()
      rumble(0.3, 0.3, 150)
      continue
    }
    if (c.t > C.delay || G.vacuum) {
      const sp = Math.min(C.speed + c.t * 120, 1200)
      c.x += (dx / d) * sp * dt
      c.y += (dy / d) * sp * dt
    }
  }
  compact(G.cores)
}

function updateHazards(dt) {
  updateMines(dt)
  updateCores(dt)
  for (const h of G.holes) {
    h.life -= dt
    if (h.life <= 0) {
      h.dead = true
      burst(h.x, h.y, '#c38bff', 40, 400)
      continue
    }
    grid.force(h.x, h.y, -1.2, 220)
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0 || e.boss || e.bossPart || e.elite) continue
      const dx = h.x - e.x
      const dy = h.y - e.y
      const d = Math.hypot(dx, dy) || 1
      const hr = h.range ?? 320
      if (d > hr) continue
      e.x += (dx / d) * 340 * (1 - d / hr) * dt
      e.y += (dy / d) * 340 * (1 - d / hr) * dt
      if (d < 28) {
        kill(e, { bomb: true })
        // Event Horizon: every 25 enemies a bomb black hole eats give you a bomb.
        if (G.P.mods.has('horizon') && ++h.eaten % TUNING.mods.horizon.eatsPerBomb === 0) giveBomb('EVENT HORIZON')
      }
    }
  }
  compact(G.holes)
  for (const bl of G.blasts) {
    bl.t -= dt
    if (bl.t > 0) continue
    bl.dead = true
    if (bl.chain !== undefined) {
      boom(bl.x, bl.y, bl.r, bl.dmg, bl.chain, bl.color)
      burst(bl.x, bl.y, bl.color, 10, 320, 0.45)
      grid.force(bl.x, bl.y, 10, bl.r * 1.3)
      sfx.explode(false)
      continue
    }
    ring(bl.x, bl.y, bl.r, '#ffb347', 0.3, 3)
    forNear(bl.x, bl.y, bl.r, (e) => {
      if ((e.x - bl.x) ** 2 + (e.y - bl.y) ** 2 < (bl.r + e.r) ** 2) damage(e, syn('volatile') >= 3 ? 4 : 2, false)
      return false
    })
  }
  compact(G.blasts)
}

function updatePlay(rawDt) {
  if (G.slowT > 0) G.slowT -= rawDt
  const dt = rawDt * (G.slowT > 0 ? 0.35 : 1)
  G.time += dt
  if (G.banner) {
    G.banner.t -= rawDt
    if (G.banner.t <= 0) G.banner = null
  }
  if (G.synNote && (G.synNote.t -= rawDt) <= 0) G.synNote = null
  if (G.shake > 0) G.shake = Math.max(0, G.shake - rawDt * 40)

  updatePlayer(dt)
  updateCamera(rawDt)
  updateEnemies(dt)
  updateBullets(dt)
  updateContacts()
  updateGeoms(dt)
  updateHazards(dt)
  updateRisks(dt)
  compact(G.enemies)

  if (G.P.alive) decayMult(dt)

  // Death.
  if (!G.P.alive) {
    G.deadT -= rawDt
    if (G.deadT <= 0) finishRun(false)
    return
  }

  if (G.endless) return updateEndless(dt)

  // Wave flow.
  if (G.waveState === 'fight') {
    G.groupT -= dt
    const alive = aliveCount()
    const isBoss = G.wave === 10
    G.sinceSpawn += dt
    G.straggle = !G.queue.length && alive <= 4
    // Keep the arena busy: the next group comes on a timer, or right away if the swarm thins out.
    // Swarm density target: starts busy and climbs every wave.
    const target = swarmTarget()
    if (G.queue.length && (G.groupT <= 0 || (!isBoss && alive < target && G.sinceSpawn > 0.35))) {
      spawnGroup(G.queue.shift())
      G.sinceSpawn = 0
      G.groupT = Math.max(0.7, 1.6 - gwave() * 0.03)
    }
    if (!G.queue.length && aliveCount() === 0) {
      G.waveState = 'clear'
      G.clearT = 1.8
      G.vacuum = true
      sfx.waveClear()
      if (G.wave !== 10) G.banner = { text: 'WAVE CLEAR', sub: `x${G.mult} multiplier`, t: 1.6, color: '#ffffff' }
      else
        G.banner = {
          text: 'BOSS DESTROYED',
          sub: G.sector === 3 ? 'THE SWARM IS BROKEN' : `SECTOR ${G.sector} CLEARED`,
          t: 2.4,
          color: '#ffe866'
        }
      if (G.wave === 10) G.clearT = 2.6
    }
  } else if (G.waveState === 'clear') {
    G.clearT -= rawDt
    if (G.clearT <= 0) {
      if (G.wave === 10 && G.sector === 3) finishRun(true)
      else queueDrafts()
    }
  }
}

// ---------- draft ----------
function cardKey(c) {
  return (c.kind === 'weapon' || c.kind === 'wlevel' ? 'w:' : c.kind === 'passive' || c.kind === 'plevel' ? 'p:' : c.kind + ':') + c.id
}
/** Whether this ship can use a card that needs a swarm (drones, blades or turrets) or bombs. */
function meets(P, need) {
  if (need === 'swarm') return P.passives.length > 0 || P.ship.ability === 'turret'
  if (need === 'bombs') return !P.ship.noBombs
  return true
}
function buildPool() {
  const P = G.P
  const pool = []
  // Each ship keeps its own weapon for the whole run; drafts only level it up.
  for (const w of P.weapons) if (w.lvl < MAX_LVL) pool.push({ kind: 'wlevel', id: w.id, rarity: 1, w: 1.5 })
  for (const id of Object.keys(PASSIVES)) {
    const own = P.passives.find((p) => p.id === id)
    if (own && own.lvl < MAX_LVL) pool.push({ kind: 'plevel', id, rarity: 1, w: 1.3 })
    else if (!own && P.passives.length < 2) pool.push({ kind: 'passive', id, rarity: 1, w: 0.8 })
  }
  for (const s of STATS) {
    if (s.only && s.only !== P.ship.id) continue
    // Ship cards stand in for weapon cards, so they come up about as often.
    if (meets(P, s.needs) && (!s.ok || s.ok(P))) pool.push({ kind: 'stat', id: s.id, rarity: s.rarity, w: s.only ? 1.8 : 1 })
  }
  for (const m of MODS) if (!P.mods.has(m.id) && unlocked(m.unlock) && meets(P, m.needs)) pool.push({ kind: 'mod', id: m.id, rarity: m.rarity, w: 0.75 })
  // Fusions only come up once you own both parts, and then often: they are what that pair was building toward.
  for (const f of FUSIONS) if (!P.mods.has(f.id) && f.parts.every((id) => P.mods.has(id)) && meets(P, f.needs)) pool.push({ kind: 'mod', id: f.id, rarity: 2, w: TUNING.mods.fusionWeight })
  return pool.filter((c) => !G.banished.has(cardKey(c)))
}
// Rarity weights by draft kind: a normal draft gets rarer cards as the sectors go by; a Supply Drop, an
// elite bounty, a beacon and the draft after a hot wave are rare or better.
const DRAFT_RW = { rare: [0, 1, 0.5] }
function drawCards(n, exclude = []) {
  const rw = DRAFT_RW[G.draftRw] ?? [1, 0.55 + G.sector * 0.1, 0.1 + G.sector * 0.07]
  let pool = buildPool().filter((c) => !exclude.some((x) => cardKey(x) === cardKey(c)))
  const out = []
  while (out.length < n && pool.length) {
    const ww = pool.some((p) => rw[p.rarity] > 0) ? rw : [1, 1, 1]
    // Cards from families you already collect come up more often, so builds can come together.
    const c = weighted(pool, (c) => c.w * ww[c.rarity] * (1 + 0.3 * Math.min(5, G.famCount[cardFam(c)] || 0)))
    out.push(c)
    pool = pool.filter((p) => cardKey(p) !== cardKey(c))
  }
  return out
}
const draftSize = () => (G.P.mods.has('wide') ? 4 : 3)
// What each kind of draft is called, the line under it, and its rarity.
const DRAFT_KINDS = {
  normal: { title: 'CHOOSE AN UPGRADE', rw: null },
  hot: { title: 'HOT WAVE REWARD', sub: 'Rare or better', color: '#ff7a2f', rw: 'rare' },
  supply: { title: 'SUPPLY DROP', sub: 'Bonus draft: rare or better', color: '#d8ff3a', rw: 'rare' },
  bounty: { title: 'ELITE BOUNTY', sub: 'Bonus draft from an elite core: rare or better', color: '#ffc93c', rw: 'rare' },
  beacon: { title: 'BEACON REWARD', sub: 'Bonus draft from a beacon: rare or better', color: '#ffc93c', rw: 'rare' }
}
/** Open a draft. In Endless, a banked elite core opens as a bounty. */
function openDraft(kind = 'normal') {
  if (G.endless && kind === 'normal' && G.bountyBank > 0) {
    G.bountyBank--
    kind = 'bounty'
  } else if (G.endless && kind === 'normal' && G.bonus.length) kind = G.bonus.shift()
  G.draftRw = DRAFT_KINDS[kind].rw
  const cards = dealCards(kind)
  G.draft = { kind, cards, sel: Math.min(1, cards.length - 1), t: 0, downs: new Set() }
  screen = 'draft'
  menuLock = 0.45
  sfx.levelUp()
}
/** A draft's cards. A normal draft may offer a pact in place of its last card. */
function dealCards(kind) {
  const cards = drawCards(draftSize())
  if (kind === 'normal' && !G.pact && cards.length && Math.random() < TUNING.pact.chance) {
    const p = pickPact()
    if (p) cards[cards.length - 1] = p
  }
  return cards
}
/** Whether this ship can take pact p: it needs what the pact takes away, and must gain from its payoff. */
function pactOk(p) {
  const P = G.P
  if (p.id === 'overheat') return P.weapons.some((w) => w.lvl < MAX_LVL)
  if (p.needs === 'bombs') return !P.ship.noBombs
  if (p.id === 'brittle') return !P.mods.has('glass') && P.maxHp > 1
  if (p.id === 'drought') return G.mult < multCap()
  return true
}
function pickPact() {
  const ok = PACTS.filter((p) => pactOk(p) && !G.banished.has('pact:' + p.id))
  return ok.length ? { kind: 'pact', id: pick(ok).id, rarity: 1 } : null
}
const pactDef = (id) => PACTS.find((p) => p.id === id)
/** A bonus draft: after this wave in the campaign, a banked upgrade in Endless. */
function bankBonus(kind) {
  G.bonus.push(kind)
  if (G.endless) G.pending++
}
function startPact(id) {
  const P = G.P
  const def = pactDef(id)
  G.pact = { id, t: def.t, T: def.t, hp: 0 }
  if (id === 'brittle') {
    G.pact.hp = P.maxHp
    P.maxHp = 1
    P.hp = Math.min(P.hp, 1)
  }
}
function payPact() {
  const P = G.P
  const { id, hp } = G.pact
  G.pact = null
  if (id === 'overheat') {
    const w = P.weapons[0]
    if (w) w.lvl = Math.min(MAX_LVL, w.lvl + 2)
  } else if (id === 'blackout') {
    P.bombMax++
    P.bombs = P.bombMax
  } else if (id === 'brittle') {
    P.maxHp += hp // anything gained while it ran (a Hull Plating, Fortress) is kept on top
    P.hp = P.maxHp
  } else if (id === 'drought') {
    G.mult = multCap()
    G.multProg = 0
    G.bestMult = Math.max(G.bestMult, G.mult)
  }
  recomputeSyn(false)
  G.power = buildPower()
  popup(P.x, P.y - 48, 'PACT PAID', '#ff4d6d', 32)
  popup(P.x, P.y - 18, pactDef(id).reward.replace('Then: ', '').replace(/\.$/, ''), '#ffc93c', 24)
  ring(P.x, P.y, 200, '#ff4d6d', 0.5, 5)
  sfx.levelUp()
  rumble(0.4, 0.3, 200)
}
/** Pacts and beacons, once a frame of play. */
function updateRisks(dt) {
  const P = G.P
  if (!P.alive) return
  if (G.pact && (G.pact.t -= dt) <= 0) payPact()
  if (G.endless) updateBeacon(dt)
}
function spawnBeacon() {
  const P = G.P
  const C = TUNING.beacon
  let best = null
  for (let i = 0; i < 24; i++) {
    const a = rand(TAU)
    const d = C.minDist + rand(C.maxDist - C.minDist)
    const x = clamp(P.x + Math.cos(a) * d, L + C.r + 40, R - C.r - 40)
    const y = clamp(P.y + Math.sin(a) * d, T + C.r + 40, B - C.r - 40)
    best = { x, y }
    if (Math.hypot(x - P.x, y - P.y) >= C.minDist) break
  }
  G.beacon = { ...best, life: C.life, charge: 0, inside: false, t: 0 }
  G.synNote = { text: 'BEACON', sub: 'Hold the ring to charge it for a bonus draft', color: '#ffc93c', t: 3.5 }
  sfx.levelUp()
}
function updateBeacon(dt) {
  const C = TUNING.beacon
  const P = G.P
  const b = G.beacon
  if (!b) {
    if ((G.beaconT -= dt) <= 0) spawnBeacon()
    return
  }
  b.t += dt
  b.inside = Math.hypot(P.x - b.x, P.y - b.y) < C.r
  if (b.inside) b.charge += dt / C.fill
  else {
    b.charge = Math.max(0, b.charge - dt / C.drain)
    b.life -= dt
  }
  if (b.charge >= 1) {
    G.beacon = null
    G.beaconT = C.every
    bankBonus('beacon')
    popup(P.x, P.y - 48, 'BEACON CHARGED', '#ffc93c', 32)
    popup(P.x, P.y - 18, 'RARE UPGRADE BANKED', '#ffffff', 24)
    ring(b.x, b.y, 320, '#ffc93c', 0.6, 6)
    grid.force(b.x, b.y, 40, 600)
    sfx.buy()
    rumble(0.4, 0.3, 200)
  } else if (b.life <= 0) {
    G.beacon = null
    G.beaconT = C.every
    ring(b.x, b.y, 200, '#ffc93c', 0.4, 3)
  }
}

/** After a campaign wave: the drafts it earned, one after another. */
function queueDrafts() {
  const q = [G.hot ? 'hot' : 'normal']
  if (G.wave === 5 || G.wave === 10) q.push('supply')
  for (let i = 0; i < G.bounty; i++) q.push('bounty')
  G.bounty = 0
  q.push(...G.bonus)
  G.bonus = []
  if (G.hot) G.rerolls++
  G.draftQueue = q
  openDraft(G.draftQueue.shift())
}
/** What a draft card shows: the kind in its band, name, text, a downside (con) and its icon. */
function cardInfo(c) {
  const P = G.P
  switch (c.kind) {
    case 'weapon':
      return { kind: `NEW WEAPON · LV ${newWeaponLevel()}`, name: WEAPONS[c.id].name, desc: WEAPONS[c.id].desc, color: WEAPONS[c.id].color, icon: c.id }
    case 'wlevel': {
      const lvl = P.weapons.find((w) => w.id === c.id).lvl
      return { kind: `WEAPON · LV ${lvl} → ${lvl + 1}`, name: WEAPONS[c.id].name, desc: WEAPONS[c.id].lv[lvl] + '.', color: WEAPONS[c.id].color, icon: c.id }
    }
    case 'passive':
      return { kind: 'NEW PASSIVE', name: PASSIVES[c.id].name, desc: PASSIVES[c.id].desc, color: PASSIVES[c.id].color, icon: c.id }
    case 'plevel': {
      const lvl = P.passives.find((p) => p.id === c.id).lvl
      return { kind: `PASSIVE · LV ${lvl} → ${lvl + 1}`, name: PASSIVES[c.id].name, desc: PASSIVES[c.id].lv[lvl] + '.', color: PASSIVES[c.id].color, icon: c.id }
    }
    case 'stat': {
      const s = statDef(c.id)
      return { kind: s.only ? 'SHIP UPGRADE' : 'UPGRADE', name: s.name, desc: s.desc, color: FAMILIES[s.fam].color, glyph: 'fam-' + s.fam }
    }
    case 'pact': {
      const p = pactDef(c.id)
      return { kind: 'PACT', tag: `${p.t} S`, band: '#ff4d6d', name: p.name, desc: '', bad: p.curse, then: p.reward, footer: 'PAYS OUT AT 0:00', footerShort: 'PAYS AT 0:00', color: '#ff4d6d', glyph: 'pact' }
    }
    default: {
      const m = modDef(c.id)
      const parts = m.fusion ? m.parts.map((id) => modDef(id).name).join(' + ') : null
      return { kind: m.fusion ? 'FUSION' : 'MOD', name: m.name, desc: m.desc, con: m.con, parts, color: m.fusion ? '#ffc93c' : FAMILIES[m.fam].color, glyph: m.id }
    }
  }
}
// New weapons start one level below your best, so picking one up mid-run is never a downgrade.
function newWeaponLevel() {
  return G.P.weapons.length ? Math.max(1, Math.max(...G.P.weapons.map((w) => w.lvl)) - 1) : 1
}
function applyCard(c) {
  const P = G.P
  if (applyRisk(c)) return
  if (c.kind === 'weapon') {
    P.weapons.push({ id: c.id, lvl: newWeaponLevel(), cd: 0 })
    P.cur = P.weapons.length - 1
  } else if (c.kind === 'wlevel') P.weapons.find((w) => w.id === c.id).lvl++
  else if (c.kind === 'passive') P.passives.push({ id: c.id, lvl: 1, cd: 0 })
  else if (c.kind === 'plevel') P.passives.find((p) => p.id === c.id).lvl++
  else if (c.kind === 'stat') {
    statDef(c.id).apply(P)
    P.statPicks.push(c.id)
    if (c.id === 'spares') {
      G.rerolls += 2
      G.banishes += 1
    }
  } else {
    P.mods.add(c.id)
    if (c.id === 'glass') P.maxHp = P.hp = 1
  }
  recomputeSyn()
}
/** A draft card that isn't an upgrade (a pact). Returns whether c was one. */
function applyRisk(c) {
  if (c.kind !== 'pact') return false
  startPact(c.id)
  return true
}
// The draft's layout in the 1280×800 box: three cards (four with Wide Draft) and, for mouse and touch,
// a row of buttons along the bottom. The selected card rises a little.
const DRAFT_Y = 178
const DRAFT_H = 440
// The selected upgrade card grows downward: what it does for its family, then the band you pick it with.
const DRAFT_EXT = 100
function draftCardRect(i, n, sel = false) {
  const w = n >= 5 ? 218 : n === 4 ? 270 : n === 2 ? 400 : 340
  const gap = n >= 5 ? 16 : n === 4 ? 24 : n === 2 ? 48 : 32
  const ext = sel && !G?.draft?.route ? DRAFT_EXT : 0
  return { x: BW / 2 - (n * w + (n - 1) * gap) / 2 + i * (w + gap), y: DRAFT_Y - (sel ? 16 : 0), w, h: DRAFT_H + (sel ? 16 : 0) + ext }
}
// Touch and mouse: the selected card is the pick button, so the row below only holds the rest.
// pick is the route screen's GO, and CONTINUE when a draft has no cards left.
const DRAFT_BTN = {
  pick: { x: 530, y: 726, w: 220, h: 44 },
  reroll: { x: 338, y: 726, w: 180, h: 44 },
  banish: { x: 530, y: 726, w: 180, h: 44 },
  skip: { x: 722, y: 726, w: 220, h: 44 }
}
/** Between campaign waves 1 to 8: take the next wave as planned, or hot for a better draft after it. */
const routeDue = () => !G.endless && G.wave + 1 >= TUNING.route.firstWave && G.wave + 1 <= 9
function openRoute() {
  G.draft = { route: true, cards: [{ route: 'normal' }, { route: 'hot' }], sel: 0, t: 0, downs: new Set() }
  screen = 'draft'
  menuLock = 0.3
}
function updateDraft(dt) {
  const d = G.draft
  d.t += dt
  if (input.pressed('menu') || (touchy() && pressedIn(DRAFT_PAUSE_BTN))) return openPause()
  const nx = navX()
  if (nx && d.cards.length) {
    d.sel = clamp(d.sel + nx, 0, d.cards.length - 1)
    sfx.move()
  }
  // Mouse hover or a tap selects a card; a click, or a second tap on the selected card, picks it.
  // Any finger counts (a thumb that was steering when the draft opened may still be down), but only
  // taps that started in the draft: lifting that steering thumb over a card doesn't choose it.
  for (const p of fingers.down) d.downs.add(p.id)
  const ups = fingers.up.filter((p) => d.downs.delete(p.id))
  const tapIn = (r) => ups.some((p) => inside(p, r))
  let pickPointer = false
  const cardAt = (p) => d.cards.findIndex((_, i) => inside(p, draftCardRect(i, d.cards.length, i === d.sel)))
  if (input.pointer.active && d.cards.length && input.mode === 'mouse') {
    const over = cardAt(input.pointer)
    if (over >= 0 && over !== d.sel) {
      d.sel = over
      sfx.move()
    }
  }
  const up = d.cards.length ? ups.find((p) => cardAt(p) >= 0) : null
  if (up) {
    const over = cardAt(up)
    if (over === d.sel) pickPointer = true
    else {
      d.sel = over
      sfx.move()
    }
  }
  if (menuLock > 0) return
  if (d.route) {
    if (input.pressed('a') || pickPointer || tapIn(DRAFT_BTN.pick)) {
      G.hotNext = d.cards[d.sel].route === 'hot'
      sfx.select()
      G.draft = null
      nextWave()
    }
    return
  }
  if (!d.cards.length) {
    // Nothing left to deal: any of these just moves on.
    if (input.pressed('a') || input.pressed('b') || tapIn(DRAFT_BTN.pick)) {
      sfx.select()
      afterDraft()
    }
    return
  }
  if (input.pressed('a') || pickPointer) {
    applyCard(d.cards[d.sel])
    sfx.select()
    afterDraft()
  } else if (input.pressed('y') || tapIn(DRAFT_BTN.reroll)) {
    if (G.rerolls > 0) {
      G.rerolls--
      d.cards = dealCards(d.kind)
      d.sel = clamp(d.sel, 0, Math.max(0, d.cards.length - 1))
      sfx.buy()
    } else sfx.deny()
  } else if (input.pressed('x') || tapIn(DRAFT_BTN.banish)) {
    if (G.banishes > 0 && d.cards.length) {
      G.banishes--
      const c = d.cards[d.sel]
      G.banished.add(cardKey(c))
      const repl = drawCards(1, d.cards)
      if (repl.length) d.cards[d.sel] = repl[0]
      else d.cards.splice(d.sel, 1)
      d.sel = clamp(d.sel, 0, Math.max(0, d.cards.length - 1))
      sfx.explode(false)
    } else sfx.deny()
  } else if (input.pressed('b') || tapIn(DRAFT_BTN.skip)) {
    // Skipping pays: a reroll for later and some score, so passing on weak cards is a real choice.
    if (d.cards.length) {
      G.rerolls++
      const pts = TUNING.route.skipScore * G.mult
      G.score += pts
      popup(G.P.x, G.P.y - 40, `SKIPPED  +1 REROLL  +${fmt(pts)}`, '#d8ff3a', 26)
    }
    sfx.select()
    afterDraft()
  }
}
function afterDraft() {
  const kind = G.draft?.kind
  G.draft = null
  if (G.endless) {
    // Supply Drop: every 5th upgrade taken is followed by a bonus rare-or-better draft.
    if (kind !== 'supply' && G.drafted % TUNING.endless.supplyEvery === 0) return openDraft('supply')
    return resumeEndless()
  }
  if (G.draftQueue.length) return openDraft(G.draftQueue.shift())
  if (routeDue()) return openRoute()
  nextWave()
}
function nextWave() {
  screen = 'playing'
  if (G.wave === 10) {
    G.sector++
    if (G.sector === 2) setFlag('sector2')
    grid.force(cam.x + W / 2, cam.y + H / 2, 40, 900)
    startWave(1)
  } else startWave(G.wave + 1)
}

// ---------- run end ----------
function recordRun() {
  G.prevBest = G.endless ? save.bestEndless : save.best
  save.totalKills += G.kills
  G.kills = 0
  save.runs++
  if (G.endless) {
    save.bestEndless = Math.max(save.bestEndless, Math.floor(G.score))
    save.bestTime = Math.max(save.bestTime, Math.floor(G.time))
  } else {
    save.best = Math.max(save.best, Math.floor(G.score))
    if (G.sector * 100 + G.wave > save.bestSector * 100 + save.bestWave) {
      save.bestSector = G.sector
      save.bestWave = G.wave
    }
  }
  if (save.totalKills >= 1500) setFlag('kills1500')
  writeSave()
}
function finishRun(win) {
  G.finalKills = G.kills
  G.win = win
  if (win) save.wins++
  recordRun()
  screen = 'gameover'
  overMenu.select('again')
  menuLock = 1
  music.setIntensity(0)
}

// ---------- pause, settings, run start ----------
/** Pause from play or the draft (menu button, pause button, launcher overlay, lost focus). */
function openPause() {
  if (screen !== 'playing' && screen !== 'draft') return
  if (screen === 'playing' && !G?.P.alive) return
  pauseFrom = screen
  screen = 'paused'
  syncPauseUpgrade()
  pauseMenu.select('resume')
  writeSave()
}
function openSettings(from) {
  settingsFrom = from
  screen = 'settings'
  sfx.select()
}
// The phone screen opens from Settings (title or pause), and Back returns there.
function openPhones() {
  screen = 'phones'
  menuLock = 0.2
  sfx.select()
}
function startRun(shipIdx, endless) {
  save.shipId = SHIPS[shipIdx].id
  writeSave()
  newRun(shipIdx, endless)
  screen = 'playing'
}
// Launcher overlay, window hidden or unfocused, every controller gone: pause (never auto-resume).
input.onPause(() => openPause())

// ---------- menu navigation ----------
// Stepped navigation with key repeat comes from input.js (d-pad, sticks, arrows, WASD).
const navX = () => input.navX
const navY = () => input.navY

// ---------- title attract mode ----------
const deco = []
for (let i = 0; i < 18; i++) {
  const type = pick(['wanderer', 'seeker', 'dodger', 'splitter', 'tank', 'lancer'])
  deco.push({ type, x: rand(L, R), y: rand(T, B), vx: rand(-60, 60), vy: rand(-60, 60), a: rand(TAU), va: rand(-2, 2) })
}
let decoBoom = 1
function updateTitle(dt, decoOnly = false) {
  for (const d of deco) {
    d.x += d.vx * dt
    d.y += d.vy * dt
    d.a += d.va * dt
    if (d.x < L + 20 || d.x > R - 20) d.vx *= -1
    if (d.y < T + 20 || d.y > B - 20) d.vy *= -1
  }
  decoBoom -= dt
  if (decoBoom <= 0) {
    decoBoom = rand(0.6, 1.4)
    const d = pick(deco)
    burst(d.x, d.y, SHAPES[d.type].color, 30, 380)
    grid.force(d.x, d.y, 12, 160)
    d.x = rand(L + 40, R - 40)
    d.y = rand(T + 40, B - 40)
  }
  if (decoOnly) return
  // Ship carousel: left/right, LB/RB, or tapping the arrows beside the ship.
  let nx = navX() || (input.pressed('rb') ? 1 : input.pressed('lb') ? -1 : 0)
  if (!nx && input.pointer.released) nx = inside(input.pointer, TITLE_ARROW.left) ? -1 : inside(input.pointer, TITLE_ARROW.right) ? 1 : 0
  if (nx) {
    titleShip = (titleShip + nx + SHIPS.length) % SHIPS.length
    sfx.move()
  }
  const was = titleMenu.selected
  const choice = titleMenu.update(input, dt)
  if (titleMenu.selected !== was) sfx.move()
  if (menuLock > 0 || !choice || choice === 'back') return
  if (choice === 'howto') {
    screen = 'howto'
    menuLock = 0.15
    return sfx.select()
  }
  if (choice === 'settings') return openSettings('title')
  const ship = SHIPS[titleShip]
  if (!unlocked(ship.unlock)) return sfx.deny()
  save.endless = choice === 'endless'
  sfx.select()
  startRun(titleShip, save.endless)
}

// ---------- settings ----------
const ASSIST_NAMES = ['OFF', 'AIM ASSIST', 'AUTO-FIRE']
const ASSIST_DESC = [
  'You aim and fire with the right stick.',
  'Your aim snaps onto the enemy you are pointing toward.',
  'Your ship aims and fires at the nearest enemy by itself. The right stick still takes over.'
]
const ASSIST_DESC_TOUCH = [
  'You aim and fire by dragging your right thumb.',
  'Your aim snaps onto the enemy you are pointing toward.',
  'Your ship aims and fires at the nearest enemy by itself. Your right thumb still takes over.'
]
// The runtime's settings screen (volumes, reduced shake & flash, text size) plus the game's own rows.
// Eleven rows of the kit's 58 px (70 with the gap) fill the 800 px box top to bottom, so they sit on
// the left and the title and the focused row's description in a column on the right (drawSettings).
const SETTINGS_X = 440
const SETTINGS_Y = 21
const SETTINGS_SIDE = { x: 1010, w: 400 }
// Graphics: Low or High. Low is where a TV or a slow device starts (the runtime's device hint); it
// draws fewer sparks, a coarser grid and pre-drawn glow. Medium would look the same as High here.
if (cfg.quality === 'medium') cfg.quality = 'high'
const settingsScreen = createSettingsScreen({
  settings,
  audio,
  title: '',
  x: SETTINGS_X,
  y: SETTINGS_Y,
  extra: [
    {
      id: 'quality',
      label: 'Graphics',
      type: 'choice',
      value: cfg.quality,
      options: [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' }
      ],
      onChange: () => (grid = newGrid())
    },
    { id: 'diff', label: 'Difficulty', type: 'choice', value: cfg.diff, options: TUNING.difficulty.map((d, i) => ({ value: i, label: d.name })) },
    { id: 'assist', label: 'Aiming', type: 'choice', value: cfg.assist, options: ASSIST_NAMES.map((n, i) => ({ value: i, label: n })), onChange: () => (cfg.assistChosen = true) },
    { id: 'rumble', label: 'Rumble', type: 'toggle', value: cfg.rumble, onChange: (v) => v && rumble(0.6, 0.4, 200) },
    { id: 'phones', label: 'Phone controller' }
  ]
})
const SETTINGS_DESC = {
  quality: () => 'Low draws fewer sparks, a lighter grid and simpler glow, for a TV or an older device. The game plays the same.',
  diff: () => TUNING.difficulty[cfg.diff].desc + (G ? '  Applies from your next run.' : ''),
  assist: () => touchText(ASSIST_DESC_TOUCH[cfg.assist], ASSIST_DESC[cfg.assist]),
  rumble: () => 'Controller vibration on hits, bombs and boss kills.',
  phones: () => (phones.count > 0 ? 'Phone connected. ' : '') + 'Play with your phone as a controller: scan a code, no app needed.',
  reducedShake: () => 'Skips screen shake and the white flashes from bombs and hits.'
}

// ---------- touch ----------
// Tablets and phones start in touch mode, so the on-screen buttons and touch text are there before
// the first tap (input.js starts in keyboard mode until a finger lands). A controller wins.
function coarsePointer() {
  try {
    return matchMedia('(pointer: coarse)').matches
  } catch {
    return false
  }
}
const padConnected = () => [...(navigator.getGamepads?.() ?? [])].some((p) => p && p.connected !== false)
if (input.mode !== 'gamepad' && coarsePointer() && !padConnected()) input.mode = 'touch'
// 1.14.0 switched touch players to auto-fire, which took the aim stick away from them. Undo that once
// per device: auto-fire that wasn't picked in Settings goes back to Off, so the right thumb (or the
// right stick) aims and fires again. A choice made in Settings (cfg.assistChosen) is kept. A tablet
// with a controller connected starts in gamepad mode, so a touch screen is enough: 1.14.1 waited for
// touch mode and never undid it for someone playing with a pad.
let touchSeen = false
function watchTouch() {
  if (touchSeen || (input.mode !== 'touch' && !coarsePointer())) return
  touchSeen = true
  if (cfg.touchAimReset) return
  cfg.touchAimReset = true
  if (!cfg.assistChosen && cfg.assist === 2) {
    cfg.assist = 0
    const item = settingsScreen.menu.items.find((it) => it.id === 'assist')
    if (item) item.value = 0
  }
  settings.save()
}
watchTouch()
/** A touch screen held upright: the game is drawn for landscape, so it asks to be turned. */
const portrait = () => input.mode === 'touch' && innerHeight > innerWidth
function drawTurnSideways() {
  ui = false
  screenT()
  ctx.globalAlpha = 1
  ctx.fillStyle = '#000006'
  ctx.fillRect(0, 0, W, H)
  inUi(drawTurnSidewaysText)
}
function drawTurnSidewaysText() {
  const W = BW
  // A tablet outline turning on its side.
  const a = -Math.PI / 2 * clamp((Math.sin(clock * 2) + 1) / 2 * 1.4 - 0.2, 0, 1)
  ctx.save()
  ctx.translate(W / 2, 300)
  ctx.rotate(a)
  ctx.strokeStyle = '#3fd8ff'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(-60, -90, 120, 180, 14)
  ctx.stroke()
  ctx.restore()
  glowText('TURN YOUR TABLET SIDEWAYS', W / 2, 500, 52, '#ff5ce1')
  text(G && screen === 'paused' ? 'The game is paused.' : 'Neon Swarm plays in landscape.', W / 2, 560, 30, '#eef0f5', 'center', 600)
}

// ---------- main update ----------
function update(dt) {
  watchTouch()
  trackFingers()
  setArrowsAim(screen === 'playing')
  // The cursor is a crosshair during play with a mouse; every menu shows the real one.
  canvas.style.cursor = screen === 'playing' && input.mode === 'mouse' ? 'none' : 'default'
  if (menuLock > 0) menuLock -= dt
  if (flash > 0) flash -= dt * 2
  // Every screen but play is a menu laid out in the 1280×800 box: pointers move into it for the update.
  const menuDx = screen === 'playing' ? 0 : OX
  const menuDy = screen === 'playing' ? 0 : OY
  shiftPointers(-menuDx, -menuDy)
  switch (screen) {
    case 'title':
      music.setIntensity(0)
      updateTitle(dt)
      break
    case 'playing':
      // Any finger: the other thumb is usually steering.
      if (touchy() && pressedIn(PAUSE_BTN)) input.requestMenu()
      if (input.pressed('menu') && G.P.alive) {
        openPause()
        break
      }
      updatePlay(dt)
      break
    case 'paused': {
      const choice = menuChoice(pauseMenu, dt)
      if (choice === 'resume' || choice === 'back') {
        screen = pauseFrom
        sfx.select()
      } else if (choice === 'restart') {
        recordRun()
        sfx.select()
        startRun(G.shipIdx, G.endless)
      } else if (choice === 'upgrade') {
        G.pending--
        G.drafted++
        syncPauseUpgrade()
        openDraft()
      } else if (choice === 'settings') openSettings('paused')
      else if (choice === 'title') {
        recordRun()
        sfx.select()
        toTitle()
      }
      break
    }
    case 'draft':
      updateDraft(dt)
      break
    case 'gameover': {
      if (menuLock > 0) break
      const choice = menuChoice(overMenu, dt)
      if (choice === 'again') {
        // One-press retry with the same ship and mode.
        sfx.select()
        startRun(G.shipIdx, G.endless)
      } else if (choice === 'title' || choice === 'back') {
        toTitle()
        sfx.select()
      }
      break
    }
    case 'settings': {
      if (menuLock > 0) break
      const choice = settingsScreen.update(input, dt)
      if (choice === 'back') {
        screen = settingsFrom
        menuLock = 0.2
        sfx.select()
      } else if (choice === 'phones') openPhones()
      break
    }
    case 'phones':
      // Back (B, Esc, the pause button or a tap) returns to Settings; A does too once a phone is in.
      if (menuLock <= 0 && (input.pressed('b') || input.pressed('menu') || input.pointer.released || (phones.count > 0 && input.pressed('a')))) {
        screen = 'settings'
        menuLock = 0.2
        sfx.select()
      }
      break
    case 'howto':
      updateTitle(dt, true)
      if (menuLock <= 0 && (input.pressed('a') || input.pressed('b') || input.pressed('menu') || input.pointer.released)) {
        screen = 'title'
        menuLock = 0.15
        sfx.select()
      }
      break
  }
  shiftPointers(menuDx, menuDy)
  syncPhoneLayout()
  grid.update(dt)
  updateFx(screen === 'playing' && G?.slowT > 0 ? dt * 0.35 : dt)
  for (const p of fingers.up) screenDowns.delete(p.id)
}

// ---------- drawing ----------
function text(str, x, y, size, color = '#fff', align = 'center', weight = 700, font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`
  ctx.textAlign = align
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
}
function glowText(str, x, y, size, color, font = LOGO, weight = 400) {
  if (lowGfx()) return glowTextBaked(str, x, y, size, color, font, weight)
  ctx.font = `${weight} ${size}px ${font}`
  ctx.textAlign = 'center'
  ctx.shadowColor = color
  ctx.shadowBlur = 24
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
  ctx.shadowBlur = 0
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.85
  ctx.fillText(str, x, y)
  ctx.globalAlpha = 1
}
// Graphics on Low: the same glowing text, blurred once into a cached image instead of every frame.
const glowCache = new Map()
document.fonts?.addEventListener?.('loadingdone', () => glowCache.clear())
function glowTextBaked(str, x, y, size, color, font, weight) {
  const base = ctx.textBaseline
  const key = `${str}|${size}|${color}|${font}|${weight}|${base}|${K}`
  let img = glowCache.get(key)
  if (!img) {
    if (glowCache.size > 48) glowCache.clear()
    const f = `${weight} ${size}px ${font}`
    ctx.font = f
    const pad = 20 + 40 / K // room for the blur, which is in device pixels
    const w = ctx.measureText(str).width + pad * 2
    const h = size * 2 + pad * 2
    img = document.createElement('canvas')
    img.width = Math.ceil(w * K)
    img.height = Math.ceil(h * K)
    const g = img.getContext('2d')
    g.scale(K, K)
    g.font = f
    g.textAlign = 'center'
    g.textBaseline = base
    g.shadowColor = color
    g.shadowBlur = 24 // shadowBlur ignores the transform: device pixels, as in glowText
    g.fillStyle = color
    g.fillText(str, w / 2, pad + size)
    g.shadowBlur = 0
    g.fillStyle = '#ffffff'
    g.globalAlpha = 0.85
    g.fillText(str, w / 2, pad + size)
    img.ox = w / 2
    img.oy = pad + size
    glowCache.set(key, img)
  }
  const m = ctx.getTransform()
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  const p = m.transformPoint(new DOMPoint(x, y))
  ctx.drawImage(img, Math.round(p.x - img.ox * K), Math.round(p.y - img.oy * K))
  ctx.restore()
}
function wrap(str, maxW, size, weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`
  const words = str.split(' ')
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? line + ' ' + w : w
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = t
  }
  if (line) lines.push(line)
  return lines
}
/** A button prompt: a colored badge (round on a controller, a key cap on a keyboard) and a label. */
/** Crosshair where the mouse aims (the cursor is hidden during play). */
function drawCrosshair() {
  const p = input.pointer
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(p.x, p.y, 10, 0, TAU)
  ctx.moveTo(p.x - 16, p.y)
  ctx.lineTo(p.x - 5, p.y)
  ctx.moveTo(p.x + 5, p.y)
  ctx.lineTo(p.x + 16, p.y)
  ctx.moveTo(p.x, p.y - 16)
  ctx.lineTo(p.x, p.y - 5)
  ctx.moveTo(p.x, p.y + 5)
  ctx.lineTo(p.x, p.y + 16)
  ctx.stroke()
}

function panel(x, y, w, h, border, fill = 'rgba(6,8,20,0.88)', lw = 2) {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = border
  if (lowGfx()) {
    // Graphics on Low: a soft wide stroke under the border stands in for the live blur.
    ctx.lineWidth = lw + 6
    const a = ctx.globalAlpha
    ctx.globalAlpha = a * 0.25
    ctx.strokeRect(x, y, w, h)
    ctx.globalAlpha = a
    ctx.lineWidth = lw
    ctx.strokeRect(x, y, w, h)
    return
  }
  ctx.lineWidth = lw
  ctx.shadowColor = border
  ctx.shadowBlur = 12
  ctx.strokeRect(x, y, w, h)
  ctx.shadowBlur = 0
}

function drawBackground() {
  const sc = sector()
  screenT()
  ctx.globalAlpha = 1
  ctx.fillStyle = sc.bg
  ctx.fillRect(0, 0, W, H)
  worldT()
  ctx.globalCompositeOperation = 'lighter'
  grid.draw(ctx, sc.grid, sc.accent)
  ctx.globalCompositeOperation = 'source-over'
  // Arena border.
  ctx.strokeStyle = sc.accent
  ctx.globalAlpha = 0.25
  ctx.lineWidth = 8
  ctx.strokeRect(L, T, R - L, B - T)
  ctx.globalAlpha = 1
  ctx.lineWidth = 2
  ctx.strokeRect(L, T, R - L, B - T)
  if (BB.on && G) {
    // Boss arena walls.
    ctx.strokeStyle = '#ff4060'
    ctx.globalAlpha = 0.5 + Math.sin(clock * 4) * 0.2
    ctx.lineWidth = 6
    ctx.strokeRect(BB.x0, BB.y0, BB.x1 - BB.x0, BB.y1 - BB.y0)
    ctx.globalAlpha = 1
    ctx.lineWidth = 2
  }
}

function drawParticles() {
  worldT()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  for (const p of fx.parts) {
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.5)
    ctx.strokeStyle = p.color
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035)
    ctx.stroke()
  }
  for (const r of fx.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife)
    ctx.strokeStyle = r.color
    ctx.lineWidth = r.w
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.r, 0, TAU)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2)
    text(t.text, t.x, t.y, t.size, t.color)
  }
  ctx.globalAlpha = 1
}

function drawWell(e) {
  worldT()
  if (!e.active) {
    // Dormant: a faint, slowly turning ring. Shoot it to wake it up.
    ctx.strokeStyle = e.hitFlash > 0 ? '#ffffff' : '#ff3030'
    ctx.globalAlpha = 0.85
    ctx.lineWidth = 3
    ctx.setLineDash([10, 8])
    ctx.lineDashOffset = -e.t * 10
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 0.25
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r * 0.45, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha = 1
    return
  }
  const crit = e.crit > 0 && Math.floor(e.crit * 12) % 2
  const pulse = 1 + Math.sin(e.t * (e.crit > 0 ? 30 : 6)) * (e.crit > 0 ? 0.15 : 0.08)
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r * pulse, 0, TAU)
  ctx.fill()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = e.hitFlash > 0 || crit ? '#ffffff' : '#ff3030'
    ctx.globalAlpha = 0.9 - i * 0.25
    ctx.lineWidth = 3 - i * 0.6
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r * pulse + i * 7 + ((e.t * 20) % 7), 0, TAU)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function drawEye(e, alpha) {
  worldT()
  ctx.globalAlpha = alpha
  const red = e.phase === 3 ? '#ff2020' : e.phase === 2 ? '#ff5050' : '#ff8080'
  ctx.fillStyle = '#100204'
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r, 0, TAU)
  ctx.fill()
  blit(sprite('eyering', e.hitFlash > 0 && Math.floor(e.t * 30) % 3 === 0), e.x, e.y, e.spin * 0.5, e.r / 78, alpha)
  worldT()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = red
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r * 0.45, 0, TAU)
  ctx.stroke()
  const px = e.x + Math.cos(e.look) * e.r * 0.32
  const py = e.y + Math.sin(e.look) * e.r * 0.32
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(px, py, e.r * 0.26, 0, TAU)
  ctx.fill()
  ctx.fillStyle = red
  ctx.beginPath()
  ctx.arc(px, py, e.r * 0.15, 0, TAU)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Each pair of pylons with both alive and in play: the ends of its beam. */
function pylonBeams() {
  const out = []
  for (const e of G.enemies) {
    if (e.type !== 'pylon' || e.slot !== 0 || e.dead || e.spawnT > 0) continue
    const m = e.pair.members[1]
    if (!m.dead && m.spawnT <= 0) out.push([e, m])
  }
  return out
}
/** Pylon beams, and a pylon being rebuilt: a dashed line to where it will be and a ring filling up. */
function drawPylonBeams() {
  const C = TUNING.mid.pylon
  worldT()
  ctx.globalCompositeOperation = 'lighter'
  const flick = 0.85 + Math.random() * 0.15
  for (const [a, b] of pylonBeams()) {
    for (const [w, c, al] of [[C.beamW * 2.4, '#ffb020', 0.22], [C.beamW, '#ffb020', 0.75], [C.beamW * 0.3, '#ffffff', 0.9]]) {
      ctx.strokeStyle = c
      ctx.globalAlpha = al * flick
      ctx.lineWidth = w
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 3
  ctx.strokeStyle = '#8891a8'
  for (const e of G.enemies) {
    const p = e.pair
    if (e.type !== 'pylon' || e.dead || !p?.rebuilding) continue
    const gone = p.members.findIndex((m) => m.dead)
    if (gone < 0) continue
    const [x, y] = pylonSpot(p, gone)
    ctx.setLineDash([10, 10])
    ctx.beginPath()
    ctx.moveTo(e.x, e.y)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.rebuild / C.rebuild))
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
function drawEnemy(e) {
  if (e.spawnT > 0) {
    const k = clamp(e.spawnT / 0.75, 0, 1)
    worldT()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = SHAPES[e.type]?.color ?? '#fff'
    ctx.globalAlpha = 1 - k
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r * (1 + k * 2.5), 0, TAU)
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    if (e.type === 'eye') return drawEye(e, 1 - k)
    if (e.type !== 'well') blit(sprite(e.type), e.x, e.y, e.angle, 1, (1 - k) * 0.7)
    return
  }
  if (e.segs) {
    const key = e.type === 'serpent' ? 'serpseg' : 'seg'
    const base = SHAPES[key].r
    for (let i = e.segs.length - 1; i >= 0; i--) {
      const s = e.segs[i]
      blit(sprite(key), s.x, s.y, e.t * 2 + i * 0.3, s.r / base)
    }
  }
  if (e.type === 'well') return drawWell(e)
  if (e.type === 'eye') return drawEye(e, 1)
  let scale = 1
  if (e.type === 'seeker') scale = 1 + Math.sin(e.t * 8) * 0.12
  if (e.type === 'hexcore') scale = 1 + Math.sin(e.t * 3) * 0.03
  const key = e.type === 'hermit' && e.shut > 0.5 ? 'hermit_shut' : e.type === 'carapace' && e.plates < 4 ? 'carapace_' + e.plates : e.type
  blit(sprite(key, e.hitFlash > 0 && (!(e.boss || e.bossPart) || Math.floor(e.t * 30) % 3 === 0)), e.x, e.y, e.angle, scale)
  if (e.type === 'tank' && e.shield > 0) {
    worldT()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#bcd4ff'
    ctx.lineWidth = 4
    ctx.globalAlpha = 0.8
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r + 8, e.angle - 0.85, e.angle + 0.85)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  if (e.type === 'lancer' && e.fireCd < 0.4) {
    worldT()
    ctx.strokeStyle = '#ff4040'
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(e.x, e.y)
    ctx.lineTo(e.x + Math.cos(e.angle) * 120, e.y + Math.sin(e.angle) * 120)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  if (e.invuln) {
    worldT()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#ffffff'
    ctx.globalAlpha = 0.5 + Math.sin(e.t * 8) * 0.2
    ctx.lineWidth = 3
    ctx.setLineDash([14, 10])
    ctx.lineDashOffset = -e.t * 40
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r + 14, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

function drawWorld() {
  const P = G.P
  // Singularities.
  worldT()
  for (const h of G.holes) {
    const r = 26 + Math.sin(G.time * 10) * 3
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(h.x, h.y, r, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#c38bff'
    ctx.lineWidth = 3
    ctx.globalAlpha = Math.min(1, h.life)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  // Geoms.
  const gs = sprite('geom')
  for (const g of G.geoms) {
    if (g.life < 2 && Math.floor(g.life * 10) % 2) continue
    blit(gs, g.x, g.y, g.a)
  }
  // Afterimage trail.
  if (P.trail.length > 1) {
    worldT()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = P.ship.glow
    ctx.lineWidth = 10
    ctx.globalAlpha = 0.35
    ctx.beginPath()
    P.trail.forEach((t, i) => (i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y)))
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  drawPylonBeams()
  for (const e of G.enemies) if (!e.dead) drawEnemy(e)
  for (const e of G.enemies) if (!e.dead && e.elite) drawEliteOverlay(e)
  // Frostbite: frozen enemies get an icy ring.
  worldT()
  ctx.strokeStyle = '#bff4ff'
  ctx.lineWidth = 3
  for (const e of G.enemies) {
    if (e.dead || !(e.freeze > 0)) continue
    ctx.globalAlpha = Math.min(1, e.freeze * 2) * 0.8
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.r + 6, 0, TAU)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  // Elite cores: a spinning diamond in the elite's colour, inside a pulsing ring.
  for (const c of G.cores) {
    blit(sprite('geom'), c.x, c.y, c.a, 2.6)
    worldT()
    ctx.strokeStyle = c.color
    ctx.lineWidth = 3
    ctx.globalAlpha = 0.6 + Math.sin(G.time * 10) * 0.3
    ctx.beginPath()
    ctx.arc(c.x, c.y, 24 + Math.sin(G.time * 6) * 4, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  if (G.beacon) drawBeacon(G.beacon)
  drawMines()

  // Player bullets.
  worldT()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (const b of G.bullets) {
    const sp = Math.hypot(b.vx, b.vy) || 1
    const len = Math.min(22, sp * 0.02) * b.w
    const tx = b.x - (b.vx / sp) * len
    const ty = b.y - (b.vy / sp) * len
    ctx.strokeStyle = b.color
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 7 * b.w
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(tx, ty)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.2 * b.w
    ctx.stroke()
  }
  // Laser beam.
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  // Enemy bullets.
  const eb = sprite('ebullet')
  for (const b of G.ebullets) blit(eb, b.x, b.y, 0, b.r / 7)

  // Passives.
  for (const p of P.passives) {
    if (p.id === 'orbit' && p.pos && P.alive) for (const b of p.pos) blit(sprite('blade'), b.x, b.y, b.a + Math.PI / 2)
  }
  if (P.alive) for (const d of P.drones) blit(sprite('drone'), d.x, d.y, d.a)
  for (const t of G.turrets) blit(sprite('turret'), t.x, t.y, t.a, 1.3, t.life < 3 ? 0.4 + 0.6 * (Math.floor(t.life * 6) % 2) : 1)
  worldT()
  if (barraging()) {
    // Interceptor Barrage: a pulsing ring around the ship.
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = P.ship.glow
    ctx.globalAlpha = 0.5 + Math.sin(G.time * 24) * 0.2
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(P.x, P.y, 30 + Math.sin(G.time * 12) * 3, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  // Echo: the ghost ship, a moment behind.
  if (P.ghost && P.alive) blit(sprite('ship-' + P.ship.id), P.ghost.x, P.ghost.y, P.angle, 1.1, 0.35)
  // Mod states worth seeing at a glance: Last Stand (red pulse), Comet (a bright ram glow), Steady Aim (locked on).
  worldT()
  ctx.globalCompositeOperation = 'lighter'
  if (P.alive && lastStand()) {
    ctx.strokeStyle = '#ff4040'
    ctx.globalAlpha = 0.45 + Math.sin(G.time * 14) * 0.25
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(P.x, P.y, 36 + Math.sin(G.time * 7) * 3, 0, TAU)
    ctx.stroke()
  }
  if (P.alive && G.pact) {
    // A pact: a red ring and what it costs, until it pays.
    ctx.strokeStyle = '#ff4d6d'
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(P.x, P.y, 44, -Math.PI / 2, -Math.PI / 2 + (TAU * G.pact.t) / G.pact.T)
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.9
    text(pactDef(G.pact.id).hud, P.x, P.y + 72, 24, '#ff8a8a', 'center', 700)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 1
  }
  if (P.alive && P.comet) {
    ctx.strokeStyle = '#ffffff'
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(P.x, P.y, 20, 0, TAU)
    ctx.stroke()
  }
  if (P.alive && P.mods.has('steady') && !P.moving) {
    ctx.strokeStyle = '#ffe866'
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + G.time
      ctx.beginPath()
      ctx.arc(P.x, P.y, 44, a, a + 0.6)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'

  // Player.
  if (P.alive && !(P.inv > 0 && Math.floor(P.inv * 12) % 2)) {
    blit(sprite('ship-' + P.ship.id), P.x, P.y, P.angle, 1.1)
    if (P.shield > 0) {
      worldT()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#5ee0ff'
      ctx.globalAlpha = 0.45 + Math.sin(G.time * 6) * 0.15
      ctx.lineWidth = 2 + P.shield
      ctx.beginPath()
      ctx.arc(P.x, P.y, 26, 0, TAU)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  if (P.alive) {
    // Aim reticle.
    worldT()
    ctx.strokeStyle = P.ship.glow
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    const ax = P.x + Math.cos(P.aim) * 60
    const ay = P.y + Math.sin(P.aim) * 60
    ctx.beginPath()
    ctx.arc(ax, ay, 5, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
}

/** A running pact under the wave line: its name and time left, a bar, and what it pays. */
function drawPactPanel(y) {
  const p = pactDef(G.pact.id)
  const pw = 520
  const x = W / 2 - pw / 2
  panel(x, y, pw, 94, '#ff4d6d', 'rgba(40,8,18,0.86)')
  text(p.name.toUpperCase(), x + 16, y + 30, 24, '#ff4d6d', 'left')
  text(mmss(Math.ceil(G.pact.t)), x + pw - 16, y + 30, 24, '#ffffff', 'right')
  ctx.fillStyle = '#3a1420'
  ctx.fillRect(x + 16, y + 42, pw - 32, 8)
  ctx.fillStyle = '#ff4d6d'
  ctx.fillRect(x + 16, y + 42, ((pw - 32) * G.pact.t) / G.pact.T, 8)
  text(p.reward, x + pw / 2, y + 80, fitSize(p.reward, pw - 32, 24), '#ffc93c', 'center', 600)
}
function drawHud() {
  const P = G.P
  screenT()
  ctx.textBaseline = 'alphabetic'
  // Score + multiplier.
  text(fmt(G.score), 48, 68, 34, '#ffffff', 'left')
  text(`×${G.mult}`, 48, 100, 26, '#d8ff3a', 'left')
  // Progress to the next multiplier step; turns red just before it decays.
  const grace = syn('harvest') >= 2 ? TUNING.mult.graceHarvest : TUNING.mult.grace
  const warn = G.mult > 1 && G.multT > grace - 1.5
  ctx.fillStyle = 'rgba(255,255,255,0.15)'
  ctx.fillRect(104, 90, 90, 6)
  ctx.fillStyle = warn && Math.floor(clock * 8) % 2 ? '#ff4040' : '#d8ff3a'
  ctx.fillRect(104, 90, G.mult >= multCap() ? 90 : (90 * G.multProg) / TUNING.mult.perStep, 6)
  // Wave.
  const isBoss = G.wave === 10
  if (G.endless) {
    text(`ENDLESS  ·  ${mmss(G.time)}  ·  THREAT ${G.tier + 1}`, W / 2, 62, 24, sector().accent)
    // XP bar: fills from geoms, a full bar opens a draft.
    const bw = 420
    const x = W / 2 - bw / 2
    ctx.fillStyle = 'rgba(0,0,0,0.6)'
    ctx.fillRect(x, 76, bw, 10)
    ctx.fillStyle = '#d8ff3a'
    ctx.fillRect(x, 76, (bw * Math.min(1, G.xp / G.xpNext)), 10)
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(x, 76, bw, 10)
    text(`LV ${G.level}`, x - 14, 88, 24, '#d8ff3a', 'right')
    if (upgradeShown()) {
      // Mouse and touch: a button under the bar (tap it when it's safe).
      button(UPGRADE_BTN, `UPGRADE ×${G.pending}`, '#d8ff3a')
    } else if (G.pending > 0 && !touchy()) {
      ctx.globalAlpha = 0.7 + Math.sin(clock * 6) * 0.3
      text(`${onPhone() ? 'PAUSE ›' : input.label('y')}  UPGRADE${G.pending > 1 ? ` ×${G.pending}` : ''}`, x + bw + 14, 88, 24, '#d8ff3a', 'left')
      ctx.globalAlpha = 1
    }
  } else {
    text(isBoss ? `SECTOR ${G.sector}  ·  BOSS` : `SECTOR ${G.sector}  ·  WAVE ${G.wave}/10`, W / 2, 62, 24, sector().accent)
    // A hot wave says so, and what it pays.
    if (G.hot && !G.boss) text('HOT WAVE  ·  RARE DRAFT AFTER', W / 2, 92, 24, '#ff7a2f')
    if (G.bounty > 0 && !G.boss) text(`ELITE CORE ×${G.bounty}  ·  BONUS DRAFT AFTER`, W / 2, G.hot ? 120 : 92, 24, '#ffc93c')
  }
  // What's at stake right now: bonus drafts after the wave, a beacon and a pact.
  let ry = G.endless ? (upgradeShown() ? 184 : 122) : G.boss ? 150 : 92 + (G.hot ? 28 : 0) + (G.bounty > 0 ? 28 : 0)
  if (!G.endless && G.bonus.length && !G.boss) {
    text(`BONUS DRAFT${G.bonus.length > 1 ? ` ×${G.bonus.length}` : ''}  ·  AFTER THIS WAVE`, W / 2, ry, 24, '#ffc93c')
    ry += 28
  }
  if (G.beacon) {
    text(G.beacon.inside ? 'HOLD THE BEACON  ·  THE SWARM IS COMING' : `A BEACON IS OUT THERE  ·  GONE IN ${mmss(Math.ceil(G.beacon.life))}`, W / 2, ry, 24, '#ffc93c')
    ry += 28
  }
  if (G.pact) drawPactPanel(ry - 12)
  if (G.boss && !G.boss.dead && G.boss.spawnT <= 0) {
    const b = G.boss
    const bw = 520
    const x = W / 2 - bw / 2
    ctx.fillStyle = 'rgba(0,0,0,0.6)'
    ctx.fillRect(x, 76, bw, 14)
    ctx.fillStyle = b.invuln ? '#8891a8' : '#ff4040'
    ctx.fillRect(x, 76, (bw * Math.max(0, b.hp)) / b.maxHp, 14)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.strokeRect(x, 76, bw, 14)
    text(b.invuln ? `${b.name}  ·  DESTROY THE TURRETS` : b.name, W / 2, 118, 24, '#ffffff')
  }
  // Hull, shields, bombs, geoms (top right).
  const rx = W - 48
  for (let i = 0; i < P.maxHp; i++) {
    const x = rx - i * 34 - 12
    blit(sprite('ship-' + P.ship.id), x, 58, -Math.PI / 2, 0.85, i < P.hp ? 1 : 0.18)
  }
  screenT()
  ctx.globalAlpha = 1
  let line2 = ''
  for (let i = 0; i < P.bombs; i++) line2 += '● '
  if (!P.ship.noBombs) text(`BOMB ${line2 || '–'}`.trim(), rx, 104, 24, '#ffffff', 'right')
  if (P.shield > 0) text(`SHIELD ×${P.shield}`, rx, 168, 24, '#5ee0ff', 'right')

  // Weapon slots (bottom left).
  const y = H - 92
  let x = 48
  P.weapons.forEach((w, i) => {
    const def = WEAPONS[w.id]
    const active = true
    ctx.globalAlpha = active ? 1 : 0.5
    ctx.font = `700 24px ${FONT}`
    const label = `${def.name}`
    const tw = ctx.measureText(label).width + 30
    panel(x, y, tw, 52, active ? def.color : '#55607a', 'rgba(4,6,16,0.7)')
    text(label, x + 15, y + 30, 24, active ? def.color : '#aab', 'left')
    for (let l = 0; l < MAX_LVL; l++) {
      ctx.fillStyle = l < w.lvl ? def.color : 'rgba(255,255,255,0.15)'
      ctx.fillRect(x + 15 + l * 14, y + 39, 10, 5)
    }
    x += tw + 12
  })
  ctx.globalAlpha = 1
  if (!P.ship.noBombs) {
    // Bomb: a button for mouse and touch, a prompt chip for everyone else (Space bombs on a keyboard).
    if (touchy()) button(BOMB_BTN, `BOMB${P.bombs ? '' : ' –'}`, P.bombs ? sector().accent : '#55607a')
    else drawPrompts(ctx, input, [[input.mode === 'keyboard' ? 'a' : 'rt', 'Bomb']], { x: W - 48, y: H - 48, align: 'right', size: 22 * cfg.textScale, color: '#aab3cc', font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` })
  }
  drawAbilityHud()
  if (screen === 'playing') {
    // Pause button (mouse and touch), bottom centre.
    drawPauseButton(PAUSE_BTN)
    if (input.mode === 'mouse' && input.pointer.active) drawCrosshair()
  }
  // Active synergies (top left, under the multiplier).
  let sy = 132
  for (const f of Object.keys(FAMILIES)) {
    if (!syn(f)) continue
    text(`${FAMILIES[f].name} ${ROMAN[syn(f)]}`, 48, sy, 24, FAMILIES[f].color, 'left', 700)
    sy += 28
  }
  const n = G.synNote
  if (n && screen === 'playing') {
    // Clear of the UPGRADE button and of the beacon and pact lines above.
    const ny = Math.max(168 + (upgradeShown() ? 30 : 0), G.pact ? ry + 124 : ry + 16)
    ctx.globalAlpha = Math.min(1, n.t)
    text(n.text, W / 2, ny, 30, n.color)
    text(n.sub, W / 2, ny + 34, 24, '#ffffff', 'center', 600)
    ctx.globalAlpha = 1
  }
}

/** The two-bar pause button (mouse and touch). */
function drawPauseButton(r) {
  panel(r.x, r.y, r.w, r.h, input.mode === 'mouse' && inside(uiPointer(), r) ? '#ffffff' : '#55607a', 'rgba(8,10,22,0.7)', 2)
  ctx.fillStyle = '#ffffff'
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  ctx.fillRect(cx - 10, cy - 12, 7, 24)
  ctx.fillRect(cx + 3, cy - 12, 7, 24)
}

/** Ability button, name and cooldown bar (bottom right, above the bomb prompt). */
function drawAbilityHud() {
  const P = G.P
  const A = P.abil
  const C = TUNING.ability[P.ship.ability]
  const x = W - 48 - 220
  const y = P.ship.noBombs ? H - 76 : H - 112
  let fill
  if (A.t > 0) fill = P.ship.ability === 'barrage' ? A.t / (C.t + C.maxAdd) : 1
  else fill = 1 - Math.max(0, A.cd) / (C.cd * abilityCdMul())
  const ready = A.cd <= 0
  ctx.fillStyle = 'rgba(0,0,0,0.6)'
  ctx.fillRect(x, y + 6, 220, 8)
  ctx.fillStyle = ready ? P.ship.glow : '#55607a'
  ctx.fillRect(x, y + 6, 220 * clamp(fill, 0, 1), 8)
  if (touchy()) button(ABILITY_BTN, P.ship.abilityName.toUpperCase(), ready ? P.ship.glow : '#55607a', A.t > 0)
  else text(`${input.label('lt')} ${P.ship.abilityName}`, W - 48, y, 24, ready ? '#ffffff' : '#8891a8', 'right', 700)
}

/** Endless: arrows at the screen edge pointing to enemies that are off screen but close. */
function drawRadar() {
  screenT()
  ctx.fillStyle = '#ff4060'
  let n = 0
  for (const e of G.enemies) {
    if (e.dead || n > 60) continue
    const sx = e.x - cam.x
    const sy = e.y - cam.y
    if (sx > -e.r && sx < W + e.r && sy > -e.r && sy < H + e.r) continue
    const ex = clamp(sx, 14, W - 14)
    const ey = clamp(sy, 14, H - 14)
    const d = Math.hypot(sx - ex, sy - ey)
    // Elites and a wave's last stragglers are always marked, however far away.
    const always = e.elite || G.straggle
    const range = always ? 4000 : TUNING.endless.radarRange
    if (d > range) continue
    n++
    const a = Math.atan2(sy - ey, sx - ex)
    ctx.globalAlpha = always ? 0.9 : 0.8 * (1 - d / range) + 0.1
    ctx.fillStyle = e.elite ? ELITES[e.type.slice(2)].color : '#ff4060'
    const s = e.elite ? 14 : 8
    ctx.beginPath()
    ctx.moveTo(ex + Math.cos(a) * s, ey + Math.sin(a) * s)
    ctx.lineTo(ex + Math.cos(a + 2.4) * s, ey + Math.sin(a + 2.4) * s)
    ctx.lineTo(ex + Math.cos(a - 2.4) * s, ey + Math.sin(a - 2.4) * s)
    ctx.fill()
  }
  // The beacon, wherever it is: a big gold arrow at the edge.
  const b = G.beacon
  if (b) {
    const sx = b.x - cam.x
    const sy = b.y - cam.y
    if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) {
      const ex = clamp(sx, 20, W - 20)
      const ey = clamp(sy, 20, H - 20)
      const a = Math.atan2(sy - ey, sx - ex)
      ctx.globalAlpha = 0.7 + Math.sin(clock * 6) * 0.3
      ctx.fillStyle = '#ffc93c'
      ctx.beginPath()
      ctx.moveTo(ex + Math.cos(a) * 18, ey + Math.sin(a) * 18)
      ctx.lineTo(ex + Math.cos(a + 2.4) * 18, ey + Math.sin(a + 2.4) * 18)
      ctx.lineTo(ex + Math.cos(a - 2.4) * 18, ey + Math.sin(a - 2.4) * 18)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

function drawBanner() {
  const W = BW
  const H = BH
  const b = G?.banner
  if (!b) return
  screenT()
  const a = Math.min(1, b.t * 2)
  ctx.globalAlpha = a
  glowText(b.text, W / 2, 330, 76, b.color)
  if (b.sub) text(b.sub, W / 2, 380, 28, '#ffffff', 'center', 600)
  ctx.globalAlpha = 1
}

/** Darken the whole view (not just the menu box). */
function dim(a = 0.65) {
  const was = ui
  ui = false
  screenT()
  ctx.fillStyle = `rgba(0,0,6,${a})`
  ctx.fillRect(0, 0, W, H)
  ui = was
  screenT()
}

function drawIcon(icon, x, y, color, t) {
  const map = { blaster: 'player', mortar: 'splitter', orbit: 'blade', drones: 'drone' }
  const key = map[icon] ?? 'geom'
  blit(sprite(key), x, y, key === 'player' || key === 'drone' ? -Math.PI / 2 : t, 2.4)
  screenT()
}
// Card glyphs, drawn once per glyph and colour (with their glow on High) and reused.
const glyphCache = {}
function glyphSprite(id, color, size = 84) {
  const low = lowGfx()
  const k = `${id}|${color}|${size}|${low ? 1 : 0}`
  if (glyphCache[k]) return glyphCache[k]
  const pad = low ? 6 : 18
  const c = document.createElement('canvas')
  c.width = c.height = (size + pad * 2) * SS
  const g = c.getContext('2d')
  g.scale(SS, SS)
  if (!low) {
    g.shadowColor = color
    g.shadowBlur = 14
  }
  drawGlyph(g, id, size / 2 + pad, size / 2 + pad, size, color, 6)
  if (!low) {
    g.shadowBlur = 0
    drawGlyph(g, id, size / 2 + pad, size / 2 + pad, size, '#ffffff', 2)
  }
  return (glyphCache[k] = c)
}

/** "Moving: 30% slower fire." → "But moving: 30% slower fire." */
const butLine = (con) => 'But ' + con[0].toLowerCase() + con.slice(1)
/** Size a line of text down (to 24 at the least) until it fits maxW. */
function fitSize(str, maxW, size, weight = 700) {
  for (; size > 24; size -= 2) {
    ctx.font = `${weight} ${size}px ${FONT}`
    if (ctx.measureText(str).width <= maxW) break
  }
  return size
}
const fitsAt24 = (str, maxW) => {
  ctx.font = `700 24px ${FONT}`
  return ctx.measureText(str).width <= maxW
}
/** One draft card in rect r: a band with its kind and rarity, the icon, name, text, a red "But…" line, its family. */
function drawCard(c, r, sel, appear) {
  const info = cardInfo(c)
  const { x, w } = r
  const ext = sel ? DRAFT_EXT : 0
  const h = r.h - ext
  const y = r.y + (1 - appear) * 60
  ctx.globalAlpha = appear
  const rc = info.band ?? RARITY[c.rarity].color
  const tint = info.band ? (sel ? 'rgba(48,14,24,0.97)' : 'rgba(30,8,16,0.94)') : sel ? 'rgba(18,22,48,0.97)' : 'rgba(8,10,26,0.94)'
  panel(x, y, w, r.h, sel ? '#ffffff' : rc, tint, sel ? 4 : 2)
  // Band: what kind of card it is, and its rarity (or how long a pact lasts) when there's room.
  ctx.fillStyle = rc
  ctx.fillRect(x, y, w, 42)
  ctx.font = `700 24px ${FONT}`
  const rn = info.tag ?? RARITY[c.rarity].name
  const roomy = ctx.measureText(info.kind).width + ctx.measureText(rn).width + 44 <= w
  text(info.kind, roomy ? x + 16 : x + w / 2, y + 30, 24, '#05060f', roomy ? 'left' : 'center')
  if (roomy) text(rn, x + w - 16, y + 30, 24, '#05060f', 'right')
  // The text decides how much room the icon gets.
  const tw = w - 44
  const desc = info.desc ? wrap(info.desc, tw, 24) : []
  const con = info.con ? wrap(butLine(info.con), tw, 24, 700) : info.bad ? wrap(info.bad, tw, 24, 700) : []
  const then = info.then ? wrap(info.then, tw, 24, 700) : []
  const parts = info.parts ? wrap(info.parts, tw, 24, 700) : []
  // Up to 5 lines: a big icon. Up to 7: a small one. More (narrow Wide Draft cards): no icon.
  const lines = parts.length + desc.length + con.length + then.length
  const fit = lines <= 5 ? 0 : lines <= 7 ? 1 : 2
  const iy = y + (fit ? 82 : 100)
  if (fit === 2) {
    // no room for the icon
  } else if (info.glyph) blit(glyphSprite(info.glyph, info.color, fit ? 56 : 84), x + w / 2, iy, 0, 1, appear)
  else {
    drawIcon(info.icon, x + w / 2, iy, info.color, G.draft.t)
    ctx.globalAlpha = appear
  }
  screenT()
  ctx.globalAlpha = appear
  let ty = y + [182, 150, 84][fit]
  text(info.name, x + w / 2, ty, fitSize(info.name, tw, 30), '#ffffff')
  ty += 36
  for (const l of parts) {
    text(l, x + w / 2, ty, 24, '#ffc93c', 'center', 700)
    ty += 30
  }
  for (const l of desc) {
    text(l, x + w / 2, ty, 24, '#c8d0e8', 'center', 600)
    ty += 30
  }
  ty += 4
  for (const l of con) {
    text(l, x + w / 2, ty, 24, '#ff8a8a', 'center', 700)
    ty += 30
  }
  if (then.length) ty += 4
  for (const l of then) {
    text(l, x + w / 2, ty, 24, '#ffc93c', 'center', 700)
    ty += 30
  }
  if (info.footer) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(x + 2, y + h - 54, w - 4, 1)
    const ft = fitsAt24(info.footer, w - 24) ? info.footer : (info.footerShort ?? info.footer)
    text(ft, x + w / 2, y + h - 20, fitSize(ft, w - 24, 24), rc, 'center', 700)
  }
  // Family: how many you hold, what this adds, and a star when it reaches the next tier.
  const f = cardFam(c)
  if (f) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(x + 2, y + h - 54, w - 4, 1)
    const have = G.famCount[f] || 0
    const gain = famGain(c)
    const next = FAMILY_TIERS.find((t) => t > have)
    const star = gain && next && have + gain >= next
    const tail = ` ${have}${gain ? ' → ' + (have + gain) : ''}${star ? ' ★' : ''}`
    // Narrow cards (five in a row) use the family's short name, as the strip below does.
    const long = `◆ ${FAMILIES[f].name}${tail}`
    const label = fitsAt24(long, w - 24) ? long : `◆ ${FAMILIES[f].name.slice(0, 3)}${tail}`
    text(label, x + w / 2, y + h - 20, fitSize(label, w - 24, 24), FAMILIES[f].color, 'center', 700)
  }
  if (sel) drawCardPick(c, f, x, y + h, w, rc)
  ctx.globalAlpha = 1
}

/** Under the selected card: what its family's next tier gives, then the band that picks it. */
function drawCardPick(c, f, x, y, w, color) {
  if (f) {
    const F = FAMILIES[f]
    const have = G.famCount[f] || 0
    const next = FAMILY_TIERS.findIndex((t) => t > have)
    const unlock = next >= 0 && have + famGain(c) >= FAMILY_TIERS[next]
    const line = next < 0 ? `${F.name} is maxed: every bonus is on` : unlock ? `★ Unlocks ${ROMAN[next + 1]}: ${F.bonus[next]}` : `At ${FAMILY_TIERS[next]}: ${F.bonus[next]}`
    let lines = wrap(line, w - 28, 24, 600)
    if (lines.length > 2) lines = [lines[0], lines[1].replace(/\s*\S*$/, '…')]
    const ty = y + (lines.length === 1 ? 38 : 24)
    lines.forEach((l, i) => text(l, x + w / 2, ty + i * 27, 24, unlock ? '#ffc93c' : '#c8d0e8', 'center', 600))
  }
  const by = y + DRAFT_EXT - 34
  ctx.fillStyle = color
  ctx.fillRect(x + 4, by, w - 8, 30)
  if (touchy()) {
    const label = input.mode === 'mouse' ? 'CLICK TO PICK' : fitsAt24('TAP AGAIN TO PICK', w - 24) ? 'TAP AGAIN TO PICK' : 'TAP AGAIN'
    text(label, x + w / 2, by + 24, 24, '#05060f')
  } else {
    const label = `${input.label('a').toUpperCase()}  ·  PICK`
    text(label, x + w / 2, by + 24, fitSize(label, w - 24, 24), '#05060f')
  }
}

const ROUTE_TEXT = {
  normal: { band: 'AS PLANNED', glyph: 'fam-kinetic', color: '#8fb3ff', name: 'Normal wave', desc: (n) => [`Wave ${n}, as planned.`], reward: 'Then your usual draft.' },
  hot: { band: 'HOT WAVE', glyph: 'meltdown', color: '#ff7a2f', name: 'Hot wave', desc: () => ['An extra elite and a 30% bigger swarm.'], reward: 'Reward: a rare-or-better draft and +1 reroll.' }
}
/** Between waves: take the next one as planned, or hot. */
function drawRoute(d) {
  glowText('NEXT WAVE', BW / 2, 112, 52, '#ff7a2f')
  text(touchText('Pick how it comes: tap a card, then tap it again', 'Pick how it comes'), BW / 2, 152, 24, '#c8d0e8', 'center', 600)
  d.cards.forEach((c, i) => {
    const R = ROUTE_TEXT[c.route]
    const sel = i === d.sel
    const r = draftCardRect(i, 2, sel)
    const appear = clamp(d.t * 4 - i * 0.3, 0, 1)
    const y = r.y + (1 - appear) * 60
    ctx.globalAlpha = appear
    panel(r.x, y, r.w, r.h, sel ? '#ffffff' : R.color, sel ? 'rgba(18,22,48,0.97)' : 'rgba(8,10,26,0.94)', sel ? 4 : 2)
    ctx.fillStyle = R.color
    ctx.fillRect(r.x, y, r.w, 42)
    text(R.band, r.x + r.w / 2, y + 30, 24, '#05060f')
    blit(glyphSprite(R.glyph, R.color), r.x + r.w / 2, y + 112, 0, 1, appear)
    screenT()
    ctx.globalAlpha = appear
    text(R.name, r.x + r.w / 2, y + 206, 34, '#ffffff')
    let ty = y + 250
    for (const l of R.desc(G.wave + 1).flatMap((s) => wrap(s, r.w - 48, 24))) {
      text(l, r.x + r.w / 2, ty, 24, '#c8d0e8', 'center', 600)
      ty += 30
    }
    ty += 10
    for (const l of wrap(R.reward, r.w - 48, 24, 700)) {
      text(l, r.x + r.w / 2, ty, 24, c.route === 'hot' ? '#ffc93c' : '#8891a8', 'center', 700)
      ty += 30
    }
    ctx.globalAlpha = 1
  })
  if (touchy()) {
    button(DRAFT_BTN.pick, 'GO', '#ff7a2f')
    drawPauseButton(DRAFT_PAUSE_BTN)
  } else drawPrompts(ctx, input, [['a', 'Choose'], ['menu', 'Pause']], { y: 756, size: 22 * cfg.textScale, font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` })
}

function drawDraft() {
  const W = BW
  const d = G.draft
  dim(0.8)
  if (d.route) return drawRoute(d)
  const K = DRAFT_KINDS[d.kind]
  const banked = G.pending ? `  ·  ${G.pending} more banked` : ''
  const sub = K.sub ?? (G.endless ? `Level ${G.level}${banked}` : `Sector ${G.sector}  ·  wave ${G.wave} cleared`)
  glowText(K.title, W / 2, 112, 52, K.color ?? sector().accent)
  text(sub, W / 2, 152, 24, '#c8d0e8', 'center', 600)
  const n = d.cards.length
  // The selected card last, so its raised edge draws over its neighbours.
  const order = d.cards.map((_, i) => i).sort((a, b) => (a === d.sel) - (b === d.sel))
  for (const i of order) drawCard(d.cards[i], draftCardRect(i, n, i === d.sel), i === d.sel, clamp(d.t * 4 - i * 0.3, 0, 1))
  if (!n) text('No upgrades left!', W / 2, 400, 32, '#ffffff')
  // The cards carry the family detail now; below them only the actions, quiet.
  if (touchy()) {
    if (n) {
      smallButton(DRAFT_BTN.reroll, 'Reroll', `${G.rerolls} left`, G.rerolls > 0)
      smallButton(DRAFT_BTN.banish, 'Banish', `${G.banishes} left`, G.banishes > 0)
      smallButton(DRAFT_BTN.skip, 'Skip', '+1 reroll', true)
    } else button(DRAFT_BTN.pick, 'CONTINUE', sector().accent)
    drawPauseButton(DRAFT_PAUSE_BTN)
  } else
    drawPrompts(
      ctx,
      input,
      n
        ? [
            ['y', `Reroll (${G.rerolls})`],
            ['x', `Banish (${G.banishes})`],
            ['b', 'Skip: +1 reroll'],
            ['menu', 'Pause']
          ]
        : [
            ['a', 'Continue'],
            ['menu', 'Pause']
          ],
      { y: 760, size: 22 * cfg.textScale, font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` }
    )
}

/** A quiet draft action: grey outline, white name, its count in grey. */
function smallButton(r, label, sub, on) {
  const hover = input.mode === 'mouse' && inside(uiPointer(), r)
  panel(r.x, r.y, r.w, r.h, hover ? '#ffffff' : '#3a4360', 'rgba(8,10,22,0.85)', 2)
  ctx.font = `700 24px ${FONT}`
  const lw = ctx.measureText(label + '  ').width
  ctx.font = `600 24px ${FONT}`
  const sw = ctx.measureText(sub).width
  const x0 = r.x + r.w / 2 - (lw + sw) / 2
  text(label, x0, r.y + r.h / 2 + 8, 24, on ? '#eef0f5' : '#55607a', 'left', 700)
  text(sub, x0 + lw, r.y + r.h / 2 + 8, 24, '#8891a8', 'left', 600)
}

/** A menu.js menu drawn in the title's look: square neon panels, the focused one white with a ▶. */
function drawNeonMenu(menu, size = 28) {
  menu.items.forEach((it, i) => {
    const sel = it === menu.selected
    const r = menu.rect(i)
    panel(r.x, r.y, r.w, r.h, sel ? '#ffffff' : '#55607a', sel ? 'rgba(20,26,40,0.96)' : 'rgba(8,10,22,0.88)', sel ? 4 : 2)
    text(it.label, r.x + 28, r.y + r.h / 2 + size * 0.36, size, sel ? '#ffffff' : '#aab3cc', 'left')
    if (sel) text('▶', r.x + r.w - 26, r.y + r.h / 2 + 9, 24, '#d8ff3a', 'right')
  })
}

/** The build as chips: weapons and passives with their level, then mods (fusions starred) in their family's colour. */
function buildChips() {
  const P = G.P
  const out = []
  for (const w of P.weapons) out.push({ label: `${WEAPONS[w.id].name} LV ${w.lvl}`, color: WEAPONS[w.id].color })
  for (const p of P.passives) out.push({ label: `${PASSIVES[p.id].name} LV ${p.lvl}`, color: PASSIVES[p.id].color })
  for (const id of P.mods) {
    const m = modDef(id)
    out.push({ label: (m.fusion ? '★ ' : '') + m.name, color: m.fusion ? '#ffc93c' : FAMILIES[m.fam].color, glyph: id })
  }
  return out
}
/** Chips that wrap in maxW, at most maxRows rows (then "+N more"). Returns the height used. */
function drawChips(chips, x0, y0, maxW, maxRows) {
  const h = 38
  let x = x0
  let y = y0
  let row = 0
  ctx.font = `700 24px ${FONT}`
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i]
    const w = ctx.measureText(c.label).width + 24
    if (x + w > x0 + maxW && x > x0) {
      row++
      x = x0
      y += h + 10
    }
    const rest = chips.length - i
    if (row === maxRows - 1 && rest > 1 && x + w + 110 > x0 + maxW) {
      text(`+${rest} more`, x + 6, y + 27, 24, '#8891a8', 'left', 600)
      return y + h - y0
    }
    if (row >= maxRows) return y - y0
    ctx.strokeStyle = c.color
    ctx.lineWidth = 2
    ctx.strokeRect(x, y, w, h)
    text(c.label, x + 12, y + 27, 24, c.color, 'left', 700)
    x += w + 10
  }
  return y + h - y0
}
const reachedFamilies = () =>
  Object.keys(FAMILIES)
    .filter((f) => syn(f))
    .map((f) => `${FAMILIES[f].name} ${ROMAN[syn(f)]}`)

/** The seven families, two to a row: how many cards of each you hold toward the next tier, and the tiers reached. Returns the y below it. */
function drawFamilyGrid(x0, y0, w) {
  const fams = Object.keys(FAMILIES)
  const cw = (w - 16) / 2
  fams.forEach((f, i) => {
    const x = x0 + (i % 2) * (cw + 16)
    const y = y0 + Math.floor(i / 2) * 40
    const have = G.famCount[f] || 0
    const next = FAMILY_TIERS.find((t) => t > have)
    ctx.globalAlpha = have ? 1 : 0.45
    text(FAMILIES[f].name, x, y, 24, FAMILIES[f].color, 'left', 700)
    text(next ? `${have}/${next}` : `${have} MAX`, x + cw, y, 24, have ? '#eef0f5' : '#8891a8', 'right', 600)
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = t < syn(f) ? FAMILIES[f].color : 'rgba(255,255,255,0.18)'
      ctx.fillRect(x + t * 16, y + 8, 12, 4)
    }
  })
  ctx.globalAlpha = 1
  return y0 + Math.ceil(fams.length / 2) * 40
}

function drawPause() {
  const W = BW
  const H = BH
  dim(0.78)
  glowText('PAUSED', W / 2, 150, 72, sector().accent)
  drawNeonMenu(pauseMenu)
  // The build: ship, families reached, then every weapon, passive and mod as a chip.
  const x = 660
  const y = 230
  const w = 500
  const h = 440
  panel(x, y, w, h, '#55607a', 'rgba(8,10,22,0.9)')
  text('YOUR BUILD', x + 24, y + 40, 24, '#8891a8', 'left', 700)
  const P = G.P
  text(`${P.ship.name}  ·  ${P.hp}/${P.maxHp} HP${P.shield ? `  ·  ${P.shield} shield` : ''}`, x + 24, y + 78, 24, P.ship.glow, 'left', 700)
  const fy = drawFamilyGrid(x + 24, y + 122, w - 48)
  const rows = Math.max(1, Math.floor((y + h - 12 - fy) / 48))
  drawChips(buildChips(), x + 24, fy, w - 48, rows)
  if (input.mode === 'touch') text('Tap Resume to keep playing', W / 2, H - 40, 24, '#eef0f5', 'center', 600)
  else drawPrompts(ctx, input, [['a', 'Select'], ['b', 'Resume']], { y: H - 40, size: 22 * cfg.textScale, font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` })
}

function drawOver() {
  const W = BW
  dim(0.82)
  const win = G.win
  glowText(win ? 'VICTORY' : 'SIGNAL LOST', W / 2, 100, 64, win ? '#ffe866' : '#ff4040')
  const where = G.endless ? `${G.P.ship.name}  ·  Endless  ·  survived ${mmss(G.time)}  ·  level ${G.level}` : `${G.P.ship.name}  ·  Sector ${G.sector}  ·  ${G.wave === 10 ? 'boss' : 'wave ' + G.wave}  ·  ${mmss(G.time)}`
  text(win ? 'The swarm is broken. For now.' : where, W / 2, 146, 26, '#c8d0e8', 'center', 600)
  const best = G.endless ? save.bestEndless : save.best
  const newBest = Math.floor(G.score) > (G.prevBest ?? 0) && G.score > 0
  text(fmt(G.score), W / 2, 222, 64, '#ffffff', 'center', 700, LOGO)
  text(newBest ? `NEW BEST SCORE${G.prevBest ? `  ·  +${fmt(Math.floor(G.score) - G.prevBest)}` : ''}` : `${G.endless ? 'Endless best' : 'Best'} ${fmt(best)}`, W / 2, 262, 26, newBest ? '#d8ff3a' : '#aab3cc', 'center', 700)
  // Stat tiles.
  const tiles = [
    ['KILLS', fmt(G.finalKills), '#ffffff'],
    ['BEST MULTIPLIER', `×${G.bestMult}`, '#d8ff3a'],
    ['ELITES', String(G.elitesKilled), '#ffffff'],
    G.endless ? ['THREAT', String(G.tier + 1), '#ffffff'] : ['BOSSES', `${G.bossesKilled} / 3`, '#ffffff']
  ]
  const tw = 230
  tiles.forEach(([label, value, color], i) => {
    const x = W / 2 - (4 * tw + 3 * 16) / 2 + i * (tw + 16)
    panel(x, 288, tw, 88, '#55607a', 'rgba(8,10,22,0.9)')
    text(label, x + 16, 320, 24, '#8891a8', 'left', 700)
    text(value, x + 16, 362, 34, color, 'left', 700)
  })
  // The build.
  panel(156, 392, 968, 160, '#55607a', 'rgba(8,10,22,0.9)')
  const fams = reachedFamilies()
  text('YOUR BUILD', 176, 424, 24, '#8891a8', 'left', 700)
  if (fams.length) text(fams.join('  ·  '), 1104, 424, fitSize(fams.join('  ·  '), 760, 24), '#ffe866', 'right', 700)
  drawChips(buildChips(), 176, 442, 928, 2)
  if (menuLock <= 0) {
    overMenu.items[0].label = win ? 'PLAY AGAIN' : 'RETRY'
    drawNeonMenu(overMenu)
  }
}

function drawSettings() {
  const W = BW
  const H = BH
  dim(0.82)
  const side = SETTINGS_SIDE
  glowText('Settings', side.x, 130, 48, '#3fd8ff')
  settingsScreen.draw(ctx, { font: menuFont(24), color: '#3fd8ff' })
  const desc = SETTINGS_DESC[settingsScreen.menu.selected?.id]?.() ?? ''
  if (desc) wrap(desc, side.w, 24).forEach((l, i) => text(l, side.x, 210 + i * 34, 24, '#c8d0e8', 'center', 600))
}

function drawTitle(t) {
  // Attract-mode swarm, dimmed so the menu reads clearly.
  for (const d of deco) blit(sprite(d.type), d.x, d.y, d.a, 1, 0.4)
  drawParticles()
  screenT()
  ctx.fillStyle = 'rgba(0,0,8,0.5)'
  ctx.fillRect(0, 0, W, H)
  if (screen !== 'title') return
  inUi(drawTitleMenu)
}
/** The title's text, menu and ship carousel, in the 1280×800 box. */
function drawTitleMenu() {
  const W = BW
  const H = BH
  const t = clock
  glowText('NEON', W / 2, 150, 104, '#3fd8ff')
  glowText('SWARM', W / 2, 256, 104, '#ff5ce1')

  // Menu (left).
  const mx = 140
  const mw = 460
  titleMenu.items.forEach((it, i) => {
    const sel = it === titleMenu.selected
    const r = titleMenu.rect(i)
    panel(r.x, r.y, r.w, r.h, sel ? '#ffffff' : '#55607a', sel ? 'rgba(20,26,40,0.96)' : 'rgba(8,10,22,0.85)', sel ? 4 : 2)
    text(it.label, r.x + 32, r.y + r.h / 2 + 11, 30, sel ? '#ffffff' : '#aab3cc', 'left')
    if (sel) text('▶', r.x + r.w - 32, r.y + r.h / 2 + 10, 26, '#d8ff3a', 'right')
  })
  const info = [
    [
      '3 sectors, 30 waves, 3 bosses. Draft an upgrade after every wave.',
      save.best > 0 ? `Best ${fmt(save.best)}  ·  furthest sector ${save.bestSector} wave ${save.bestWave}` : ''
    ],
    [
      'One huge arena. The swarm never stops. Bank upgrades and open them with ' + touchText('the UPGRADE button', input.label('y')) + '.',
      save.bestEndless > 0 ? `Best ${fmt(save.bestEndless)}  ·  longest ${mmss(save.bestTime)}` : ''
    ],
    ['Controls and the basics.', ''],
    [`Difficulty, aiming help, a phone as the controller, volume and more.  Difficulty: ${TUNING.difficulty[cfg.diff].name}`, '']
  ][titleSel()]
  let iy = 664
  for (const l of wrap(info[0], mw, 24).slice(0, 2)) {
    text(l, mx, iy, 24, '#c8d0e8', 'left', 600)
    iy += 30
  }
  if (info[1]) text(info[1], mx, iy, 24, '#d8ff3a', 'left', 600)

  // Ship (right).
  const cx = 940
  const ship = SHIPS[titleShip]
  const open = unlocked(ship.unlock)
  panel(cx - 240, 300, 480, 400, open ? ship.glow : '#55607a', 'rgba(8,10,22,0.85)')
  text(`SHIP  ${SHIPS.indexOf(ship) + 1} / ${SHIPS.length}`, cx, 336, 24, '#8891a8')
  blit(sprite('ship-' + ship.id), cx, 396, -Math.PI / 2 + Math.sin(t * 2) * 0.15, 2.4, open ? 1 : 0.25)
  screenT()
  ctx.globalAlpha = 1
  text('◀', cx - 190, 410, 34, '#ffffff')
  text('▶', cx + 190, 410, 34, '#ffffff')
  text(open ? ship.name.toUpperCase() : 'LOCKED', cx, 476, 32, open ? ship.glow : '#8891a8')
  // Role, ability and rule: what makes this ship play differently.
  let ly = 510
  const para = (str, color) => {
    for (const l of wrap(str, 430, 24).slice(0, 2)) {
      text(l, cx, ly, 24, color, 'center', 600)
      ly += 28
    }
    ly += 8
  }
  // Touch players have no right stick: they aim with the right thumb, and the ability is a button.
  const thumb = (str) => touchText(str.replace(/the right stick/g, 'your right thumb'), str)
  para(thumb(ship.role), '#c8d0e8')
  para(touchText(`${ship.abilityName} button: ${ship.abilityDesc}`, `${input.label('lt')} ${ship.abilityName}: ${ship.abilityDesc}`), ship.glow)
  para(thumb(`RULE: ${ship.rule}`), '#d8ff3a')

  if (!open && titleSel() < 2) text('This ship is locked: pick another with ◀ ▶', W / 2, H - 44, 26, '#ff6070', 'center', 600)
  else text(touchText('Tap a mode to start  ·  tap ◀ ▶ to change ship', `${input.label('a')} select  ·  ◀ ▶ ship  ·  ${input.label('menu')} pause`), W / 2, H - 44, 26, '#ffffff', 'center', 600)
}

function drawHowTo() {
  const W = BW
  const H = BH
  dim(0.82)
  glowText('HOW TO PLAY', W / 2, 112, 56, '#3fd8ff')
  const rows = [
    touchText(['Left thumb', 'Move: drag on the left half'], [moveLabel(), 'Move']),
    touchText(['Right thumb', 'Aim and fire: drag on the right half'], [aimLabel(), 'Aim and fire']),
    [touchy() ? 'BOMB button' : input.label(input.mode === 'keyboard' ? 'a' : 'rt'), 'Bomb: clears the screen'],
    [touchy() ? 'Ability button' : input.label('lt'), 'Ship ability (each ship has its own)'],
    [touchy() ? 'UPGRADE button' : input.label('y'), 'Endless: open a banked upgrade'],
    [touchy() ? 'Pause button' : input.label('menu'), touchy() ? 'Pause (two bars, bottom of the screen)' : 'Pause']
  ]
  const x = W / 2 - 360
  rows.forEach(([k, v], i) => {
    const y = 150 + i * 58
    panel(x, y, 720, 50, '#55607a', 'rgba(8,10,22,0.9)')
    text(k, x + 24, y + 34, 26, '#d8ff3a', 'left')
    text(v, x + 696, y + 34, 26, '#ffffff', 'right', 600)
  })
  const tips = 'Every 25 geoms raises your multiplier (up to x10), but it slips if you stop collecting. Every card belongs to a synergy family: collect 2, 4 and 6 of one family for big bonuses. Elites drop a core worth a bonus draft, and in Endless so does holding a beacon.'
  wrap(tips, 900, 24).forEach((l, i) => text(l, W / 2, 596 + i * 32, 24, '#c8d0e8', 'center', 600))
  if (input.mode === 'touch') text('Tap anywhere to go back', W / 2, H - 40, 24, '#eef0f5', 'center', 600)
  else drawPrompts(ctx, input, [['b', 'Back']], { y: H - 48, size: 22 * cfg.textScale, font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` })
}

function drawPhones() {
  const W = BW
  const H = BH
  dim(0.85)
  glowText('PHONE CONTROLLER', W / 2, 100, 56, '#3fd8ff')
  phones.drawCard(ctx, 130, 150, { size: 1, font: FONT, ink: '#eef0f5', quiet: '#aab3cc', accent: '#d8ff3a', panel: 'rgba(8,10,22,0.92)', title: 'Your phone is the pad' })
  const x = 620
  const rows = [
    ['Left thumb', 'Move'],
    ['Right thumb', 'Aim and fire'],
    ['POWER', "Your ship's ability"],
    ['BOMB', 'Clears the screen'],
    ['Pause', 'Pause, and open banked upgrades']
  ]
  text('ON YOUR PHONE', x, 186, 26, '#ffffff', 'left')
  rows.forEach(([k, v], i) => {
    const y = 210 + i * 58
    panel(x, y, 540, 50, '#55607a', 'rgba(8,10,22,0.9)')
    text(k, x + 22, y + 34, 24, '#d8ff3a', 'left')
    text(v, x + 518, y + 34, 24, '#ffffff', 'right', 600)
  })
  const note = 'Scan the code with the phone\'s camera: no app needed. Menus and the draft use its stick and A B X Y. Hold it sideways.'
  wrap(note, 540, 22).forEach((l, i) => text(l, x, 540 + i * 30, 22, '#c8d0e8', 'left', 600))
  if (phones.count > 0) text('Phone connected', x, 660, 28, '#3ddc84', 'left')
  if (input.mode === 'touch') text('Tap anywhere to go back', W / 2, H - 40, 24, '#eef0f5', 'center', 600)
  else drawPrompts(ctx, input, [['b', 'Back']], { y: H - 48, size: 22 * cfg.textScale, font: `600 ${Math.round(22 * cfg.textScale)}px ${FONT}` })
}

let clock = 0
function draw(dt) {
  clock += dt
  const sh = G && screen === 'playing' ? G.shake : 0
  shx = (sh ? rand(-sh, sh) * 0.5 : 0) - (G ? cam.x : 0)
  shy = (sh ? rand(-sh, sh) * 0.5 : 0) - (G ? cam.y : 0)
  drawBackground()
  if (screen === 'title' || !G) {
    drawTitle(clock)
    if (screen === 'settings') inUi(drawSettings)
    if (screen === 'howto') inUi(drawHowTo)
    if (screen === 'phones') inUi(drawPhones)
  } else {
    drawWorld()
    drawParticles()
    shx = shy = 0
    drawRadar()
    // The HUD only shows in play: behind the draft, pause and results it would collide with their buttons.
    if (screen === 'playing') drawHud()
    if (screen === 'playing') drawTouchSticks()
    if (screen === 'playing') inUi(drawBanner)
    if (screen === 'draft') inUi(drawDraft)
    if (screen === 'paused') inUi(drawPause)
    if (screen === 'gameover') inUi(drawOver)
    if (screen === 'settings') inUi(drawSettings)
    if (screen === 'phones') inUi(drawPhones)
  }
  ui = false
  if (flash > 0) {
    screenT()
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.6, flash)})`
    ctx.fillRect(0, 0, W, H)
  }
  ctx.globalAlpha = 1
}

let last = performance.now()
// Graphics on Low draws 30 frames a second: on a TV box a steady 30 looks smoother than a 60 that
// keeps dropping, and it leaves the GPU half the work. Every other refresh at 60 Hz, every fourth at
// 120 (the 4 ms of slack absorbs timing jitter).
const LOW_FRAME_MS = 1000 / 30 - 4
function frame(now) {
  if (lowGfx() && now - last < LOW_FRAME_MS) return requestAnimationFrame(frame)
  const dt = Math.min(1 / 20, (now - last) / 1000)
  last = now
  input.update(dt)
  takeFingers()
  const t0 = performance.now()
  const upright = portrait()
  // Upright tablet: pause the run and hold everything until it's turned back.
  if (upright) openPause()
  else update(dt)
  const t1 = performance.now()
  draw(dt)
  if (upright) drawTurnSideways()
  if (window.__prof) {
    window.__prof.u += t1 - t0
    window.__prof.d += performance.now() - t1
    window.__prof.n++
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

window.__game = {
  // The drawing space: w×h fills the screen (1280×800 on the Deck, wider on a TV, taller on a 4:3
  // tablet); menus sit in a 1280×800 box at x, y inside it.
  get view() {
    return { w: W, h: H, x: OX, y: OY }
  },
  // Where the on-screen pause button is (view coordinates), so the check can click it when playing with only a mouse.
  pauseButton: PAUSE_BTN,
  // Touch buttons, for touch tests: Endless UPGRADE (view coordinates, shown with an upgrade banked) and
  // the draft's pause and its PICK / REROLL / BANISH / SKIP buttons (menu-box coordinates: add view.x, view.y).
  upgradeButton: UPGRADE_BTN,
  draftPauseButton: DRAFT_PAUSE_BTN,
  draftButtons: DRAFT_BTN,
  // Card i of n in the draft (menu-box coordinates), raised when it's the selected one.
  draftCardRect,
  // Where the touch sticks rest, and the sticks under a thumb right now ({ x, y, side }).
  stickHome: STICK_HOME,
  get sticks() {
    return [...touchSticks.values()]
  },
  get inputMode() {
    return input.mode
  },
  state,
  TUNING,
  save: saveStore,
  settings,
  get titleMenu() {
    return titleMenu
  }
}
// Test hook for automated play-throughs; only exists with ?debug in the URL.
if (location.search.includes('debug')) {
  window.__ns = {
    get G() {
      return G
    },
    get screen() {
      return screen
    },
    set screen(v) {
      screen = v
    },
    newRun,
    openDraft,
    openRoute,
    queueDrafts,
    afterDraft,
    hurtPlayer,
    kill,
    startWave,
    buildPool,
    applyCard,
    dealCards,
    spawnBeacon,
    spawnPylons,
    spawnGroup,
    spawnElite,
    spawnEnemy,
    damage,
    gravityPull,
    fx,
    BB,
    bossBox: G_bossBox,
    get titleShip() {
      return titleShip
    },
    save,
    cam,
    pauseMenu,
    settingsScreen,
    phones,
    get phoneLayout() {
      return phoneLayout.layout
    },
    get phoneControls() {
      return phoneLayout
    }
  }
}
