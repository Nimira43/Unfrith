// Level 3 — The Headquarters generator.
//
// A regional HIA office at night: a grid of corridors around twelve blocks of rooms.
// Public offices (no clearance), blue-clearance rooms (archives, interrogation wing,
// security office), the red-clearance director's suite with the safe, and a sealed
// fire stair that opens only once the coup dossier is taken.
//
// Keycards are placed so the order always works: blue is found in a public office,
// red behind a blue door, and the safe behind the red one.

import { createRandom } from '../core/random.js'
import { createTilemap } from './tilemap.js'
import { T, SOLID } from './tiles.js'

const W = 120
const H = 76
const CORR_ROWS = [
  [22, 25],
  [48, 51],
]
const CORR_COLS = [
  [30, 33],
  [60, 63],
  [90, 93],
]
const BLOCK_COLS = [
  [2, 29],
  [34, 59],
  [64, 89],
  [94, 117],
]
const BLOCK_ROWS = [
  [2, 21],
  [26, 47],
  [52, 73],
]

// Which block does what (rows top to bottom, columns left to right)
const TEMPLATES = [
  [
    ['stairs', 'archives', 'office', 'director'],
    ['security', 'office', 'interrogation', 'office'],
    ['loading', 'lobby', 'canteen', 'office'],
  ],
  [
    ['stairs', 'office', 'archives', 'director'],
    ['office', 'interrogation', 'security', 'office'],
    ['loading', 'canteen', 'lobby', 'office'],
  ],
]

const FLAVOUR = [
  'Canteen rotas. Someone has been docked a sausage for lateness.',
  'A memo: “Staff are reminded that weeping at desks is a reportable offence.”',
  'Requisition forms for typewriter ribbons, in triplicate, in triplicate.',
  'A half-eaten packet of biscuits and a loyalty pledge, unsigned.',
  'Surveillance photographs of a man walking a dog. Every day. The same dog.',
  'Holiday request: denied. Holiday request: denied. Holiday request: denied.',
  'A list of words no longer permitted in correspondence. “Soon” is on it.',
  'Nothing but paperclips, arranged by size.',
  'Minutes of a meeting about the minutes of a meeting.',
  'A birthday card for someone called Pearson. Nobody has signed it.',
]

export function generateValidHQ(seed, options = {}) {
  for (let k = 0; k < 40; k++) {
    const level = generateHQ((seed + k * 6151) >>> 0, options)
    if (level.valid) return level
  }
  return generateHQ(seed, options)
}

export function generateHQ(seed, { extraGuard = false } = {}) {
  const rng = createRandom(seed)
  const map = createTilemap(W, H)
  const get = map.get
  const set = map.set
  const roomOf = new Int16Array(W * H).fill(-1)
  const rooms = []
  const props = []
  const searchables = []
  const lockers = []
  const lights = []
  const cameras = []

  for (let i = 0; i < W * H; i++) map.tiles[i] = T.CITY_WALL

  // ---------- Corridors ----------
  for (const [y0, y1] of CORR_ROWS) {
    for (let y = y0; y <= y1; y++)
      for (let x = 2; x <= W - 3; x++) set(x, y, T.ROAD)
  }
  for (const [x0, x1] of CORR_COLS) {
    for (let x = x0; x <= x1; x++)
      for (let y = 2; y <= H - 3; y++) set(x, y, T.ROAD)
  }

  // ---------- Blocks and their rooms ----------
  const template = rng.pick(TEMPLATES)
  const mirror = rng.chance(0.5)
  const roleAt = (bx, by) => template[by][mirror ? 3 - bx : bx]

  const isCorr = (x, y) => get(x, y) === T.ROAD && roomOf[y * W + x] === -1

  function makeRoom(x0, y0, x1, y1, role, zone, block) {
    const room = {
      id: rooms.length,
      x: x0,
      y: y0,
      w: x1 - x0 + 1,
      h: y1 - y0 + 1,
      role,
      zone,
      block,
      doors: [],
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        set(x, y, T.PAVEMENT)
        roomOf[y * W + x] = room.id
      }
    }
    rooms.push(room)
    return room
  }

  // a door from a room onto the corridor (on a side that faces one)
  function corridorDoor(room, clearance) {
    const sides = []
    const { x, y, w, h } = room
    if (isCorr(x + 1, y - 2)) sides.push('n')
    if (isCorr(x + 1, y + h + 1)) sides.push('s')
    if (isCorr(x - 2, y + 1)) sides.push('w')
    if (isCorr(x + w + 1, y + 1)) sides.push('e')
    if (!sides.length) return null
    const side = rng.pick(sides)
    let tx
    let ty
    if (side === 'n' || side === 's') {
      tx = rng.int(x + 2, x + w - 3)
      ty = side === 'n' ? y - 1 : y + h
    } else {
      tx = side === 'w' ? x - 1 : x + w
      ty = rng.int(y + 2, y + h - 3)
    }
    const door = map.addDoor(tx, ty, clearance)
    door.room = room.id
    room.doors.push({ tx, ty, side })
    return door
  }

  function innerDoor(tx, ty, a, b) {
    map.addDoor(tx, ty, 'open')
    a.doors.push({ tx, ty })
    b.doors.push({ tx, ty })
  }

  // tiles just inside each door must stay clear of furniture
  const reserved = new Set()
  const reserveAround = (room) => {
    for (const d of room.doors) {
      for (let oy = -2; oy <= 2; oy++)
        for (let ox = -2; ox <= 2; ox++)
          reserved.add((d.ty + oy) * W + d.tx + ox)
    }
  }
  const free = (x, y) => get(x, y) === T.PAVEMENT && !reserved.has(y * W + x)

  function prop(type, x, y, w, h, extra = {}) {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if (!free(xx, yy)) return null
    const p = { type, x, y, w, h, ...extra }
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) set(xx, yy, T.PROP)
    props.push(p)
    return p
  }

  // something you can search: the floor spot you stand on is the first free neighbour
  function searchable(p, label) {
    if (!p) return null
    const around = []
    for (let x = p.x; x < p.x + p.w; x++)
      around.push([x, p.y + p.h], [x, p.y - 1])
    for (let y = p.y; y < p.y + p.h; y++)
      around.push([p.x - 1, y], [p.x + p.w, y])
    const spot = around.find(
      ([x, y]) => get(x, y) === T.PAVEMENT || get(x, y) === T.DOORWAY,
    )
    if (!spot) return null
    const s = {
      id: searchables.length,
      prop: p,
      label,
      spot: { tx: spot[0], ty: spot[1] },
      contents: null,
    }
    searchables.push(s)
    return s
  }

  function locker(room) {
    for (let k = 0; k < 20; k++) {
      const side = rng.int(0, 3)
      const x =
        side === 2
          ? room.x
          : side === 3
            ? room.x + room.w - 1
            : rng.int(room.x + 1, room.x + room.w - 2)
      const y =
        side === 0
          ? room.y
          : side === 1
            ? room.y + room.h - 1
            : rng.int(room.y + 1, room.y + room.h - 2)
      if (!free(x, y)) continue
      set(x, y, T.DOORWAY)
      reserved.add(y * W + x)
      lockers.push({ tx: x, ty: y })
      return
    }
  }

  function roomLight(
    room,
    strength = 0.5,
    radius = 90,
    colour = 'hq-fluorescent',
  ) {
    lights.push({
      tx: room.x + Math.floor(room.w / 2),
      ty: room.y + Math.floor(room.h / 2),
      radius,
      strength,
      colour,
    })
  }

  const special = {}

  for (let by = 0; by < 3; by++) {
    for (let bx = 0; bx < 4; bx++) {
      const role = roleAt(bx, by)
      const [bx0, bx1] = BLOCK_COLS[bx]
      const [by0, by1] = BLOCK_ROWS[by]
      // interior (inside the block's own walls)
      const x0 = bx0 + 1
      const x1 = bx1 - 1
      const y0 = by0 + 1
      const y1 = by1 - 1
      const block = { bx, by }
      const outerLeft = bx === 0
      const midX = Math.floor((x0 + x1) / 2)

      if (role === 'stairs') {
        // the fire stair sits on the side nearest the outer wall
        const split = outerLeft ? x0 + 9 : x1 - 9
        const stair = outerLeft
          ? makeRoom(x0, y0, split - 1, y1, 'stairs', 'sealed', block)
          : makeRoom(split + 1, y0, x1, y1, 'stairs', 'sealed', block)
        const office = outerLeft
          ? makeRoom(split + 1, y0, x1, y1, 'office', 0, block)
          : makeRoom(x0, y0, split - 1, y1, 'office', 0, block)
        special.fireDoor = corridorDoor(stair, 'sealed')
        corridorDoor(office, 'open')
        reserveAround(stair)
        reserveAround(office)
        // the stairs themselves: the way up to the roof
        const sx = outerLeft ? stair.x + 1 : stair.x + stair.w - 4
        special.exit = { tx: sx, ty: stair.y + 1, w: 3, h: 4 }
        for (let y = stair.y + 1; y < stair.y + 5; y++)
          for (let x = sx; x < sx + 3; x++) set(x, y, T.EXIT)
        roomLight(stair, 0.35, 70, 'regime-red')
        furnishOffice(office)
        continue
      }

      if (role === 'director') {
        const ante = makeRoom(x0, y0, midX - 1, y1, 'ante', 2, block)
        const office = makeRoom(midX + 1, y0, x1, y1, 'director', 2, block)
        if (mirror) {
          // keep the office on the far side from the corridor junction
          ante.role = 'director'
          office.role = 'ante'
        }
        const anteRoom = rooms.find(
          (r) => r.block === block && r.role === 'ante',
        )
        const officeRoom = rooms.find(
          (r) => r.block === block && r.role === 'director',
        )
        special.redDoor = corridorDoor(anteRoom, 'red')
        innerDoor(midX, rng.int(y0 + 3, y1 - 3), anteRoom, officeRoom)
        reserveAround(anteRoom)
        reserveAround(officeRoom)
        // antechamber: the secretary's desk and a cabinet
        searchable(
          prop('desk', anteRoom.x + 3, anteRoom.y + 4, 3, 2),
          'the secretary’s desk',
        )
        searchable(
          prop('cabinet', anteRoom.x + anteRoom.w - 2, anteRoom.y, 1, 1),
          'a filing cabinet',
        )
        // the director's office: a big desk, the safe, the portrait
        const cx = officeRoom.x + Math.floor(officeRoom.w / 2) - 2
        searchable(
          prop('bigdesk', cx, officeRoom.y + 6, 5, 2),
          'the director’s desk',
        )
        const safeX = officeRoom.x + officeRoom.w - 2
        const safeProp =
          prop('safe', safeX, officeRoom.y, 1, 1) ??
          prop('safe', officeRoom.x, officeRoom.y, 1, 1)
        special.safe = {
          prop: safeProp,
          spot: { tx: safeProp.x, ty: safeProp.y + 1 },
        }
        special.portrait = { tx: cx + 2, ty: officeRoom.y - 1 }
        // the rug is decoration only: drawn underneath, walkable
        props.unshift({
          type: 'rug',
          x: cx - 2,
          y: officeRoom.y + 3,
          w: 9,
          h: 8,
          decor: true,
        })
        roomLight(officeRoom, 0.6, 100, 'resistance-amber')
        roomLight(anteRoom, 0.45, 90)
        continue
      }

      if (role === 'archives') {
        const room = makeRoom(x0, y0, x1, y1, 'archives', 1, block)
        special.blueDoorArchives = corridorDoor(room, 'blue')
        reserveAround(room)
        // rows of shelving with aisles at both ends
        for (let y = room.y + 2; y < room.y + room.h - 2; y += 3)
          prop('shelves', room.x + 3, y, room.w - 6, 1)
        for (let k = 0; k < 3; k++)
          searchable(
            prop('cabinet', room.x + 1 + k * 4, room.y, 1, 1) ??
              prop('cabinet', room.x + 2 + k * 4, room.y + room.h - 1, 1, 1),
            'an archive cabinet',
          )
        roomLight(room, 0.4, 100)
        continue
      }

      if (role === 'interrogation') {
        const hall = makeRoom(x0, y0, midX - 1, y1, 'cells', 1, block)
        const office = makeRoom(midX + 1, y0, x1, y1, 'wingoffice', 1, block)
        corridorDoor(hall, 'blue')
        corridorDoor(office, 'blue')
        reserveAround(hall)
        reserveAround(office)
        // three cells along the top of the hall, each walled with an open door
        const cellW = Math.floor((hall.w - 2) / 3)
        for (let c = 0; c < 3; c++) {
          const cx0 = hall.x + 1 + c * cellW
          const cy1 = hall.y + 5
          for (let x = cx0; x < cx0 + cellW; x++) set(x, cy1, T.CITY_WALL)
          if (c > 0) for (let y = hall.y; y < cy1; y++) set(cx0, y, T.CITY_WALL)
          const door = { tx: cx0 + Math.floor(cellW / 2), ty: cy1 }
          map.addDoor(door.tx, door.ty, 'open')
          hall.doors.push(door)
          reserveAround({ doors: [door] })
          const t = prop('celltable', cx0 + 2, hall.y + 1, 2, 1)
          searchable(t, 'the interrogation table')
          lights.push({
            tx: cx0 + 2,
            ty: hall.y + 2,
            radius: 50,
            strength: 0.6,
            colour: 'paper',
          })
        }
        searchable(
          prop('cabinet', office.x + office.w - 2, office.y, 1, 1) ??
            prop('cabinet', office.x, office.y, 1, 1),
          'the duty officer\u2019s cabinet',
        )
        searchable(
          prop('desk', office.x + 3, office.y + 5, 3, 2),
          'the duty officer’s desk',
        )
        special.wingOffice = office
        special.cells = hall
        roomLight(office, 0.45, 90)
        continue
      }

      if (role === 'security') {
        const sec = makeRoom(x0, y0, midX - 1, y1, 'security', 1, block)
        const brk = makeRoom(midX + 1, y0, x1, y1, 'break', 0, block)
        corridorDoor(sec, 'blue')
        corridorDoor(brk, 'open')
        reserveAround(sec)
        reserveAround(brk)
        const monitors = prop(
          'monitors',
          sec.x + 2,
          sec.y,
          Math.min(6, sec.w - 4),
          1,
        )
        const sw = prop(
          'switch',
          sec.x + sec.w - 2,
          sec.y + Math.floor(sec.h / 2),
          1,
          1,
        )
        special.switch = { prop: sw, spot: { tx: sw.x - 1, ty: sw.y } }
        special.monitors = monitors
        prop('table', brk.x + 3, brk.y + 5, 4, 2)
        locker(brk)
        locker(brk)
        roomLight(sec, 0.55, 90, 'searchlight')
        roomLight(brk, 0.35, 80)
        continue
      }

      // single-room blocks
      const room = makeRoom(x0, y0, x1, y1, role, 0, block)
      corridorDoor(room, 'open')
      reserveAround(room)
      if (role === 'office') {
        // half the open-plan offices are split into two
        rooms.pop()
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) roomOf[y * W + x] = -1
        const doorsHere = [...map.doors.values()].filter(
          (d) => d.room === room.id,
        )
        for (const d of doorsHere) {
          set(d.tx, d.ty, T.CITY_WALL)
          map.doors.delete(d.ty * W + d.tx)
        }
        const parts = rng.chance(0.5)
          ? [
              makeRoom(x0, y0, midX - 1, y1, 'office', 0, block),
              makeRoom(midX + 1, y0, x1, y1, 'office', 0, block),
            ]
          : [makeRoom(x0, y0, x1, y1, 'office', 0, block)]
        for (let y = y0; y <= y1; y++)
          if (parts.length === 2) set(midX, y, T.CITY_WALL)
        for (const r of parts) {
          corridorDoor(r, 'open')
          reserveAround(r)
          furnishOffice(r)
        }
      } else if (role === 'loading') {
        special.start = {
          tx: room.x + Math.floor(room.w / 2),
          ty: room.y + Math.floor(room.h / 2),
        }
        for (let k = 0; k < 6; k++)
          prop(
            'crate',
            rng.int(room.x + 1, room.x + room.w - 3),
            rng.int(room.y + 1, room.y + room.h - 3),
            2,
            2,
          )
        special.serviceDoor = outerLeft
          ? { tx: room.x - 2, ty: special.start.ty }
          : { tx: room.x + room.w + 1, ty: special.start.ty }
        roomLight(room, 0.3, 90, 'sodium')
      } else if (role === 'lobby') {
        prop(
          'reception',
          room.x + Math.floor(room.w / 2) - 3,
          room.y + room.h - 7,
          6,
          2,
        )
        prop('bench', room.x + 2, room.y + 3, 1, 4)
        prop('bench', room.x + room.w - 3, room.y + 3, 1, 4)
        special.lobby = room
        special.frontDoors = {
          tx: room.x + Math.floor(room.w / 2) - 1,
          ty: room.y + room.h + 1,
          w: 3,
        }
        roomLight(room, 0.6, 110)
      } else if (role === 'canteen') {
        for (let y = room.y + 3; y < room.y + room.h - 3; y += 4) {
          for (let x = room.x + 3; x < room.x + room.w - 5; x += 6)
            prop('table', x, y, 3, 2)
        }
        prop('counter', room.x + 2, room.y, room.w - 4, 1)
        locker(room)
        roomLight(room, 0.35, 100)
      }
    }
  }

  function furnishOffice(room) {
    for (let y = room.y + 2; y < room.y + room.h - 2; y += 4) {
      for (let x = room.x + 2; x < room.x + room.w - 3; x += 5) {
        if (!rng.chance(0.8)) continue
        // only some desks have anything in their drawers worth a look
        const d = prop('desk', x, y, 3, 2)
        if (d && rng.chance(0.4)) searchable(d, 'a desk')
      }
    }
    for (let k = 0; k < 2; k++) {
      const x = rng.int(room.x + 1, room.x + room.w - 2)
      searchable(prop('cabinet', x, room.y, 1, 1), 'a filing cabinet')
    }
    locker(room)
    roomLight(room, 0.3, 90)
  }

  // ---------- Corridor details: cupboards, fluorescent strips, cameras ----------
  for (let k = 0; k < 600 && lockers.length < 26; k++) {
    const x = rng.int(3, W - 4)
    const y = rng.int(3, H - 4)
    if (!isCorr(x, y)) continue
    const againstWall = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([ox, oy]) => get(x + ox, y + oy) === T.CITY_WALL)
    const nearDoor = [...map.doors.values()].some(
      (d) => Math.abs(d.tx - x) + Math.abs(d.ty - y) < 4,
    )
    if (
      !againstWall ||
      nearDoor ||
      lockers.some((l) => Math.abs(l.tx - x) + Math.abs(l.ty - y) < 8)
    )
      continue
    set(x, y, T.DOORWAY)
    lockers.push({ tx: x, ty: y })
  }

  for (const [y0] of CORR_ROWS)
    for (let x = 6; x < W - 4; x += 9)
      lights.push({
        tx: x,
        ty: y0 + 1,
        radius: 85,
        strength: 0.75,
        colour: 'hq-fluorescent',
      })
  for (const [x0] of CORR_COLS)
    for (let y = 6; y < H - 4; y += 9)
      lights.push({
        tx: x0 + 1,
        ty: y,
        radius: 85,
        strength: 0.75,
        colour: 'hq-fluorescent',
      })

  // wall cameras: in the corridors, looking along them, and one in the archives
  const camAt = (tx, ty, base, sweep = 0.75) =>
    cameras.push({
      tx,
      ty,
      base,
      sweep,
      speed: 0.45 + rng.next() * 0.25,
      phase: rng.next() * 6.28,
    })
  for (const [y0, y1] of CORR_ROWS) {
    const x = rng.int(12, 26)
    camAt(x, y0 - 1, Math.PI / 2 + (rng.chance(0.5) ? 0.6 : -0.6))
    const x2 = rng.int(94, 110)
    camAt(x2, y1 + 1, -Math.PI / 2 + (rng.chance(0.5) ? 0.6 : -0.6))
  }
  {
    const [x0] = CORR_COLS[1]
    camAt(x0 - 1, rng.int(30, 44), 0)
  }
  const archives = rooms.find((r) => r.role === 'archives')
  if (archives)
    camAt(archives.x + archives.w, archives.y + 1, Math.PI * 0.75, 0.6)

  // ---------- What is in the drawers ----------
  const inRoles = (s, roles) =>
    roles.includes(rooms[roomOf[s.spot.ty * W + s.spot.tx]]?.role)
  const publicOffice = searchables.filter((s) => inRoles(s, ['office']))
  rng.shuffle(publicOffice)
  const blue = publicOffice[0]
  const contingency =
    blue &&
    publicOffice.find(
      (s) =>
        roomOf[s.spot.ty * W + s.spot.tx] !==
        roomOf[blue.spot.ty * W + blue.spot.tx],
    )
  if (blue) blue.contents = 'blue'
  if (contingency) contingency.contents = 'contingency'
  // somebody left their desk lamp on: a quiet hint where to look
  for (const s of [blue, contingency]) {
    if (s)
      lights.push({
        tx: s.prop.x + Math.floor(s.prop.w / 2),
        ty: s.prop.y,
        radius: 48,
        strength: 0.75,
        colour: 'resistance-amber',
        lamp: true,
      })
  }
  const archiveSearch = rng.shuffle(
    searchables.filter((s) => inRoles(s, ['archives'])),
  )
  if (archiveSearch[0]) archiveSearch[0].contents = 'commanders'
  const cellTables = rng.shuffle(
    searchables.filter((s) => s.prop.type === 'celltable'),
  )
  if (cellTables[0]) cellTables[0].contents = 'transcripts'
  const wingCabinet = searchables.find(
    (s) => inRoles(s, ['wingoffice']) && s.prop.type === 'cabinet',
  )
  if (wingCabinet) wingCabinet.contents = 'red'
  for (const s of searchables) {
    if (s.contents) continue
    if (s.prop.type === 'bigdesk')
      s.contents =
        'Collins’s desk diary: “Tea, 4 o’clock. P. at the lodge, Thurs. DC on schedule.”'
    else if (s.label === 'the secretary’s desk')
      s.contents =
        'The appointments book. Thursday: “Mr P. — no record to be kept.”'
    else s.contents = rng.pick(FLAVOUR)
  }

  // ---------- Guards ----------
  const J = (x, y) => ({ tx: x, ty: y })
  const cx = CORR_COLS.map(([a]) => a + 1)
  const cy = CORR_ROWS.map(([a]) => a + 1)
  const guards = [
    {
      route: [
        J(cx[0], cy[0]),
        J(cx[1], cy[0]),
        J(cx[1], cy[1]),
        J(cx[0], cy[1]),
      ],
    },
    {
      route: [
        J(cx[1], cy[0]),
        J(cx[2], cy[0]),
        J(cx[2], cy[1]),
        J(cx[1], cy[1]),
      ],
    },
    { route: [J(W - 6, cy[0] + 1), J(6, cy[0] + 1)] },
    { route: [J(cx[2] + 1, 6), J(cx[2] + 1, H - 6)] },
  ]
  const red = special.redDoor
  if (red) {
    const outY = red.ty > 10 ? red.ty + 2 : red.ty - 2
    guards.push({ route: [J(red.tx + 3, outY + (red.ty > 10 ? 0 : 0))] })
  }
  if (special.lobby) {
    const l = special.lobby
    guards.push({ route: [J(l.x + Math.floor(l.w / 2), l.y + l.h - 3)] })
  }
  if (special.cells) {
    const c = special.cells
    guards.push({
      route: [J(c.x + 2, c.y + c.h - 3), J(c.x + c.w - 3, c.y + c.h - 3)],
    })
  }
  if (extraGuard)
    guards.push({
      route: [
        J(cx[0] - 2, cy[1] + 1),
        J(cx[0] - 2, cy[0] + 1),
        J(cx[2] + 2, cy[0] + 1),
      ],
    })
  // make sure every guard post is on open floor
  for (const g of guards)
    g.route = g.route.map((p) => map.nearestOpen(p.tx, p.ty))

  // ---------- Checkpoints: the loading bay, the middle of the building, near the director ----------
  // Checkpoints after the first sit on a corridor cupboard, so a restart begins hidden.
  // Prefer one near the wanted spot, but well clear of any guard post.
  const posts = guards.flatMap((g) => g.route)
  const inCupboard = (want) => {
    const best = lockers
      .filter((l) => roomOf[l.ty * W + l.tx] === -1)
      .filter((l) =>
        posts.every((p) => Math.abs(p.tx - l.tx) + Math.abs(p.ty - l.ty) >= 7),
      )
      .map((l) => ({
        l,
        d: Math.abs(l.tx - want.tx) + Math.abs(l.ty - want.ty),
      }))
      .sort((a, b) => a.d - b.d)[0]
    if (best && best.d < 30) return { tx: best.l.tx, ty: best.l.ty }
    // none suitable: fit a new cupboard against a corridor wall near the wanted spot
    for (let r = 0; r < 20; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          const x = want.tx + ox
          const y = want.ty + oy
          if (!isCorr(x, y)) continue
          const wall = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([a, b]) => get(x + a, y + b) === T.CITY_WALL)
          const clear =
            posts.every((p) => Math.abs(p.tx - x) + Math.abs(p.ty - y) >= 7) &&
            [...map.doors.values()].every(
              (d) => Math.abs(d.tx - x) + Math.abs(d.ty - y) >= 3,
            )
          if (wall && clear) {
            set(x, y, T.DOORWAY)
            lockers.push({ tx: x, ty: y })
            return { tx: x, ty: y }
          }
        }
      }
    }
    return map.nearestOpen(want.tx, want.ty)
  }
  const checkpoints = [special.start, inCupboard({ tx: cx[1], ty: cy[1] + 1 })]
  if (red)
    checkpoints.push(
      inCupboard({ tx: red.tx + (red.tx > W / 2 ? -10 : 10), ty: cy[0] + 1 }),
    )

  // ---------- Fallen plaster: something to throw ----------
  const rubble = []
  for (let k = 0; k < 2000 && rubble.length < 14; k++) {
    const x = rng.int(3, W - 4)
    const y = rng.int(3, H - 4)
    const t = get(x, y)
    if (t !== T.ROAD && t !== T.PAVEMENT) continue
    const nearDoor = [...map.doors.values()].some(
      (d) => Math.abs(d.tx - x) + Math.abs(d.ty - y) < 3,
    )
    if (
      nearDoor ||
      rubble.some((r) => Math.abs(r.tx - x) + Math.abs(r.ty - y) < 10)
    )
      continue
    rubble.push({ tx: x, ty: y, stones: 3 })
  }
  // and one beside each checkpoint after the first
  for (const c of checkpoints.slice(1)) {
    const spot = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([ox, oy]) => ({ tx: c.tx + ox, ty: c.ty + oy }))
      .find((p) => get(p.tx, p.ty) === T.ROAD)
    if (spot) rubble.push({ ...spot, stones: 3 })
  }

  const level = {
    seed,
    map,
    roomOf,
    rooms,
    props,
    searchables,
    lockers,
    rubble,
    lights,
    cameras,
    guards,
    checkpoints,
    mirror,
    start: special.start,
    exit: special.exit,
    safe: special.safe,
    switch: special.switch,
    portrait: special.portrait,
    frontDoors: special.frontDoors,
    serviceDoor: special.serviceDoor,
    monitors: special.monitors,
    valid: false,
  }

  // ---------- Validate: every key can be reached in order ----------
  const can = (allowed, target) =>
    reachable(map, special.start, target, allowed)
  const spotOf = (contents) =>
    searchables.find((s) => s.contents === contents)?.spot
  const blueSpot = spotOf('blue')
  const redSpot = spotOf('red')
  level.valid =
    !!special.start &&
    !!special.exit &&
    !!special.safe &&
    !!special.switch &&
    !!blueSpot &&
    !!redSpot &&
    !!spotOf('contingency') &&
    !!spotOf('commanders') &&
    !!spotOf('transcripts') &&
    can(['open'], blueSpot) &&
    can(['open'], spotOf('contingency')) &&
    can(['open', 'blue'], redSpot) &&
    can(['open', 'blue'], spotOf('commanders')) &&
    can(['open', 'blue'], spotOf('transcripts')) &&
    can(['open', 'blue'], special.switch.spot) &&
    can(['open', 'blue', 'red'], special.safe.spot) &&
    can(['open', 'blue', 'red', 'sealed'], {
      tx: special.exit.tx + 1,
      ty: special.exit.ty + 1,
    }) &&
    searchables.every((s) => can(['open', 'blue', 'red'], s.spot)) &&
    checkpoints.every((c) => can(['open'], c))

  return level
}

// Breadth-first search where doors are passable only if their clearance is allowed.
function reachable(map, from, to, allowed) {
  if (!from || !to) return false
  const w = map.w
  const seen = new Uint8Array(w * map.h)
  const q = [from.ty * w + from.tx]
  seen[q[0]] = 1
  const goal = to.ty * w + to.tx
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi]
    if (cur === goal) return true
    const x = cur % w
    const y = (cur - x) / w
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + ox
      const ny = y + oy
      const ni = ny * w + nx
      if (seen[ni] || !map.inBounds(nx, ny)) continue
      const t = map.get(nx, ny)
      if (t === T.DOOR) {
        if (!allowed.includes(map.doorAt(nx, ny).clearance)) continue
      } else if (SOLID.has(t)) continue
      seen[ni] = 1
      q.push(ni)
    }
  }
  return false
}
