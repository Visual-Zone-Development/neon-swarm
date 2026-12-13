// The glow sprites every ship, enemy and bullet is drawn from: a shape per kind, stroked twice with a glow
// and once more for its bright core. The game and its library art (art/) both draw from here.
import { SHIPS } from './data.js'

const TAU = Math.PI * 2
export const SS = 2 // supersampling for sprites
function shipDraw(g, r) {
  g.beginPath()
  g.moveTo(r, 0)
  g.lineTo(-r * 0.75, -r * 0.82)
  g.lineTo(-r * 0.32, 0)
  g.lineTo(-r * 0.75, r * 0.82)
  g.closePath()
  g.stroke()
}
export function poly(g, n, r, rot = 0) {
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  g.closePath()
}
export const SHAPES = {
  player: { r: 16, color: '#5ee0ff', draw: shipDraw },
  wanderer: {
    r: 16,
    color: '#b66bff',
    draw(g, r) {
      for (let k = 0; k < 4; k++) {
        g.save()
        g.rotate((k * Math.PI) / 2)
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(r, 0)
        g.lineTo(r * 0.45, -r * 0.85)
        g.closePath()
        g.stroke()
        g.restore()
      }
    }
  },
  seeker: {
    r: 15,
    color: '#3fd8ff',
    draw(g, r) {
      g.beginPath()
      g.moveTo(0, -r)
      g.lineTo(r * 0.7, 0)
      g.lineTo(0, r)
      g.lineTo(-r * 0.7, 0)
      g.closePath()
      g.stroke()
      g.beginPath()
      g.moveTo(0, -r * 0.4)
      g.lineTo(r * 0.28, 0)
      g.lineTo(0, r * 0.4)
      g.lineTo(-r * 0.28, 0)
      g.closePath()
      g.stroke()
    }
  },
  dodger: {
    r: 15,
    color: '#5dff6a',
    draw(g, r) {
      const s = r * 0.78
      g.strokeRect(-s, -s, s * 2, s * 2)
      g.beginPath()
      g.moveTo(-s, -s)
      g.lineTo(s, s)
      g.moveTo(s, -s)
      g.lineTo(-s, s)
      g.stroke()
    }
  },
  splitter: {
    r: 18,
    color: '#ff5ca8',
    draw(g, r) {
      const s = r * 0.75
      g.strokeRect(-s, -s, s * 2, s * 2)
      poly(g, 4, r * 0.55, 0)
      g.stroke()
    }
  },
  mini: {
    r: 9,
    color: '#ff5ca8',
    draw(g, r) {
      const s = r * 0.75
      g.strokeRect(-s, -s, s * 2, s * 2)
    }
  },
  snake: {
    r: 13,
    color: '#ffe23d',
    draw(g, r) {
      g.beginPath()
      g.moveTo(r * 1.1, 0)
      g.lineTo(-r * 0.8, -r * 0.9)
      g.lineTo(-r * 0.3, 0)
      g.lineTo(-r * 0.8, r * 0.9)
      g.closePath()
      g.stroke()
    }
  },
  seg: {
    r: 9,
    color: '#ffe23d',
    draw(g, r) {
      g.beginPath()
      g.arc(0, 0, r * 0.75, 0, TAU)
      g.stroke()
    }
  },
  lancer: {
    r: 16,
    color: '#ff4040',
    draw(g, r) {
      g.beginPath()
      g.moveTo(r, 0)
      g.lineTo(-r, -r * 0.7)
      g.lineTo(-r * 0.45, 0)
      g.lineTo(-r, r * 0.7)
      g.closePath()
      g.stroke()
      g.beginPath()
      g.moveTo(-r * 0.45, 0)
      g.lineTo(r * 0.4, 0)
      g.stroke()
    }
  },
  tank: {
    r: 22,
    color: '#7aa7ff',
    draw(g, r) {
      poly(g, 6, r, Math.PI / 6)
      g.stroke()
      poly(g, 6, r * 0.5, Math.PI / 6)
      g.stroke()
    }
  },
  spawner: {
    r: 24,
    color: '#ff8a1f',
    draw(g, r) {
      poly(g, 3, r, -Math.PI / 2)
      g.stroke()
      poly(g, 3, r * 0.55, Math.PI / 2)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r * 0.2, 0, TAU)
      g.stroke()
    }
  },
  // 1.23 mid-weight enemies.
  // Hermit: a shell in two halves round a core; shut, the halves close into a ring with a seam.
  hermit: {
    r: 20,
    color: '#ff4fd8',
    draw(g, r) {
      g.beginPath()
      g.arc(0, 0, r, -2.4, -0.74)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r, 0.74, 2.4)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r * 0.38, 0, TAU)
      g.stroke()
    }
  },
  hermit_shut: {
    r: 20,
    color: '#ff4fd8',
    draw(g, r) {
      g.beginPath()
      g.arc(0, 0, r, 0, TAU)
      g.stroke()
      g.beginPath()
      g.moveTo(-r, 0)
      g.lineTo(r, 0)
      g.stroke()
    }
  },
  // Pylon: a pentagon post with a bright node; the beam between a pair is drawn live.
  pylon: {
    r: 17,
    color: '#4dfff3',
    draw(g, r) {
      poly(g, 5, r, -Math.PI / 2)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r * 0.3, 0, TAU)
      g.stroke()
    }
  },
  geom: {
    r: 6,
    color: '#d8ff3a',
    draw(g, r, core) {
      const k = core ? 0.5 : 1
      g.beginPath()
      g.moveTo(0, -r * k)
      g.lineTo(r * 0.6 * k, 0)
      g.lineTo(0, r * k)
      g.lineTo(-r * 0.6 * k, 0)
      g.closePath()
      g.fill()
    }
  },
  ebullet: {
    r: 7,
    color: '#ff3d6e',
    draw(g, r, core) {
      g.beginPath()
      g.arc(0, 0, core ? r * 0.45 : r * 0.8, 0, TAU)
      g.fill()
    }
  },
  hexcore: {
    r: 62,
    color: '#ff8a1f',
    draw(g, r) {
      poly(g, 6, r, 0)
      g.stroke()
      poly(g, 6, r * 0.68, Math.PI / 6)
      g.stroke()
      poly(g, 6, r * 0.36, 0)
      g.stroke()
    }
  },
  hexturret: {
    r: 22,
    color: '#ffd23d',
    draw(g, r) {
      poly(g, 4, r * 0.8, Math.PI / 4)
      g.stroke()
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(r * 1.25, 0)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r * 0.3, 0, TAU)
      g.stroke()
    }
  },
  serpent: {
    r: 32,
    color: '#7dff7a',
    draw(g, r) {
      g.beginPath()
      g.moveTo(r * 1.2, 0)
      g.lineTo(r * 0.2, -r * 0.9)
      g.lineTo(-r * 0.8, -r * 0.7)
      g.lineTo(-r * 0.4, 0)
      g.lineTo(-r * 0.8, r * 0.7)
      g.lineTo(r * 0.2, r * 0.9)
      g.closePath()
      g.stroke()
      g.beginPath()
      g.arc(r * 0.25, -r * 0.35, r * 0.14, 0, TAU)
      g.arc(r * 0.25, r * 0.35, r * 0.14, 0, TAU)
      g.stroke()
    }
  },
  serpseg: {
    r: 20,
    color: '#7dff7a',
    draw(g, r) {
      g.beginPath()
      g.arc(0, 0, r * 0.85, 0, TAU)
      g.stroke()
      poly(g, 4, r * 0.4, 0)
      g.stroke()
    }
  },
  eyering: {
    r: 78,
    color: '#ff4040',
    draw(g, r) {
      g.lineWidth = g.lineWidth * 1.6
      g.beginPath()
      g.arc(0, 0, r, 0, TAU)
      g.stroke()
      g.lineWidth = g.lineWidth / 1.6
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU
        g.beginPath()
        g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55)
        g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85)
        g.stroke()
      }
    }
  },
  drone: {
    r: 9,
    color: '#66ffd1',
    draw(g, r) {
      poly(g, 3, r, 0)
      g.stroke()
    }
  },
  blade: {
    r: 12,
    color: '#c38bff',
    draw(g, r) {
      g.beginPath()
      g.arc(0, 0, r, -1.2, 1.2)
      g.arc(-r * 0.5, 0, r * 0.75, 1.0, -1.0, true)
      g.closePath()
      g.stroke()
    }
  }
}
// Each ship has its own silhouette, so they read apart at a glance.
const SHIP_DRAW = {
  interceptor: shipDraw,
  bombard(g, r) {
    g.beginPath()
    g.moveTo(r * 0.55, -r * 0.3)
    g.lineTo(r * 1.1, -r * 0.3)
    g.lineTo(r * 1.1, r * 0.3)
    g.lineTo(r * 0.55, r * 0.3)
    g.stroke()
    g.beginPath()
    g.arc(-r * 0.1, 0, r * 0.7, 0, TAU)
    g.stroke()
    g.beginPath()
    g.moveTo(-r * 0.6, -r * 0.5)
    g.lineTo(-r * 1.0, -r * 0.9)
    g.moveTo(-r * 0.6, r * 0.5)
    g.lineTo(-r * 1.0, r * 0.9)
    g.stroke()
  },
  warden(g, r) {
    const s = r * 0.7
    g.strokeRect(-s, -s, s * 2, s * 2)
    g.beginPath()
    g.moveTo(s, 0)
    g.lineTo(r * 1.1, 0)
    g.stroke()
  }
}
// Carapace: a gold core inside four silver plates; carapace_N has N plates left.
function carapaceDraw(n) {
  return (g, r, core) => {
    const c0 = g.strokeStyle
    const s0 = g.shadowColor
    const w0 = g.lineWidth
    g.lineWidth = core ? 2 : 6
    for (let i = 0; i < n; i++) {
      g.beginPath()
      g.arc(0, 0, r, i * (TAU / 4) + 0.14, (i + 1) * (TAU / 4) - 0.14)
      g.stroke()
    }
    g.lineWidth = w0
    // The core is gold, except in the white hit-flash sprite.
    if (!core && c0 !== '#ffffff') g.strokeStyle = g.shadowColor = '#ffc93c'
    poly(g, 4, r * 0.42)
    g.stroke()
    g.strokeStyle = c0
    g.shadowColor = s0
  }
}
SHAPES.carapace = { r: 24, color: '#dfe7ff', draw: carapaceDraw(4) }
for (let n = 0; n < 4; n++) SHAPES['carapace_' + n] = { r: 24, color: '#dfe7ff', draw: carapaceDraw(n) }
for (const s of SHIPS) SHAPES['ship-' + s.id] = { r: 16, color: s.glow, core: s.color, draw: SHIP_DRAW[s.id] ?? shipDraw }
SHAPES.turret = {
  r: 11,
  color: '#9dff5c',
  draw(g, r) {
    poly(g, 4, r, Math.PI / 4)
    g.stroke()
    g.beginPath()
    g.arc(0, 0, r * 0.35, 0, TAU)
    g.stroke()
  }
}

// On Low the margin round each sprite is half as wide: the glow fades out well inside 10 units, and a
// swarm of a few hundred sprites costs what their squares cover, transparent corners included.
export function makeSprite(shape, white, low) {
  const { r, draw } = shape
  const color = white ? '#ffffff' : shape.color
  const pad = low ? 10 : 20
  const size = Math.ceil((r * 2.6 + pad * 2) * SS)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.scale(SS, SS)
  g.translate(size / SS / 2, size / SS / 2)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.shadowColor = color
  g.shadowBlur = 14
  g.strokeStyle = g.fillStyle = color
  g.lineWidth = 3
  draw(g, r, false)
  draw(g, r, false)
  g.shadowBlur = 0
  g.strokeStyle = g.fillStyle = shape.core ?? 'rgba(255,255,255,0.8)'
  g.lineWidth = 1.3
  draw(g, r, true)
  return c
}
