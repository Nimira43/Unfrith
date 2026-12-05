// Level 5 — The Voyage. Down to the docks, steal a skiff, and get out past the mole
// to the radio ship. Then the broadcast: everything you carry goes out on the air,
// and the Fracture decides what the country does with it.

import { TILE } from '../core/display.js'
import { input } from '../core/input.js'
import { palette, fonts } from '../core/palette.js'
import { createCamera } from '../core/camera.js'
import { sfx, sea } from '../core/audio.js'
import { noise } from '../systems/noise.js'
import { gameState } from '../systems/gameState.js'
import { clearSave } from '../systems/save.js'
import {
  brokenCount,
  BONDS,
  BOND_BROKEN_AT,
  bondName,
} from '../systems/fracture.js'
import { MEMBERS } from '../data/resistance.js'
import { EVIDENCE } from '../data/evidence.js'
import { generateValidSea, MOLE_X } from '../world/seaGen.js'
import { createSeaRenderer } from '../world/seaRenderer.js'
import { createLighting } from '../world/lighting.js'
import { withAlpha } from '../world/mapRenderer.js'
import { tileCentre, toTile } from '../world/tilemap.js'
import { conePoints, angleDiff } from '../ai/vision.js'
import { createPlayer, MAX_STONES } from '../entities/player.js'
import { createGuard, CATCH_DISTANCE, CAP_OFFICER } from '../entities/guard.js'
import { createStone, throwTarget } from '../entities/stone.js'
import { createBoat } from '../entities/boat.js'
import { createLaunch, LAUNCH_CATCH } from '../entities/launch.js'
import { modal } from '../ui/modal.js'
import { fractureSVG, fractureSummary } from '../ui/fractureView.js'

const VIEW_W = 1280
const VIEW_H = 640
const REACH = 22
const TORCH_RANGE = 140
const TOWER_RANGE = 300
const TOWER_HALF = 0.1
const TOWER_SPOT = 0.25 // seconds in the beam before the tower has you: a full sweep across you is enough
const TOWER_LOCK = 5
const GRACE = 3

const CAPTURE_FOOT = [
  'A torch in your face. A hand on your collar. The sea, so close.',
  'Boots on the cobbles behind you. Then in front of you.',
]
const CAPTURE_SEA = [
  'A hook catches the gunwale. Strong arms haul you over the side.',
  'The launch comes alongside. There is nowhere left to row.',
  'The searchlight never lets go. They are waiting when you reach it.',
]

export function createLevel5({
  taskbar,
  onExit,
  seed = (Math.random() * 2 ** 31) >>> 0,
}) {
  const level = generateValidSea(seed)
  const { map } = level
  const renderer = createSeaRenderer(level)
  const lighting = createLighting(VIEW_W, VIEW_H)
  const cam = createCamera(VIEW_W, VIEW_H)

  // fog is drawn from a small canvas, one cell per tile, stretched smooth
  const fogCanvas = document.createElement('canvas')
  fogCanvas.width = VIEW_W / TILE + 2
  fogCanvas.height = VIEW_H / TILE + 2
  const fogCtx = fogCanvas.getContext('2d')
  const fogImg = fogCtx.createImageData(fogCanvas.width, fogCanvas.height)
  const fogRGB = hexRGB(palette.get('sea-fog'))

  const start = {
    x: tileCentre(level.start.tx),
    y: tileCentre(level.start.ty),
  }
  const player = createPlayer(start.x, start.y)
  player.stones = Math.max(player.stones, 3)
  const moor = { x: level.boat.x, y: level.boat.y, heading: 0 }
  const boat = createBoat(level, moor.x, moor.y, 0)
  let aboard = false
  let stones = []
  const rubble = level.rubble.map((r) => ({
    x: tileCentre(r.tx),
    y: tileCentre(r.ty),
    stones: r.stones,
  }))

  const guards = level.guards.map((route) => {
    const g = createGuard(
      { route: route.map((p) => map.nearestOpen(p.tx, p.ty)) },
      CAP_OFFICER,
    )
    if (Math.hypot(g.x - start.x, g.y - start.y) < TILE * 12) g.wait = 6
    return g
  })
  const launches = level.launches.map((d) => createLaunch(d, level))
  const towers = level.towers.map((t) => ({
    ...t,
    angle: t.phase,
    heat: 0,
    locked: 0,
  }))

  // who reads the broadcast: a friend who is still with you
  const gone = new Set([gameState.informant, gameState.accused])
  if (gameState.newcomerAdmitted === false) gone.add(gameState.newcomer)
  const operatorId =
    [
      'theo',
      'nathan',
      'ruth',
      'paula',
      'irfan',
      'divine',
      'angelica',
      'doc',
    ].find((id) => !gone.has(id)) ?? 'theo'
  const operator = MEMBERS[operatorId]

  // ---------- State ----------
  let checkpoint = { aboard: false, x: start.x, y: start.y, heading: 0 }
  let boarded = false
  let pastMole = false
  let mode = 'intro'
  let modeTime = 0
  let time = 0
  let grace = 0
  let banner = null
  let prompt = null
  let captureLine = ''
  let foghornTimer = 8
  let broadcast = null
  let ending = null

  const say = (text, seconds = 4, warning = false) => {
    banner = { text: text.toUpperCase(), t: seconds, warning }
  }
  const target = () => (aboard ? boat : player)

  if (import.meta.env.DEV) {
    window.__l5 = {
      level,
      map,
      player,
      boat,
      guards,
      launches,
      towers,
      mode: () => mode,
      aboard: () => aboard,
      board: () => boardBoat(),
      sail(x, y, h = 0) {
        boardBoat()
        boat.place(x, y, h)
      },
      reachShip: () => startBroadcast(),
      broadcast: () => broadcast,
      ending: () => ending,
    }
  }

  // ---------- Taskbar ----------
  const showEvidence = () => {
    const items = [...gameState.evidence]
      .sort((a, b) => EVIDENCE[a].number - EVIDENCE[b].number)
      .map((id) => {
        const e = EVIDENCE[id]
        const sent = gameState.leaked[id]
        const stamp = sent
          ? ` <span class="stamp">— sent to ${sent === 'Committee' ? 'the Committee' : `the ${sent}`}</span>`
          : ''
        return `<li><span class="doc-name">${e.number}. ${e.name}${stamp}</span><span class="doc-text">${e.text}</span></li>`
      })
      .join('')
    modal.open(
      'Evidence',
      items
        ? `<p>All of it goes out on the air tonight.</p><ul>${items}</ul>`
        : '<p class="missing">You carry no documents.</p>',
    )
  }
  const showFracture = () =>
    modal.open('The Fracture', `${fractureSVG()}<p>${fractureSummary()}</p>`)
  const showObjectives = () => {
    modal.open(
      'Objectives',
      `<p class="stamp">LEVEL 5 · THE VOYAGE</p>
      <ul>
        <li>Cross the docks to the <b>skiff</b> tied up at a jetty${boarded ? ' (done)' : ''}.</li>
        <li>Get out of the harbour: through the wide <b>main mouth</b>, watched by two searchlights, or the narrow <b>north gap</b>, where the current pours in over the rocks.</li>
        <li>Find the <b>radio ship</b> out in the fog, and climb its ladder.</li>
        <li>The motor is fast but every launch hears it. The oars are slow and silent. Drift still in thick fog and you cannot be seen.</li>
      </ul>`,
    )
  }
  const showPause = () => {
    modal.open(
      'Paused',
      `<ul>
        <li>On foot: <kbd>W A S D</kbd> move · <kbd>Shift</kbd> sneak · <kbd>E</kbd> use · <kbd>Click</kbd> throw a stone</li>
        <li>In the boat: <kbd>W</kbd> motor · <kbd>Shift</kbd> + <kbd>W</kbd> oars · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>S</kbd> back water</li>
        <li>Stones thrown from the boat land with a splash the launches will hear</li>
        <li>The streaks on the water show which way the current runs</li>
      </ul>`,
      { closeLabel: 'Resume' },
    )
  }

  // ---------- Helpers ----------
  function boardBoat() {
    aboard = true
    boat.place(moor.x, moor.y, 0)
    if (!boarded) {
      boarded = true
      checkpoint = { aboard: true, x: moor.x, y: moor.y, heading: 0 }
      sfx.checkpoint()
      say('You slip the rope. If caught, you start here, in the boat.', 4, true)
    }
  }

  function restart() {
    stones = []
    guards.forEach((g) => g.reset())
    launches.forEach((L) => L.reset())
    towers.forEach((t) => {
      t.heat = 0
      t.locked = 0
    })
    if (checkpoint.aboard) {
      aboard = true
      boat.place(checkpoint.x, checkpoint.y, checkpoint.heading)
    } else {
      aboard = false
      player.x = checkpoint.x
      player.y = checkpoint.y
      player.still = 1
      boat.place(moor.x, moor.y, 0)
    }
    player.stones = Math.max(player.stones, 3)
    const t = target()
    for (const g of guards)
      if (Math.hypot(g.x - t.x, g.y - t.y) < TILE * 12) g.wait = 5
    grace = GRACE
    cam.follow(t, map.pxW, map.pxH, 0, true)
    mode = 'play'
    say('Salt water and silence. Try again.')
  }

  function capture(lines) {
    mode = 'capture'
    modeTime = 0
    captureLine = lines[Math.floor(Math.random() * lines.length)]
    sea.engine(0)
    sfx.capture()
    cam.shake = 6
  }

  function raiseAlarm(x, y, radius = Infinity) {
    for (const L of launches)
      if (Math.hypot(L.x - x, L.y - y) < radius) L.investigate(x, y, true)
  }

  // ---------- The broadcast ----------
  function startBroadcast() {
    mode = 'broadcast'
    modeTime = 0
    sea.engine(0)
    sea.stop()
    sea.static(true)
    sfx.checkpoint()
    const broken = brokenCount()
    const docs = [...gameState.evidence].sort(
      (a, b) => EVIDENCE[a].number - EVIDENCE[b].number,
    )
    const lines = [
      { text: 'This is Radio Unfriþ.', voice: true },
      {
        text: 'We are broadcasting from a place the Father cannot reach.',
        voice: true,
      },
      {
        text: 'Tonight, we read you the papers they did not want you to see.',
        voice: true,
      },
    ]
    const jammed = broken <= 1
    docs.forEach((id, k) => {
      const e = EVIDENCE[id]
      const forged = gameState.forgeries.includes(id)
      lines.push({
        text: `${e.number}. ${e.name}.${forged ? '  — Denounced within the hour as a forgery. It was.' : ''}`,
        doc: true,
        garbled: jammed && k >= 3,
      })
    })
    if (jammed) {
      lines.push({ text: '— — —', garbled: true, jam: true })
      lines.push({ text: 'THE SUPREME FATHER WILL NOW SPEAK.', regime: true })
    } else {
      lines.push({
        text: 'Listen. They are already turning on each other.',
        voice: true,
      })
      for (const b of BONDS) {
        const isBroken = gameState.fracture[b] <= BOND_BROKEN_AT
        const name = bondName(b)
        lines.push({
          text: isBroken
            ? `Between ${name}: no trust left.`
            : `Between ${name}: it holds. For now.`,
          voice: true,
          dim: !isBroken,
        })
      }
      lines.push({
        text: 'Get up. Go outside. They cannot arrest all of us.',
        voice: true,
      })
    }
    broadcast = { lines, shown: 0, chars: 0, jammed, broken, done: false }
  }

  function startEnding() {
    sea.static(false)
    clearSave() // the game is over: the next visit starts clean
    const broken = brokenCount()
    mode = 'ending'
    modeTime = 0
    if (broken === 3) {
      sfx.hope()
      ending = {
        title: 'The Uprising',
        colour: 'resistance-amber',
        lines: [
          'By dawn the Committee has ordered the CAP to arrest the HIA. The CAP have already arrested half the Committee.',
          'The HIA burn their files and run. There is nobody left to give the order to fire.',
          'People come out of the flats and the factories, and fill the streets, and nobody stops them.',
          'Somewhere in the crowd, a figure in a dark coat watches the Father’s posters come down. Nobody knows your name. That was always the point.',
        ],
      }
    } else if (broken === 2) {
      sfx.dusk()
      ending = {
        title: 'The Long Night',
        colour: 'paper',
        lines: [
          'The broadcast is heard in a thousand kitchens. Two of the powers turn on each other, and for a week the city burns.',
          'But one bond holds, and it is enough. The curfew returns. The bells ring again.',
          'The regime survives, wounded and afraid. Everyone knows now that it can be done.',
          'You keep the ship’s frequency written inside your coat. Next time.',
        ],
      }
    } else {
      sfx.anthem()
      ending = {
        title: 'Dead Air',
        colour: 'regime-red',
        lines: [
          'The jammers find the frequency within minutes. Most of the country hears only static.',
          'The three powers, still bound together, close ranks. By first light the ship is empty, and the sea keeps its secrets.',
          'In the morning the loudspeakers play the Supreme Father’s voice, as they always have.',
          'But somewhere, someone heard enough. Someone always does.',
        ],
      }
    }
  }

  // ---------- Scene ----------
  return {
    enter() {
      taskbar.mode('game')
      taskbar.showBell(false)
      taskbar.enable('fracture', gameState.boardUnlocked)
      taskbar.on('evidence', showEvidence)
      taskbar.on('fracture', showFracture)
      taskbar.on('objectives', showObjectives)
      taskbar.on('pause', showPause)
      cam.follow(player, map.pxW, map.pxH, 0, true)
      sea.start()
    },

    exit() {
      taskbar.showBell(true)
      sea.stop()
      sea.static(false)
    },

    update(dt) {
      time += dt
      modeTime += dt
      taskbar.update(dt)
      if (modal.isOpen) {
        sea.engine(0)
        return
      }
      if (banner && (banner.t -= dt) <= 0) banner = null

      if (mode === 'intro') {
        cam.follow(player, map.pxW, map.pxH, dt)
        if (input.wasPressed('enter')) {
          mode = 'play'
          say('The docks. Find the boat.', 4)
        }
        return
      }
      if (mode === 'capture') {
        if (modeTime > 1.2 && input.wasPressed('enter')) restart()
        return
      }
      if (mode === 'broadcast') {
        updateBroadcast(dt)
        return
      }
      if (mode === 'ending') {
        if (modeTime > 3 && input.wasPressed('enter')) {
          mode = 'final'
          modeTime = 0
        }
        return
      }
      if (mode === 'final') {
        if (modeTime > 1 && input.wasPressed('enter')) onExit()
        return
      }

      if (input.wasPressed('escape', 'p')) {
        showPause()
        return
      }

      grace = Math.max(0, grace - dt)
      if (aboard) {
        boat.update(dt, time)
        sea.engine(boat.motor ? 2 : 1)
      } else {
        player.update(dt, map)
        sea.engine(0)
      }
      const t = target()

      foghornTimer -= dt
      if (foghornTimer <= 0) {
        foghornTimer = 22 + Math.random() * 18
        sfx.foghorn()
      }

      // stones: on land a clatter, at sea a splash; both carry
      const m = input.mouse
      if (m.clicked && player.stones > 0) {
        const aim = cam.toWorld(m.x, m.y)
        const land = throwTarget(map, t.x, t.y, aim.x, aim.y)
        stones.push(createStone(t.x, t.y, land.x, land.y))
        player.stones--
        sfx.throw()
      }
      stones.forEach((s) => s.update(dt))
      stones = stones.filter((s) => !s.done)

      // during the grace after a restart, nobody can see you
      const seen = grace > 0 ? { x: t.x, y: t.y, hidden: true } : t

      // ---------- The CAP on the quays ----------
      const world = {
        map,
        player: seen,
        noises: noise.list(),
        onSuspicious(g) {
          if (!g._wasSuspicious) sfx.suspicious()
          g._wasSuspicious = true
        },
        onAlert(alerted) {
          sfx.alert()
          say(
            aboard ? 'A whistle on the quay!' : 'Torches! They have seen you!',
            3,
            true,
          )
          for (const g of guards) {
            if (
              g !== alerted &&
              g.state !== 'alert' &&
              alerted.lastSeen &&
              Math.hypot(g.x - alerted.x, g.y - alerted.y) < TILE * 14
            ) {
              g.investigate(map, alerted.lastSeen.x, alerted.lastSeen.y)
              g.suspicion = Math.max(g.suspicion, 0.5)
            }
          }
          if (aboard) raiseAlarm(t.x, t.y, TILE * 45)
        },
      }
      for (const g of guards) {
        g.update(dt, world)
        if (g.state === 'patrol' || g.state === 'return')
          g._wasSuspicious = false
      }
      if (!aboard) {
        for (const g of guards) {
          if (
            g.state === 'alert' &&
            Math.hypot(g.x - player.x, g.y - player.y) < CATCH_DISTANCE
          )
            return capture(CAPTURE_FOOT)
        }
      }

      // ---------- Launches ----------
      for (const L of launches) {
        L.update(dt, {
          target: seen,
          time,
          noises: noise.list(),
          onSpot() {
            sfx.alert()
            say('A launch has seen you! Get out of its light!', 3, true)
            raiseAlarm(t.x, t.y, TILE * 30)
          },
        })
        if (
          aboard &&
          L.state === 'chase' &&
          Math.hypot(L.x - boat.x, L.y - boat.y) < LAUNCH_CATCH
        )
          return capture(CAPTURE_SEA)
      }

      // ---------- Searchlights on the mole ----------
      for (const tw of towers) {
        const dx = t.x - tw.x
        const dy = t.y - tw.y
        const dist = Math.hypot(dx, dy)
        const fog = level.fogAt(t.x, t.y, time)
        const range = TOWER_RANGE * (1 - 0.65 * fog)
        const ex = tw.x + Math.cos(tw.angle) * 14
        const ey = tw.y + Math.sin(tw.angle) * 14
        const lit =
          !seen.hidden &&
          dist < range &&
          Math.abs(angleDiff(tw.angle, Math.atan2(dy, dx))) <
            TOWER_HALF * (tw.locked > 0 ? 2.5 : 1) &&
          map.lineOfSight(ex, ey, t.x, t.y)
        if (tw.locked > 0) {
          tw.locked -= dt
          if (lit) {
            tw.locked = Math.max(tw.locked, 1.5)
            raiseAlarm(t.x, t.y, TILE * 40)
          }
          const want = Math.atan2(dy, dx)
          if (dist < range * 1.2)
            tw.angle += Math.max(
              -1.2 * dt,
              Math.min(1.2 * dt, angleDiff(tw.angle, want)),
            )
        } else {
          tw.angle += tw.speed * dt
          tw.heat = lit ? tw.heat + dt : Math.max(0, tw.heat - dt * 0.5)
          if (tw.heat >= TOWER_SPOT) {
            tw.heat = 0
            tw.locked = TOWER_LOCK
            sfx.siren()
            say('The searchlight has you! Every launch is coming!', 3, true)
            raiseAlarm(t.x, t.y, TILE * 60)
          }
        }
      }
      noise.clear()

      // ---------- What is near you ----------
      prompt = null
      const near = (p, r = REACH) => Math.hypot(p.x - t.x, p.y - t.y) < r
      if (!aboard) {
        for (const r of rubble) {
          if (r.stones <= 0 || !near(r, 18)) continue
          const full = player.stones >= MAX_STONES
          prompt = {
            x: r.x,
            y: r.y,
            text: full ? 'Pockets full' : 'E — take stones',
          }
          if (!full && input.wasPressed('e')) {
            const take = Math.min(r.stones, MAX_STONES - player.stones)
            r.stones -= take
            player.stones += take
            sfx.pickup()
          }
        }
        for (const f of level.moorings) {
          if (f.mine) continue
          const fx = tileCentre(f.tx + 1)
          const fy = tileCentre(f.ty)
          if (near({ x: fx, y: fy }, 26))
            prompt = { x: fx, y: fy, text: 'Chained and padlocked' }
        }
        if (near(moor, 34)) {
          prompt = { x: moor.x, y: moor.y, text: 'E — take the boat' }
          if (input.wasPressed('e')) boardBoat()
        }
        if (!prompt && map.isHiding(toTile(player.x), toTile(player.y)))
          prompt = {
            x: player.x,
            y: player.y,
            text: player.hidden ? 'Hidden' : 'Keep still to hide',
          }
      } else {
        // back ashore, if you must
        if (near(moor, 18) && !boat.motor) {
          prompt = {
            x: moor.x,
            y: moor.y,
            text: 'E — step back onto the jetty',
          }
          if (input.wasPressed('e')) {
            aboard = false
            player.x = moor.x
            player.y = tileCentre(level.boat.jettyY)
            sea.engine(0)
          }
        }
        const s = level.ship
        const sx = Math.max(s.tx * TILE, Math.min(boat.x, (s.tx + s.w) * TILE))
        const sy = Math.max(s.ty * TILE, Math.min(boat.y, (s.ty + s.h) * TILE))
        if (Math.hypot(boat.x - sx, boat.y - sy) < 30) {
          prompt = { x: s.ladder.x, y: s.ladder.y, text: 'E — climb aboard' }
          if (input.wasPressed('e')) return startBroadcast()
        }
        if (!prompt && boat.hidden)
          prompt = { x: boat.x, y: boat.y, text: 'Hidden in the fog' }
        if (!pastMole && boat.x > (MOLE_X + 3) * TILE) {
          pastMole = true
          checkpoint = {
            aboard: true,
            x: boat.x,
            y: boat.y,
            heading: boat.heading,
          }
          sfx.checkpoint()
          say('Past the mole. Open sea. If caught, you start here.', 4, true)
        }
      }

      cam.follow(t, map.pxW, map.pxH, dt)

      const anyAlert =
        guards.some((g) => g.state === 'alert') ||
        launches.some((L) => L.state === 'chase') ||
        towers.some((tw) => tw.locked > 0)
      const anySus =
        guards.some((g) => g.state === 'suspicious' || g.state === 'search') ||
        launches.some((L) => L.state === 'search' || L.suspicion > 0.3) ||
        towers.some((tw) => tw.heat > 0.1)
      taskbar.alert(
        anyAlert
          ? 'alerted'
          : anySus
            ? 'suspicious'
            : t.hidden
              ? 'hidden'
              : 'unseen',
      )
      taskbar.evidence(gameState.evidence.length, 13)
      taskbar.stones(player.stones, MAX_STONES)
    },

    render(ctx) {
      if (mode === 'broadcast') return drawBroadcast(ctx)
      if (mode === 'ending') return drawEnding(ctx)
      if (mode === 'final') return drawFinal(ctx)

      const off = cam.offset()
      const view = { x: off.x, y: off.y, viewW: VIEW_W, viewH: VIEW_H }
      const t = target()

      renderer.drawBase(ctx, view)
      renderer.drawWater(ctx, view, time, mode === 'play' ? 1 / 60 : 0)
      for (const r of rubble)
        if (r.stones > 0) drawRubble(ctx, r.x - view.x, r.y - view.y, r.stones)
      // your skiff waiting at the jetty
      if (!aboard) boat.draw(ctx, view, time)
      stones.forEach((s) => s.draw(ctx, view))
      for (const g of guards) g.drawCone(ctx, view, map)
      for (const g of guards) g.draw(ctx, view, time)
      for (const L of launches) L.draw(ctx, view, time)
      if (aboard) boat.draw(ctx, view, time)
      else player.draw(ctx, view, time)
      renderer.drawOver(ctx, view, towers)

      // ---------- Light ----------
      const lights = [
        { x: t.x, y: t.y, radius: aboard ? 96 : 112, strength: 0.85 },
      ]
      for (const g of guards) {
        lights.push({
          x: g.x,
          y: g.y,
          radius: TORCH_RANGE,
          strength: 1,
          colour: 'searchlight',
          cone: conePoints(map, g, TORCH_RANGE, 12),
        })
      }
      for (const L of launches) lights.push(...L.lights())
      for (const tw of towers) {
        const ex = tw.x + Math.cos(tw.angle) * 14
        const ey = tw.y + Math.sin(tw.angle) * 14
        lights.push({
          x: ex,
          y: ey,
          radius: TOWER_RANGE,
          strength: 1,
          colour: tw.locked > 0 ? 'regime-red' : 'searchlight',
          cone: conePoints(
            map,
            { x: ex, y: ey, angle: tw.angle },
            TOWER_RANGE * (1 - 0.5 * level.fogAt(ex, ey, time)),
            8,
            TOWER_HALF * (tw.locked > 0 ? 2.5 : 1.4),
          ),
        })
        lights.push({ x: tw.x, y: tw.y, radius: 40, strength: 0.6 })
      }
      for (const l of level.lamps)
        lights.push({
          x: tileCentre(l.tx),
          y: tileCentre(l.ty),
          radius: 120,
          strength: 0.8,
          colour: 'sodium',
        })
      for (const b of level.buoys)
        lights.push({
          x: b.x,
          y: b.y,
          radius: 26,
          strength: 0.5,
          colour: b.colour,
        })
      for (const f of level.freighters)
        lights.push({
          x: tileCentre(f.tx + f.w - 3),
          y: tileCentre(f.ty + 1),
          radius: 60,
          strength: 0.5,
          colour: 'sodium',
        })
      // the radio ship: one hooded amber lamp, for those who know to look
      const blink = 0.6 + 0.4 * Math.max(0, Math.sin(time * 1.4))
      lights.push({
        x: level.ship.cx,
        y: level.ship.cy,
        radius: 130,
        strength: 0.75 * blink,
        colour: 'resistance-amber',
      })
      lighting.render(ctx, view, lights, 0.84)

      drawFog(ctx, view)
      drawBeams(ctx, view)

      // the ship's lamp shows through the fog
      {
        const x = level.ship.cx - view.x
        const y = level.ship.cy - view.y
        if (x > -20 && y > -20 && x < VIEW_W + 20 && y < VIEW_H + 20) {
          ctx.fillStyle = withAlpha(
            palette.get('resistance-amber'),
            0.5 + 0.5 * blink,
          )
          ctx.beginPath()
          ctx.arc(x - 30, y, 3, 0, 7)
          ctx.fill()
        }
      }
      // on the edge of the screen, a faint mark points the way once you are at sea
      if (aboard && mode === 'play') drawShipHint(ctx, view)

      if (
        mode === 'play' &&
        input.mouse.inside &&
        player.stones > 0 &&
        !modal.isOpen
      ) {
        const aim = cam.toWorld(input.mouse.x, input.mouse.y)
        const land = throwTarget(map, t.x, t.y, aim.x, aim.y)
        ctx.save()
        ctx.strokeStyle = withAlpha(palette.get('concrete-300'), 0.45)
        ctx.setLineDash([2, 4])
        ctx.beginPath()
        ctx.moveTo(t.x - view.x, t.y - view.y)
        ctx.lineTo(land.x - view.x, land.y - view.y)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.arc(land.x - view.x, land.y - view.y, 4, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      if (prompt && mode === 'play') {
        ctx.font = `14px ${fonts.mono}`
        ctx.textAlign = 'center'
        ctx.fillStyle = palette.get('paper')
        ctx.fillText(prompt.text, prompt.x - view.x, prompt.y - view.y - 16)
      }
      if (aboard && mode === 'play') drawThrottle(ctx)

      if (banner && mode === 'play') drawBanner(ctx)
      if (mode === 'intro') drawIntro(ctx)
      if (mode === 'capture') drawCapture(ctx)
    },
  }

  // ---------- Broadcast logic ----------
  function updateBroadcast(dt) {
    const b = broadcast
    const line = b.lines[b.shown]
    if (!line) {
      b.done = true
      if (modeTime > 1.5 && input.wasPressed('enter', 'e', ' ')) startEnding()
      return
    }
    const cps = line.doc ? 70 : 44
    b.chars += cps * dt
    if (input.wasPressed('enter', 'e', ' '))
      b.chars =
        b.chars < line.text.length ? line.text.length : line.text.length + 99
    if (line.jam && !b.jamStarted) {
      b.jamStarted = true
      sea.static(true, true)
    }
    if (line.regime && !b.anthem) {
      b.anthem = true
      sea.static(true, false)
      sfx.anthem()
    }
    if (b.chars >= line.text.length + (line.doc ? 8 : 22)) {
      b.shown++
      b.chars = 0
      modeTime = 0
    }
  }

  // ---------- Drawing ----------
  function drawFog(ctx, view) {
    const fw = fogCanvas.width
    const fh = fogCanvas.height
    const ox = Math.floor(view.x / TILE)
    const oy = Math.floor(view.y / TILE)
    const d = fogImg.data
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const f = level.fogAt(tileCentre(ox + x), tileCentre(oy + y), time)
        const i = (y * fw + x) * 4
        d[i] = fogRGB[0]
        d[i + 1] = fogRGB[1]
        d[i + 2] = fogRGB[2]
        d[i + 3] = Math.round(f * 125)
      }
    }
    fogCtx.putImageData(fogImg, 0, 0)
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.globalAlpha = 0.7
    ctx.drawImage(
      fogCanvas,
      ox * TILE - view.x,
      oy * TILE - view.y,
      fw * TILE,
      fh * TILE,
    )
    ctx.restore()
  }

  // the beams cut through the fog, so you can always read where they are looking
  function drawBeams(ctx, view) {
    const beam = (pts, colour, alpha) => {
      ctx.fillStyle = withAlpha(palette.get(colour), alpha)
      ctx.beginPath()
      ctx.moveTo(pts[0][0] - view.x, pts[0][1] - view.y)
      for (let k = 1; k < pts.length; k++)
        ctx.lineTo(pts[k][0] - view.x, pts[k][1] - view.y)
      ctx.closePath()
      ctx.fill()
    }
    for (const tw of towers) {
      const ex = tw.x + Math.cos(tw.angle) * 14
      const ey = tw.y + Math.sin(tw.angle) * 14
      const locked = tw.locked > 0
      beam(
        conePoints(
          map,
          { x: ex, y: ey, angle: tw.angle },
          TOWER_RANGE * (1 - 0.65 * level.fogAt(ex, ey, time)),
          8,
          TOWER_HALF * (locked ? 2.5 : 1),
        ),
        locked ? 'regime-red' : 'searchlight',
        locked ? 0.16 : 0.09 + tw.heat * 0.2,
      )
    }
    for (const L of launches) {
      const fx = L.x + Math.cos(L.heading) * 14
      const fy = L.y + Math.sin(L.heading) * 14
      const chase = L.state === 'chase'
      beam(
        conePoints(
          map,
          { x: fx, y: fy, angle: L.beam },
          L.range,
          12,
          0.4 * (chase ? 1.6 : 1),
        ),
        chase
          ? 'regime-red'
          : L.state === 'search'
            ? 'resistance-amber'
            : 'searchlight',
        chase ? 0.14 : 0.07,
      )
    }
  }

  function drawShipHint(ctx, view) {
    const s = level.ship
    const sx = s.cx - view.x
    const sy = s.cy - view.y
    if (sx > 0 && sx < VIEW_W && sy > 0 && sy < VIEW_H) return
    if (boat.x < (MOLE_X - 10) * TILE) return
    const a = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2)
    const r = Math.min(
      Math.abs((VIEW_W / 2 - 24) / Math.cos(a)),
      Math.abs((VIEW_H / 2 - 24) / Math.sin(a)),
    )
    const x = VIEW_W / 2 + Math.cos(a) * r
    const y = VIEW_H / 2 + Math.sin(a) * r
    ctx.save()
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 1.4)
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, 7)
    ctx.fill()
    ctx.restore()
  }

  function drawThrottle(ctx) {
    const x = 24
    const y = VIEW_H - 30
    ctx.save()
    ctx.font = `13px ${fonts.mono}`
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(28,29,27,0.7)'
    ctx.fillRect(x - 8, y - 18, 220, 28)
    ctx.fillStyle = boat.motor
      ? palette.get('regime-red')
      : boat.rowing
        ? palette.get('resistance-amber')
        : palette.get('paper-dim')
    const label = boat.motor
      ? 'MOTOR — LOUD'
      : boat.rowing
        ? 'OARS — QUIET'
        : 'DRIFTING'
    ctx.fillText(label, x, y)
    // the current, as an arrow
    const cur = level.currentAt(boat.x, boat.y, time)
    const sp = Math.hypot(cur.x, cur.y)
    if (sp > 2) {
      const cx = x + 180
      const cy = y - 4
      const a = Math.atan2(cur.y, cur.x)
      const len = Math.min(14, 4 + sp / 5)
      ctx.strokeStyle = palette.get('paper-dim')
      ctx.beginPath()
      ctx.moveTo(cx - Math.cos(a) * len, cy - Math.sin(a) * len)
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len)
      ctx.lineTo(
        cx + Math.cos(a + 2.6) * 5 + Math.cos(a) * len,
        cy + Math.sin(a + 2.6) * 5 + Math.sin(a) * len,
      )
      ctx.moveTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len)
      ctx.lineTo(
        cx + Math.cos(a - 2.6) * 5 + Math.cos(a) * len,
        cy + Math.sin(a - 2.6) * 5 + Math.sin(a) * len,
      )
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawBanner(ctx) {
    const a = Math.min(1, banner.t * 2)
    ctx.save()
    ctx.globalAlpha = a
    ctx.font = `18px ${fonts.mono}`
    const w = ctx.measureText(banner.text).width + 64
    const x = (VIEW_W - w) / 2
    ctx.fillStyle = 'rgba(28,29,27,0.85)'
    ctx.fillRect(x, 16, w, 40)
    ctx.fillStyle = palette.get(
      banner.warning ? 'resistance-amber' : 'regime-red',
    )
    ctx.fillRect(x, 16, 4, 40)
    ctx.fillRect(x + w - 4, 16, 4, 40)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(banner.text, VIEW_W / 2, 37)
    ctx.restore()
  }

  function card(ctx, alpha = 0.86) {
    ctx.fillStyle = `rgba(28,29,27,${alpha})`
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
  }

  function drawIntro(ctx) {
    card(ctx)
    ctx.fillStyle = palette.get('paper-dim')
    ctx.font = `18px ${fonts.mono}`
    ctx.fillText('LEVEL 5', VIEW_W / 2, 150)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `700 76px ${fonts.title}`
    ctx.fillText('The Voyage', VIEW_W / 2, 230)
    ctx.font = `italic 500 28px ${fonts.main}`
    ctx.fillStyle = palette.get('paper-dim')
    ctx.fillText(
      'Fog on the water. Searchlights on the mole. Somewhere beyond them, a ship with a radio mast.',
      VIEW_W / 2,
      290,
    )
    ctx.font = `500 22px ${fonts.main}`
    ctx.fillStyle = palette.get('paper')
    ctx.fillText(
      'Cross the docks and take the skiff. Then out past the mole, and find the ship.',
      VIEW_W / 2,
      360,
    )
    ctx.fillText(
      'The motor is fast and loud. Hold Shift to row: slow, and silent.',
      VIEW_W / 2,
      394,
    )
    blinkText(ctx, 'PRESS ENTER', 490)
  }

  function drawCapture(ctx) {
    const a = Math.min(1, modeTime / 0.8)
    card(ctx, 0.9 * a)
    ctx.globalAlpha = a
    ctx.fillStyle = palette.get('regime-red')
    ctx.font = `700 64px ${fonts.title}`
    ctx.fillText('Detained', VIEW_W / 2, 260)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `italic 500 30px ${fonts.main}`
    ctx.fillText(captureLine, VIEW_W / 2, 320)
    ctx.globalAlpha = 1
    if (modeTime > 1.2) blinkText(ctx, 'PRESS ENTER — TRY AGAIN', 440)
  }

  function drawBroadcast(ctx) {
    const b = broadcast
    ctx.fillStyle = '#121310'
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    // the radio set: a lit dial and a needle that will not keep still
    const glow = b.jamStarted
      ? palette.get('regime-red')
      : palette.get('resistance-amber')
    ctx.fillStyle = palette.get('soot')
    ctx.fillRect(80, 70, 300, 180)
    ctx.strokeStyle = palette.get('concrete-700')
    ctx.strokeRect(80.5, 70.5, 300, 180)
    ctx.fillStyle = withAlpha(glow, 0.25)
    ctx.fillRect(104, 92, 252, 60)
    ctx.strokeStyle = withAlpha(glow, 0.8)
    for (let k = 0; k < 13; k++) {
      ctx.beginPath()
      ctx.moveTo(112 + k * 19, 140)
      ctx.lineTo(112 + k * 19, k % 3 ? 132 : 124)
      ctx.stroke()
    }
    const needle =
      230 + Math.sin(time * (b.jamStarted ? 17 : 1.3)) * (b.jamStarted ? 60 : 6)
    ctx.strokeStyle = palette.get('regime-red')
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(needle, 96)
    ctx.lineTo(needle, 148)
    ctx.stroke()
    ctx.lineWidth = 1
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = palette.get('concrete-500')
      ctx.beginPath()
      ctx.arc(140 + k * 90, 200, 18, 0, 7)
      ctx.fill()
      ctx.strokeStyle = palette.get('soot')
      ctx.beginPath()
      ctx.moveTo(140 + k * 90, 200)
      ctx.lineTo(
        140 + k * 90 + Math.cos(k + time * 0.2) * 14,
        200 + Math.sin(k + time * 0.2) * 14,
      )
      ctx.stroke()
    }
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.get('paper-dim')
    ctx.font = `15px ${fonts.mono}`
    ctx.fillText('ON AIR', 104, 172)
    if (Math.floor(time * 2) % 2) {
      ctx.fillStyle = palette.get('regime-red')
      ctx.beginPath()
      ctx.arc(172, 167, 5, 0, 7)
      ctx.fill()
    }
    ctx.fillStyle = palette.get('paper-dim')
    ctx.font = `italic 500 22px ${fonts.main}`
    wrap(
      ctx,
      `${operator.name} takes the microphone. You hand over everything you carried, page by page.`,
      80,
      300,
      300,
      28,
    )

    // the words going out
    let y = 96
    const x = 450
    const visible = b.lines.slice(0, b.shown + 1)
    const maxLines = 15
    const firstShown = Math.max(0, visible.length - maxLines)
    visible.slice(firstShown).forEach((line, k) => {
      const idx = firstShown + k
      const full = idx < b.shown
      let text = full ? line.text : line.text.slice(0, Math.floor(b.chars))
      if (line.garbled) text = garble(text, idx)
      ctx.font = line.regime
        ? `700 26px ${fonts.title}`
        : line.doc
          ? `17px ${fonts.mono}`
          : `500 24px ${fonts.main}`
      ctx.fillStyle = line.regime
        ? palette.get('regime-red')
        : line.doc
          ? palette.get(line.garbled ? 'concrete-500' : 'paper-dim')
          : palette.get(line.dim ? 'concrete-300' : 'paper')
      ctx.fillText(text, x, y)
      y += line.doc ? 26 : 34
    })
    if (b.done) blinkText(ctx, 'PRESS ENTER', VIEW_H - 40)
    // static snow while jammed
    if (b.jamStarted) {
      ctx.save()
      ctx.globalAlpha = b.anthem ? 0.08 : 0.22
      for (let k = 0; k < 900; k++) {
        ctx.fillStyle = Math.random() < 0.5 ? '#000' : '#ccc'
        ctx.fillRect(Math.random() * VIEW_W, Math.random() * VIEW_H, 2, 2)
      }
      ctx.restore()
    }
  }

  function drawEnding(ctx) {
    const e = ending
    const a = Math.min(1, modeTime / 1.5)
    ctx.fillStyle =
      e.colour === 'resistance-amber'
        ? '#24201a'
        : e.colour === 'regime-red'
          ? '#1a1414'
          : '#1c1d1b'
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    ctx.globalAlpha = a
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = palette.get('paper-dim')
    ctx.font = `18px ${fonts.mono}`
    ctx.fillText('THE BROADCAST', VIEW_W / 2, 110)
    ctx.fillStyle = palette.get(e.colour)
    ctx.font = `700 84px ${fonts.title}`
    ctx.fillText(e.title, VIEW_W / 2, 195)
    ctx.font = `italic 500 26px ${fonts.main}`
    ctx.fillStyle = palette.get('paper')
    let y = 270
    e.lines.forEach((line, k) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, (modeTime - 1 - k * 1.4) / 1))
      y = wrapCentre(ctx, line, VIEW_W / 2, y, 980, 32) + 46
    })
    ctx.globalAlpha = 1
    if (modeTime > 3) blinkText(ctx, 'PRESS ENTER', VIEW_H - 36)
  }

  function drawFinal(ctx) {
    card(ctx, 1)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `700 120px ${fonts.title}`
    ctx.fillText('Unfriþ', VIEW_W / 2, 200)
    ctx.font = `italic 500 26px ${fonts.main}`
    ctx.fillStyle = palette.get('paper-dim')
    ctx.fillText('discord · un-peace', VIEW_W / 2, 244)
    const leaks = Object.entries(gameState.leaked)
    const landed = leaks.filter(
      ([id, to]) =>
        EVIDENCE[id].leakTo === to && !gameState.forgeries.includes(id),
    ).length
    ctx.font = `20px ${fonts.mono}`
    ctx.fillStyle = palette.get('paper')
    ctx.fillText(
      `DOCUMENTS: ${gameState.evidence.length} OF 13    ·    LEAKS THAT LANDED: ${landed} OF ${leaks.length}    ·    BONDS BROKEN: ${brokenCount()} OF 3`,
      VIEW_W / 2,
      320,
    )
    ctx.fillText(`ENDING: ${ending.title.toUpperCase()}`, VIEW_W / 2, 356)
    ctx.font = `italic 500 24px ${fonts.main}`
    ctx.fillStyle = palette.get('paper-dim')
    ctx.fillText(
      'Every game draws a different informant and a different stranger at the door.',
      VIEW_W / 2,
      420,
    )
    if (modeTime > 1) blinkText(ctx, 'PRESS ENTER', 500)
  }

  function blinkText(ctx, text, y) {
    if (Math.sin(time * 4) > -0.4) {
      ctx.textAlign = 'center'
      ctx.fillStyle = palette.get('resistance-amber')
      ctx.font = `20px ${fonts.mono}`
      ctx.fillText(text, VIEW_W / 2, y)
    }
  }

  function garble(text, seedN) {
    let out = ''
    for (let k = 0; k < text.length; k++) {
      const n =
        Math.sin(k * 12.9898 + seedN * 78.233 + Math.floor(time * 8)) *
        43758.5453
      out += n - Math.floor(n) < 0.55 ? '░' : text[k]
    }
    return out
  }
}

function wrap(ctx, text, x, y, maxW, lineH) {
  let line = ''
  let yy = y
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy)
      line = word
      yy += lineH
    } else line = test
  }
  ctx.fillText(line, x, yy)
  return yy
}

function wrapCentre(ctx, text, x, y, maxW, lineH) {
  ctx.textAlign = 'center'
  return wrap(ctx, text, x, y, maxW, lineH)
}

function drawRubble(ctx, x, y, n) {
  ctx.fillStyle = palette.get('concrete-500')
  const bits = [
    [-4, 1],
    [-1, -2],
    [2, 0],
    [0, 3],
    [4, 2],
    [-3, 4],
  ]
  bits
    .slice(0, 3 + n)
    .forEach(([bx, by]) =>
      ctx.fillRect(Math.round(x + bx) - 1, Math.round(y + by) - 1, 3, 2),
    )
}

function hexRGB(hex) {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16))
}
