// Draws the Headquarters: sterile mint offices, grimy grey corridors, steel and paperwork.
// Static parts are pre-rendered once; doors are drawn every frame.

import { TILE } from '../core/display.js'
import { palette, fonts } from '../core/palette.js'
import { createRandom } from '../core/random.js'
import { T } from './tiles.js'
import { withAlpha } from './mapRenderer.js'

export function createHQRenderer(level) {
  const { map, roomOf, rooms } = level
  const layer = document.createElement('canvas')
  layer.width = map.pxW
  layer.height = map.pxH
  const g = layer.getContext('2d')
  const rng = createRandom(level.seed ^ 0x4e9)

  const C = {
    mint: palette.get('hq-mint'),
    mintDark: palette.get('hq-mint-dark'),
    tile: palette.get('hq-tile'),
    grime: palette.get('hq-grime'),
    grimeDark: palette.get('hq-grime-dark'),
    fluor: palette.get('hq-fluorescent'),
    carpet: palette.get('hq-carpet'),
    blue: palette.get('clear-blue'),
    soot: palette.get('soot'),
    c900: palette.get('concrete-900'),
    c700: palette.get('concrete-700'),
    c500: palette.get('concrete-500'),
    c300: palette.get('concrete-300'),
    paper: palette.get('paper'),
    paperDim: palette.get('paper-dim'),
    red: palette.get('regime-red'),
    redDark: palette.get('regime-red-dark'),
    amber: palette.get('resistance-amber'),
    wood: palette.get('base-wood'),
    forest: palette.get('forest-600'),
  }

  const roleOf = (tx, ty) => rooms[roomOf[ty * map.w + tx]]?.role

  // ---------- Floors ----------
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = map.get(tx, ty)
      const x = tx * TILE
      const y = ty * TILE
      if (t === T.CITY_WALL) continue
      const role = roleOf(tx, ty)
      if (!role) {
        // corridor linoleum, scuffed
        g.fillStyle = C.grime
        g.fillRect(x, y, TILE, TILE)
        g.fillStyle = C.grimeDark
        if ((tx + ty) % 2 === 0) g.fillRect(x, y, TILE, TILE)
        g.globalAlpha = 0.25
        g.fillStyle = C.soot
        g.fillRect(x + rng.int(0, 12), y + rng.int(0, 12), rng.int(2, 5), 1)
        g.globalAlpha = 1
        continue
      }
      switch (role) {
        case 'director':
        case 'ante':
          g.fillStyle = C.carpet
          g.fillRect(x, y, TILE, TILE)
          break
        case 'cells':
          g.fillStyle = C.c500
          g.fillRect(x, y, TILE, TILE)
          g.fillStyle = C.c700
          g.fillRect(x, y + 15, TILE, 1)
          g.fillRect(x + 15, y, 1, TILE)
          break
        case 'archives':
        case 'security':
          g.fillStyle = C.grimeDark
          g.fillRect(x, y, TILE, TILE)
          break
        case 'stairs':
        case 'loading':
          g.fillStyle = C.c700
          g.fillRect(x, y, TILE, TILE)
          break
        case 'lobby':
        case 'canteen':
        case 'break':
          g.fillStyle = (tx + ty) % 2 ? C.tile : C.mint
          g.fillRect(x, y, TILE, TILE)
          break
        default:
          // offices: sterile mint tiles
          g.fillStyle = C.mintDark
          g.fillRect(x, y, TILE, TILE)
          g.fillStyle = C.mint
          g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2)
          break
      }
    }
  }

  // ---------- Walls: dark grime with a mint dado where they meet a floor ----------
  const floorish = (t) => t !== T.CITY_WALL
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== T.CITY_WALL) continue
      const x = tx * TILE
      const y = ty * TILE
      g.fillStyle = C.c900
      g.fillRect(x, y, TILE, TILE)
      g.fillStyle = C.grimeDark
      if (floorish(map.get(tx, ty + 1))) {
        g.fillRect(x, y + 6, TILE, 10)
        g.fillStyle = C.mintDark
        g.fillRect(x, y + 13, TILE, 3)
      }
      g.fillStyle = C.c700
      if (floorish(map.get(tx, ty - 1))) g.fillRect(x, y, TILE, 2)
      if (floorish(map.get(tx - 1, ty))) g.fillRect(x, y, 2, TILE)
      if (floorish(map.get(tx + 1, ty))) g.fillRect(x + TILE - 2, y, 2, TILE)
    }
  }

  // ---------- The fire stair ----------
  if (level.exit) {
    const e = level.exit
    for (let k = 0; k < e.h * 4; k++) {
      g.fillStyle = k % 2 ? C.c500 : C.c300
      g.fillRect(e.tx * TILE, e.ty * TILE + k * 4, e.w * TILE, 4)
    }
    g.fillStyle = C.soot
    g.fillRect(e.tx * TILE - 2, e.ty * TILE, 2, e.h * TILE)
    g.font = `10px ${fonts.mono}`
    g.fillStyle = C.red
    g.fillText('ROOF', e.tx * TILE + 10, e.ty * TILE - 3)
  }

  // ---------- Furniture ----------
  for (const p of level.props) drawProp(p)

  function drawProp(p) {
    const x = p.x * TILE
    const y = p.y * TILE
    const w = p.w * TILE
    const h = p.h * TILE
    switch (p.type) {
      case 'rug':
        g.fillStyle = C.redDark
        g.fillRect(x + 4, y + 4, w - 8, h - 8)
        g.strokeStyle = C.amber
        g.globalAlpha = 0.4
        g.strokeRect(x + 10, y + 10, w - 20, h - 20)
        g.globalAlpha = 1
        break
      case 'desk':
      case 'bigdesk':
        g.fillStyle = C.soot
        g.fillRect(x + 2, y + 3, w - 2, h - 2)
        g.fillStyle = p.type === 'bigdesk' ? C.wood : C.c500
        g.fillRect(x, y, w - 2, h - 3)
        g.fillStyle = C.paper
        g.fillRect(x + 4 + rng.int(0, 8), y + 4, 8, 6) // papers
        g.fillStyle = C.c900
        g.fillRect(x + w - 16, y + 5, 7, 7) // telephone
        break
      case 'cabinet':
        g.fillStyle = C.c500
        g.fillRect(x + 1, y + 1, w - 2, h - 2)
        g.fillStyle = C.c700
        g.fillRect(x + 1, y + 5, w - 2, 1)
        g.fillRect(x + 1, y + 10, w - 2, 1)
        g.fillStyle = C.c300
        g.fillRect(x + 6, y + 2, 4, 1)
        break
      case 'shelves':
        g.fillStyle = C.wood
        g.fillRect(x, y + 2, w, h - 4)
        for (let k = 0; k < p.w * 3; k++) {
          g.fillStyle = k % 5 === 0 ? C.redDark : k % 2 ? C.paperDim : C.c300
          g.fillRect(x + k * 5 + 1, y + 3, 4, h - 6)
        }
        break
      case 'safe':
        g.fillStyle = C.c700
        g.fillRect(x, y, w, h)
        g.fillStyle = C.c300
        g.beginPath()
        g.arc(x + 8, y + 8, 4, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = C.soot
        g.fillRect(x + 7, y + 4, 2, 4)
        break
      case 'celltable':
      case 'table':
      case 'counter':
        g.fillStyle = p.type === 'celltable' ? C.c500 : C.c300
        g.fillRect(x + 1, y + 1, w - 2, h - 2)
        if (p.type === 'celltable') {
          g.fillStyle = C.paper
          g.fillRect(x + 4, y + 4, 8, 6)
          g.fillStyle = C.c900 // the chair, and the drain
          g.fillRect(x + w / 2 - 3, y + h + 6, 6, 6)
          g.beginPath()
          g.arc(x + w / 2, y + h + 28, 3, 0, Math.PI * 2)
          g.fill()
        }
        break
      case 'monitors':
        g.fillStyle = C.c900
        g.fillRect(x, y, w, h)
        for (let k = 0; k < p.w; k++) {
          g.fillStyle = C.forest
          g.fillRect(x + k * TILE + 2, y + 3, TILE - 4, 9)
        }
        break
      case 'switch':
        g.fillStyle = C.c500
        g.fillRect(x + 3, y + 2, 10, 12)
        g.fillStyle = C.red
        g.fillRect(x + 6, y + 4, 4, 5)
        break
      case 'crate':
        g.fillStyle = C.wood
        g.fillRect(x + 1, y + 1, w - 2, h - 2)
        g.strokeStyle = C.soot
        g.lineWidth = 1
        g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7)
        g.beginPath()
        g.moveTo(x + 3, y + 3)
        g.lineTo(x + w - 3, y + h - 3)
        g.stroke()
        break
      case 'reception':
        g.fillStyle = C.wood
        g.fillRect(x, y, w, h)
        g.fillStyle = C.paper
        g.fillRect(x + 10, y + 6, 10, 8)
        break
      case 'bench':
        g.fillStyle = C.c500
        g.fillRect(x + 3, y, w - 6, h)
        break
      default:
        break
    }
  }

  // ---------- Cupboards (hiding places) ----------
  for (const l of level.lockers) {
    const x = l.tx * TILE
    const y = l.ty * TILE
    g.fillStyle = C.c700
    g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2)
    g.fillStyle = C.soot
    g.fillRect(x + 3, y + 3, TILE - 6, TILE - 6)
    g.fillStyle = C.c500
    g.fillRect(x + 7, y + 1, 2, TILE - 2)
  }

  // ---------- The Supreme Father, watching over the director's office ----------
  if (level.portrait) {
    const x = level.portrait.tx * TILE
    const y = level.portrait.ty * TILE
    g.fillStyle = C.amber
    g.fillRect(x - 10, y, 36, 16)
    g.fillStyle = C.redDark
    g.fillRect(x - 8, y + 2, 32, 12)
    g.fillStyle = C.soot
    g.beginPath()
    g.arc(x + 8, y + 7, 3.5, 0, Math.PI * 2) // a head, and no face
    g.fill()
    g.fillRect(x + 3, y + 10, 10, 4)
  }

  // ---------- The front doors (sealed for the night) and the service door we came in by ----------
  if (level.frontDoors) {
    const f = level.frontDoors
    g.fillStyle = C.c500
    g.fillRect(f.tx * TILE, f.ty * TILE + 4, f.w * TILE, 8)
    g.fillStyle = C.red
    g.fillRect(f.tx * TILE + 4, f.ty * TILE + 6, f.w * TILE - 8, 3)
  }
  if (level.serviceDoor) {
    const s = level.serviceDoor
    g.fillStyle = C.wood
    g.fillRect(s.tx * TILE + 4, s.ty * TILE - 8, 8, 32)
  }

  // ---------- Per frame ----------
  return {
    drawBase(ctx, cam) {
      ctx.drawImage(
        layer,
        cam.x,
        cam.y,
        cam.viewW,
        cam.viewH,
        0,
        0,
        cam.viewW,
        cam.viewH,
      )
    },

    drawDoors(ctx, cam, time) {
      for (const d of map.doors.values()) {
        const x = d.tx * TILE - cam.x
        const y = d.ty * TILE - cam.y
        if (x < -TILE || y < -TILE || x > cam.viewW || y > cam.viewH) continue
        // which way does the door run? along the wall it sits in
        const horizontal =
          map.get(d.tx - 1, d.ty) === T.CITY_WALL ||
          map.get(d.tx + 1, d.ty) === T.CITY_WALL
        const colour =
          d.clearance === 'blue'
            ? C.blue
            : d.clearance === 'red'
              ? C.red
              : d.clearance === 'sealed'
                ? C.amber
                : C.c500
        ctx.fillStyle = C.c900
        ctx.fillRect(x, y, TILE, TILE)
        if (d.open) {
          // swung open: a thin slab against the frame
          ctx.fillStyle = colour
          if (horizontal) ctx.fillRect(x, y, 3, TILE)
          else ctx.fillRect(x, y, TILE, 3)
        } else {
          ctx.fillStyle = colour
          if (horizontal) ctx.fillRect(x, y + 4, TILE, 8)
          else ctx.fillRect(x + 4, y, 8, TILE)
          if (d.clearance === 'sealed') {
            ctx.fillStyle = C.soot // hazard stripes on the fire door
            for (let k = 0; k < 4; k++) {
              if (horizontal) ctx.fillRect(x + k * 4, y + 4, 2, 8)
              else ctx.fillRect(x + 4, y + k * 4, 8, 2)
            }
          } else if (d.clearance !== 'open') {
            // the card reader beside the door
            ctx.fillStyle = Math.floor(time * 2) % 2 ? colour : C.paper
            if (horizontal) ctx.fillRect(x + 6, y + 13, 4, 3)
            else ctx.fillRect(x + 13, y + 6, 3, 4)
          }
        }
      }
    },

    // monitors flicker in the security office
    drawMonitors(ctx, cam, time, camerasOn) {
      const m = level.monitors
      if (!m) return
      for (let k = 0; k < m.w; k++) {
        ctx.fillStyle = camerasOn
          ? withAlpha(C.fluor, 0.25 + 0.15 * Math.sin(time * 9 + k * 2))
          : withAlpha(C.soot, 0.9)
        ctx.fillRect(
          (m.x + k) * TILE + 2 - cam.x,
          m.y * TILE + 3 - cam.y,
          TILE - 4,
          9,
        )
      }
    },
  }
}
