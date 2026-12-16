// Neon Swarm's cover and wide art: a gravity well swallowing the swarm, drawn top-down with the game's
// own shapes (shapes.js) and its warping grid (grid.js), at about the game's own scale, in Sector 2's colours.
import { SHAPES } from '../shapes.js'
import { Grid } from '../grid.js'

const TAU = Math.PI * 2
/** Sector 2, Violet Drift, as SECTORS in game.js has it. */
const SECTOR = { grid: '#9b2cff', accent: '#ff5ce1', bg: '#07020e' }

/** A seeded random, so every shape of the art draws the same swarm. */
function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

/** One of the game's glow sprites, drawn straight on ctx at any size (as makeSprite draws it). */
function glyph(ctx, key, x, y, ang, scale, px, alpha = 1) {
  const shape = SHAPES[key]
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.scale(scale, scale)
  ctx.globalAlpha = alpha
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.shadowColor = shape.color
  ctx.shadowBlur = 7 * scale * px
  ctx.strokeStyle = ctx.fillStyle = shape.color
  ctx.lineWidth = 3
  shape.draw(ctx, shape.r, false)
  shape.draw(ctx, shape.r, false)
  ctx.shadowBlur = 0
  ctx.strokeStyle = ctx.fillStyle = shape.core ?? 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 1.3
  shape.draw(ctx, shape.r, true)
  ctx.restore()
}

/** A player bolt, as the game draws one: a wide coloured streak with a white core. */
function bolt(ctx, x, y, ang, len, color, w = 1) {
  const tx = x - Math.cos(ang) * len
  const ty = y - Math.sin(ang) * len
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.5
  ctx.lineWidth = 7 * w
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(tx, ty)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.2 * w
  ctx.stroke()
  ctx.restore()
}

function ring(ctx, x, y, r, color, w, a) {
  ctx.save()
  ctx.globalAlpha = a
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.shadowColor = color
  ctx.shadowBlur = w * 3
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

function sparks(ctx, x, y, n, r0, r1, colors, rand) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 2
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU
    const d = r0 + rand() * (r1 - r0)
    const l = 8 + rand() * 18
    ctx.strokeStyle = colors[i % colors.length]
    ctx.globalAlpha = 0.5 + rand() * 0.5
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    ctx.lineTo(x + Math.cos(a) * (d - l), y + Math.sin(a) * (d - l))
    ctx.stroke()
  }
  ctx.restore()
}

/** The grid over the visible world, bent by forces held on it for a second, as the game bends it. */
function warpedGrid(ctx, x0, y0, x1, y1, forces, sc) {
  const g = new Grid(Math.floor(x0 / 160) * 160 - 160, Math.floor(y0 / 160) * 160 - 160, Math.ceil(x1 / 160) * 160 + 160, Math.ceil(y1 / 160) * 160 + 160, 40)
  for (let f = 0; f < 70; f++) {
    for (const [x, y, s, r, frames] of forces) if (f < (frames ?? 70)) g.force(x, y, s, r)
    g.update(1 / 60)
  }
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  g.draw(ctx, sc.grid, sc.accent)
  ctx.restore()
}

/**
 * Draw the scene on a W×H canvas (css px, `px` device pixels each). On a cover the top band holds the title.
 * Returns the sector, so the page can colour the title.
 */
export function draw(ctx, W, H, cover, px) {
  const sc = SECTOR
  const tall = W / H < 2.2
  // world units to css px, and where the scene's centre sits
  const S = cover ? H / 430 : Math.min(H / 420, W / 1000)
  const fx = cover ? W * 0.5 : W * (tall ? 0.56 : 0.5)
  const fy = cover ? H * 0.7 : H * 0.47
  ctx.fillStyle = sc.bg
  ctx.fillRect(0, 0, W, H)
  if (cover) {
    // A library tile is the bare cover on a near-black ground, so the cover is filled to its edges with
    // the sector's violet: the game's own black round the well, and a tile that keeps its shape.
    const fill = ctx.createRadialGradient(fx, fy, H * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.56)
    fill.addColorStop(0, 'rgba(58,24,122,0)')
    fill.addColorStop(1, 'rgba(58,24,122,1)')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, W, H)
  }
  ctx.save()
  ctx.translate(fx, fy)
  ctx.scale(S, S)
  const view = [-fx / S, -fy / S, (W - fx) / S, (H - fy) / S]
  const pxs = S * px
  wellScene(ctx, view, sc, pxs, cover)
  ctx.restore()
  // a soft vignette in the sector's own dark
  const v = ctx.createRadialGradient(fx, fy, Math.min(W, H) * 0.35, fx, fy, Math.hypot(W, H) * 0.6)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = v
  if (!cover) ctx.fillRect(0, 0, W, H)
  return sc
}

// ---- the scene: a gravity well swallowing the swarm ---------------------------------------------

/** A snake: its head and a trail of shrinking segments along a curve, as the game chains them. */
function snake(ctx, x, y, ang, bend, px) {
  const pts = []
  let a = ang + Math.PI
  let cx = x
  let cy = y
  for (let i = 0; i < 12; i++) {
    cx += Math.cos(a) * 11
    cy += Math.sin(a) * 11
    a += bend
    pts.push([cx, cy, (9 - i * 0.25) / 9])
  }
  for (let i = pts.length - 1; i >= 0; i--) glyph(ctx, 'seg', pts[i][0], pts[i][1], i * 0.3, pts[i][2], px)
  glyph(ctx, 'snake', x, y, ang, 1, px)
}

function wellScene(ctx, view, sc, px, cover) {
  const rand = rng(7)
  const [x0, y0, x1, y1] = view
  const wx = cover ? 60 : 90
  const wy = -10
  warpedGrid(ctx, x0, y0, x1, y1, [[wx, wy, -2.4, 360]], sc)
  // the well: a black core and its turning red rings, a red haze round it
  const r = 42
  const halo = ctx.createRadialGradient(wx, wy, r, wx, wy, r * 4)
  halo.addColorStop(0, 'rgba(255,48,48,0.28)')
  halo.addColorStop(1, 'rgba(255,48,48,0)')
  ctx.fillStyle = halo
  ctx.fillRect(wx - r * 4, wy - r * 4, r * 8, r * 8)
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.arc(wx, wy, r * 1.08, 0, TAU)
  ctx.fill()
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = '#ff3030'
    ctx.globalAlpha = 0.9 - i * 0.25
    ctx.lineWidth = 3 - i * 0.6
    ctx.beginPath()
    ctx.arc(wx, wy, r * 1.08 + i * 7 + 3, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
  // the swarm being pulled in: three arms winding into the well, shrinking as they go
  const kinds = ['wanderer', 'seeker', 'mini', 'dodger', 'wanderer', 'splitter', 'mini', 'seeker']
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      const a = arm * (TAU / 3) + t * 2.6
      const d = r + 18 + t * 150
      glyph(ctx, kinds[(i + arm * 3) % kinds.length], wx + Math.cos(a) * d * 1.3, wy + Math.sin(a) * d * 0.9, a + 1.9, 0.55 + t * 0.6, px)
    }
  }
  // the rest of the swarm, everywhere but on the ship
  const sx = wx - (cover ? 150 : 230)
  const sy = wy + 55
  const roam = ['wanderer', 'seeker', 'dodger', 'splitter', 'tank', 'lancer', 'wanderer', 'seeker', 'spawner', 'dodger']
  const n = Math.round(((x1 - x0) * (y1 - y0)) / 8000)
  // where the title goes: the lower left of a wide shape, kept calm
  const calm = (x, y) => !cover && x < x0 + (x1 - x0) * 0.32 && y > y0 + (y1 - y0) * 0.45
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0)
    const y = y0 + rand() * (y1 - y0)
    const kind = roam[i % roam.length]
    if (calm(x, y) || Math.hypot(x - sx, y - sy) < 120 || Math.hypot((x - wx) / 1.3, (y - wy) / 0.9) < 230) continue
    glyph(ctx, kind, x, y, rand() * TAU, 1.15, px)
  }
  // snakes winding through, enemy shots, geoms left by the dead
  snake(ctx, wx + 250, wy - 120, 2.6, 0.12, px)
  snake(ctx, wx - 60, wy + 165, -0.4, -0.15, px)
  snake(ctx, wx + 330, wy + 130, -2.3, 0.1, px)
  for (let i = 0; i < 16; i++) {
    const x = x0 + rand() * (x1 - x0)
    const y = y0 + rand() * (y1 - y0)
    if (!calm(x, y)) glyph(ctx, 'ebullet', x, y, 0, 1, px)
  }
  for (let i = 0; i < 10; i++) {
    const a = rand() * TAU
    const d = 60 + rand() * 90
    glyph(ctx, 'geom', sx + 70 + Math.cos(a) * d * 0.6, sy - 95 + Math.sin(a) * d * 0.4, rand() * TAU, 1, px)
  }
  // a kill just popped in front of the ship: its sparks and ring
  const kx = sx + 70
  const ky = sy - 95
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  sparks(ctx, kx, ky, 26, 6, 46, ['#b66bff', '#ffffff', '#ff5ca8'], rand)
  ring(ctx, kx, ky, 30, '#b66bff', 2, 0.6)
  // the ship's twin stream into the well
  const aim = Math.atan2(wy - sy, wx - sx)
  for (let i = 0; i < 9; i++) {
    const d = 30 + i * 26
    for (const o of [-5, 5]) bolt(ctx, sx + Math.cos(aim) * d - Math.sin(aim) * o, sy + Math.sin(aim) * d + Math.cos(aim) * o, aim, 16, '#5ee0ff', 0.8)
  }
  sparks(ctx, wx, wy, 30, r + 4, r + 40, ['#ff3030', '#ff5ce1', '#ffffff'], rand)
  ctx.restore()
  glyph(ctx, 'ship-interceptor', sx, sy, aim, 2, px)
}
