// Level 4 — The Tunnels. The base, compromised.
// Visit the safe houses for the last documents, make your final leaks at the board,
// and get out east to the docks. How hard it is depends on what you decided at the council table.

import { TILE } from '../core/display.js'
import { createRandom } from '../core/random.js'
import { input } from '../core/input.js'
import { palette, fonts } from '../core/palette.js'
import { createCamera } from '../core/camera.js'
import { sfx, ambience } from '../core/audio.js'
import { noise } from '../systems/noise.js'
import { gameState } from '../systems/gameState.js'
import { brokenCount } from '../systems/fracture.js'
import { MEMBERS, MEMBER_IDS } from '../data/resistance.js'
import { EVIDENCE, HAVEN_ITEMS } from '../data/evidence.js'
import { generateTunnels, BASE } from '../world/tunnelGen.js'
import { createTunnelRenderer } from '../world/tunnelRenderer.js'
import { createLighting } from '../world/lighting.js'
import { withAlpha } from '../world/mapRenderer.js'
import { tileCentre, toTile } from '../world/tilemap.js'
import { T } from '../world/tiles.js'
import { conePoints } from '../ai/vision.js'
import { createPlayer, MAX_STONES } from '../entities/player.js'
import {
  createGuard,
  CATCH_DISTANCE,
  CAP_OFFICER,
  HIA_AGENT,
} from '../entities/guard.js'
import { createStone, throwTarget } from '../entities/stone.js'
import { createMember } from '../entities/member.js'
import { modal } from '../ui/modal.js'
import { fractureSVG, fractureSummary } from '../ui/fractureView.js'

const VIEW_W = 1280
const VIEW_H = 640
const REACH = 22
const TORCH_RANGE = 150
const REVEAL_TIME = 15

const ITEM_LINES = {
  labnotes:
    'Notes from the laboratory. I copied every page. Don’t ask me what it cost.',
  salon:
    'A wire recording from Lady Pattinson’s party. Listen to the very end.',
  manifests:
    'Manifests from the eastern docks. Follow the crates and you’ll find the HIA.',
}

const CAPTURE_LINES = [
  'A hand from the dark. A cloth over your mouth. The tunnels go quiet.',
  'They knew exactly where to wait. Of course they did.',
  'A torch, a whistle, and a dozen boots on wet brick.',
]

export function createLevel4({
  taskbar,
  board,
  onExit,
  seed = (Math.random() * 2 ** 31) >>> 0,
}) {
  // ---------- What the council table decided ----------
  const o = gameState.outcome ?? {
    informantExposed: false,
    hiaTippedOff: true,
    allyLost: null,
    newcomerHelps: false,
  }
  const helps = o.newcomerHelps
  const informant = gameState.informant

  let level = null
  for (let k = 0; k < 30; k++) {
    level = generateTunnels((seed + k * 911) >>> 0, {
      entry: 'west',
      patrols: 1,
      havens: 4,
    })
    if (level.havens.length >= 3 + (helps ? 1 : 0)) break
  }
  const { map } = level
  const renderer = createTunnelRenderer(level)
  const lighting = createLighting(VIEW_W, VIEW_H)
  const cam = createCamera(VIEW_W, VIEW_H)

  const player = createPlayer(
    tileCentre(level.start.tx),
    tileCentre(level.start.ty),
  )
  player.stones = Math.max(player.stones, 3)
  let stones = []
  const rubble = level.rubble.map((r) => ({
    x: tileCentre(r.tx),
    y: tileCentre(r.ty),
    stones: r.stones,
  }))

  // Who is still with us
  const gone = new Set()
  if (gameState.accused) gone.add(gameState.accused)
  if (gameState.newcomerAdmitted === false) gone.add(gameState.newcomer)
  const available = MEMBER_IDS.filter((id) => !gone.has(id))
  const defaults = HAVEN_ITEMS.map((h) => h.owner)
  const used = new Set()
  const replacement = () =>
    available.find(
      (id) =>
        !used.has(id) &&
        !defaults.includes(id) &&
        !(helps && id === gameState.newcomer),
    )

  // Which safe houses survived
  const order = createRandom(seed ^ 0x51ab).shuffle([0, 1, 2])
  const fate = ['safe', 'safe', 'safe']
  if (o.hiaTippedOff) {
    fate[order[0]] = 'blown'
    fate[order[1]] = 'turned'
  }

  const havens = HAVEN_ITEMS.map((h, k) => {
    // the newcomer, if they are helping, runs their own safe house; someone else keeps this one
    const keeps =
      available.includes(h.owner) &&
      !used.has(h.owner) &&
      !(helps && h.owner === gameState.newcomer)
    let owner = keeps ? h.owner : replacement()
    if (owner) used.add(owner)
    const spot = level.havens[k]
    const state = owner ? fate[k] : 'blown'
    return {
      kind: 'item',
      item: h.item,
      owner,
      state,
      forged: state === 'safe' && owner === informant && !o.informantExposed,
      x: tileCentre(spot.tx),
      y: tileCentre(spot.ty),
      tx: spot.tx,
      ty: spot.ty,
      given: false,
      visited: false,
    }
  })
  if (helps && level.havens[3]) {
    const spot = level.havens[3]
    havens.push({
      kind: 'newcomer',
      owner: gameState.newcomer,
      state: 'safe',
      x: tileCentre(spot.tx),
      y: tileCentre(spot.ty),
      tx: spot.tx,
      ty: spot.ty,
      given: false,
    })
  }

  // People: one in each surviving safe house; the rest in the base, unless it was raided
  const members = []
  for (const h of havens) {
    if (h.state !== 'safe' || !h.owner) continue
    h.member = createMember(MEMBERS[h.owner], {
      x: h.tx + 0.5,
      y: h.ty + 0.5,
      idle: 'still',
    })
    members.push(h.member)
  }
  const raided = o.hiaTippedOff
  if (!raided) {
    for (const id of available) {
      if (havens.some((h) => h.owner === id) || id === informant) continue
      members.push(createMember(MEMBERS[id], level.homes[id]))
    }
  }

  // ---------- The enemy ----------
  const R = level.routeTiles
  const pick = (f) =>
    R[Math.min(R.length - 1, Math.max(0, Math.floor(R.length * f)))]
  const guardDefs = [
    { route: [pick(0.25), pick(0.5)], kind: CAP_OFFICER },
    { route: [pick(0.55), pick(0.8), pick(0.95)], kind: CAP_OFFICER },
    { route: [pick(0.35), pick(0.7)], kind: CAP_OFFICER },
  ]
  let agentCount = o.hiaTippedOff ? 3 : 1
  if (gameState.hiaSuspicion >= 15) agentCount++
  if (gameState.hiaSuspicion >= 30) agentCount++
  const huntable = havens.filter((h) => h.state !== 'turned')
  for (let a = 0; a < agentCount; a++) {
    const h = huntable[a % huntable.length]
    guardDefs.push({
      route: [{ tx: h.tx, ty: h.ty + 3 }, pick(0.2 + ((a * 0.27) % 0.7))],
      kind: HIA_AGENT,
    })
  }
  for (const h of havens) {
    if (h.state === 'turned')
      guardDefs.push({ route: [{ tx: h.tx, ty: h.ty }], kind: HIA_AGENT })
  }
  if (raided) {
    guardDefs.push({
      route: [
        { tx: 70, ty: 27 },
        { tx: 84, ty: 27 },
      ],
      kind: CAP_OFFICER,
    })
    guardDefs.push({
      route: [
        { tx: 78, ty: 17 },
        { tx: 78, ty: 30 },
      ],
      kind: CAP_OFFICER,
    })
  }
  const startX = player.x
  const startY = player.y
  const guards = guardDefs.map((d) => {
    const g = createGuard(
      { route: d.route.map((p) => map.nearestOpen(p.tx, p.ty)) },
      d.kind,
    )
    if (Math.hypot(g.x - startX, g.y - startY) < TILE * 12) g.wait = 6
    return g
  })

  // ---------- State ----------
  const boardSpot = {
    x: tileCentre(level.boardSpot.tx),
    y: tileCentre(level.boardSpot.ty),
  }
  const mid = pick(0.5)
  const chalk = [
    { x: player.x, y: player.y, active: true },
    { x: tileCentre(mid.tx), y: tileCentre(mid.ty), active: false },
  ]
  let checkpoint = { x: player.x, y: player.y }
  let inBase = false
  let boardVisited = false
  let reveal = 0
  let mode = 'intro'
  let modeTime = 0
  let time = 0
  let dialogue = null
  let banner = null
  let prompt = null
  let captureLine = ''

  const say = (text, seconds = 4, warning = false) => {
    banner = { text: text.toUpperCase(), t: seconds, warning }
  }
  const open = (name, role, lines, then = null) => {
    dialogue = { name, role, lines, i: 0, then }
  }

  if (import.meta.env.DEV) {
    window.__l4 = {
      level,
      map,
      player,
      guards,
      havens,
      members,
      outcome: o,
      mode: () => mode,
      dialogue: () => dialogue,
      inBase: () => inBase,
    }
  }

  // ---------- Taskbar ----------
  const countHere = () =>
    HAVEN_ITEMS.filter((h) => gameState.hasEvidence(h.item)).length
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
  const showFracture = () =>
    modal.open('The Fracture', `${fractureSVG()}<p>${fractureSummary()}</p>`)
  const showObjectives = () => {
    modal.open(
      'Objectives',
      `<p class="stamp">LEVEL 4 · THE TUNNELS</p>
      <ul>
        <li>Visit the <b>safe houses</b> at the ends of the tunnels. Each friend has kept a document for you (${countHere()}/3 collected).</li>
        <li>Pin everything on the <b>evidence board</b> in the base. This is your last chance to leak before the broadcast.</li>
        <li>Then leave by the base’s east door, for the docks.</li>
        <li>CAP sweep teams carry torches. <b>HIA agents</b> carry nothing: watch for the glow of a cigarette.</li>
      </ul>`,
    )
  }
  const showPause = () => {
    modal.open(
      'Paused',
      `<ul>
        <li><kbd>W A S D</kbd> or arrow keys: move · <kbd>Shift</kbd>: sneak</li>
        <li><kbd>E</kbd>: talk, take, use · <kbd>Click</kbd>: throw a stone</li>
        <li>Keep still or sneak in an <b>alcove</b> to hide</li>
      </ul>`,
      { closeLabel: 'Resume' },
    )
  }

  // ---------- Helpers ----------
  function restart() {
    player.x = checkpoint.x
    player.y = checkpoint.y
    player.still = 1
    player.stones = Math.max(player.stones, 3)
    stones = []
    guards.forEach((g) => {
      g.reset()
      if (Math.hypot(g.x - checkpoint.x, g.y - checkpoint.y) < TILE * 12)
        g.wait = 5
    })
    cam.follow(player, map.pxW, map.pxH, 0, true)
    mode = 'play'
    say('The water drips. Somewhere, a whistle.')
  }

  function visitHaven(h) {
    const def = h.owner ? MEMBERS[h.owner] : null
    if (h.kind === 'newcomer') {
      if (h.given)
        return open(def.name, def.role, ['Go on. I’ll keep watch from here.'])
      h.given = true
      return open(
        def.name,
        def.role,
        [
          'I knew they’d come. I’ve been watching them all night — every one of them.',
          'Rest here if you need to. And take these. Now you’ll see what I see.',
        ],
        () => {
          checkpoint = { x: h.x, y: h.y }
          player.stones = MAX_STONES
          reveal = REVEAL_TIME
          sfx.checkpoint()
          say('The HIA agents are marked, for a little while.', 4, true)
        },
      )
    }
    if (h.state === 'blown') {
      h.visited = true
      return open('A safe house', '', [
        'Turned over. Bedding slashed, a candle still warm, a tin of soup kicked across the floor.',
        'Whatever was kept here is gone.',
      ])
    }
    if (h.state === 'turned') {
      h.visited = true
      return open('A safe house', '', [
        'Empty. Too tidy. Whoever lived here is gone — and someone else has been waiting.',
      ])
    }
    if (h.given)
      return open(def.name, def.role, [
        'Go. The docks are east, past the base. Get it on the air.',
      ])
    open(
      def.name,
      def.role,
      [
        'You made it. They came through here an hour ago. I hid this behind the stones.',
        ITEM_LINES[h.item],
      ],
      () => {
        h.given = true
        gameState.addEvidence(h.item)
        if (h.forged && !gameState.forgeries.includes(h.item))
          gameState.forgeries.push(h.item)
        sfx.pickup()
        say(`Evidence: ${EVIDENCE[h.item].name}`, 4, true)
      },
    )
  }

  function leave() {
    mode = 'complete'
    modeTime = 0
    sfx.checkpoint()
  }

  // ---------- Scene ----------
  return {
    enter() {
      ambience.drips(true)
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
      ambience.drips(false)
      taskbar.showBell(true)
    },

    update(dt) {
      time += dt
      modeTime += dt
      taskbar.update(dt)
      if (modal.isOpen || board.isOpen) return
      if (banner && (banner.t -= dt) <= 0) banner = null

      if (mode === 'intro') {
        cam.follow(player, map.pxW, map.pxH, dt)
        if (input.wasPressed('enter')) {
          mode = 'play'
          say(
            o.hiaTippedOff
              ? 'They are in the tunnels. Move carefully.'
              : 'Quiet. For now.',
            4,
            o.hiaTippedOff,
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

      if (dialogue) {
        if (input.wasPressed('e', 'enter', ' ')) {
          dialogue.i++
          if (dialogue.i >= dialogue.lines.length) {
            const then = dialogue.then
            dialogue = null
            then?.()
          }
        }
        return
      }

      if (input.wasPressed('escape', 'p')) {
        showPause()
        return
      }

      player.update(dt, map)
      reveal = Math.max(0, reveal - dt)

      if (!inBase && toTile(player.x) >= BASE.x) {
        inBase = true
        checkpoint = { x: tileCentre(BASE.x + 1), y: player.y }
        sfx.checkpoint()
        say(
          raided
            ? 'The base has been raided. They are still here.'
            : 'The base. Still standing.',
          4,
          true,
        )
      }
      if (inBase && toTile(player.x) < BASE.x) inBase = false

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

      const world = {
        map,
        player,
        noises: noise.list(),
        onSuspicious(g) {
          if (!g._wasSuspicious) sfx.suspicious()
          g._wasSuspicious = true
        },
        onAlert(alerted) {
          sfx.alert()
          say(
            alerted.kind === HIA_AGENT
              ? 'A shape in the dark moves towards you.'
              : 'Torches! They have seen you!',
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
        },
      }
      for (const g of guards) {
        g.update(dt, world)
        if (g.state === 'patrol' || g.state === 'return')
          g._wasSuspicious = false
      }
      noise.clear()

      for (const g of guards) {
        if (
          g.state === 'alert' &&
          Math.hypot(g.x - player.x, g.y - player.y) < CATCH_DISTANCE
        ) {
          mode = 'capture'
          modeTime = 0
          captureLine =
            CAPTURE_LINES[Math.floor(Math.random() * CAPTURE_LINES.length)]
          sfx.capture()
          cam.shake = 6
          return
        }
      }

      members.forEach((mm) => mm.update(dt, map, player))

      // ---------- What is near you ----------
      prompt = null
      const near = (p, r = REACH) =>
        Math.hypot(p.x - player.x, p.y - player.y) < r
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
      for (const h of havens) {
        if (!near(h, REACH + 6) || (h.state === 'turned' && !near(h, 12)))
          continue
        const who = h.member ? h.member.def.name.split(' ')[0] : null
        prompt = {
          x: h.x,
          y: h.y - 12,
          text: who ? `E — talk to ${who}` : 'E — look around',
        }
        if (input.wasPressed('e')) visitHaven(h)
      }
      if (inBase && near(boardSpot, REACH + 6)) {
        prompt = {
          x: boardSpot.x,
          y: boardSpot.y - 18,
          text: 'E — the evidence board',
        }
        if (input.wasPressed('e')) {
          boardVisited = true
          gameState.boardUnlocked = true
          taskbar.enable('fracture', true)
          board.open()
        }
      }
      if (inBase && !raided && !prompt) {
        const mm = members.find(
          (x) => !havens.some((h) => h.member === x) && near(x),
        )
        if (mm) {
          prompt = {
            x: mm.x,
            y: mm.y,
            text: `E — talk to ${mm.def.name.split(' ')[0]}`,
          }
          if (input.wasPressed('e'))
            open(mm.def.name, mm.def.role, [
              'Go. The docks are east, past the door. Get it on the air.',
            ])
        }
      }
      if (!prompt && map.isHiding(toTile(player.x), toTile(player.y))) {
        prompt = {
          x: player.x,
          y: player.y,
          text: player.hidden ? 'Hidden' : 'Keep still to hide',
        }
      }

      chalk.forEach((c, k) => {
        if (k > 0 && !c.active && near(c, 20)) {
          c.active = true
          checkpoint = { x: c.x, y: c.y }
          sfx.checkpoint()
          say('A friend’s chalk mark. If caught, you start here.', 4, true)
        }
      })

      // ---------- The door to the docks ----------
      if (map.get(toTile(player.x), toTile(player.y)) === T.EXIT) {
        player.x -= TILE
        if (boardVisited) leave()
        else {
          modal.open(
            'The east door',
            '<p>Beyond this door: the docks, and the ship. You will not see the evidence board again.</p>',
            {
              choices: [
                { label: 'Go back to the board', value: false },
                { label: 'Leave for the docks', value: true },
              ],
              then: (go) => go && leave(),
            },
          )
        }
      }

      cam.follow(player, map.pxW, map.pxH, dt)

      const anyAlert = guards.some((g) => g.state === 'alert')
      const anySus = guards.some(
        (g) => g.state === 'suspicious' || g.state === 'search',
      )
      taskbar.alert(
        anyAlert
          ? 'alerted'
          : anySus
            ? 'suspicious'
            : player.hidden
              ? 'hidden'
              : 'unseen',
      )
      taskbar.evidence(gameState.evidence.length, 13)
      taskbar.stones(player.stones, MAX_STONES)
    },

    render(ctx) {
      const off = cam.offset()
      const view = { x: off.x, y: off.y, viewW: VIEW_W, viewH: VIEW_H }

      renderer.drawBase(ctx, view)
      for (const h of havens) drawHaven(ctx, h, view)
      for (const r of rubble)
        if (r.stones > 0) drawRubble(ctx, r.x - view.x, r.y - view.y, r.stones)
      for (const c of chalk)
        drawChalk(ctx, c.x - view.x, c.y - view.y, c.active)
      stones.forEach((s) => s.draw(ctx, view))
      for (const g of guards)
        if (g.kind === CAP_OFFICER) g.drawCone(ctx, view, map)
      for (const g of guards) g.draw(ctx, view, time)
      for (const mm of members) mm.draw(ctx, view)
      player.draw(ctx, view, time)

      // ---------- Light: torches, candles, and the cigarettes of men who should not be here ----------
      const lights = [{ x: player.x, y: player.y, radius: 118, strength: 0.9 }]
      for (const g of guards) {
        if (g.kind === CAP_OFFICER) {
          lights.push({
            x: g.x,
            y: g.y,
            radius: TORCH_RANGE,
            strength: 1,
            colour: 'searchlight',
            cone: conePoints(map, g, TORCH_RANGE, 14),
          })
          lights.push({ x: g.x, y: g.y, radius: 26, strength: 0.6 })
        } else {
          const glow = 0.45 + 0.25 * Math.sin(time * 2 + g.x)
          lights.push({
            x: g.x + 3,
            y: g.y - 2,
            radius: 18,
            strength: glow,
            colour: 'regime-red',
          })
        }
      }
      for (const h of havens) {
        if (h.state === 'blown') continue
        lights.push({
          x: h.x,
          y: h.y,
          radius: h.state === 'turned' ? 40 : 70,
          strength: 0.75,
          colour: 'resistance-amber',
        })
      }
      for (const l of level.lamps) {
        if (l.base && raided && l.tx !== 77) continue // the raid put most of the base lamps out
        const flicker = l.base ? 1 : 0.85 + Math.sin(time * 7 + l.tx) * 0.08
        lights.push({
          x: tileCentre(l.tx),
          y: tileCentre(l.ty),
          radius: l.radius,
          strength: l.strength * flicker,
          colour: l.colour,
        })
      }
      if (!raided) {
        lights.push({
          x: tileCentre(BASE.x + BASE.w / 2),
          y: tileCentre(BASE.y + BASE.h / 2),
          radius: 360,
          strength: 0.7,
          colour: 'resistance-amber',
        })
      }
      lighting.render(ctx, view, lights, 0.9)

      // HIA agents' view, faintly, so the dark is dangerous but readable
      for (const g of guards) {
        if (g.kind !== HIA_AGENT) continue
        const pts = conePoints(
          map,
          g,
          g.viewRange ?? HIA_AGENT.range,
          12,
          HIA_AGENT.half,
        )
        ctx.fillStyle = withAlpha(
          palette.get(g.state === 'alert' ? 'regime-red' : 'concrete-300'),
          g.state === 'patrol' ? 0.05 : 0.1,
        )
        ctx.beginPath()
        ctx.moveTo(pts[0][0] - view.x, pts[0][1] - view.y)
        for (let k = 1; k < pts.length; k++)
          ctx.lineTo(pts[k][0] - view.x, pts[k][1] - view.y)
        ctx.closePath()
        ctx.fill()
      }
      // the newcomer's gift: every agent marked for a while
      if (reveal > 0) {
        ctx.save()
        ctx.globalAlpha = Math.min(1, reveal / 2)
        for (const g of guards) {
          if (g.kind !== HIA_AGENT) continue
          ctx.strokeStyle = palette.get('resistance-amber')
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(
            g.x - view.x,
            g.y - view.y,
            11 + Math.sin(time * 5) * 2,
            0,
            Math.PI * 2,
          )
          ctx.stroke()
        }
        ctx.restore()
      }

      if (inBase) {
        ctx.font = `13px ${fonts.mono}`
        ctx.textAlign = 'center'
        for (const mm of members) {
          if (Math.hypot(mm.x - player.x, mm.y - player.y) < TILE * 7) {
            ctx.fillStyle = withAlpha(palette.get('paper'), 0.8)
            ctx.fillText(
              mm.def.name.split(' ')[0],
              mm.x - view.x,
              mm.y - view.y - 12,
            )
          }
        }
      }

      if (
        mode === 'play' &&
        !dialogue &&
        input.mouse.inside &&
        player.stones > 0 &&
        !modal.isOpen &&
        !board.isOpen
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

      if (prompt && mode === 'play' && !dialogue) {
        ctx.font = `14px ${fonts.mono}`
        ctx.textAlign = 'center'
        ctx.fillStyle = palette.get('paper')
        ctx.fillText(prompt.text, prompt.x - view.x, prompt.y - view.y - 16)
      }

      if (banner && mode === 'play') drawBanner(ctx)
      if (dialogue) drawDialogue(ctx)
      if (mode === 'intro') drawIntro(ctx)
      if (mode === 'capture') drawCapture(ctx)
      if (mode === 'complete') drawComplete(ctx)
    },
  }

  // ---------- Drawing ----------
  function drawHaven(ctx, h, view) {
    const x = h.x - view.x
    const y = h.y - view.y
    if (x < -60 || y < -60 || x > VIEW_W + 60 || y > VIEW_H + 60) return
    // bedroll and candle; slashed and scattered if the place was turned over
    ctx.fillStyle = palette.get(
      h.state === 'blown' ? 'concrete-700' : 'base-rug',
    )
    ctx.fillRect(x - 14, y + 6, 22, 10)
    if (h.state === 'blown') {
      ctx.fillStyle = palette.get('soot')
      ctx.fillRect(x - 10, y + 9, 14, 2)
      ctx.fillStyle = palette.get('concrete-500')
      ctx.fillRect(x + 12, y - 10, 5, 6)
    } else {
      ctx.fillStyle = palette.get('paper')
      ctx.fillRect(x + 12, y - 12, 3, 5)
      ctx.fillStyle = palette.get('resistance-amber')
      ctx.fillRect(x + 12, y - 15, 3, 3)
    }
  }

  function drawDialogue(ctx) {
    const x = 160
    const y = VIEW_H - 170
    const w = VIEW_W - 320
    const h = 140
    ctx.save()
    ctx.fillStyle = 'rgba(28,29,27,0.92)'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.fillRect(x, y, 4, h)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = palette.get('paper')
    ctx.font = `700 26px ${fonts.title}`
    ctx.fillText(dialogue.name, x + 28, y + 40)
    if (dialogue.role) {
      const nameW = ctx.measureText(dialogue.name).width
      ctx.font = `15px ${fonts.mono}`
      ctx.fillStyle = palette.get('paper-dim')
      ctx.fillText(dialogue.role.toUpperCase(), x + 40 + nameW, y + 38)
    }
    ctx.font = `500 24px ${fonts.main}`
    ctx.fillStyle = palette.get('paper')
    wrap(ctx, dialogue.lines[dialogue.i], x + 28, y + 76, w - 56, 28)
    ctx.font = `14px ${fonts.mono}`
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.textAlign = 'right'
    const more = dialogue.i < dialogue.lines.length - 1 || dialogue.then
    ctx.fillText(more ? 'E — CONTINUE' : 'E — CLOSE', x + w - 20, y + h - 14)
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
    ctx.fillText('LEVEL 4', VIEW_W / 2, 150)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `700 76px ${fonts.title}`
    ctx.fillText('The Tunnels', VIEW_W / 2, 230)
    ctx.font = `italic 500 28px ${fonts.main}`
    ctx.fillStyle = palette.get('paper-dim')
    const story = o.informantExposed
      ? 'The traitor is gone. The tunnels are watched, but not swarming.'
      : !o.hiaTippedOff
        ? 'The stranger you turned away never saw inside. Your caution kept the tunnels quiet.'
        : o.allyLost
          ? 'You sent the wrong one away. Someone talked, and they have come in force.'
          : 'Someone talked. The tunnels are crawling with them.'
    ctx.fillText(story, VIEW_W / 2, 290)
    ctx.font = `500 22px ${fonts.main}`
    ctx.fillStyle = palette.get('paper')
    ctx.fillText(
      'Visit the safe houses. Pin everything on the board. Then east, to the docks.',
      VIEW_W / 2,
      360,
    )
    ctx.fillText(
      'CAP teams carry torches. HIA agents carry only cigarettes.',
      VIEW_W / 2,
      394,
    )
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
    if (modeTime > 1.2) blink(ctx, 'PRESS ENTER — TRY AGAIN', 440)
  }

  function drawComplete(ctx) {
    const a = Math.min(1, modeTime / 0.8)
    card(ctx, 0.9 * a)
    ctx.globalAlpha = a
    ctx.fillStyle = palette.get('resistance-amber')
    ctx.font = `700 64px ${fonts.title}`
    ctx.fillText('To the Docks', VIEW_W / 2, 220)
    ctx.fillStyle = palette.get('paper')
    ctx.font = `italic 500 28px ${fonts.main}`
    ctx.fillText(
      'Salt on the air. Cranes against the sky. And far out, a ship that should not be there.',
      VIEW_W / 2,
      280,
    )
    ctx.font = `20px ${fonts.mono}`
    const leaks = Object.keys(gameState.leaked).length
    ctx.fillText(
      `DOCUMENTS: ${gameState.evidence.length} OF 13    ·    LEAKS: ${leaks}    ·    BONDS BROKEN: ${brokenCount()} OF 3`,
      VIEW_W / 2,
      340,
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
