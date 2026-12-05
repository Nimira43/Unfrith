// A CAP patrol launch. Loops its route with a bow light (some sweep a searchlight side to side).
// It hears engines and splashes; it sees you if its light finds you and the fog allows.
// Once it has you, it gives chase, faster than oars and a touch faster than your motor.
// Break its line of sight and go quiet, and it will search, then give up.

import { palette } from '../core/palette.js'
import { angleDiff, conePoints } from '../ai/vision.js'
import { findPath } from '../world/pathfinding.js'
import { tileCentre, toTile } from '../world/tilemap.js'
import { drawHull } from '../world/seaRenderer.js'

export const LAUNCH_RANGE = 190
export const LAUNCH_HALF = 0.4
export const LAUNCH_CATCH = 22
const SPEEDS = { patrol: 50, search: 66, chase: 104, return: 58 }
const CLOSE_SENSE = 34
const SEARCH_TIME = 9
const LOSE_TIME = 3.5

export function createLaunch(def, level) {
  const { nav, map } = level
  const route = def.route.map((p) => nearestWater(nav, p.tx, p.ty))
  const L = {
    x: 0,
    y: 0,
    heading: 0,
    beam: 0,
    speed: 0,
    state: 'patrol',
    suspicion: 0,
    sees: false,
    lastSeen: null,
    unseen: 0,
    path: [],
    routeIndex: 0,
    repath: 0,
    searchTimer: 0,
    wait: 0,
    searchlight: def.searchlight,
    range: LAUNCH_RANGE,

    reset() {
      L.x = tileCentre(route[0].tx)
      L.y = tileCentre(route[0].ty)
      L.routeIndex = 1 % route.length
      L.state = 'patrol'
      L.suspicion = 0
      L.path = []
      L.lastSeen = null
      L.speed = 0
      L.wait = 0
      const n = route[L.routeIndex]
      L.heading = Math.atan2(tileCentre(n.ty) - L.y, tileCentre(n.tx) - L.x)
      L.beam = L.heading
    },

    // send it to look at a spot (a noise, or a sighting someone else radioed in)
    investigate(x, y, urgent = false) {
      if (L.state === 'chase') return
      L.state = urgent ? 'chase' : 'search'
      L.lastSeen = { x, y }
      L.searchTimer = SEARCH_TIME
      L.unseen = urgent ? LOSE_TIME - 1 : 0
      L.repath = 0
      L.path = []
    },

    // world: { target, time, noises, onSpot(launch) }
    update(dt, world) {
      const { target, time } = world
      const dx = target.x - L.x
      const dy = target.y - L.y
      const dist = Math.hypot(dx, dy)
      const fog = level.fogAt(target.x, target.y, time)
      const myFog = level.fogAt(L.x, L.y, time)
      const chasing = L.state === 'chase'
      L.range =
        LAUNCH_RANGE *
        (1 - 0.7 * Math.max(fog, myFog * 0.6)) *
        (chasing ? 1.3 : 1)

      // ---------- Perception ----------
      const inBeam =
        Math.abs(angleDiff(L.beam, Math.atan2(dy, dx))) <=
        LAUNCH_HALF * (chasing ? 1.6 : 1)
      L.sees =
        (!target.hidden || (chasing && dist < CLOSE_SENSE * 1.5)) &&
        dist < L.range &&
        (inBeam || dist < CLOSE_SENSE) &&
        map.lineOfSight(L.x, L.y, target.x, target.y)

      if (L.sees) {
        L.suspicion = Math.min(
          1,
          L.suspicion + (0.45 + 1.5 * Math.max(0, 1 - dist / L.range)) * dt,
        )
        L.lastSeen = { x: target.x, y: target.y }
        L.unseen = 0
      } else {
        L.unseen += dt
        if (!chasing) L.suspicion = Math.max(0, L.suspicion - 0.25 * dt)
      }
      if (!chasing) {
        for (const n of world.noises) {
          if (n.source === 'step') continue
          if (Math.hypot(n.x - L.x, n.y - L.y) <= n.radius * 1.4) {
            L.investigate(n.x, n.y)
            L.suspicion = Math.max(L.suspicion, 0.35)
          }
        }
      }
      if (!chasing && L.suspicion >= 1) {
        L.state = 'chase'
        L.repath = 0
        world.onSpot(L)
      }

      // ---------- Behaviour ----------
      let goal = null
      let speed = SPEEDS[L.state]
      switch (L.state) {
        case 'patrol': {
          const wp = route[L.routeIndex]
          if (toTile(L.x) === wp.tx && toTile(L.y) === wp.ty) {
            L.routeIndex = (L.routeIndex + 1) % route.length
            L.path = []
          }
          goal = route[L.routeIndex]
          break
        }
        case 'chase':
          if (L.unseen > LOSE_TIME) {
            L.state = 'search'
            L.searchTimer = SEARCH_TIME
            L.suspicion = 0.5
            L.path = []
          }
          goal = L.lastSeen && {
            tx: toTile(L.lastSeen.x),
            ty: toTile(L.lastSeen.y),
          }
          break
        case 'search':
          L.searchTimer -= dt
          if (L.searchTimer <= 0) {
            L.state = 'return'
            L.path = []
            L.suspicion = Math.min(L.suspicion, 0.2)
            break
          }
          if (!L.path.length && L.lastSeen) {
            // circle the last place you were seen
            const a = time * 0.8 + L.x
            goal = {
              tx: toTile(L.lastSeen.x + Math.cos(a) * 70),
              ty: toTile(L.lastSeen.y + Math.sin(a) * 70),
            }
          }
          break
        case 'return': {
          const wp = route[L.routeIndex]
          goal = wp
          if (Math.hypot(tileCentre(wp.tx) - L.x, tileCentre(wp.ty) - L.y) < 24)
            L.state = 'patrol'
          break
        }
      }

      L.repath -= dt
      if (goal && (L.repath <= 0 || !L.path.length)) {
        L.repath = L.state === 'chase' ? 0.6 : 3
        const g = nearestWater(nav, goal.tx, goal.ty)
        L.path =
          findPath(nav, toTile(L.x), toTile(L.y), g.tx, g.ty, 16000) ?? []
        // smooth: skip waypoints we can see straight past
        L.path = L.path.filter((_, k) => k % 2 === 1 || k === L.path.length - 1)
      }

      // steer along the path
      let want = L.heading
      if (L.path.length) {
        const n = L.path[0]
        const nx = tileCentre(n.tx)
        const ny = tileCentre(n.ty)
        if (Math.hypot(nx - L.x, ny - L.y) < 12) L.path.shift()
        want = Math.atan2(ny - L.y, nx - L.x)
      } else speed = 0
      if (L.state === 'chase' && L.sees && dist < 60) {
        want = Math.atan2(dy, dx)
        speed = SPEEDS.chase
      }
      const turn = angleDiff(L.heading, want)
      L.heading += Math.max(-2.4 * dt, Math.min(2.4 * dt, turn))
      // slow for tight turns
      const target_ = speed * (Math.abs(turn) > 1.2 ? 0.45 : 1)
      L.speed += Math.max(-80 * dt, Math.min(60 * dt, target_ - L.speed))
      const nx = L.x + Math.cos(L.heading) * L.speed * dt
      const ny = L.y + Math.sin(L.heading) * L.speed * dt
      if (!nav.isSolid(toTile(nx), toTile(ny))) {
        L.x = nx
        L.y = ny
      } else {
        L.speed *= 0.3
        L.path = []
        L.repath = 0
      }

      // the light: sweeps on patrol, holds you in the chase
      let beamWant = L.heading
      if (L.searchlight && L.state === 'patrol')
        beamWant = L.heading + Math.sin(time * 0.9 + L.x * 0.01) * 0.95
      if (L.state === 'search')
        beamWant = L.heading + Math.sin(time * 1.6) * 1.2
      if (L.sees) beamWant = Math.atan2(dy, dx)
      L.beam += Math.max(-3 * dt, Math.min(3 * dt, angleDiff(L.beam, beamWant)))
    },

    lights() {
      const fx = L.x + Math.cos(L.heading) * 14
      const fy = L.y + Math.sin(L.heading) * 14
      const hunting = L.state === 'chase'
      return [
        {
          x: fx,
          y: fy,
          radius: L.range,
          strength: 1,
          colour: hunting ? 'regime-red' : 'searchlight',
          cone: conePoints(
            map,
            { x: fx, y: fy, angle: L.beam },
            L.range,
            14,
            LAUNCH_HALF * (hunting ? 1.6 : 1),
          ),
        },
        { x: L.x, y: L.y, radius: 34, strength: 0.6 },
      ]
    },

    draw(ctx, view, time) {
      const x = Math.round(L.x - view.x)
      const y = Math.round(L.y - view.y)
      if (x < -60 || y < -60 || x > view.viewW + 60 || y > view.viewH + 60)
        return
      drawHull(
        ctx,
        x,
        y,
        L.heading,
        34,
        14,
        palette.get('concrete-900'),
        palette.get('concrete-700'),
      )
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(L.heading)
      ctx.fillStyle = palette.get('concrete-500') // wheelhouse
      ctx.fillRect(-6, -4, 10, 8)
      ctx.fillStyle = palette.get('regime-red')
      ctx.fillRect(-14, -1, 8, 2) // CAP stripe
      if (L.state === 'chase' && Math.floor(time * 6) % 2)
        ctx.fillRect(-3, -2, 4, 4) // flashing light
      ctx.restore()
      if (L.state === 'search' || (L.state === 'patrol' && L.suspicion > 0.3)) {
        ctx.fillStyle = palette.get('resistance-amber')
        ctx.font = '700 14px monospace'
        ctx.textAlign = 'center'
        ctx.fillText('?', x, y - 14)
      } else if (L.state === 'chase') {
        ctx.fillStyle = palette.get('regime-red')
        ctx.font = '700 14px monospace'
        ctx.textAlign = 'center'
        ctx.fillText('!', x, y - 14)
      }
    },
  }
  L.reset()
  return L
}

function nearestWater(nav, tx, ty) {
  if (!nav.isSolid(tx, ty)) return { tx, ty }
  for (let r = 1; r < 30; r++) {
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue
        if (!nav.isSolid(tx + ox, ty + oy)) return { tx: tx + ox, ty: ty + oy }
      }
    }
  }
  return { tx, ty }
}
