let ctx = null
let master = null

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
}

function tone({
  freq,
  type = 'sine',
  dur = 0.3,
  gain = 0.3,
  when = 0,
  glide = null,
}) {
  if (!ctx) return
  const t = ctx.currentTime + when
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(master)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

let noiseBuf = null
function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  return src
}

let rainNodes = null

export const weather = {
  startRain() {
    if (!ctx || rainNodes) return
    const src = noise()
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2600
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 500
    const g = ctx.createGain()
    g.gain.value = 0.05
    src.connect(lp).connect(hp).connect(g).connect(master)
    src.start()
    rainNodes = { src, g }
  },
  stopRain() {
    if (!rainNodes) return
    rainNodes.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
    rainNodes.src.stop(ctx.currentTime + 0.6)
    rainNodes = null
  },
  thunder(delay = 0.8, close = false) {
    if (!ctx) return
    const t = ctx.currentTime + delay
    const src = noise()
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(close ? 900 : 380, t)
    lp.frequency.exponentialRampToValueAtTime(90, t + 2.8)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(close ? 0.9 : 0.5, t + 0.06)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
    src.connect(lp).connect(g).connect(master)
    src.start(t)
    src.stop(t + 3.3)
  },
}

export const sfx = {
  bell() {
    for (const strike of [0, 1.1]) {
      for (const [ratio, g] of [
        [1, 0.28],
        [2.4, 0.14],
        [3.0, 0.1],
        [4.2, 0.06],
        [5.4, 0.04],
      ]) {
        tone({ freq: 196 * ratio, dur: 2.6, gain: g, when: strike })
      }
    }
  },
  warn() {
    tone({ freq: 880, type: 'square', dur: 0.08, gain: 0.05 })
  },
  grind() {
    tone({ freq: 70, type: 'sawtooth', dur: 0.6, gain: 0.12, glide: 45 })
  },
  pickup() {
    tone({ freq: 523, dur: 0.12, gain: 0.12 })
    tone({ freq: 784, dur: 0.18, gain: 0.1, when: 0.08 })
  },
  stone() {
    tone({ freq: 240, type: 'triangle', dur: 0.08, gain: 0.2, glide: 120 })
  },
  throw() {
    tone({ freq: 400, type: 'sine', dur: 0.12, gain: 0.05, glide: 700 })
  },
  suspicious() {
    tone({ freq: 330, type: 'triangle', dur: 0.15, gain: 0.08 })
  },
  alert() {
    tone({ freq: 220, type: 'square', dur: 0.18, gain: 0.08 })
    tone({ freq: 165, type: 'square', dur: 0.3, gain: 0.08, when: 0.16 })
  },
  capture() {
    tone({ freq: 110, type: 'sawtooth', dur: 1.2, gain: 0.15, glide: 55 })
  },
  siren() {
    tone({ freq: 620, type: 'square', dur: 0.45, gain: 0.06, glide: 880 })
    tone({
      freq: 880,
      type: 'square',
      dur: 0.45,
      gain: 0.06,
      glide: 620,
      when: 0.5,
    })
  },
  click() {
    tone({ freq: 1400, type: 'square', dur: 0.025, gain: 0.05 })
  },
  card() {
    tone({ freq: 660, type: 'sine', dur: 0.08, gain: 0.08 })
    tone({ freq: 990, type: 'sine', dur: 0.1, gain: 0.08, when: 0.08 })
  },
  denied() {
    tone({ freq: 180, type: 'square', dur: 0.15, gain: 0.06 })
  },
  checkpoint() {
    tone({ freq: 392, dur: 0.25, gain: 0.08 })
    tone({ freq: 587, dur: 0.4, gain: 0.08, when: 0.12 })
  },
}
