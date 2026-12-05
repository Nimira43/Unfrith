// Small synthesised sounds
// The AudioContext starts on the first user gesture (Enter on the title screen).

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

// White noise, for weather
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
  // Thunder: a low rolling rumble, with a sharp crack when the strike is close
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

// The sea: a slow swell of filtered noise, and the outboard as a low growl
let seaNodes = null
let engineNodes = null
let staticNodes = null

export const sea = {
  start() {
    if (!ctx || seaNodes) return
    const src = noise()
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 520
    const g = ctx.createGain()
    g.gain.value = 0.07
    // the swell: a slow wobble on the volume
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.13
    const depth = ctx.createGain()
    depth.gain.value = 0.045
    lfo.connect(depth).connect(g.gain)
    src.connect(lp).connect(g).connect(master)
    src.start()
    lfo.start()
    seaNodes = { src, lfo, g }
  },
  stop() {
    if (!seaNodes) return
    const t = ctx.currentTime
    seaNodes.g.gain.cancelScheduledValues(t)
    seaNodes.g.gain.setValueAtTime(seaNodes.g.gain.value, t)
    seaNodes.g.gain.linearRampToValueAtTime(0, t + 0.8)
    seaNodes.src.stop(t + 0.9)
    seaNodes.lfo.stop(t + 0.9)
    seaNodes = null
    sea.engine(false)
  },
  // 0 = off, 1 = idle burble, 2 = full throttle
  engine(level) {
    if (!ctx) return
    if (!engineNodes && level) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = 48
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 260
      const g = ctx.createGain()
      g.gain.value = 0
      osc.connect(lp).connect(g).connect(master)
      osc.start()
      engineNodes = { osc, g }
    }
    if (!engineNodes) return
    const t = ctx.currentTime
    const want = level === 2 ? 0.1 : level === 1 ? 0.035 : 0
    engineNodes.g.gain.setTargetAtTime(want, t, 0.12)
    engineNodes.osc.frequency.setTargetAtTime(level === 2 ? 74 : 46, t, 0.2)
  },
  // radio static, for the broadcast (and its jamming)
  static(on, loud = false) {
    if (!ctx) return
    if (on && !staticNodes) {
      const src = noise()
      src.loop = true
      const hp = ctx.createBiquadFilter()
      hp.type = 'bandpass'
      hp.frequency.value = 2200
      hp.Q.value = 0.6
      const g = ctx.createGain()
      g.gain.value = 0
      src.connect(hp).connect(g).connect(master)
      src.start()
      staticNodes = { src, g }
    }
    if (!staticNodes) return
    const t = ctx.currentTime
    staticNodes.g.gain.setTargetAtTime(on ? (loud ? 0.22 : 0.025) : 0, t, 0.1)
    if (!on) {
      staticNodes.src.stop(t + 0.6)
      staticNodes = null
    }
  },
}

// Ambience, kept very faint: the fluorescent hum of the HQ, water dripping in the tunnels
let humNodes = null
let dripTimer = null

export const ambience = {
  // mains hum: 50 Hz and its harmonics, with a slow flutter like a tired tube
  hum(on) {
    if (!ctx) return
    if (on && !humNodes) {
      const g = ctx.createGain()
      g.gain.value = 0
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 420
      lp.connect(g).connect(master)
      const oscs = [
        [50, 'sine', 1],
        [100, 'sine', 0.6],
        [150, 'triangle', 0.25],
      ].map(([f, type, level]) => {
        const o = ctx.createOscillator()
        o.type = type
        o.frequency.value = f
        const og = ctx.createGain()
        og.gain.value = level
        o.connect(og).connect(lp)
        o.start()
        return o
      })
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.31
      const depth = ctx.createGain()
      depth.gain.value = 0.004
      lfo.connect(depth).connect(g.gain)
      lfo.start()
      g.gain.setTargetAtTime(0.014, ctx.currentTime, 1.2)
      humNodes = { g, oscs: [...oscs, lfo] }
    } else if (!on && humNodes) {
      const t = ctx.currentTime
      const { g, oscs } = humNodes
      g.gain.cancelScheduledValues(t)
      g.gain.setTargetAtTime(0, t, 0.3)
      oscs.forEach((o) => o.stop(t + 1.5))
      humNodes = null
    }
  },

  // a drip somewhere in the dark: never in rhythm, never quite in the same place
  drips(on) {
    if (!ctx) return
    clearTimeout(dripTimer)
    dripTimer = null
    if (!on) return
    const drip = () => {
      const t = ctx.currentTime
      const f = 900 + Math.random() * 900
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.07)
      const g = ctx.createGain()
      const loud = 0.012 + Math.random() * 0.018
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(loud, t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
      if (pan) {
        pan.pan.value = Math.random() * 1.6 - 0.8
        o.connect(g).connect(pan).connect(master)
      } else o.connect(g).connect(master)
      o.start(t)
      o.stop(t + 0.15)
      // sometimes a second drop follows the first
      if (Math.random() < 0.25)
        tone({
          freq: f * 0.8,
          dur: 0.08,
          gain: loud * 0.6,
          when: 0.18,
          glide: f * 0.4,
        })
      dripTimer = setTimeout(drip, 1400 + Math.random() * 4200)
    }
    dripTimer = setTimeout(drip, 600 + Math.random() * 1500)
  },
}

export const sfx = {
  // Curfew bell: inharmonic partials, long decay, struck twice.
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
  // the building alarm: a rising and falling two-tone wail (one cycle per call)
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
  bump() {
    tone({ freq: 90, type: 'triangle', dur: 0.25, gain: 0.25, glide: 50 })
  },
  oar() {
    if (!ctx) return
    const t = ctx.currentTime
    const src = noise()
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 900
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
    src.connect(bp).connect(g).connect(master)
    src.start(t)
    src.stop(t + 0.4)
  },
  // a foghorn out at sea: two low notes, long
  foghorn() {
    tone({ freq: 82, type: 'sawtooth', dur: 2.6, gain: 0.07 })
    tone({ freq: 164, type: 'sine', dur: 2.6, gain: 0.04 })
    tone({ freq: 73, type: 'sawtooth', dur: 2.2, gain: 0.06, when: 2.8 })
  },
  // the Uprising: the theme of hope, at last
  hope() {
    const notes = [262, 330, 392, 523, 392, 440, 523, 659, 587, 523, 659, 784]
    notes.forEach((f, k) => {
      tone({ freq: f, type: 'triangle', dur: 0.9, gain: 0.07, when: k * 0.42 })
      if (k % 4 === 0)
        tone({
          freq: f / 2,
          type: 'sine',
          dur: 1.8,
          gain: 0.08,
          when: k * 0.42,
        })
    })
    tone({ freq: 523, type: 'triangle', dur: 3.5, gain: 0.08, when: 5.2 })
    tone({ freq: 659, type: 'triangle', dur: 3.5, gain: 0.06, when: 5.2 })
    tone({ freq: 784, type: 'triangle', dur: 3.5, gain: 0.05, when: 5.2 })
  },
  // the Long Night: a slow, unresolved fall
  dusk() {
    ;[220, 196, 175, 165].forEach((f, k) =>
      tone({ freq: f, type: 'sine', dur: 2.2, gain: 0.07, when: k * 1.1 }),
    )
  },
  // Dead Air: the Supreme Father's chime returns
  anthem() {
    ;[392, 392, 523, 494, 392].forEach((f, k) =>
      tone({ freq: f, type: 'square', dur: 0.5, gain: 0.04, when: k * 0.55 }),
    )
  },
  checkpoint() {
    tone({ freq: 392, dur: 0.25, gain: 0.08 })
    tone({ freq: 587, dur: 0.4, gain: 0.08, when: 0.12 })
  },
}
