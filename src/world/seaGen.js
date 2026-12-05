// Level 5 — the docks and the sea.
// West: the quays, warehouses and jetties. Middle: the harbour, closed by a stone mole
// with two gaps (the wide main mouth, watched; a narrow rocky gap in the north, with a fierce current).
// East: open sea, fog banks, and the radio ship at anchor.

import { TILE } from '../core/display.js'
import { createRandom } from '../core/random.js'
import { createTilemap, tileCentre } from './tilemap.js'
import { T } from './tiles.js'

export const SEA_W = 220
export const SEA_H = 110
export const QUAY_X = 42 // first water column
export const MOLE_X = 110 // the mole is two tiles thick: 110 and 111
export const MAIN_GAP = { y0: 58, y1: 66 }
export const NORTH_GAP = { y0: 18, y1: 20 }
const JETTY_Y = [14, 32, 50, 72, 90]
const JETTY_LEN = 9

export function generateSea(seed) {
  const rnd = createRandom(seed)
  const map = createTilemap(SEA_W, SEA_H)
  const W = SEA_W
  const H = SEA_H
  const fill = (x0, y0, x1, y1, t) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) map.set(x, y, t)
  }

  // ---------- Base: water everywhere, the docks on the west ----------
  map.tiles.fill(T.SEA)
  fill(0, 0, QUAY_X - 1, H - 1, T.PAVEMENT)
  // harbour walls north and south, the dock fence on the west
  fill(0, 0, MOLE_X + 1, 4, T.CITY_WALL)
  fill(0, H - 5, MOLE_X + 1, H - 1, T.CITY_WALL)
  fill(0, 0, 0, H - 1, T.CITY_WALL)

  // ---------- The mole, with its two gaps ----------
  fill(MOLE_X, 5, MOLE_X + 1, H - 6, T.CITY_WALL)
  fill(MOLE_X, MAIN_GAP.y0, MOLE_X + 1, MAIN_GAP.y1, T.SEA)
  fill(MOLE_X, NORTH_GAP.y0, MOLE_X + 1, NORTH_GAP.y1, T.SEA)
  // rocks crowd the north gap
  const rocks = []
  const rock = (x, y) => {
    if (map.get(x, y) !== T.SEA) return
    map.set(x, y, T.PROP)
    rocks.push({ tx: x, ty: y })
  }
  for (const [x, y] of [
    [108, 16],
    [107, 17],
    [109, 22],
    [108, 23],
    [113, 16],
    [114, 17],
    [113, 22],
    [114, 23],
    [115, 21],
    [106, 21],
    [116, 18],
  ])
    rock(x, y)

  // ---------- Warehouses ----------
  const warehouses = []
  const doorways = []
  const cols = [
    [3, 13],
    [17, 29],
  ]
  for (const [x0, x1] of cols) {
    let y = 7 + rnd.int(0, 2)
    while (y < H - 18) {
      const h = rnd.int(9, 14)
      const y1 = Math.min(y + h - 1, H - 9)
      if (y1 - y >= 6) {
        fill(x0, y, x1, y1, T.BUILDING)
        const wh = { x0, y0: y, x1, y1 }
        warehouses.push(wh)
        // doorways recessed into the long sides: east and west, plus one on a short side
        const sides = [
          [x1, rnd.int(y + 2, y1 - 2)],
          [x0, rnd.int(y + 2, y1 - 2)],
          [rnd.int(x0 + 2, x1 - 2), rnd.chance(0.5) ? y : y1],
        ]
        for (const [dx, dy] of sides) {
          map.set(dx, dy, T.DOORWAY)
          doorways.push({ tx: dx, ty: dy })
        }
      }
      y = y1 + 1 + rnd.int(4, 5)
    }
  }

  // ---------- Cranes on the quay (legs are solid) ----------
  const cranes = []
  for (let y = 10; y < H - 12; y += rnd.int(17, 22)) {
    if (JETTY_Y.some((jy) => jy > y - 4 && jy < y + 6)) {
      y -= 12 // shuffle along and try again a little further down
      continue
    }
    cranes.push({ tx: 35, ty: y })
    map.set(35, y, T.PROP)
    map.set(39, y, T.PROP)
    map.set(35, y + 3, T.PROP)
    map.set(39, y + 3, T.PROP)
  }

  // ---------- Crate stacks in the open ----------
  const crates = []
  const clear = (x0, y0, x1, y1) => {
    for (let y = y0 - 1; y <= y1 + 1; y++)
      for (let x = x0 - 1; x <= x1 + 1; x++)
        if (map.get(x, y) !== T.PAVEMENT) return false
    return true
  }
  for (let k = 0; k < 60 && crates.length < 22; k++) {
    const w = rnd.int(1, 3)
    const h = rnd.int(1, 2)
    const x = rnd.int(2, 39 - w)
    const y = rnd.int(6, H - 8)
    if (!clear(x, y, x + w - 1, y + h - 1)) continue
    if (JETTY_Y.some((jy) => Math.abs(jy - y) < 3 && x > 31)) continue
    fill(x, y, x + w - 1, y + h - 1, T.PROP)
    crates.push({ tx: x, ty: y, w, h })
  }

  // ---------- Jetties, and the boats tied to them ----------
  const startNorth = rnd.chance(0.5)
  const start = startNorth ? { tx: 2, ty: 8 } : { tx: 2, ty: H - 9 }
  map.set(1, start.ty, T.EXIT) // the tunnel steps you came up
  const jetties = JETTY_Y.map((y) => {
    fill(QUAY_X, y, QUAY_X + JETTY_LEN - 1, y + 1, T.BRIDGE)
    // clear the quay where the jetty meets it
    fill(32, y, QUAY_X - 1, y + 1, T.PAVEMENT)
    return { y }
  })
  // your boat: at one of the two jetties furthest from the tunnel steps
  const far = [...jetties].sort(
    (a, b) => Math.abs(b.y - start.ty) - Math.abs(a.y - start.ty),
  )
  const mine = far[rnd.int(0, 1)]
  const moorings = []
  for (const j of jetties) {
    const side = j === mine ? 2 : rnd.chance(0.5) ? 2 : -1
    const my = j.y + side
    const mx = QUAY_X + 3
    if (j === mine) {
      moorings.push({
        mine: true,
        x: tileCentre(mx + 1),
        y: tileCentre(my),
        jettyY: j.y,
      })
    } else {
      // a fishing boat on a chain: solid, and it blocks the view low across the water
      fill(mx, my, mx + 2, my, T.PROP)
      moorings.push({ mine: false, tx: mx, ty: my })
    }
  }
  const boat = moorings.find((m) => m.mine)

  // ---------- Freighters in the harbour ----------
  const freighters = []
  const water = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (map.get(x, y) !== T.SEA) return false
    return true
  }
  for (let k = 0; k < 80 && freighters.length < 3; k++) {
    const w = rnd.int(15, 20)
    const h = rnd.int(4, 5)
    const x = rnd.int(QUAY_X + JETTY_LEN + 6, MOLE_X - w - 6)
    const y = rnd.int(9, H - 10 - h)
    if (!water(x - 4, y - 4, x + w + 3, y + h + 3)) continue
    if (y + h > MAIN_GAP.y0 - 4 && y < MAIN_GAP.y1 + 4 && x + w > MOLE_X - 14)
      continue
    fill(x, y, x + w - 1, y + h - 1, T.BUILDING)
    freighters.push({ tx: x, ty: y, w, h, tone: rnd.int(0, 2) })
  }

  // ---------- The radio ship ----------
  const sw = 16
  const sh = 5
  const shipTy = rnd.int(26, H - 32)
  const ship = { tx: 196, ty: shipTy, w: sw, h: sh }
  fill(ship.tx, ship.ty, ship.tx + sw - 1, ship.ty + sh - 1, T.BUILDING)
  ship.cx = tileCentre(ship.tx) + ((sw - 1) * TILE) / 2
  ship.cy = tileCentre(ship.ty) + ((sh - 1) * TILE) / 2
  // the ladder: amidships, on the side facing land
  ship.ladder = { x: ship.tx * TILE - 6, y: ship.cy }

  // ---------- Buoys ----------
  const buoys = []
  for (const [x, y, colour] of [
    [MOLE_X + 5, MAIN_GAP.y0 - 2, 'regime-red'],
    [MOLE_X + 5, MAIN_GAP.y1 + 2, 'resistance-amber'],
    [MOLE_X - 4, MAIN_GAP.y0 - 1, 'regime-red'],
    [MOLE_X - 4, MAIN_GAP.y1 + 1, 'resistance-amber'],
    [MOLE_X + 4, NORTH_GAP.y0 - 6, 'concrete-300'],
  ])
    if (map.get(x, y) === T.SEA)
      buoys.push({ x: tileCentre(x), y: tileCentre(y), colour })

  // ---------- Searchlight towers on the mole ----------
  const towers = [
    { tx: MOLE_X, ty: MAIN_GAP.y0 - 2, speed: 0.5, phase: 0 },
    { tx: MOLE_X + 1, ty: MAIN_GAP.y1 + 2, speed: -0.42, phase: 2.2 },
    { tx: MOLE_X + 1, ty: NORTH_GAP.y0 - 3, speed: 0.62, phase: 4 },
  ].map((t) => ({ ...t, x: tileCentre(t.tx), y: tileCentre(t.ty) }))

  // ---------- Dock lamps ----------
  const lamps = []
  for (let y = 9; y < H - 6; y += 13) lamps.push({ tx: 41, ty: y })
  for (const wh of warehouses) lamps.push({ tx: wh.x1 + 1, ty: wh.y0 })

  // ---------- Loose cobbles for throwing ----------
  const open = []
  for (let y = 6; y < H - 6; y++)
    for (let x = 2; x < QUAY_X - 1; x++)
      if (map.get(x, y) === T.PAVEMENT) open.push({ tx: x, ty: y })
  rnd.shuffle(open)
  const rubble = []
  for (const o of open) {
    if (rubble.length >= 6) break
    if (rubble.some((r) => Math.abs(r.tx - o.tx) + Math.abs(r.ty - o.ty) < 14))
      continue
    rubble.push({ ...o, stones: 3 })
  }

  // ---------- CAP on the quays ----------
  const lane = 37
  const ys = jetties.map((j) => j.y)
  const guards = [
    // the long quay walk
    [
      { tx: lane, ty: 8 },
      { tx: lane, ty: H - 9 },
    ],
    // one stands at the root of your jetty, looking about
    [
      { tx: 33, ty: mine.y - 3 },
      { tx: 33, ty: mine.y + 4 },
    ],
    // the lane between the warehouse columns
    [
      { tx: 15, ty: 12 },
      { tx: 15, ty: H - 12 },
    ],
    // across the docks, mid-way
    [
      { tx: 3, ty: Math.floor(H / 2) },
      { tx: 31, ty: Math.floor(H / 2) },
    ],
    // the far end of the quay walk, between the outer jetties
    [
      { tx: 40, ty: ys[1] + 4 },
      { tx: 40, ty: ys[3] - 4 },
    ],
  ]

  // ---------- Patrol launches ----------
  const launches = [
    {
      // inside the harbour, a slow loop
      route: [
        { tx: 62, ty: 12 },
        { tx: 102, ty: 14 },
        { tx: 104, ty: 94 },
        { tx: 62, ty: 96 },
      ],
      searchlight: false,
    },
    {
      // outside the mole, up and down across both gaps
      route: [
        { tx: 124, ty: 10 },
        { tx: 124, ty: 98 },
      ],
      searchlight: true,
    },
    {
      // a wide ring around the radio ship's waters
      route: [
        { tx: 160, ty: Math.max(8, shipTy - 22) },
        { tx: 214, ty: Math.max(8, shipTy - 18) },
        { tx: 214, ty: Math.min(H - 8, shipTy + 24) },
        { tx: 160, ty: Math.min(H - 8, shipTy + 26) },
      ],
      searchlight: true,
    },
  ]

  // ---------- Water and land rules ----------
  // On foot the sea is a wall; by boat, everything but the sea is.
  const baseSolid = map.isSolid
  map.isSolid = (tx, ty) => map.get(tx, ty) === T.SEA || baseSolid(tx, ty)
  const boatBlocked = (tx, ty) => map.get(tx, ty) !== T.SEA
  const nav = {
    w: W,
    h: H,
    isSolid: (tx, ty) => !map.inBounds(tx, ty) || boatBlocked(tx, ty),
  }

  // ---------- Fog: drifting banks, thin in the harbour, none on the docks ----------
  const GN = 48
  const grid = new Float32Array(GN * GN)
  for (let i = 0; i < grid.length; i++) grid[i] = rnd.next()
  const lattice = (x, y) =>
    grid[(((y % GN) + GN) % GN) * GN + (((x % GN) + GN) % GN)]
  const smooth = (t) => t * t * (3 - 2 * t)
  const value = (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = smooth(x - xi)
    const fy = smooth(y - yi)
    const a = lattice(xi, yi)
    const b = lattice(xi + 1, yi)
    const c = lattice(xi, yi + 1)
    const d = lattice(xi + 1, yi + 1)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
  const FOG_DRIFT = 5 // px per second, drifting west
  const fogAt = (px, py, t = 0) => {
    const tx = px / TILE
    if (tx < QUAY_X + 4) return 0
    const x = (px + t * FOG_DRIFT) / (TILE * 13)
    const y = py / (TILE * 13)
    const n = value(x, y) * 0.65 + value(x * 2.3 + 17, y * 2.3 + 5) * 0.35
    const f = Math.max(0, Math.min(1, (n - 0.47) / 0.24))
    const zone = tx < MOLE_X ? Math.min(1, (tx - QUAY_X - 4) / 30) * 0.5 : 1
    return f * zone
  }

  // ---------- Currents ----------
  const gapX = (MOLE_X + 1) * TILE
  const gapY = tileCentre((NORTH_GAP.y0 + NORTH_GAP.y1) / 2)
  const currentAt = (px, py, t = 0) => {
    const tx = px / TILE
    if (tx < QUAY_X) return { x: 0, y: 0 }
    // the race through the north gap: it pours into the harbour
    const d = Math.hypot(px - gapX, py - gapY)
    const R = TILE * 11
    if (d < R) {
      const k = 1 - d / R
      return { x: -62 * k + 2, y: (gapY - py) * 0.12 * k }
    }
    if (tx < MOLE_X) return { x: 3, y: 5 + 3 * Math.sin(px / 400 + t * 0.2) }
    // open sea: a southward set that swings with the tide
    return {
      x: -6 + 7 * Math.cos(py / 260 + t * 0.07),
      y: 22 + 9 * Math.sin(px / 300 + t * 0.11),
    }
  }

  return {
    seed,
    map,
    start,
    boat,
    moorings,
    jetties,
    warehouses,
    doorways,
    cranes,
    crates,
    rocks,
    freighters,
    ship,
    buoys,
    towers,
    lamps,
    rubble,
    guards,
    launches,
    boatBlocked,
    nav,
    fogAt,
    currentAt,
  }
}

// Every layout is checked: on foot from the steps to your boat, and by boat
// from the jetty to the radio ship through both gaps.
export function generateValidSea(seed) {
  for (let k = 0; k < 40; k++) {
    const level = generateSea((seed + k * 7919) >>> 0)
    if (validate(level)) return level
  }
  return generateSea(seed)
}

export function validate(level) {
  const { map, start, boat, ship, boatBlocked } = level
  // on foot: to the jetty tile beside the boat
  const foot = flood(map, start.tx, start.ty, (x, y) => map.isSolid(x, y))
  const jx = Math.floor(boat.x / TILE)
  if (!foot.has(boat.jettyY * map.w + jx)) return false
  // by boat: from the mooring to the water beside the ladder, with each gap tried alone
  const bx = Math.floor(boat.x / TILE)
  const by = Math.floor(boat.y / TILE)
  const lx = ship.tx - 1
  const ly = Math.floor(ship.cy / TILE)
  const sea = flood(map, bx, by, (x, y) => boatBlocked(x, y))
  if (!sea.has(ly * map.w + lx)) return false
  // each gap on its own must lead out: shut the other and try again
  for (const other of [NORTH_GAP, MAIN_GAP]) {
    const shut = (x, y) =>
      boatBlocked(x, y) ||
      (x >= MOLE_X && x <= MOLE_X + 1 && y >= other.y0 && y <= other.y1)
    if (!flood(map, bx, by, shut).has(ly * map.w + lx)) return false
  }
  // the guards' routes must stand on open ground
  return level.guards.every((r) =>
    r.every((p) => {
      const o = map.nearestOpen(p.tx, p.ty)
      return foot.has(o.ty * map.w + o.tx)
    }),
  )
}

function flood(map, sx, sy, blocked) {
  const seen = new Set([sy * map.w + sx])
  const queue = [[sx, sy]]
  while (queue.length) {
    const [x, y] = queue.pop()
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + ox
      const ny = y + oy
      if (!map.inBounds(nx, ny)) continue
      const i = ny * map.w + nx
      if (seen.has(i) || blocked(nx, ny)) continue
      seen.add(i)
      queue.push([nx, ny])
    }
  }
  return seen
}
