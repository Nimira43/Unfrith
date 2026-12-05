// Safe Passage tunnels + the resistance base.
//
// West: a maze of old brick tunnels (3 tiles wide), entered through a drain grate.
// East: the base, a long chamber under the city, with the evidence board on its north wall
// and a door out to the countryside in its east wall.

import { createRandom } from '../core/random.js'
import { createTilemap } from './tilemap.js'
import { T } from './tiles.js'

const W = 96
const H = 50
const CELL = 6
const NCX = 10
const NCY = 8

// The base floor (tiles, inclusive start, exclusive end)
export const BASE = { x: 64, y: 12, w: 28, h: 25 }

// options.entry: 'west' (Safe Passage I) or 'south' (Safe Passage II, a different way back)
// options.patrols: how many CAP officers sweep the tunnels
// options.havens: how many safe-house rooms to carve at dead ends (Level 4)
export function generateTunnels(
  seed,
  { entry = 'west', patrols = 1, havens = 0 } = {},
) {
  const rng = createRandom(seed)
  const map = createTilemap(W, H)
  for (let i = 0; i < W * H; i++) map.tiles[i] = T.CITY_WALL

  const ox = (cx) => 2 + cx * CELL
  const oy = (cy) => 2 + cy * CELL
  const carve = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) map.set(x, y, T.ROAD)
  }
  const cellId = (cx, cy) => cy * NCX + cx

  // ---------- Maze of tunnels ----------
  const entryRow = rng.int(2, 5)
  const entryCol = rng.int(1, 5)
  const doorRow = rng.pick([4, 5])
  const startCell =
    entry === 'south' ? cellId(entryCol, NCY - 1) : cellId(0, entryRow)
  const doorCell = cellId(NCX - 1, doorRow)

  const links = new Set()
  const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`)
  const neighbours = (id) => {
    const cx = id % NCX
    const cy = Math.floor(id / NCX)
    const out = []
    if (cx > 0) out.push(id - 1)
    if (cx < NCX - 1) out.push(id + 1)
    if (cy > 0) out.push(id - NCX)
    if (cy < NCY - 1) out.push(id + NCX)
    return out
  }

  const seen = new Set([startCell])
  const stack = [startCell]
  while (stack.length) {
    const cur = stack[stack.length - 1]
    const options = neighbours(cur).filter((n) => !seen.has(n))
    if (!options.length) {
      stack.pop()
      continue
    }
    const n = rng.pick(options)
    links.add(key(cur, n))
    seen.add(n)
    stack.push(n)
  }
  // a few loops so there is more than one way round the patrol
  for (let id = 0; id < NCX * NCY; id++) {
    for (const n of neighbours(id))
      if (n > id && rng.chance(0.12)) links.add(key(id, n))
  }

  for (let cy = 0; cy < NCY; cy++) {
    for (let cx = 0; cx < NCX; cx++) {
      carve(ox(cx), oy(cy), 3, 3)
      const id = cellId(cx, cy)
      if (cx < NCX - 1 && links.has(key(id, id + 1)))
        carve(ox(cx) + 3, oy(cy), 3, 3)
      if (cy < NCY - 1 && links.has(key(id, id + NCX)))
        carve(ox(cx), oy(cy) + 3, 3, 3)
    }
  }

  // entrance from the drain (west or south edge) and the passage into the base (east)
  if (entry === 'south')
    carve(ox(entryCol), oy(NCY - 1) + 3, 3, H - 1 - (oy(NCY - 1) + 3))
  else carve(1, oy(entryRow), 1, 3)
  carve(ox(NCX - 1) + 3, oy(doorRow), BASE.x - (ox(NCX - 1) + 3), 3)

  // ---------- Safe houses: dead-end tunnels opened out into small rooms ----------
  const havenList = []
  if (havens > 0) {
    const depth = cellDepths(startCell, links, neighbours, key, NCX * NCY)
    const deadEnds = []
    for (let id = 0; id < NCX * NCY; id++) {
      if (id === startCell || id === doorCell) continue
      const degree = neighbours(id).filter((n) => links.has(key(id, n))).length
      if (degree === 1 && depth[id] >= 4) deadEnds.push(id)
    }
    deadEnds.sort((a, b) => depth[b] - depth[a])
    for (const id of deadEnds) {
      if (havenList.length >= havens) break
      const cx = id % NCX
      const cy = Math.floor(id / NCX)
      const spread = havenList.every(
        (h) => Math.abs(h.cx - cx) + Math.abs(h.cy - cy) >= 3,
      )
      if (!spread) continue
      carve(ox(cx) - 1, Math.max(1, oy(cy) - 1), 5, 5)
      havenList.push({ cx, cy, tx: ox(cx) + 1, ty: oy(cy) + 1 })
    }
  }

  // ---------- The base ----------
  carve(BASE.x, BASE.y, BASE.w, BASE.h)
  const exitRows = [23, 24, 25]
  for (const y of exitRows) map.set(BASE.x + BASE.w, y, T.EXIT)

  const props = []
  const prop = (type, x, y, w, h, solid = true) => {
    props.push({ type, x, y, w, h })
    if (solid)
      for (let yy = y; yy < y + h; yy++)
        for (let xx = x; xx < x + w; xx++) map.set(xx, yy, T.PROP)
  }
  prop('board', 74, 12, 6, 1)
  prop('desk', 66, 14, 3, 2)
  prop('medtable', 86, 18, 3, 2)
  prop('table', 70, 19, 4, 2)
  prop('armchair', 75, 24, 2, 2)
  prop('rug', 72, 22, 8, 6, false)
  prop('bunk', 75, 32, 2, 4)
  prop('bunk', 79, 32, 2, 4)
  prop('generator', 87, 32, 4, 4)
  prop('stores', 66, 36, 6, 1)
  props.sort((a, b) => (a.type === 'rug' ? -1 : b.type === 'rug' ? 1 : 0)) // rug drawn first

  const decor = {
    chalkWall: { x: 82, y: BASE.y - 1, w: 9 }, // Ruth's equations on the north wall
    arch: { x: BASE.x - 1, y: 19, h: 4 }, // the Doc's Roman arch, west wall
    deadDrop: { tx: BASE.x - 1, ty: 30 }, // a loose brick, west wall
    grate:
      entry === 'south'
        ? { tx: ox(entryCol), ty: H - 1, w: 3, h: 1 }
        : { tx: 0, ty: oy(entryRow), w: 1, h: 3 },
  }

  // ---------- Alcoves (hiding places) in the tunnel walls ----------
  const isWall = (x, y) => map.get(x, y) === T.CITY_WALL
  const isFloor = (x, y) => map.get(x, y) === T.ROAD
  const spots = []
  for (let y = 2; y < H - 2; y++) {
    for (let x = 3; x < BASE.x - 4; x++) {
      if (!isWall(x, y)) continue
      if (
        isFloor(x, y - 1) &&
        isWall(x, y + 1) &&
        isWall(x - 1, y) &&
        isWall(x + 1, y)
      )
        spots.push([x, y])
      else if (
        isFloor(x, y + 1) &&
        isWall(x, y - 1) &&
        isWall(x - 1, y) &&
        isWall(x + 1, y)
      )
        spots.push([x, y])
      else if (
        isFloor(x - 1, y) &&
        isWall(x + 1, y) &&
        isWall(x, y - 1) &&
        isWall(x, y + 1)
      )
        spots.push([x, y])
      else if (
        isFloor(x + 1, y) &&
        isWall(x - 1, y) &&
        isWall(x, y - 1) &&
        isWall(x, y + 1)
      )
        spots.push([x, y])
    }
  }
  rng.shuffle(spots)
  const alcoves = []
  for (const [x, y] of spots) {
    if (alcoves.length >= 14) break
    if (alcoves.some((a) => Math.abs(a.tx - x) + Math.abs(a.ty - y) < 6))
      continue
    map.set(x, y, T.DOORWAY)
    alcoves.push({ tx: x, ty: y })
  }

  // ---------- The patrols: CAP officers sweeping the main route ----------
  const route = solveCells(startCell, doorCell, links, neighbours, key)
  const centre = (id) => ({
    tx: ox(id % NCX) + 1,
    ty: oy(Math.floor(id / NCX)) + 1,
  })
  const pick = (f) =>
    route[Math.min(route.length - 1, Math.max(0, Math.floor(route.length * f)))]
  const patrolCells = [pick(0.45), pick(0.7), pick(0.95)]
  const branch = neighbours(pick(0.6)).find(
    (n) => links.has(key(n, pick(0.6))) && !route.includes(n),
  )
  if (branch !== undefined) patrolCells.splice(1, 0, branch)
  const guards = [{ route: patrolCells.map(centre) }]
  if (patrols > 1) {
    // a second officer works the first half of the route and a side tunnel
    const second = [pick(0.2), pick(0.4)]
    const side = neighbours(pick(0.3)).find(
      (n) => links.has(key(n, pick(0.3))) && !route.includes(n),
    )
    if (side !== undefined) second.push(side)
    guards.push({ route: second.map(centre) })
  }

  // ---------- Stones and lamps ----------
  const rubble = []
  for (let r = 0; r < 4; r++) {
    const cx = rng.int(1, NCX - 2)
    const cy = rng.int(0, NCY - 1)
    rubble.push({
      tx: ox(cx) + rng.int(0, 2),
      ty: oy(cy) + rng.int(0, 2),
      stones: 3,
    })
  }

  const lamps = []
  for (let k = 0; k < 4; k++) {
    const c = rng.pick(route)
    lamps.push({ ...centre(c), radius: 90, colour: 'sodium', strength: 0.6 })
  }
  for (const [x, y] of [
    [70, 16],
    [84, 15],
    [70, 30],
    [84, 29],
    [77, 21],
  ]) {
    lamps.push({
      tx: x,
      ty: y,
      radius: 180,
      colour: 'resistance-amber',
      strength: 1,
      base: true,
    })
  }

  // ---------- The people in the base: where each one stands, and how they idle ----------
  const homes = {
    theo: { x: 67.5, y: 17, idle: 'still' },
    ruth: { x: 83, y: 13.5, idle: 'pace', to: { x: 89, y: 13.5 } },
    irfan: { x: 85, y: 30, idle: 'wander', radius: 2 },
    angelica: { x: 85, y: 18.5, idle: 'still' },
    nathan: { x: 89.5, y: 22, idle: 'pace', to: { x: 89.5, y: 27 } },
    divine: { x: 77.5, y: 24.5, idle: 'still' },
    doc: { x: 66, y: 21, idle: 'wander', radius: 1.5 },
    paula: { x: 69, y: 33, idle: 'wander', radius: 2 },
  }

  return {
    havens: havenList,
    routeTiles: route.map(centre), // cell centres along the way from the start to the base
    cellCentre: (cx, cy) => ({ tx: ox(cx) + 1, ty: oy(cy) + 1 }),
    seed,
    map,
    start:
      entry === 'south'
        ? { tx: ox(entryCol) + 1, ty: H - 3 }
        : { tx: 2, ty: oy(entryRow) + 1 },
    guards,
    rubble,
    lamps,
    props,
    decor,
    homes,
    boardSpot: { tx: 77, ty: 14 }, // where you stand to use the board
    exitTiles: { tx: BASE.x + BASE.w, ty: exitRows[0], h: exitRows.length },
  }
}

// Breadth-first route through the cell graph
function solveCells(start, goal, links, neighbours, key) {
  const prev = new Map([[start, null]])
  const q = [start]
  while (q.length) {
    const cur = q.shift()
    if (cur === goal) break
    for (const n of neighbours(cur)) {
      if (!prev.has(n) && links.has(key(cur, n))) {
        prev.set(n, cur)
        q.push(n)
      }
    }
  }
  const path = []
  for (let c = goal; c !== null && c !== undefined; c = prev.get(c))
    path.push(c)
  return path.reverse()
}

// How many steps each cell is from the start, through open tunnels
function cellDepths(start, links, neighbours, key, count) {
  const depth = new Array(count).fill(-1)
  depth[start] = 0
  const q = [start]
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi]
    for (const n of neighbours(cur)) {
      if (depth[n] < 0 && links.has(key(cur, n))) {
        depth[n] = depth[cur] + 1
        q.push(n)
      }
    }
  }
  return depth
}
