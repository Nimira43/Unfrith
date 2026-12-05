// A wall-mounted security camera. Sweeps back and forth; if it holds you in view
// for long enough it raises the alarm. It cannot catch you, but it can send others.

import { TILE } from '../core/display.js'
import { palette } from '../core/palette.js'
import { canSee, conePoints } from '../ai/vision.js'
import { withAlpha } from '../world/mapRenderer.js'

export const CAMERA_RANGE = 150
export const CAMERA_HALF = 0.3
const SPOT_TIME = 0.7 // seconds in view before it reports you

export function createSecurityCamera(def) {
  const mountX = def.tx * TILE + TILE / 2
  const mountY = def.ty * TILE + TILE / 2
  // the lens sits just out from the wall, in the direction it faces
  const x = mountX + Math.cos(def.base) * 9
  const y = mountY + Math.sin(def.base) * 9

  const c = {
    x,
    y,
    angle: def.base,
    seen: 0,
    sees: false,
    cooldown: 0,

    update(dt, { map, player, on, time, onSpot }) {
      c.angle = def.base + Math.sin(time * def.speed + def.phase) * def.sweep
      c.cooldown = Math.max(0, c.cooldown - dt)
      if (!on) {
        c.sees = false
        c.seen = 0
        return
      }
      c.sees =
        !player.hidden &&
        canSee(map, c, player.x, player.y, CAMERA_RANGE, CAMERA_HALF)
      c.seen = c.sees ? c.seen + dt : Math.max(0, c.seen - dt)
      if (c.seen >= SPOT_TIME && c.cooldown <= 0) {
        c.cooldown = 8
        c.seen = 0
        onSpot(c, player.x, player.y)
      }
    },

    draw(ctx, cam, map, on) {
      if (on) {
        const pts = conePoints(map, c, CAMERA_RANGE, 14, CAMERA_HALF)
        ctx.fillStyle = withAlpha(
          palette.get('regime-red'),
          c.sees ? 0.22 : 0.09,
        )
        ctx.beginPath()
        ctx.moveTo(pts[0][0] - cam.x, pts[0][1] - cam.y)
        for (let k = 1; k < pts.length; k++)
          ctx.lineTo(pts[k][0] - cam.x, pts[k][1] - cam.y)
        ctx.closePath()
        ctx.fill()
      }
      // the camera body on its bracket
      ctx.save()
      ctx.translate(mountX - cam.x, mountY - cam.y)
      ctx.rotate(c.angle)
      ctx.fillStyle = palette.get('concrete-300')
      ctx.fillRect(0, -3, 11, 6)
      ctx.fillStyle = palette.get('soot')
      ctx.fillRect(9, -2, 3, 4)
      ctx.restore()
      ctx.fillStyle = on
        ? palette.get('regime-red')
        : palette.get('concrete-700')
      ctx.fillRect(mountX - cam.x - 1, mountY - cam.y - 1, 3, 3)
    },
  }
  return c
}
