// Level 3 — The Headquarters.
// Get into the HIA's regional office, find the keycards, and steal the coup dossier
// from the director's safe. Then get out over the roof.

import { TILE } from '../core/display.js'
import { input } from '../core/input.js'
import { palette, fonts } from '../core/palette.js'
import { createCamera } from '../core/camera.js'
import { sfx, ambience } from '../core/audio.js'
import { noise } from '../systems/noise.js'
import { gameState } from '../systems/gameState.js'
import { EVIDENCE, LEVEL3_EVIDENCE } from '../data/evidence.js'
import { MEMBERS } from '../data/resistance.js'
import { generateValidHQ } from '../world/hqGen.js'
import { createHQRenderer } from '../world/hqRenderer.js'
import { createLighting } from '../world/lighting.js'
import { withAlpha } from '../world/mapRenderer.js'
import { tileCentre, toTile } from '../world/tilemap.js'
import { T } from '../world/tiles.js'
import { createPlayer, MAX_STONES } from '../entities/player.js'
import { createGuard, CATCH_DISTANCE } from '../entities/guard.js'
import { createSecurityCamera } from '../entities/securityCamera.js'
import { createStone, throwTarget } from '../entities/stone.js'
import { modal } from '../ui/modal.js'
import { fractureSVG, fractureSummary } from '../ui/fractureView.js'

const VIEW_W = 1280
const VIEW_H = 640
const REACH = 15
const SEARCH_TIME = 1.2
const SAFE_TIME = 7
const SAFE_TIME_WITH_CODE = 1.2
const ALARM_TIME = 25

const CAPTURE_LINES = [
  'A hand on your shoulder. A voice, almost kind: “We’ve been expecting you.”',
  'Fluorescent light, a locked room, and a chair with straps. You know which floor this is.',
  'The corridor was empty. Then it wasn’t.',
]

export function createLevel3({
  taskbar,
  onExit,
  seed = (Math.random() * 2 ** 31) >>> 0,
}) {
  const extraGuard = gameState.hiaSuspicion >= 15
  const level = generateValidHQ(seed, { extraGuard })
  const { map } = level
  const renderer = createHQRenderer(level)
  const lighting = createLighting(VIEW_W, VIEW_H)
  const cam = createCamera(VIEW_W, VIEW_H)

  const player = createPlayer(
    tileCentre(level.start.tx),
    tileCentre(level.start.ty),
  )
  player.stones = Math.max(player.stones, 2)
  const guards = level.guards.map((def) => createGuard(def))
  const cameras = level.cameras.map((def) => createSecurityCamera(def))
  let stones = []
  const rubble = level.rubble.map((r) => ({
    x: tileCentre(r.tx),
    y: tileCentre(r.ty),
    stones: r.stones,
  }))
  let grace = 0 // seconds after a restart when guards cannot see or hear you

  // what the newcomer did for us, if they were a friend and we let them in
  const helps = !!gameState.outcome?.newcomerHelps
  const helper = helps ? MEMBERS[gameState.newcomer] : null

  let hasBlue = false
  let hasRed = false
  let dossierTaken = gameState.hasEvidence('dossier')
  let camerasOn = true
  let alarmT = 0
  let alarms = 0
  let sirenTimer = 0
  let safeProgress = 0
  let search = null // { s, t, x, y }
  let note = null // { title, text, t }
  let deniedAt = -10

  map.playerCanPass = (door) =>
    door.clearance === 'open' ||
    (door.clearance === 'blue' && hasBlue) ||
    (door.clearance === 'red' && hasRed) ||
    (door.clearance === 'sealed' && dossierTaken)

  const checkpoints = level.checkpoints.map((c, k) => ({
    x: tileCentre(c.tx),
    y: tileCentre(c.ty),
    active: k === 0,
  }))
  let checkpointIndex = 0
  const safeSpot = {
    x: tileCentre(level.safe.spot.tx),
    y: tileCentre(level.safe.spot.ty),
  }
  const switchSpot = {
    x: tileCentre(level.switch.spot.tx),
    y: tileCentre(level.switch.spot.ty),
  }

  let mode = 'intro'
  let modeTime = 0
  let time = 0
  let captureLine = ''
  let banner = null
  let prompt = null

  const say = (text, seconds = 4, warning = false) => {
    banner = { text: text.toUpperCase(), t: seconds, warning }
  }

  if (import.meta.env.DEV) {
    window.__l3 = {
      level,
      map,
      player,
      guards,
      cameras,
      mode: () => mode,
      keys: () => ({ hasBlue, hasRed, dossierTaken, camerasOn, alarmT }),
      giveKeys: () => {
        hasBlue = true
        hasRed = true
      },
      note: () => note,
      safeProgress: () => safeProgress,
      restartAt: (k) => {
        checkpointIndex = k
        restart()
      },
      rubble,
    }
  }

  // ---------- Taskbar ----------
  const countHere = () =>
    LEVEL3_EVIDENCE.filter((id) => gameState.hasEvidence(id)).length
  const showEvidence = () => {
    const items = gameState.evidence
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
        ? `<ul>${items}</ul>`
        : '<p class="missing">You carry no documents.</p>',
    )
  }
  const showFracture = () => {
    modal.open(
      'The Fracture',
      `${fractureSVG()}<p>${fractureSummary()}</p><p>New documents can be pinned and leaked at the next safe house.</p>`,
    )
  }
  const showObjectives = () => {
    modal.open(
      'Objectives',
      `<p class="stamp">LEVEL 3 · THE HEADQUARTERS</p>
      <ul>
        <li>Steal the <b>coup dossier</b> from the safe in the director’s office (red clearance).</li>
        <li>Coloured doors need keycards. A <b>blue</b> card will be in a public office; the <b>red</b> card is somewhere behind a blue door. Look for desk lamps left on.</li>
        <li>Search desks and cabinets (<kbd>E</kbd>). Three more documents are hidden here (${countHere()}/4 found).</li>
        <li><b>Cameras</b> raise the alarm. The security office has a switch for them.</li>
        <li>Once you have the dossier, the <b>fire stair</b> to the roof opens.</li>
        ${helps ? `<li>${helper.name} gave you the safe’s combination: it will open quickly and quietly.</li>` : ''}
      </ul>`,
    )
  }
  const showPause = () => {
    modal.open(
      'Paused',
      `<ul>
        <li><kbd>W A S D</kbd> or arrow keys: move · <kbd>Shift</kbd>: sneak</li>
        <li><kbd>E</kbd>: search, take, use · hold <kbd>E</kbd> at the safe · <kbd>Click</kbd>: throw a stone</li>
        <li>Keep still or sneak in a <b>cupboard</b> to hide</li>
      </ul>
      <p class="missing">Building layout ${level.seed}</p>`,
      { closeLabel: 'Resume' },
    )
  }

  // ---------- Helpers ----------
  // radius: how far away guards respond (a camera calls the nearby ones; the wired safe calls everyone)
  function raiseAlarm(x, y, why, radius = Infinity) {
    if (alarmT <= 0) {
      alarms++
      say(why, 4, true)
      sfx.alert()
    }
    alarmT = ALARM_TIME
    for (const g of guards) {
      if (g.state === 'alert' || Math.hypot(g.x - x, g.y - y) > radius) continue
      g.investigate(map, x, y)
      g.suspicion = Math.max(g.suspicion, 0.7)
    }
  }

  function restart() {
    const c = checkpoints[checkpointIndex]
    player.x = c.x
    player.y = c.y
    player.still = 1 // already keeping still: hidden at once if the chalk mark is on a cupboard
    player.stones = Math.max(player.stones, 3)
    stones = []
    alarmT = 0
    search = null
    grace = 3
    guards.forEach((g) => {
      g.reset()
      // anyone who would start near you begins at the far end of their round instead
      if (Math.hypot(g.x - c.x, g.y - c.y) < TILE * 14) {
        const far = g.route.length
          ? [...g.route].sort(
              (a, b) =>
                Math.hypot(tileCentre(b.tx) - c.x, tileCentre(b.ty) - c.y) -
                Math.hypot(tileCentre(a.tx) - c.x, tileCentre(a.ty) - c.y),
            )[0]
          : null
        if (far) {
          g.x = tileCentre(far.tx)
          g.y = tileCentre(far.ty)
        }
        g.wait = 3
      }
    })
    cam.follow(player, map.pxW, map.pxH, 0, true)
    mode = 'play'
    say('Night shift. All quiet.')
  }

  function capture() {
    mode = 'capture'
    modeTime = 0
    captureLine =
      CAPTURE_LINES[Math.floor(Math.random() * CAPTURE_LINES.length)]
    sfx.capture()
    cam.shake = 6
  }

  function finishSearch(s) {
    s.searched = true
    const c = s.contents
    if (c === 'blue') {
      hasBlue = true
      sfx.card()
      note = {
        title: 'Blue keycard',
        text: 'Clipped inside the drawer: a blue HIA keycard. Archives, security, the cells.',
        t: 5,
      }
    } else if (c === 'red') {
      hasRed = true
      sfx.card()
      note = {
        title: 'Red keycard',
        text: 'Taped beneath the drawer: a red keycard, DIRECTOR’S SUITE written on the back.',
        t: 5,
      }
    } else if (EVIDENCE[c]) {
      gameState.addEvidence(c)
      sfx.pickup()
      note = {
        title: `Evidence: ${EVIDENCE[c].name}`,
        text: EVIDENCE[c].text,
        t: 7,
      }
    } else {
      note = {
        title: s.label[0].toUpperCase() + s.label.slice(1),
        text: c,
        t: 4,
      }
    }
  }

  function takeDossier() {
    gameState.addEvidence('dossier')
    dossierTaken = true
    sfx.pickup()
    note = {
      title: 'Evidence: The Coup Dossier',
      text: EVIDENCE.dossier.text,
      t: 8,
    }
    if (helps) {
      say(
        `Silent, just as ${helper.name.split(' ')[0]} promised. The fire stair is open.`,
        5,
        true,
      )
    } else {
      raiseAlarm(
        safeSpot.x,
        safeSpot.y,
        'The safe was wired. Alarm! The fire stair is your way out.',
      )
    }
  }

  function world() {
    // just after a restart you are invisible and silent for a moment
    const seen = grace > 0 ? { ...player, hidden: true } : player
    return {
      map,
      player: seen,
      noises: grace > 0 ? [] : noise.list(),
      onSuspicious(g) {
        if (!g._wasSuspicious) sfx.suspicious()
        g._wasSuspicious = true
      },
      onAlert(alerted) {
        sfx.alert()
        say('Intruder on the floor!', 3, true)
        for (const g of guards) {
          if (
            g !== alerted &&
            g.state !== 'alert' &&
            alerted.lastSeen &&
            Math.hypot(g.x - alerted.x, g.y - alerted.y) < TILE * 16
          ) {
            g.investigate(map, alerted.lastSeen.x, alerted.lastSeen.y)
            g.suspicion = Math.max(g.suspicion, 0.5)
          }
        }
      },
    }
  }

  // ---------- Scene ----------
  return {
    enter() {
      ambience.hum(true)
      taskbar.mode('game')
      taskbar.showBell(false)
      taskbar.enable('fracture', gameState.boardUnlocked)
      taskbar.on('evidence', showEvidence)
      taskbar.on('fracture', showFracture)
      taskbar.on('objectives', showObjectives)
      taskbar.on('pause', showPause)
      cam.follow(player, map.pxW, map.pxH, 0, true)
    },

    exit() {
      ambience.hum(false)
      map.playerCanPass = () => true
    },

    update(dt) {
      time += dt
      modeTime += dt
      taskbar.update(dt)
      if (modal.isOpen) return
      if (banner && (banner.t -= dt) <= 0) banner = null
      if (note && (note.t -= dt) <= 0) note = null

      if (mode === 'intro') {
        cam.follow(player, map.pxW, map.pxH, dt)
        if (input.wasPressed('enter')) {
          mode = 'play'
          say(
            extraGuard
              ? 'Security has been doubled tonight.'
              : 'Night shift. All quiet.',
            4,
            extraGuard,
          )
        }
        return
      }
      if (mode === 'capture') {
        if (modeTime > 1.2 && input.wasPressed('enter')) restart()
        return
      }
      if (mode === 'complete') {
        if (modeTime > 1 && input.wasPressed('enter')) onExit()
        return
      }
      if (input.wasPressed('escape', 'p')) {
        showPause()
        return
      }

      const before = { x: player.x, y: player.y }
      player.update(dt, map)

      // Searching: stand still for a moment
      if (search) {
        if (Math.hypot(player.x - search.x, player.y - search.y) > 4)
          search = null
        else if ((search.t += dt) >= SEARCH_TIME) {
          finishSearch(search.s)
          search = null
        }
      }

      // Throwing
      const m = input.mouse
      if (m.clicked && player.stones > 0) {
        const aim = cam.toWorld(m.x, m.y)
        const land = throwTarget(map, player.x, player.y, aim.x, aim.y)
        stones.push(createStone(player.x, player.y, land.x, land.y))
        player.stones--
        sfx.throw()
      }
      stones.forEach((s) => s.update(dt))
      stones = stones.filter((s) => !s.done)

      // Doors open for guards, and for you if you have the clearance
      for (const d of map.doors.values()) {
        const cx = tileCentre(d.tx)
        const cy = tileCentre(d.ty)
        const guardNear = guards.some(
          (g) => Math.hypot(g.x - cx, g.y - cy) < 22,
        )
        const youNear =
          Math.hypot(player.x - cx, player.y - cy) < 22 && map.playerCanPass(d)
        d.open = guardNear || youNear
      }

      // Guards, cameras, alarm
      grace = Math.max(0, grace - dt)
      const w = world()
      for (const g of guards) {
        g.update(dt, w)
        if (g.state === 'patrol' || g.state === 'return')
          g._wasSuspicious = false
      }
      for (const c of cameras) {
        c.update(dt, {
          map,
          player: grace > 0 ? { ...player, hidden: true } : player,
          on: camerasOn,
          time,
          onSpot: (cam2, x, y) =>
            raiseAlarm(x, y, 'Camera alert. Security to the floor.', TILE * 35),
        })
      }
      noise.clear()

      if (alarmT > 0) {
        alarmT -= dt
        sirenTimer -= dt
        if (sirenTimer <= 0) {
          sirenTimer = 1
          sfx.siren()
        }
        if (alarmT <= 0) say('Alarm reset. Stay alert.')
      }

      for (const g of guards) {
        if (
          g.state === 'alert' &&
          Math.hypot(g.x - player.x, g.y - player.y) < CATCH_DISTANCE
        ) {
          capture()
          return
        }
      }

      // ---------- What is near you ----------
      prompt = null
      const near = (p, r = REACH) =>
        Math.hypot(p.x - player.x, p.y - player.y) < r

      // fallen plaster: something to throw
      for (const r of rubble) {
        if (r.stones <= 0 || !near(r)) continue
        const full = player.stones >= MAX_STONES
        prompt = {
          x: r.x,
          y: r.y,
          text: full ? 'Pockets full' : 'E \u2014 take plaster chunks',
        }
        if (!full && input.wasPressed('e')) {
          const take = Math.min(r.stones, MAX_STONES - player.stones)
          r.stones -= take
          player.stones += take
          sfx.pickup()
        }
      }

      // the safe: hold E
      if (near(safeSpot, REACH + 4) && !dossierTaken) {
        const need = helps ? SAFE_TIME_WITH_CODE : SAFE_TIME
        prompt = {
          x: safeSpot.x,
          y: safeSpot.y - 12,
          text: helps
            ? 'Hold E — dial the combination'
            : 'Hold E — crack the safe',
        }
        if (input.isDown('e') && !player.moving) {
          const was = Math.floor(safeProgress * 4)
          safeProgress += dt
          if (Math.floor(safeProgress * 4) !== was) sfx.click()
          if (safeProgress >= need) takeDossier()
        }
      } else if (near(switchSpot) && camerasOn) {
        prompt = {
          x: switchSpot.x,
          y: switchSpot.y - 12,
          text: 'E — switch off the cameras',
        }
        if (input.wasPressed('e')) {
          camerasOn = false
          sfx.card()
          say('Cameras off. Every screen goes dark.', 4, true)
        }
      } else if (!search) {
        const s = level.searchables.find((x) =>
          near({ x: tileCentre(x.spot.tx), y: tileCentre(x.spot.ty) }),
        )
        if (s) {
          prompt = {
            x: tileCentre(s.spot.tx),
            y: tileCentre(s.spot.ty),
            text: s.searched
              ? `${s.label} (searched)`
              : `E — search ${s.label}`,
          }
          if (!s.searched && input.wasPressed('e'))
            search = { s, t: 0, x: player.x, y: player.y }
        }
      }

      // locked doors you are pushing against
      if (!prompt) {
        for (const d of map.doors.values()) {
          if (map.playerCanPass(d)) continue
          if (
            Math.hypot(
              tileCentre(d.tx) - player.x,
              tileCentre(d.ty) - player.y,
            ) < 24
          ) {
            const text =
              d.clearance === 'blue'
                ? 'Blue keycard needed'
                : d.clearance === 'red'
                  ? 'Red keycard needed'
                  : 'Fire door — alarmed and sealed'
            prompt = { x: tileCentre(d.tx), y: tileCentre(d.ty), text }
            const bumped =
              Math.hypot(player.x - before.x, player.y - before.y) < 0.1 &&
              player.moving
            if (bumped && time - deniedAt > 1.2) {
              deniedAt = time
              sfx.denied()
            }
            break
          }
        }
      }

      if (!prompt && map.isHiding(toTile(player.x), toTile(player.y))) {
        prompt = {
          x: player.x,
          y: player.y,
          text: player.hidden ? 'Hidden' : 'Keep still to hide',
        }
      }

      checkpoints.forEach((c, k) => {
        if (k > checkpointIndex && near(c, REACH + 4)) {
          checkpointIndex = k
          c.active = true
          sfx.checkpoint()
          say(
            'A cleaner’s chalk mark. One of ours. If caught, you start here.',
            4,
            true,
          )
        }
      })

      if (map.get(toTile(player.x), toTile(player.y)) === T.EXIT) {
        mode = 'complete'
        modeTime = 0
        sfx.checkpoint()
      }

      cam.follow(player, map.pxW, map.pxH, dt)

      const anyAlert = guards.some((g) => g.state === 'alert') || alarmT > 0
      const anySus =
        guards.some((g) => g.state === 'suspicious' || g.state === 'search') ||
        cameras.some((c) => c.seen > 0)
      taskbar.alert(
        anyAlert
          ? 'alerted'
          : anySus
            ? 'suspicious'
            : player.hidden
              ? 'hidden'
              : 'unseen',
      )
      taskbar.evidence(gameState.evidence.length, 10)
      taskbar.stones(player.stones, MAX_STONES)
    },

    render(ctx) {
      const off = cam.offset()
      const view = { x: off.x, y: off.y, viewW: VIEW_W, viewH: VIEW_H }

      renderer.drawBase(ctx, view)
      renderer.drawDoors(ctx, view, time)
      renderer.drawMonitors(ctx, view, time, camerasOn)
      for (const c of checkpoints)
        drawChalk(ctx, c.x - view.x, c.y - view.y, c.active)
      for (const r of rubble)
        if (r.stones > 0) drawPlaster(ctx, r.x - view.x, r.y - view.y, r.stones)
      stones.forEach((s) => s.draw(ctx, view))
      for (const g of guards) g.drawCone(ctx, view, map)
      for (const c of cameras) c.draw(ctx, view, map, camerasOn)
      for (const g of guards) g.draw(ctx, view, time)
      player.draw(ctx, view, time)

      // ---------- Light ----------
      const lights = [{ x: player.x, y: player.y, radius: 86, strength: 0.75 }]
      for (const g of guards)
        lights.push({ x: g.x, y: g.y, radius: 40, strength: 0.4 })
      for (const l of level.lights) {
        const flicker =
          l.colour === 'hq-fluorescent' &&
          Math.sin(time * 37 + l.tx * 3) > 0.985
            ? 0.4
            : 1
        lights.push({
          x: tileCentre(l.tx),
          y: tileCentre(l.ty),
          radius: l.radius,
          strength: l.strength * flicker,
          colour: l.colour,
        })
      }
      lighting.render(ctx, view, lights, 0.62)

      // the alarm: the whole floor pulses red
      if (alarmT > 0) {
        ctx.fillStyle = withAlpha(
          palette.get('regime-red'),
          0.08 + 0.08 * Math.sin(time * 6),
        )
        ctx.fillRect(0, 0, VIEW_W, VIEW_H)
      }

      // search progress
      if (search)
        drawProgress(
          ctx,
          player.x - view.x,
          player.y - view.y - 18,
          search.t / SEARCH_TIME,
          'SEARCHING',
        )
      if (
        !dossierTaken &&
        safeProgress > 0 &&
        Math.hypot(safeSpot.x - player.x, safeSpot.y - player.y) < 40
      ) {
        drawProgress(
          ctx,
          safeSpot.x - view.x,
          safeSpot.y - view.y - 30,
          safeProgress / (helps ? SAFE_TIME_WITH_CODE : SAFE_TIME),
          helps ? 'DIALLING' : 'CRACKING',
        )
      }

      if (
        mode === 'play' &&
        input.mouse.inside &&
        player.stones > 0 &&
        !modal.isOpen
      ) {
        const aim = cam.toWorld(input.mouse.x, input.mouse.y)
        const land = throwTarget(map, player.x, player.y, aim.x, aim.y)
        ctx.save()
        ctx.strokeStyle = withAlpha(palette.get('concrete-300'), 0.45)
        ctx.setLineDash([2, 4])
        ctx.beginPath()
        ctx.moveTo(player.x - view.x, player.y - view.y)
        ctx.lineTo(land.x - view.x, land.y - view.y)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.arc(land.x - view.x, land.y - view.y, 4, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      if (prompt && mode === 'play' && !search) {
        ctx.font = `14px ${fonts.mono}`
        ctx.textAlign = 'center'
        ctx.fillStyle = palette.get('paper')
        ctx.fillText(prompt.text, prompt.x - view.x, prompt.y - view.y - 16)
      }

      drawKeys(ctx)
      if (note && mode === 'play') drawNote(ctx)
      if (banner && mode === 'play') drawBanner(ctx)
      if (mode === 'intro') drawIntro(ctx)
      if (mode === 'capture') drawCapture(ctx)
      if (mode === 'complete') drawComplete(ctx)
    },
  }

  // ---------- Overlays ----------
  function drawKeys(ctx) {
    const items = []
    if (hasBlue) items.push(['BLUE', palette.get('clear-blue')])
    if (hasRed) items.push(['RED', palette.get('regime-red')])
    if (dossierTaken) items.push(['DOSSIER', palette.get('paper')])
    items.forEach(([label, colour], k) => {
      const x = 20 + k * 96
      ctx.fillStyle = 'rgba(28,29,27,0.8)'
      ctx.fillRect(x, 20, 86, 26)
      ctx.fillStyle = colour
      ctx.fillRect(x + 6, 26, 18, 14)
      ctx.font = `13px ${fonts.mono}`
      ctx.textAlign = 'left'
      ctx.fillStyle = palette.get('paper')
      ctx.fillText(label, x + 30, 38)
    })
  }

  function drawProgress(ctx, x, y, k, label) {
    ctx.fillStyle = 'rgba(28,29,27,0.85)'
    ctx.fillRect(x - 40, y - 12, 80, 18)
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.fillRect(x - 36, y + 1, 72 * Math.min(1, k), 3)
    ctx.font = `10px ${fonts.mono}`
    ctx.textAlign = 'center'
    ctx.fillStyle = palette.get('paper')
    ctx.fillText(label, x, y - 1)
  }

  function drawNote(ctx) {
    const x = 220
    const w = VIEW_W - 440
    const y = VIEW_H - 150
    ctx.save()
    ctx.globalAlpha = Math.min(1, note.t * 2)
    ctx.fillStyle = palette.get('paper')
    ctx.fillRect(x, y, w, 120)
    ctx.fillStyle = palette.get('regime-red')
    ctx.fillRect(x, y, w, 4)
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.get('soot')
    ctx.font = `700 22px ${fonts.title}`
    ctx.fillText(note.title, x + 22, y + 34)
    ctx.font = `15px ${fonts.mono}`
    wrap(ctx, note.text, x + 22, y + 62, w - 44, 20)
    ctx.restore()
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
    ctx.fillText('LEVEL 3', VIEW_W / 2, 150)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `700 76px ${fonts.title}`
    ctx.fillText('The Headquarters', VIEW_W / 2, 230)
    ctx.font = `italic 500 28px ${fonts.main}`
    ctx.fillStyle = palette.get('paper-dim')
    ctx.fillText(
      'The HIA’s regional office, after hours. The dossier is in the director’s safe.',
      VIEW_W / 2,
      290,
    )
    ctx.font = `500 22px ${fonts.main}`
    ctx.fillStyle = palette.get('paper')
    const lines = [
      'Keycards open coloured doors. Cameras raise the alarm. Cupboards hide you.',
      helps
        ? `Before you left, ${helper.name} pressed a scrap of paper into your hand: the safe’s combination.`
        : 'Search desks and cabinets. Somebody always leaves a lamp on.',
    ]
    lines.forEach((l, k) => ctx.fillText(l, VIEW_W / 2, 360 + k * 34))
    blink(ctx, 'PRESS ENTER', 490)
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
    if (modeTime > 1.2)
      blink(ctx, 'PRESS ENTER — RETURN TO THE LAST CHALK MARK', 440)
  }

  function drawComplete(ctx) {
    const a = Math.min(1, modeTime / 0.8)
    card(ctx, 0.9 * a)
    ctx.globalAlpha = a
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.font = `700 64px ${fonts.title}`
    ctx.fillText('Onto the Roof', VIEW_W / 2, 220)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `italic 500 28px ${fonts.main}`
    ctx.fillText(
      'The dossier is inside your coat. Below you, the building wakes up.',
      VIEW_W / 2,
      280,
    )
    ctx.font = `20px ${fonts.mono}`
    ctx.fillText(
      `EVIDENCE FOUND HERE: ${countHere()} OF 4    ·    ALARMS RAISED: ${alarms}`,
      VIEW_W / 2,
      340,
    )
    ctx.fillStyle = palette.get('paper-dim')
    ctx.font = `italic 500 24px ${fonts.main}`
    ctx.fillText(
      'Next: the Tunnels. Back to the base, if there is still a base.',
      VIEW_W / 2,
      390,
    )
    ctx.globalAlpha = 1
    if (modeTime > 1) blink(ctx, 'PRESS ENTER', 470)
  }

  function blink(ctx, text, y) {
    if (Math.sin(time * 4) > -0.4) {
      ctx.fillStyle = palette.get('resistance-amber')
      ctx.font = `20px ${fonts.mono}`
      ctx.fillText(text, VIEW_W / 2, y)
    }
  }
}

function drawChalk(ctx, x, y, active) {
  ctx.save()
  ctx.globalAlpha = active ? 0.9 : 0.4
  ctx.strokeStyle = palette.get(active ? 'resistance-amber' : 'paper-dim')
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(x, y, 7, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = `700 12px ${fonts.title}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = ctx.strokeStyle
  ctx.fillText('þ', x, y + 1)
  ctx.restore()
}

function drawPlaster(ctx, x, y, n) {
  ctx.fillStyle = palette.get('concrete-300')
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
  ctx.fillStyle = palette.get('hq-mint-dark')
  ctx.fillRect(Math.round(x) + 2, Math.round(y) - 3, 2, 2)
}
