// Your boat: a stolen harbour skiff with an outboard and a pair of oars.
// W: the motor (fast, and loud). Shift + W: the oars (slow, and silent).
// A / D: steer. S: back water. Let go and the current takes you.
// Drifting quietly in thick fog, nobody can see you.

import { TILE } from '../core/display.js'
import { input } from '../core/input.js'
import { palette } from '../core/palette.js'
import { sfx } from '../core/audio.js'
import { noise } from '../systems/noise.js'
import { withAlpha } from '../world/mapRenderer.js'
import { drawHull } from '../world/seaRenderer.js'

export const MOTOR_SPEED = 100
export const OAR_SPEED = 42
const ENGINE_NOISE = 10 * TILE
const ENGINE_EVERY = 0.3
const BUMP_NOISE = 6 * TILE
const LENGTH = 26
const BEAM = 11

export function createBoat(level, x, y, heading = 0) {
  const { boatBlocked, currentAt, fogAt } = level
  const blockedPx = (px, py) =>
    boatBlocked(Math.floor(px / TILE), Math.floor(py / TILE))

  const b = {
    x,
    y,
    heading,
    speed: 0, // along the heading
    motor: false,
    rowing: false,
    hidden: false,
    fog: 0,
    still: 0,
    engineTimer: 0,
    oarTimer: 0,
    wake: [],

    place(px, py, h) {
      b.x = px
      b.y = py
      b.heading = h
      b.speed = 0
      b.wake = []
    },

    hits(px, py, h) {
      const cx = Math.cos(h)
      const cy = Math.sin(h)
      const l = LENGTH / 2 - 1
      const w = BEAM / 2 - 1
      return [
        [px + cx * l, py + cy * l],
        [px - cx * l, py - cy * l],
        [px - cy * w, py + cx * w],
        [px + cy * w, py - cx * w],
        [px, py],
      ].some(([qx, qy]) => blockedPx(qx, qy))
    },

    update(dt, time) {
      let turn = 0
      if (input.isDown('a', 'arrowleft')) turn -= 1
      if (input.isDown('d', 'arrowright')) turn += 1
      const ahead = input.isDown('w', 'arrowup')
      const back = input.isDown('s', 'arrowdown')
      const quiet = input.isDown('shift')
      b.motor = ahead && !quiet
      b.rowing = (ahead && quiet) || back

      // steering bites harder with way on; oars can turn you on the spot, slowly
      const grip = 0.9 + Math.min(1, Math.abs(b.speed) / 60) * 1.4
      const nh = b.heading + turn * grip * dt
      if (!b.hits(b.x, b.y, nh)) b.heading = nh

      const target = b.motor
        ? MOTOR_SPEED
        : ahead
          ? OAR_SPEED
          : back
            ? -OAR_SPEED * 0.5
            : 0
      const accel = b.motor ? 70 : ahead || back ? 45 : 22
      if (b.speed < target) b.speed = Math.min(target, b.speed + accel * dt)
      else b.speed = Math.max(target, b.speed - accel * dt)

      const cur = currentAt(b.x, b.y, time)
      const vx = Math.cos(b.heading) * b.speed + cur.x
      const vy = Math.sin(b.heading) * b.speed + cur.y
      const nx = b.x + vx * dt
      const ny = b.y + vy * dt
      if (!b.hits(nx, ny, b.heading)) {
        b.x = nx
        b.y = ny
      } else if (!b.hits(nx, b.y, b.heading)) {
        b.x = nx
        b.speed *= 0.9
      } else if (!b.hits(b.x, ny, b.heading)) {
        b.y = ny
        b.speed *= 0.9
      } else {
        if (Math.abs(b.speed) > 30) {
          sfx.bump()
          noise.emit(b.x, b.y, BUMP_NOISE, 'bump')
        }
        b.speed *= -0.25
      }
      // unstick if the current has pinned you against something
      if (b.hits(b.x, b.y, b.heading)) {
        for (const [ox, oy] of [
          [0, -2],
          [0, 2],
          [-2, 0],
          [2, 0],
        ]) {
          if (!b.hits(b.x + ox, b.y + oy, b.heading)) {
            b.x += ox
            b.y += oy
            break
          }
        }
      }

      // noise
      if (b.motor) {
        b.engineTimer -= dt
        if (b.engineTimer <= 0) {
          b.engineTimer = ENGINE_EVERY
          noise.emit(b.x, b.y, ENGINE_NOISE, 'engine')
        }
      } else b.engineTimer = 0
      if (b.rowing) {
        b.oarTimer -= dt
        if (b.oarTimer <= 0) {
          b.oarTimer = 1.1
          sfx.oar()
        }
      }

      b.fog = fogAt(b.x, b.y, time)
      b.still = Math.abs(b.speed) < 25 && !b.motor ? b.still + dt : 0
      b.hidden = b.fog > 0.55 && !b.motor && Math.abs(b.speed) < 30

      // wake
      if (Math.abs(b.speed) > 12) {
        b.wake.push({
          x: b.x - Math.cos(b.heading) * 13,
          y: b.y - Math.sin(b.heading) * 13,
          t: 0,
          big: b.motor,
        })
      }
      for (const w of b.wake) w.t += dt
      b.wake = b.wake.filter((w) => w.t < (w.big ? 1.4 : 0.8))
    },

    draw(ctx, view, time) {
      for (const w of b.wake) {
        const k = w.t / (w.big ? 1.4 : 0.8)
        ctx.strokeStyle = withAlpha(palette.get('paper'), (1 - k) * 0.3)
        ctx.beginPath()
        ctx.arc(w.x - view.x, w.y - view.y, 2 + k * (w.big ? 10 : 5), 0, 7)
        ctx.stroke()
      }
      const x = Math.round(b.x - view.x)
      const y = Math.round(b.y - view.y)
      ctx.save()
      ctx.globalAlpha = b.hidden ? 0.55 : 1
      const bob = Math.sin(time * 2.4) * 0.03
      drawHull(
        ctx,
        x,
        y,
        b.heading + bob,
        LENGTH,
        BEAM,
        palette.get('paper-dim'),
        palette.get('base-wood'),
      )
      ctx.translate(x, y)
      ctx.rotate(b.heading + bob)
      // thwarts
      ctx.fillStyle = palette.get('soot')
      ctx.fillRect(-2, -4, 2, 8)
      ctx.fillRect(6, -3, 2, 6)
      // the outboard at the stern
      ctx.fillStyle = palette.get('concrete-700')
      ctx.fillRect(-16, -2, 4, 4)
      // oars, when rowing
      if (b.rowing) {
        const sweep = Math.sin(time * 6) * 0.5
        ctx.strokeStyle = palette.get('base-wood')
        ctx.lineWidth = 1.5
        for (const s of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(0, s * 4)
          ctx.lineTo(-Math.sin(sweep) * 6, s * 13)
          ctx.stroke()
        }
      }
      ctx.restore()
      // you, hunched in the stern: a dark hood
      ctx.save()
      ctx.globalAlpha = b.hidden ? 0.55 : 1
      const px = x - Math.cos(b.heading) * 4
      const py = y - Math.sin(b.heading) * 4
      ctx.fillStyle = '#121312'
      ctx.beginPath()
      ctx.arc(px, py, 3.5, 0, 7)
      ctx.fill()
      ctx.strokeStyle = palette.get('resistance-amber')
      ctx.globalAlpha *= 0.5 + Math.sin(time * 3) * 0.15
      ctx.beginPath()
      ctx.arc(x, y, 16, 0, 7)
      ctx.stroke()
      ctx.restore()
    },
  }
  return b
}
