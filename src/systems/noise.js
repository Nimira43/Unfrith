// Noise events: anything that makes a sound the guards might hear.
// Guards read the list each frame; it is cleared at the end of the frame.

const events = []

export const noise = {
  // x, y in world pixels; radius in pixels; source: 'step' | 'stone'
  emit(x, y, radius, source) {
    events.push({ x, y, radius, source })
  },
  list: () => events,
  clear: () => (events.length = 0),
}
