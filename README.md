# Unfriþ

_Unfriþ_ (Old English: **discord, the breaking of the peace**) is an overhead 2D stealth game set in an alternative, totalitarian Britain.

> Obedience · Work · Worship

---

## The setting

Britain's history ran as we know it until the 1950s. Then it went another way.

There is no monarchy and no parliament. The country is ruled by **the Supreme Father**, a leader seen only on posters, screens and loudspeakers. His orders are carried out by three powers:

- **The Committee**: the governing body, filled with the Supreme Father's family and sycophants.
- **The CAP** (Correctional Advisory Police): military police who enforce everyday law on the streets. Brutal thugs.
- **The HIA** (Heavenly Intelligence Agency): the Committee's network of spies, who crush any form of resistance.

They look united. They are not.

## The game

You are part of a growing resistance. Your task is to gather intelligence, turn the regime's powers against each other, and give the people the moment they need to rise.

- **You never fight.** No weapons and no violence. You survive by stealth, patience and distraction.
- **You are nobody.** The game never tells you who you are: no name, no face, no voice. Who you are is up to you.
- **Evidence is your weapon.** What you find matters, and so does who you let see it.
- **Trust no one completely.** Not even your friends.

Journey from a walled city through the storm-lashed countryside, a regime headquarters and hidden tunnels, all the way to the open sea.

## Tech

- **Vite** + **vanilla JavaScript** (ES modules)
- **Canvas 2D** for the game; **HTML/CSS** for the taskbar and modals
- Overhead view, **16 × 16 px tiles**
- Fixed **1280 × 720** frame (1280 × 640 play area + 80 px taskbar), scaled to fit the window

### Fonts

Self-hosted through [Fontsource](https://fontsource.org), so no external requests are made.

| Role                                      | Font               |
| ----------------------------------------- | ------------------ |
| Main (body, dialogue, menus)              | Cormorant Garamond |
| Title (titles, level names)               | Stardos Stencil    |
| Monospace (documents, logs, taskbar data) | Special Elite      |

### Colour

Bleak, but never pure black and white. Every colour is a CSS variable in `src/styles/theme.css`, and the canvas reads the same variables through `src/core/palette.js`.

| Group         | Character                                          |
| ------------- | -------------------------------------------------- |
| Core          | Soot, concrete greys, paper                        |
| Regime        | Regime red, the loudest colour in the game         |
| Resistance    | Warm amber light                                   |
| City          | Wet slate, brick, sodium street lamps              |
| Countryside   | Dark forest greens, tarmac, lightning              |
| Headquarters  | Sterile mint green, grimy greys, fluorescent light |
| Tunnels       | Damp brick, dark water                             |
| Docks and sea | Deep sea blues, fog, rust, searchlights            |

## Controls

| Key                  | Action                                                 |
| -------------------- | ------------------------------------------------------ |
| W A S D / arrow keys | Move                                                   |
| Shift                | Sneak: slower, but silent                              |
| E                    | Take documents or stones; talk; use the evidence board |
| Mouse click          | Throw a stone where you aim                            |
| Esc / P              | Pause                                                  |

In the boat: **W** runs the motor (fast, loud), **Shift + W** rows (slow, silent), **A / D** steer and **S** backs water. Let go and the current carries you.

Keep still (or sneak) in a doorway, alcove or thicket to hide. Footsteps carry; stones carry further.

## Saving

The game saves automatically at the start of every level and Safe Passage, in your browser's local storage. Choose **Continue** on the title screen to pick up where that stage began; **New Game** asks before it overwrites the save. Finishing the game clears it.

## Getting started

```bash
npm install
npm run dev       # start the dev server
npm run build     # production build to dist/
npm run preview   # serve the production build
npm run format    # format everything with Prettier (single quotes, no semicolons)
```

## Project structure

```
unfrith/
  index.html          # canvas + taskbar
  src/
    main.js           # boot: fonts, display, loop, first scene
    core/             # display scaling, palette, loop, scene manager
    world/            # tiles, tile map, A* pathfinding, city / tunnel / countryside / HQ / sea generators, renderers, lighting
    entities/         # player, guards, patrol vans, cameras, the boat, launches, stones, resistance members
    ai/               # vision cones
    systems/          # noise events, game state, the Fracture
    data/             # evidence catalogue, the resistance
    scenes/           # title screen, levels, endings
    ui/               # taskbar, modals, the evidence board
    styles/           # theme.css (fonts + palette), main.css (layout)
  public/
    levels/           # level data
    assets/           # sprites, tiles, audio
```

## Status

**v0.9.0: the whole game, from the City Maze to the broadcast, with saving between levels.**

- **Level 1, The City Maze:** a procedurally generated city (L-shaped buildings, hiding doorways, rooftop propaganda posters) whose walls shift whenever the curfew bell rings. Every generated city is checked to be escapable in every phase.
- **Safe Passage I, Under the City:** dark tunnels with a torch-carrying patrol and alcoves to hide in, leading to the resistance base, where the people who will help you are waiting. Some of them, at least.
- **The evidence board:** read what you carried out, string together documents that tell the same story, and decide which power sees each one.
- **Level 2, The Country Roads:** a stormy night in open country. Fields and hedgerows, forests that hide you but slow you, a river with bridges (and a quieter crossing), CAP patrol vans with headlights, a checkpoint, a hunting lodge. Lightning shows everything to everyone, and you must reach the farm before dawn.
- **Safe Passage II, Back Underground:** a different way down, with two patrols. Back at the base: new evidence for the board, a stranger at the door, and decisions that will follow you.
- **Level 3, The Headquarters:** an HIA office after hours. Keycard doors, sweeping cameras and a security office, desks and cabinets to search, an interrogation wing, archives, and the director's safe. Get the dossier and get out over the roof.
- **Level 4, The Tunnels:** back underground, and the base has been compromised. Or has it? What you decided at the council table shapes everything: how many plain-clothes HIA agents hunt the dark, which friends' safe houses survive, whether the base still stands, and whether every document you are handed is what it seems. Then the final board, and east to the docks.
- **Level 5, The Voyage:** down to the docks and out to sea in a stolen skiff. A motor that every launch can hear, or oars that no one can. Searchlights on the harbour mole, patrol launches, drifting fog banks to hide in, and currents you can read on the water. Somewhere out there, a ship with a radio mast. Then the broadcast, and one of three endings, decided by everything you did before it.
- **Saving:** the game saves itself as each level and Safe Passage begins, layout included, and the title screen offers Continue. Close the browser mid-level and you begin that stage again.
- **Core:** input, camera, fixed-step loop, scenes, synthesised audio, kept deliberately sparse (rain, thunder, sirens, the sea, foghorns, an outboard motor, a fluorescent hum, dripping water), guard AI with vision cones, hearing, stone distraction and cover, doors that block sight, a lighting layer, taskbar and modals.

Next: tuning.
