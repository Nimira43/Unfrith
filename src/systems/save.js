// Saving between levels. The game saves itself as each level or Safe Passage begins:
// everything that lasts across levels, which stage you are on, and that stage's
// layout seed, so Continue rebuilds exactly the same place. There are no saves
// mid-level: close the browser and you begin that stage again.

import { gameState } from './gameState.js'

const KEY = 'unfrith.save.v1'

export const STAGES = {
  l1: 'Level 1 · The City Maze',
  sp1: 'Safe Passage I · Under the City',
  l2: 'Level 2 · The Country Roads',
  sp2: 'Safe Passage II · Back Underground',
  l3: 'Level 3 · The Headquarters',
  l4: 'Level 4 · The Tunnels',
  l5: 'Level 5 · The Voyage',
}

// what lasts across levels
const FIELDS = [
  'evidence',
  'leaked',
  'links',
  'forgeries',
  'fracture',
  'hiaSuspicion',
  'informant',
  'newcomer',
  'boardUnlocked',
  'newcomerAdmitted',
  'accused',
  'outcome',
]

const copy = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)))

export function saveStage(stage, seed) {
  const state = {}
  for (const f of FIELDS) state[f] = copy(gameState[f])
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: 1, stage, seed, savedAt: Date.now(), state }),
    )
  } catch {
    // storage full or blocked (a private window): the game simply goes unsaved
  }
}

export function loadSave() {
  try {
    const save = JSON.parse(localStorage.getItem(KEY))
    if (
      !save ||
      save.version !== 1 ||
      !STAGES[save.stage] ||
      typeof save.seed !== 'number' ||
      !save.state
    )
      return null
    return save
  } catch {
    return null
  }
}

export function restoreSave(save) {
  for (const f of FIELDS)
    if (f in save.state) gameState[f] = copy(save.state[f])
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nothing to clear
  }
}
