// Draws the docks, the harbour and the open sea: a static layer pre-rendered once,
// then the living parts (current streaks, buoys, cranes, towers, the ships) every frame.

import { TILE } from '../core/display.js'
import { palette } from '../core/palette.js'
import { createRandom } from '../core/random.js'
import { T } from './tiles.js'
import { withAlpha } from './mapRenderer.js'
import { QUAY_X, MOLE_X } from './seaGen.js'

export function createSeaRenderer(level) {
  const { map } = level
  const layer = document.createElement('canvas')
  layer.width = map.pxW
  layer.height = map.pxH
  const g = layer.getContext('2d')
  const rng = createRandom(level.seed ^ 0x5ea)

  const C = {
    soot: palette.get('soot'),
    c900: palette.get('concrete-900'),
    c700: palette.get('concrete-700'),
    c500: palette.get('concrete-500'),
    c300: palette.get('concrete-300'),
    paper: palette.get('paper'),
    paperDim: palette.get('paper-dim'),
    kerb: palette.get('city-kerb'),
    pave: palette.get('city-pavement'),
    slate: palette.get('city-slate'),
    rust: palette.get('dock-rust'),
    wood: palette.get('base-wood'),
    sea: palette.get('sea'),
    deep: palette.get('sea-deep'),
    fog: palette.get('sea-fog'),
    red: palette.get('regime-red'),
    redDark: palette.get('regime-red-dark'),
    amber: palette.get('resistance-amber'),
    roof: palette.get('city-roof'),
    roof2: palette.get('city-roof-2'),
  }

  // which PROP tile is which
  const crateAt = new Set()
  for (const c of level.crates)
    for (let y = c.ty; y < c.ty + c.h; y++)
      for (let x = c.tx; x < c.tx + c.w; x++) crateAt.add(y * map.w + x)
  const rockAt = new Set(level.rocks.map((r) => r.ty * map.w + r.tx))
  const fishing = level.moorings.filter((m) => !m.mine)

  // ---------- Ground ----------
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = map.get(tx, ty)
      const x = tx * TILE
      const y = ty * TILE
      const i = ty * map.w + tx
      const land = tx < QUAY_X
      if (t === T.SEA || (!land && t !== T.CITY_WALL && t !== T.BRIDGE)) {
        const inner = tx <= MOLE_X + 1
        g.fillStyle = inner ? C.deep : C.sea
        g.fillRect(x, y, TILE, TILE)
        if (rng.chance(0.18)) {
          g.fillStyle = withAlpha(inner ? C.sea : C.deep, 0.5)
          g.fillRect(x + rng.int(0, 10), y + rng.int(0, 13), rng.int(3, 6), 1)
        }
        continue
      }
      switch (t) {
        case T.PAVEMENT:
        case T.PROP:
        case T.DOORWAY:
        case T.EXIT:
        case T.BUILDING:
          g.fillStyle = C.c700
          g.fillRect(x, y, TILE, TILE)
          g.fillStyle = withAlpha(C.c900, 0.35)
          if (tx % 3 === 0) g.fillRect(x, y, 1, TILE)
          if (ty % 2 === 0) g.fillRect(x, y, TILE, 1)
          if (rng.chance(0.08)) {
            g.fillStyle = withAlpha(C.soot, 0.4) // oil stains
            g.beginPath()
            g.ellipse(x + 8, y + 8, rng.int(3, 7), rng.int(2, 4), 0, 0, 7)
            g.fill()
          }
          break
        case T.CITY_WALL:
          if (tx >= MOLE_X && tx <= MOLE_X + 1 && ty > 4 && ty < map.h - 5) {
            // the mole: big dressed stones
            g.fillStyle = C.c500
            g.fillRect(x, y, TILE, TILE)
            g.fillStyle = withAlpha(C.c900, 0.5)
            g.fillRect(x, y + (tx % 2 ? 7 : 15), TILE, 1)
            g.fillRect(x + (ty % 2 ? 4 : 11), y, 1, TILE)
            g.fillStyle = withAlpha(C.c300, 0.25)
            g.fillRect(x, y, TILE, 2)
          } else {
            g.fillStyle = C.c900
            g.fillRect(x, y, TILE, TILE)
            g.fillStyle = withAlpha(C.c700, 0.6)
            if ((tx + ty) % 2) g.fillRect(x + 2, y + 2, 12, 12)
          }
          break
        case T.BRIDGE:
          g.fillStyle = C.deep
          g.fillRect(x, y, TILE, TILE)
          g.fillStyle = C.wood
          g.fillRect(x, y, TILE, TILE)
          g.fillStyle = withAlpha(C.soot, 0.55)
          for (let k = 0; k < TILE; k += 4) g.fillRect(x + k, y, 1, TILE)
          if (tx % 3 === 0) {
            g.fillStyle = C.soot // posts
            g.fillRect(x, y, 3, 3)
            g.fillRect(x, y + 13, 3, 3)
          }
          break
      }
      // the quay edge
      if (tx === QUAY_X - 1 && map.get(tx + 1, ty) === T.SEA) {
        g.fillStyle = C.kerb
        g.fillRect(x + 12, y, 4, TILE)
        if (ty % 4 === 0) {
          g.fillStyle = C.soot // bollard
          g.beginPath()
          g.arc(x + 9, y + 8, 2.5, 0, 7)
          g.fill()
        }
      }
    }
  }

  // ---------- Warehouses ----------
  level.warehouses.forEach((w, k) => {
    const x = w.x0 * TILE
    const y = w.y0 * TILE
    const ww = (w.x1 - w.x0 + 1) * TILE
    const hh = (w.y1 - w.y0 + 1) * TILE
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.fillRect(x + 4, y + 4, ww, hh)
    const tone = [C.rust, C.c500, C.roof2][k % 3]
    g.fillStyle = tone
    g.fillRect(x, y, ww, hh)
    // corrugations run across the short way, a ridge down the middle
    g.fillStyle = withAlpha(C.soot, 0.25)
    for (let yy = 0; yy < hh; yy += 3) g.fillRect(x, y + yy, ww, 1)
    g.fillStyle = withAlpha(C.paper, 0.12)
    g.fillRect(x + ww / 2 - 1, y, 2, hh)
    g.strokeStyle = withAlpha(C.soot, 0.6)
    g.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1)
    // a skylight or two
    for (let s = 0; s < 2; s++) {
      g.fillStyle = withAlpha(C.slate, 0.8)
      g.fillRect(x + 8 + s * (ww - 30), y + hh / 2 - 10, 14, 6)
    }
    // stencilled number
    g.fillStyle = withAlpha(C.paper, 0.3)
    g.font = '700 14px monospace'
    g.textAlign = 'center'
    g.fillText(String(k + 3), x + ww / 4, y + 18)
  })

  // ---------- Doorways and the tunnel steps (drawn after the roofs) ----------
  for (const d of level.doorways) {
    const x = d.tx * TILE
    const y = d.ty * TILE
    g.fillStyle = C.soot
    g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2)
    g.strokeStyle = C.paperDim
    g.lineWidth = 1
    g.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3)
  }
  {
    const x = TILE
    const y = level.start.ty * TILE
    g.fillStyle = C.soot
    g.fillRect(x, y, TILE, TILE)
    g.fillStyle = C.c500
    for (let k = 0; k < 4; k++) g.fillRect(x + 2, y + 2 + k * 4, 12 - k * 2, 2)
  }

  // ---------- Crates, crane legs, rocks, fishing boats ----------
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== T.PROP) continue
      const i = ty * map.w + tx
      const x = tx * TILE
      const y = ty * TILE
      if (crateAt.has(i)) {
        g.fillStyle = 'rgba(0,0,0,0.35)'
        g.fillRect(x + 3, y + 3, TILE - 1, TILE - 1)
        g.fillStyle = (tx + ty) % 3 ? C.wood : C.rust
        g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2)
        g.strokeStyle = withAlpha(C.soot, 0.7)
        g.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3)
        g.beginPath()
        g.moveTo(x + 2, y + 2)
        g.lineTo(x + 14, y + 14)
        g.stroke()
      } else if (rockAt.has(i)) {
        g.fillStyle = C.c900
        g.beginPath()
        g.ellipse(x + 8, y + 9, 8, 6, rng.next(), 0, 7)
        g.fill()
        g.fillStyle = C.c700
        g.beginPath()
        g.ellipse(x + 7, y + 7, 5, 4, 0, 0, 7)
        g.fill()
        g.strokeStyle = withAlpha(C.paper, 0.35) // surf
        g.beginPath()
        g.arc(x + 8, y + 8, 9, 0.3, 2.2)
        g.stroke()
      } else if (tx < QUAY_X) {
        // crane leg: steel on a rail
        g.fillStyle = C.c300
        g.fillRect(x + 4, y + 4, 8, 8)
        g.fillStyle = C.soot
        g.fillRect(x + 6, y + 6, 4, 4)
      }
    }
  }
  for (const f of fishing) {
    const x = f.tx * TILE
    const y = f.ty * TILE
    drawHull(g, x + 24, y + 8, 0, 46, 13, C.c900, C.wood)
    g.strokeStyle = C.c300 // the chain
    g.setLineDash([2, 2])
    g.beginPath()
    g.moveTo(x - 2, y + 8)
    g.lineTo(x - 10, y + 8)
    g.stroke()
    g.setLineDash([])
  }

  // ---------- Freighters ----------
  for (const f of level.freighters) {
    const x = f.tx * TILE
    const y = f.ty * TILE
    const w = f.w * TILE
    const h = f.h * TILE
    const hull = [C.soot, C.c900, '#2b2420'][f.tone]
    drawHull(g, x + w / 2, y + h / 2, 0, w, h, hull, C.rust)
    g.fillStyle = withAlpha(C.soot, 0.6) // hatches
    for (let k = 0; k < 3; k++) g.fillRect(x + 22 + k * 40, y + 10, 30, h - 20)
    g.fillStyle = C.c500 // bridge at the stern
    g.fillRect(x + w - 54, y + 8, 26, h - 16)
    g.fillStyle = C.red
    g.fillRect(x + w - 44, y + h / 2 - 4, 8, 8) // funnel band
  }

  // ---------- The radio ship ----------
  {
    const s = level.ship
    const x = s.tx * TILE
    const y = s.ty * TILE
    const w = s.w * TILE
    const h = s.h * TILE
    drawHull(g, x + w / 2, y + h / 2, 0, w, h, '#2a2c26', '#3b3a30')
    g.fillStyle = C.c500 // wheelhouse
    g.fillRect(x + w - 70, y + 14, 34, h - 28)
    g.fillStyle = C.soot
    g.fillRect(x + w - 66, y + 20, 26, 6)
    // two masts with the aerial strung between them
    g.fillStyle = C.c300
    g.fillRect(x + 48, y + h / 2 - 3, 6, 6)
    g.fillRect(x + w - 110, y + h / 2 - 3, 6, 6)
    g.strokeStyle = withAlpha(C.paper, 0.6)
    g.beginPath()
    g.moveTo(x + 51, y + h / 2)
    g.lineTo(x + w - 107, y + h / 2)
    g.stroke()
    // the name, painted out and repainted in amber by hand
    g.fillStyle = withAlpha(C.amber, 0.7)
    g.font = '700 13px monospace'
    g.textAlign = 'left'
    g.fillText('RADIO UNFRIÞ', x + 66, y + h - 10)
    // the ladder
    g.fillStyle = C.wood
    g.fillRect(x - 8, s.cy - 6, 9, 12)
    g.fillStyle = C.soot
    for (let k = 0; k < 3; k++) g.fillRect(x - 8, s.cy - 5 + k * 4, 9, 1)
  }

  // ---------- Current streaks ----------
  const streaks = []
  for (let k = 0; k < 240; k++)
    streaks.push({ x: Math.random(), y: Math.random(), life: Math.random() })

  return {
    drawBase(ctx, view) {
      ctx.drawImage(
        layer,
        view.x,
        view.y,
        view.viewW,
        view.viewH,
        0,
        0,
        view.viewW,
        view.viewH,
      )
    },

    // the moving water: streaks carried by the current, so you can read where it will take you
    drawWater(ctx, view, time, dt) {
      ctx.save()
      ctx.strokeStyle = withAlpha(C.paper, 0.13)
      ctx.lineWidth = 1
      for (const s of streaks) {
        const wx = view.x + s.x * view.viewW
        const wy = view.y + s.y * view.viewH
        const tx = Math.floor(wx / TILE)
        const ty = Math.floor(wy / TILE)
        s.life -= dt * 0.35
        const cur = level.currentAt(wx, wy, time)
        const sp = Math.hypot(cur.x, cur.y)
        if (s.life <= 0 || map.get(tx, ty) !== T.SEA || sp < 1) {
          if (s.life <= 0) {
            s.x = Math.random()
            s.y = Math.random()
            s.life = 1
          }
          continue
        }
        s.x += (cur.x * dt) / view.viewW
        s.y += (cur.y * dt) / view.viewH
        const len = 3 + sp * 0.18
        ctx.globalAlpha = Math.sin(s.life * Math.PI)
        ctx.beginPath()
        ctx.moveTo(wx - view.x, wy - view.y)
        ctx.lineTo(
          wx - view.x - (cur.x / sp) * len,
          wy - view.y - (cur.y / sp) * len,
        )
        ctx.stroke()
      }
      ctx.restore()
      // buoys bob
      for (const b of level.buoys) {
        const x = b.x - view.x
        const y = b.y - view.y + Math.sin(time * 2 + b.x) * 1.2
        if (x < -20 || y < -20 || x > view.viewW + 20 || y > view.viewH + 20)
          continue
        ctx.fillStyle = palette.get(b.colour)
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, 7)
        ctx.fill()
        ctx.strokeStyle = withAlpha(C.paper, 0.25)
        ctx.beginPath()
        ctx.arc(x, y, 6 + Math.sin(time * 2 + b.x) * 1.5, 0, 7)
        ctx.stroke()
      }
    },

    // overhead things: crane gantries and the searchlight towers
    drawOver(ctx, view, towers) {
      for (const c of level.cranes) {
        const x = c.tx * TILE - view.x
        const y = c.ty * TILE - view.y
        if (
          x < -200 ||
          y < -100 ||
          x > view.viewW + 100 ||
          y > view.viewH + 100
        )
          continue
        ctx.fillStyle = 'rgba(0,0,0,0.3)'
        ctx.fillRect(x + 10, y + 14, 80, 40)
        ctx.strokeStyle = palette.get('city-kerb')
        ctx.lineWidth = 3
        ctx.strokeRect(x + 4, y + 4, 72, 56)
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let k = 0; k < 72; k += 12) {
          ctx.moveTo(x + 4 + k, y + 4)
          ctx.lineTo(x + 16 + k, y + 60)
        }
        ctx.stroke()
        // the jib reaches out over the water
        ctx.fillStyle = palette.get('city-kerb')
        ctx.fillRect(x + 76, y + 28, 70, 6)
        ctx.fillStyle = C.soot
        ctx.fillRect(x + 128, y + 34, 6, 10)
      }
      for (const t of towers) {
        const x = t.x - view.x
        const y = t.y - view.y
        if (x < -40 || y < -40 || x > view.viewW + 40 || y > view.viewH + 40)
          continue
        ctx.fillStyle = C.c900
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, 7)
        ctx.fill()
        ctx.fillStyle = C.c500
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, 7)
        ctx.fill()
        ctx.fillStyle = t.locked ? C.red : palette.get('searchlight')
        ctx.beginPath()
        ctx.arc(x + Math.cos(t.angle) * 5, y + Math.sin(t.angle) * 5, 3, 0, 7)
        ctx.fill()
      }
    },
  }
}

// A hull seen from above: pointed bow to the right (angle 0), square stern.
export function drawHull(ctx, cx, cy, angle, len, beam, hull, deck) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)
  const l = len / 2
  const b = beam / 2
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.moveTo(-l + 3, -b + 3)
  ctx.lineTo(l - b + 3, -b + 3)
  ctx.quadraticCurveTo(l + 3, 3, l - b + 3, b + 3)
  ctx.lineTo(-l + 3, b + 3)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = hull
  ctx.beginPath()
  ctx.moveTo(-l, -b)
  ctx.lineTo(l - b, -b)
  ctx.quadraticCurveTo(l, 0, l - b, b)
  ctx.lineTo(-l, b)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = deck
  ctx.beginPath()
  ctx.moveTo(-l + 3, -b + 3)
  ctx.lineTo(l - b, -b + 3)
  ctx.quadraticCurveTo(l - 4, 0, l - b, b - 3)
  ctx.lineTo(-l + 3, b - 3)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
