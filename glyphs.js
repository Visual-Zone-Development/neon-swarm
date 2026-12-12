// Card icons for the draft: one glyph per mod and fusion, one emblem per synergy family (stat cards
// show their family's). Each glyph is a few strokes in a 100×100 box:
//   ['l', x, y, x, y, …]   open line          ['p', x, y, x, y, …]   closed shape
//   ['c', x, y, r]         circle             ['d', x, y, r]         filled dot
//   ['a', x, y, r, a0, a1] arc (radians)      ['r', x, y, w, h]      rectangle
//   ['s', x, y, r0, r1, n] n spokes from r0 to r1
//   ['*', x, y, ro, ri, n] n-pointed star     ['h', x, y, r]         hexagon
//   ['f', alpha]           fade what follows

const SHIELD = ['p', 50, 10, 84, 22, 80, 60, 50, 90, 20, 60, 16, 22]

export const GLYPHS = {
  // Mods
  fission: [['d', 50, 50, 9], ['c', 50, 50, 22], ['l', 32, 32, 14, 14], ['l', 68, 32, 86, 14], ['l', 32, 68, 14, 86], ['l', 68, 68, 86, 86]],
  chain: [['c', 24, 70, 13], ['c', 50, 32, 13], ['c', 78, 64, 13], ['l', 33, 60, 42, 42], ['l', 60, 40, 70, 54]],
  singularity: [['a', 50, 50, 38, 0, 4.7], ['a', 50, 50, 26, 1.6, 6.2], ['a', 50, 50, 14, 3.2, 7.8], ['d', 50, 50, 6]],
  overclock: [['a', 50, 58, 36, 2.6, 6.8], ['l', 50, 58, 76, 32], ['d', 50, 58, 7]],
  glass: [['p', 50, 8, 86, 50, 50, 92, 14, 50], ['l', 50, 8, 42, 40, 58, 58, 50, 92]],
  afterimage: [['f', 0.35], ['l', 16, 28, 36, 50, 16, 72], ['f', 0.65], ['l', 40, 28, 60, 50, 40, 72], ['f', 1], ['l', 64, 28, 84, 50, 64, 72]],
  geomshield: [SHIELD, ['p', 50, 34, 62, 50, 50, 66, 38, 50]],
  vampire: [['p', 50, 10, 76, 50, 72, 74, 50, 88, 28, 74, 24, 50], ['l', 50, 46, 50, 74], ['l', 38, 60, 62, 60]],
  recharge: [['c', 44, 58, 28], ['l', 64, 36, 78, 18], ['l', 52, 40, 40, 60, 54, 60, 44, 80]],
  splitshot: [['l', 50, 90, 50, 50], ['l', 50, 50, 22, 14], ['l', 50, 50, 78, 14], ['d', 50, 50, 6]],
  bouncy: [['l', 86, 8, 86, 92], ['l', 12, 22, 84, 50, 12, 78]],
  nova: [['c', 50, 50, 14], ['s', 50, 50, 24, 42, 8]],
  momentum: [['l', 24, 50, 86, 50], ['l', 66, 30, 86, 50, 66, 70], ['l', 10, 32, 40, 32], ['l', 10, 68, 40, 68]],
  frost: [['s', 50, 50, 0, 42, 6], ['c', 50, 50, 12]],
  greed: [['p', 36, 18, 56, 50, 36, 82, 16, 50], ['p', 66, 18, 86, 50, 66, 82, 46, 50]],
  overdrive: [['l', 18, 56, 50, 26, 82, 56], ['l', 18, 82, 50, 52, 82, 82]],
  uplink: [['d', 50, 80, 7], ['a', 50, 80, 22, 3.9, 5.5], ['a', 50, 80, 40, 3.9, 5.5], ['a', 50, 80, 58, 4, 5.4]],
  hive: [['h', 50, 50, 38], ['h', 50, 50, 16]],
  slipstream: [['a', 24, 76, 52, 4.75, 6.25], ['a', 24, 76, 34, 4.75, 6.25], ['l', 66, 60, 76, 76, 90, 62]],
  aegis: [SHIELD, ['l', 50, 34, 50, 68], ['l', 34, 50, 66, 50]],
  steady: [['c', 50, 50, 30], ['d', 50, 50, 6], ['l', 50, 6, 50, 26], ['l', 50, 74, 50, 94], ['l', 6, 50, 26, 50], ['l', 74, 50, 94, 50]],
  laststand: [['l', 6, 56, 28, 56, 38, 30, 52, 82, 62, 44, 70, 56, 94, 56]],
  stakes: [['c', 50, 50, 40], ['l', 32, 32, 68, 68], ['l', 68, 32, 32, 68]],
  hunted: [['c', 50, 50, 14], ['p', 50, 32, 41, 12, 59, 12], ['p', 50, 68, 41, 88, 59, 88], ['p', 32, 50, 12, 41, 12, 59], ['p', 68, 50, 88, 41, 88, 59]],
  graze: [['p', 50, 30, 64, 72, 50, 62, 36, 72], ['a', 50, 52, 40, 3.5, 5.9], ['d', 86, 28, 5]],
  deflect: [['a', 30, 50, 38, -1.1, 1.1], ['d', 78, 28, 6], ['d', 84, 66, 5], ['l', 72, 42, 64, 48]],
  tailgun: [['l', 50, 46, 50, 8], ['l', 36, 22, 50, 8, 64, 22], ['l', 50, 54, 50, 92], ['l', 36, 78, 50, 92, 64, 78]],
  gravity: [['d', 50, 50, 9], ['c', 50, 50, 24], ['l', 8, 30, 20, 50, 8, 70], ['l', 92, 30, 80, 50, 92, 70]],
  sparks: [['p', 30, 26, 48, 50, 30, 74, 12, 50], ['l', 58, 22, 76, 46, 62, 50, 86, 80]],
  echo: [['f', 0.4], ['p', 36, 30, 56, 86, 36, 74, 16, 86], ['f', 1], ['p', 64, 12, 84, 68, 64, 56, 44, 68]],
  wide: [['r', 8, 24, 18, 52], ['r', 30, 24, 18, 52], ['r', 52, 24, 18, 52], ['r', 74, 24, 18, 52]],
  chaos: [['a', 50, 50, 40, 0.4, 2.8], ['a', 50, 50, 40, 3.5, 5.9], ['*', 50, 50, 24, 9, 4]],
  // Draft extras: the Surge card, pact cards and beacons
  surge: [['p', 56, 6, 26, 54, 48, 54, 40, 94, 74, 40, 52, 40]],
  pact: [['l', 26, 8, 74, 8], ['l', 26, 92, 74, 92], ['l', 30, 8, 30, 22, 50, 50, 30, 78, 30, 92], ['l', 70, 8, 70, 22, 50, 50, 70, 78, 70, 92], ['p', 40, 84, 50, 70, 60, 84]],
  beacon: [['c', 50, 50, 42], ['p', 50, 20, 72, 50, 50, 80, 28, 50], ['d', 50, 50, 8]],
  // Fusions
  meltdown: [['*', 50, 50, 42, 18, 6], ['d', 50, 50, 8]],
  comet: [['c', 68, 32, 15], ['l', 56, 44, 14, 86], ['l', 62, 52, 32, 90], ['l', 50, 38, 10, 66]],
  horizon: [['c', 50, 50, 42], ['c', 50, 50, 26], ['d', 50, 50, 13]],
  jackpot: [['p', 50, 14, 66, 50, 50, 86, 34, 50], ['*', 18, 24, 12, 4, 4], ['*', 82, 24, 12, 4, 4], ['*', 82, 78, 10, 3, 4]],
  frostbite: [['s', 50, 50, 20, 44, 6], ['h', 50, 50, 16]],
  // Family emblems (stat cards)
  'fam-kinetic': [['l', 12, 50, 88, 50], ['l', 66, 28, 88, 50, 66, 72], ['l', 12, 34, 12, 66]],
  'fam-volatile': [['*', 50, 50, 40, 17, 6]],
  'fam-precision': [['c', 50, 50, 26], ['d', 50, 50, 6], ['l', 50, 10, 50, 30], ['l', 50, 70, 50, 90], ['l', 10, 50, 30, 50], ['l', 70, 50, 90, 50]],
  'fam-swarm': [['d', 50, 24, 10], ['d', 26, 70, 10], ['d', 74, 70, 10], ['l', 50, 24, 26, 70, 74, 70, 50, 24]],
  'fam-velocity': [['l', 14, 22, 42, 50, 14, 78], ['l', 44, 22, 72, 50, 44, 78], ['l', 72, 34, 88, 50, 72, 66]],
  'fam-harvest': [['p', 50, 10, 80, 50, 50, 90, 20, 50], ['p', 50, 32, 62, 50, 50, 68, 38, 50]],
  'fam-fortress': [SHIELD]
}

/** Draw glyph `id` centred on (x, y), `size` px across, in `color`, with lines `lw` px thick at that size. */
export function drawGlyph(ctx, id, x, y, size, color, lw = 6) {
  const ops = GLYPHS[id]
  if (!ops) return
  const k = size / 100
  ctx.save()
  ctx.translate(x - size / 2, y - size / 2)
  ctx.scale(k, k)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw / k
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const op of ops) {
    const [t, ...v] = op
    if (t === 'f') {
      ctx.globalAlpha = v[0]
      continue
    }
    ctx.beginPath()
    if (t === 'l' || t === 'p') {
      ctx.moveTo(v[0], v[1])
      for (let i = 2; i < v.length; i += 2) ctx.lineTo(v[i], v[i + 1])
      if (t === 'p') ctx.closePath()
      ctx.stroke()
    } else if (t === 'c') {
      ctx.arc(v[0], v[1], v[2], 0, Math.PI * 2)
      ctx.stroke()
    } else if (t === 'd') {
      ctx.arc(v[0], v[1], v[2], 0, Math.PI * 2)
      ctx.fill()
    } else if (t === 'a') {
      ctx.arc(v[0], v[1], v[2], v[3], v[4])
      ctx.stroke()
    } else if (t === 'r') {
      ctx.strokeRect(v[0], v[1], v[2], v[3])
    } else if (t === 's') {
      for (let i = 0; i < v[4]; i++) {
        const a = (i / v[4]) * Math.PI * 2 - Math.PI / 2
        ctx.moveTo(v[0] + Math.cos(a) * v[2], v[1] + Math.sin(a) * v[2])
        ctx.lineTo(v[0] + Math.cos(a) * v[3], v[1] + Math.sin(a) * v[3])
      }
      ctx.stroke()
    } else if (t === '*' || t === 'h') {
      const n = t === 'h' ? 6 : v[4]
      const pts = t === 'h' ? n : n * 2
      for (let i = 0; i < pts; i++) {
        const r = t === 'h' || i % 2 === 0 ? v[2] : v[3]
        const a = (i / pts) * Math.PI * 2 - Math.PI / 2
        const px = v[0] + Math.cos(a) * r
        const py = v[1] + Math.sin(a) * r
        if (i) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
    }
  }
  ctx.restore()
}
