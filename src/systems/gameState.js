// State that lasts across levels: evidence, leaks and links, the Fracture,
// HIA suspicion, and the two secret draws made at the start of every game.

import { MEMBER_IDS } from '../data/resistance.js'

const freshFracture = () => ({
  'Committee-CAP': 100,
  'Committee-HIA': 100,
  'CAP-HIA': 100,
})

export const gameState = {
  evidence: [], // evidence ids held
  leaked: {}, // id → 'Committee' | 'CAP' | 'HIA'
  links: [], // [idA, idB] pairs strung together on the board
  forgeries: [], // evidence ids that are HIA forgeries (they look genuine)
  fracture: freshFracture(),
  hiaSuspicion: 0,
  informant: null, // member id: the HIA informant (secret)
  newcomer: null, // member id: arrives in Safe Passage II
  boardUnlocked: false,
  // Safe Passage II decisions and what follows from them
  newcomerAdmitted: null, // true | false once decided
  accused: null, // member id, or null if no accusation
  outcome: null, // { informantExposed, hiaTippedOff, allyLost, newcomerHelps }

  hasEvidence: (id) => gameState.evidence.includes(id),
  addEvidence(id) {
    if (!gameState.evidence.includes(id)) gameState.evidence.push(id)
  },

  // A new game: clear everything and make the two independent secret draws.
  newGame() {
    gameState.evidence = []
    gameState.leaked = {}
    gameState.links = []
    gameState.fracture = freshFracture()
    gameState.hiaSuspicion = 0
    gameState.forgeries = []
    gameState.boardUnlocked = false
    gameState.newcomerAdmitted = null
    gameState.accused = null
    gameState.outcome = null
    gameState.informant =
      MEMBER_IDS[Math.floor(Math.random() * MEMBER_IDS.length)]
    gameState.newcomer =
      MEMBER_IDS[Math.floor(Math.random() * MEMBER_IDS.length)]
  },

  // Members present in the base before the newcomer arrives
  presentInPassage1: () => MEMBER_IDS.filter((id) => id !== gameState.newcomer),

  // Work out the consequences of Safe Passage II (used by Levels 3 and 4).
  settlePassage2() {
    const { informant, newcomer, newcomerAdmitted, accused } = gameState
    const informantExposed = accused === informant
    const informantInside = informant !== newcomer || newcomerAdmitted
    gameState.outcome = {
      informantExposed,
      hiaTippedOff: !informantExposed && informantInside,
      allyLost: accused && accused !== informant ? accused : null,
      newcomerHelps:
        newcomer !== informant &&
        newcomerAdmitted === true &&
        accused !== newcomer,
    }
    return gameState.outcome
  },
}
