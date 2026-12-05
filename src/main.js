// Unfriþ — entry point

import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/stardos-stencil/400.css'
import '@fontsource/stardos-stencil/700.css'
import '@fontsource/special-elite/400.css'

import './styles/theme.css'
import './styles/main.css'

import { fitFrame, setupCanvas } from './core/display.js'
import { fonts } from './core/palette.js'
import { startLoop } from './core/loop.js'
import { scenes } from './core/scenes.js'
import { initInput, input } from './core/input.js'
import { unlockAudio } from './core/audio.js'
import { createTaskbar } from './ui/taskbar.js'
import { createTitleScene } from './scenes/title.js'
import { createLevel1 } from './scenes/level1.js'
import { createSafePassage } from './scenes/safePassage.js'
import { createLevel2 } from './scenes/level2.js'
import { createLevel3 } from './scenes/level3.js'
import { createLevel4 } from './scenes/level4.js'
import { createLevel5 } from './scenes/level5.js'
import { createBoard } from './ui/board.js'
import { gameState } from './systems/gameState.js'
import { MEMBER_IDS } from './data/resistance.js'
import { saveStage, loadSave, restoreSave, clearSave } from './systems/save.js'

const frame = document.getElementById('frame')
const canvas = document.getElementById('game')

async function boot() {
  fitFrame(frame)
  const ctx = setupCanvas(canvas)
  initInput(canvas)
  const taskbar = createTaskbar()

  // Canvas text needs the fonts loaded before the first draw.
  await Promise.all([
    document.fonts.load(`700 196px ${fonts.title}`, 'Unfriþ'),
    document.fonts.load(`italic 500 30px ${fonts.main}`),
    document.fonts.load(`500 22px ${fonts.main}`),
    document.fonts.load(`22px ${fonts.mono}`),
  ])

  const board = createBoard()
  const jump = import.meta.env.DEV
    ? new URLSearchParams(location.search).get('level')
    : null

  // Each stage saves itself as it begins (except on development jumps),
  // with its layout seed, so Continue rebuilds the same place.
  const newSeed = () => (Math.random() * 2 ** 31) >>> 0
  const stage =
    (id, make) =>
    (seed = newSeed()) => {
      if (!jump) saveStage(id, seed)
      scenes.switchTo(make(seed))
    }
  const goTitle = () => scenes.switchTo(title)
  const finishGame = () => {
    clearSave()
    goTitle()
  }
  const goLevel5 = stage('l5', (seed) =>
    createLevel5({ taskbar, seed, onExit: finishGame }),
  )
  const goLevel4 = stage('l4', (seed) =>
    createLevel4({ taskbar, board, seed, onExit: () => goLevel5() }),
  )
  const goLevel3 = stage('l3', (seed) =>
    createLevel3({ taskbar, seed, onExit: () => goLevel4() }),
  )
  const goPassage2 = stage('sp2', (seed) =>
    createSafePassage({
      passage: 2,
      taskbar,
      board,
      seed,
      onExit: () => goLevel3(),
    }),
  )
  const goLevel2 = stage('l2', (seed) =>
    createLevel2({ taskbar, seed, onExit: () => goPassage2() }),
  )
  const goPassage1 = stage('sp1', (seed) =>
    createSafePassage({
      passage: 1,
      taskbar,
      board,
      seed,
      onExit: () => goLevel2(),
    }),
  )
  const goLevel1 = stage('l1', (seed) =>
    createLevel1({ taskbar, seed, onExit: () => goPassage1() }),
  )
  const stages = {
    l1: goLevel1,
    sp1: goPassage1,
    l2: goLevel2,
    sp2: goPassage2,
    l3: goLevel3,
    l4: goLevel4,
    l5: goLevel5,
  }

  const startGame = () => {
    unlockAudio()
    input.clear()
    gameState.newGame() // clears everything and makes the secret informant / newcomer draws
    goLevel1()
  }
  const continueGame = () => {
    const save = loadSave()
    if (!save) return startGame()
    unlockAudio()
    input.clear()
    gameState.newGame()
    restoreSave(save)
    stages[save.stage](save.seed)
  }
  const title = createTitleScene({
    taskbar,
    onStart: startGame,
    onContinue: continueGame,
    getSave: loadSave,
  })

  // Development shortcuts: ?level=sp1, l2, sp2, l3, l4 or l5,
  // carrying the three Level 1 documents (these never touch the save)
  const jumps = {
    sp1: goPassage1,
    l2: goLevel2,
    sp2: goPassage2,
    l3: goLevel3,
    l4: goLevel4,
    l5: goLevel5,
  }
  if (jumps[jump]) {
    gameState.newGame()
    const carried = ['roster', 'ledger', 'telegram']
    if (jump === 'sp2' || jump === 'l3' || jump === 'l4' || jump === 'l5')
      carried.push('checkpoint', 'ashby', 'photographs')
    if (jump === 'l3') {
      // ?level=l3&help=1 starts as if an innocent newcomer was taken in (they know the safe's code)
      gameState.newcomerAdmitted = true
      gameState.settlePassage2()
      gameState.outcome.newcomerHelps =
        new URLSearchParams(location.search).get('help') === '1'
    }
    if (jump === 'l4') {
      // ?level=l4&outcome=exposed|tipped|wrong|kept&help=1 sets up what the council table decided
      carried.push('commanders', 'transcripts', 'contingency', 'dossier')
      const q = new URLSearchParams(location.search)
      const outcome = q.get('outcome') ?? 'tipped'
      if (MEMBER_IDS.includes(q.get('informant')))
        gameState.informant = q.get('informant')
      const others = (not) => MEMBER_IDS.filter((id) => !not.includes(id))
      if (outcome === 'kept') gameState.newcomer = gameState.informant
      else if (gameState.newcomer === gameState.informant)
        gameState.newcomer = others([gameState.informant])[0]
      gameState.newcomerAdmitted = outcome !== 'kept'
      gameState.accused =
        outcome === 'exposed'
          ? gameState.informant
          : outcome === 'wrong'
            ? others([gameState.informant, gameState.newcomer])[0]
            : null
      gameState.settlePassage2()
      gameState.outcome.newcomerHelps =
        q.get('help') === '1' &&
        outcome !== 'kept' &&
        gameState.accused !== gameState.newcomer
    }
    if (jump === 'l5') {
      // ?level=l5&broken=0|1|2|3 sets how many bonds are already broken (for the endings)
      carried.push(
        'commanders',
        'transcripts',
        'contingency',
        'dossier',
        'labnotes',
        'salon',
        'manifests',
      )
      const broken = Number(
        new URLSearchParams(location.search).get('broken') ?? 3,
      )
      ;['Committee-CAP', 'Committee-HIA', 'CAP-HIA'].forEach((b, k) => {
        gameState.fracture[b] = k < broken ? 30 : 70
      })
      gameState.newcomerAdmitted = true
      gameState.settlePassage2()
    }
    carried.forEach((id) => gameState.addEvidence(id))
    if (jump !== 'sp1') gameState.boardUnlocked = true
    window.__game = gameState
    unlockAudio()
    jumps[jump]()
    startLoop({
      update: (dt) => {
        scenes.update(dt)
        input.endFrame()
      },
      render: () => scenes.render(ctx),
    })
    return
  }
  window.__game = import.meta.env.DEV ? gameState : undefined

  scenes.switchTo(title)

  startLoop({
    update: (dt) => {
      scenes.update(dt)
      input.endFrame() // one-shot key presses are consumed by the first update step
    },
    render: () => scenes.render(ctx),
  })
}

boot()
