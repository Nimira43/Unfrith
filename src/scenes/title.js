// Title screen: the game's name under a sweeping searchlight, with rain.

import { palette, fonts } from '../core/palette.js'
import { FRAME_W } from '../core/display.js'
import { STAGES } from '../systems/save.js'

const W = FRAME_W
const H = 640
const RAIN_DROPS = 220

export function createTitleScene({ taskbar, onStart, onContinue, getSave }) {
  let time = 0
  let rain = []
  let save = null
  let choice = 0 // 0: continue, 1: new game
  let confirming = false

  const onKey = (e) => {
    const k = e.key.toLowerCase()
    if (!save) {
      if (k === 'enter') onStart()
      return
    }
    if (confirming) {
      if (k === 'enter') onStart()
      else if (k === 'escape' || k === 'backspace') confirming = false
      return
    }
    if (['arrowup', 'arrowdown', 'w', 's'].includes(k)) choice = 1 - choice
    else if (k === 'enter') {
      if (choice === 0) onContinue()
      else confirming = true
    }
  }

  return {
    enter() {
      rain = Array.from({ length: RAIN_DROPS }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 8 + Math.random() * 14,
        speed: 520 + Math.random() * 380,
      }))
      save = getSave ? getSave() : null
      choice = 0
      confirming = false
      window.addEventListener('keydown', onKey)
      taskbar.mode('title')
      taskbar.status(save ? 'ORDERS ON FILE' : 'AWAITING ORDERS')
    },

    exit() {
      window.removeEventListener('keydown', onKey)
    },

    update(dt) {
      time += dt
      for (const d of rain) {
        d.y += d.speed * dt
        d.x -= d.speed * 0.18 * dt // slight wind
        if (d.y > H) {
          d.y = -d.len
          d.x = Math.random() * (W + 120)
        }
      }
    },

    render(ctx) {
      // Background: soot fading to concrete
      const bg = ctx.createLinearGradient(0, 0, 0, H)
      bg.addColorStop(0, palette.get('soot'))
      bg.addColorStop(1, palette.get('concrete-900'))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)

      // The creed, painted large and faded into the wall
      ctx.save()
      ctx.globalAlpha = 0.18
      ctx.fillStyle = palette.get('regime-red-dark')
      ctx.font = `700 92px ${fonts.title}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('OBEY · WORK · WORSHIP', W / 2, 96)
      ctx.restore()

      // Searchlight: a soft cone sweeping left and right from below
      const angle = Math.sin(time * 0.45) * 0.75 - Math.PI / 2
      const ox = W / 2
      const oy = H + 40
      const reach = 820
      const spread = 0.16
      ctx.save()
      const beam = ctx.createRadialGradient(ox, oy, 0, ox, oy, reach)
      beam.addColorStop(0, withAlpha(palette.get('searchlight'), 0.22))
      beam.addColorStop(1, withAlpha(palette.get('searchlight'), 0))
      ctx.fillStyle = beam
      ctx.beginPath()
      ctx.moveTo(ox, oy)
      ctx.lineTo(
        ox + Math.cos(angle - spread) * reach,
        oy + Math.sin(angle - spread) * reach,
      )
      ctx.lineTo(
        ox + Math.cos(angle + spread) * reach,
        oy + Math.sin(angle + spread) * reach,
      )
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // Rain
      ctx.save()
      ctx.strokeStyle = withAlpha(palette.get('concrete-300'), 0.35)
      ctx.lineWidth = 1
      ctx.beginPath()
      for (const d of rain) {
        ctx.moveTo(d.x, d.y)
        ctx.lineTo(d.x - d.len * 0.18, d.y + d.len)
      }
      ctx.stroke()
      ctx.restore()

      // Title
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = palette.get('paper')
      ctx.shadowColor = withAlpha(palette.get('soot'), 0.9)
      ctx.shadowBlur = 24
      ctx.font = `700 196px ${fonts.title}`
      ctx.fillText('Unfriþ', W / 2, 370)

      // Meaning
      ctx.shadowBlur = 0
      ctx.fillStyle = palette.get('paper-dim')
      ctx.font = `italic 500 30px ${fonts.main}`
      ctx.fillText('discord · the breaking of the peace', W / 2, 470)

      // Prompt, flickering like a failing bulb
      const flicker = Math.sin(time * 3) > -0.6 && Math.random() > 0.03
      ctx.font = `22px ${fonts.mono}`
      if (!save) {
        if (flicker) {
          ctx.fillStyle = palette.get('resistance-amber')
          ctx.fillText('PRESS ENTER', W / 2, 560)
        }
      } else if (confirming) {
        ctx.fillStyle = palette.get('regime-red')
        ctx.fillText('START AGAIN? YOUR SAVED GAME WILL BE LOST.', W / 2, 545)
        if (flicker) {
          ctx.fillStyle = palette.get('resistance-amber')
          ctx.fillText('ENTER — YES    ·    ESC — NO', W / 2, 585)
        }
      } else {
        const items = [
          `CONTINUE — ${STAGES[save.stage].toUpperCase()}`,
          'NEW GAME',
        ]
        items.forEach((text, k) => {
          const on = k === choice
          ctx.fillStyle = on
            ? palette.get('resistance-amber')
            : palette.get('paper-dim')
          if (on && !flicker) return
          ctx.fillText(on ? `▸  ${text}  ◂` : text, W / 2, 545 + k * 40)
        })
      }
      ctx.restore()
    },
  }
}

// '#rrggbb' + alpha → 'rgba(...)'
function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}
