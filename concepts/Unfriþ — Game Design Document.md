# Unfriþ — Game Design Document

## by Nick Rabone

## 5 December 2026

## Overview

Unfriþ is a small overhead 2D stealth game in which a nameless rebel breaks apart the three powers of a totalitarian Britain, then broadcasts the evidence that sparks an uprising.

|  |  |
| --- | --- |
| Title | **Unfriþ** (Old English: *discord, un-peace*) |
| Format | Overhead 2D, in the style of the original Grand Theft Auto |
| Stack | Vanilla JavaScript (ES modules, no build step), CSS, Canvas 2D |
| Scope | Smaller companion project to Myth: 5 main levels + 2 mini-levels |
| Genre | Stealth, evasion, light puzzle and choice |
| Tone | Bleak, paranoid, brutalist; hope arrives only at the end |

The title is the win condition: the player does not defeat the regime directly, they sow discord inside it.

## The world

An alternative Britain with no monarchy and no parliament, ruled absolutely by one man and held together by fear, propaganda and three rival institutions.

| Power | Who they are | What they want | Weak point |
| --- | --- | --- | --- |
| **The Supreme Father** | The leader. Never seen in person, only on posters, screens and loudspeakers | Total obedience, work and worship | Paranoia: he trusts no one, not even his own |
| **The Committee** | The governing body. The Supreme Father's family and sycophants | Power, privilege, favour with the Father | Petty rivalries; terrified of being blamed |
| **CAP** (Correctional Advisory Police) | Military police. Brutal thugs who enforce everyday law on the streets | To be feared; to be rewarded for loyalty | Resent being watched and used by the HIA |
| **HIA** (Heavenly Intelligence Agency) | The Committee's spy network. Crushes resistance | Secretly: to overthrow the Supreme Father | The coup plot itself: if exposed, everyone turns on them |

### Key figures

| Name | Position | Notes |
| --- | --- | --- |
| James Collins | Director of the HIA | A deliberately forgettable name for a very nasty and cunning man. Architect of Operation Dawn Chorus |
| Ian Pattinson | Committee member | Meets Collins in secret (the Gamekeeper's Photographs); named in the coup dossier |

The regime's creed is **Obedience · Work · Worship**. It appears everywhere: painted on rooftops (seen from above), on posters, in loudspeaker announcements and on the HUD ticker.

### Timeline

Real British history runs unchanged until around the 1950s; then the timeline splits into this alternative Britain. Everything before the split (castles, Roman roads, stone circles, the Blitz) is real and recognisable, which is what the regime is now busy rewriting.

- **The University of Reading** is the leading university of this Britain. It is based in London; *Reading* means the act of reading, not the town.

### Atmosphere

- Brutalist concrete, wet streets, sodium lamps, grey skies
- A Britain that feels familiar but wrong: red pillar boxes repainted in regime colours, terraced streets fenced into sectors
- Curfew bells, sirens, the constant murmur of loudspeakers
- Colour is rationed: the world is greys and ochres; regime red is the loudest colour; resistance is marked by a single warm light

## Plot

The player gathers intelligence on the HIA's secret plot to overthrow the Supreme Father, and uses it to turn the Committee, the CAP and the HIA against each other, so the people can rise.

1. Escape the city and get the first scraps of evidence to the resistance base.
2. Cross the storm-lashed countryside to collect more.
3. Infiltrate an HIA headquarters and steal **the coup dossier**.
4. Return to a base that has been infiltrated; assemble the full case while CAP and HIA close in.
5. Reach a pirate radio ship off the coast and broadcast it.

**Win condition:** the broadcast goes out *and* the Fracture (below) is deep enough for the people to seize the moment. A weak Fracture still lets the player finish, but the ending is darker.

## The player

The player character is deliberately unknown, so whoever plays can picture themselves in the role.

- **Seen only from above:** the top of a dark coat and hood. No face, ever.
- No name, gender, age, voice or backstory. No portrait in any menu or cutscene.
- Story text is written in the second person: *"You pin the photograph to the board."*
- No character, friend or enemy, ever calls the player by name. CAP shout generic orders (*"You! Stop!"*).
- Allies refer to the player only as *"friend"* or by role.

### Abilities

The player never uses violence. Their only tools are stealth and distraction.

- **Move and hide:** walk, sneak (slower, quieter), hide in doorways, shadows, foliage, crates.
- **Throw a stone:** aim at a tile within range; it lands with a noise. Guards within the noise radius turn *suspicious* and walk over to investigate the spot, opening a route. Stones are picked up from rubble piles, so supply is limited.
- **Interact:** search cabinets and desks, pick up evidence, use keycards, talk to allies.

### Capture

Being caught plays a short **capture scene**, then offers a restart from the **last checkpoint**.

- The scene is a still, second-person moment (*"The cell door slams. You hear the key turn."*) and never shows the player's face.
- Each main level has three checkpoints; Safe Passages have one at the start.
- Evidence collected before the checkpoint is kept.

## The Fracture

The Fracture is a trust triangle between the Committee, the CAP and the HIA. Every leak the player makes weakens one of its three bonds, and the uprising needs all three broken.

&#91;embedded content: the Fracture · 3 powers, 3 bonds\]

The HIA sits at the point of the triangle: its coup plot is the one secret that can turn both other powers against it.

### The three bonds

| Bond | Starts at | Broken at | Broken by evidence that shows… |
| --- | --- | --- | --- |
| Committee ↔ CAP | 100 | 40 or below | The Committee plans to scapegoat or purge the CAP |
| Committee ↔ HIA | 100 | 40 or below | The HIA is plotting a coup against the Supreme Father |
| CAP ↔ HIA | 100 | 40 or below | The HIA spies on, frames or manipulates CAP officers |

Values are starting proposals for tuning.

### Evidence

Each level yields evidence items: documents, photographs, recordings, ledgers. Each item has:

- **Subject:** who it incriminates
- **Weight:** minor, major or critical (the coup dossier is the only critical item)
- **Best target:** the power it hurts most when leaked to them

### The evidence board

The board is a pin-board screen in the resistance base. The player pins items, links them with string, then chooses **who receives each leak**.

- Leak to the *right* power and the matching bond drops (minor −10, major −20, critical −40).
- Leak to the *wrong* power and it does little, or the HIA learns the resistance has the item (raises Level 4 suspicion).
- Linking two related items before leaking them adds a bonus: corroborated evidence is believed.
- The broadcast in Level 5 airs everything the player has pinned. The leaks decide whether the three powers are already at each other's throats when it goes out.

### Endings

| Bonds broken at broadcast | Outcome |
| --- | --- |
| All three | **The Uprising.** The regime turns on itself; the people take the streets |
| Two | **The Long Night.** Unrest spreads but the regime survives, wounded |
| One or none | **Dead Air.** The broadcast is jammed; the voice of the Supreme Father returns |

## Evidence catalogue

There are 13 evidence items worth 200 bond damage in total; breaking all three bonds takes 180, so the Uprising needs almost every item leaked to the right power.

| # | Item | Found in | What it shows | Weight | * Leak to | Bond hit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The Annotated Roster | L1 | A CAP sector duty roster with HIA pencil notes grading each officer's "reliability" | Minor | | CAP ↔ HIA |
| 2 | The Ration Ledger | L1 | Committee households on triple rations while CAP barracks rations are cut | Minor | | Committee ↔ CAP |
| 3 | The Torn Telegram | L1 | HIA courier message: *"Phase one on schedule. Father unaware."* | Minor | | Committee ↔ HIA |
| 4 | The Checkpoint Log | L2 | A secret order exempting HIA vehicles from CAP searches | Minor | | CAP ↔ HIA |
| 5 | The Ashby Road Log | L2 | Radio log from a burnt-out CAP van: the Committee sent the unit into an ambush to blame the resistance | Minor | | Committee ↔ CAP |
| 6 | The Gamekeeper's Photographs | L2 | HIA Director James Collins meeting Committee member Ian Pattinson at a hunting lodge at night | Major | | Committee ↔ HIA |
| 7 | The Commanders' Files | L3 | HIA surveillance files and bugged conversations of senior CAP commanders | Major | | CAP ↔ HIA |
| 8 | The Interrogation Transcripts | L3 | HIA framing loyal CAP officers as traitors to remove them | Minor | | CAP ↔ HIA |
| 9 | Contingency Blue | L3 | An HIA copy of a Committee plan to disband the CAP after "the transition" | Minor | | Committee ↔ CAP |
| 10 | **The Coup Dossier** | L3 | **Operation Dawn Chorus:** the HIA plan to remove the Supreme Father and blame the CAP | **Critical** | | Committee ↔ HIA |
| 11 | The Laboratory Notes | L4 (Angelica's haven) | Committee-ordered experiments on CAP recruits | Major | | Committee ↔ CAP |
| 12 | The Salon Recordings | L4 (Divine's haven) | Committee members at a party calling the CAP "dogs to be put down after the transition" | Major | | Committee ↔ CAP |
| 13 | The Dock Manifests | L4 (Nathan's haven) | HIA weapons shipped in through the docks to warehouses CAP may not search | Minor | | CAP ↔ HIA |

+ Leak to - content for this column removed here as it contains spoilers.

### To als per bond (needs 60 to break)

| Bond | Items | Damage available |
| --- | --- | --- |
| Committee ↔ HIA | 3, 6, 10 | 70 |
| Committee ↔ CAP | 2, 5, 9, 11, 12 | 70 |
| CAP ↔ HIA | 1, 4, 7, 8, 13 | 60 |

### Corroboration links (+5 each when linked on the board before leaking)

- 3 ↔ 10: the telegram's "phase one" is Dawn Chorus
- 6 ↔ 10: Collins signs the dossier; Pattinson is named in it
- 1 ↔ 7: the pencil grades match the files
- 9 ↔ 12: "the transition" in both
- 5 ↔ 2: the ambushed unit was on the cut rations list

### Safe haven items and the informant

Items 11–13 come from allies' havens in Level 4. If a haven is blown, its item is lost. If the haven belongs to the informant, the item is a **forgery**: leaking it does no damage and raises HIA suspicion. The haven owners shown here are defaults; if the informant draw makes that ally unavailable, the item moves to another haven.

## The informant

An HIA informant hides among the resistance. Whether the player exposes them in the Safe Passages decides how compromised the base is in Level 4.

- **Safe Passage I:** the player meets seven of the eight resistance members. Two or three small **tells** are planted, easy to miss.
- **Safe Passage II:** the eighth member arrives as **the newcomer**, asking for shelter. The player chooses whether to take them in. More tells appear.
- **The accusation:** before leaving for Level 3, the player may name one person as the informant. Wrong accusations cost an ally (one safe haven lost in Level 4).

| Result | Level 4 starts with… |
| --- | --- |
| Informant exposed | HIA only suspicious. Fewer agents; all safe havens intact |
| Informant missed | HIA tipped off. More agents; some havens blown or turned; CAP know a route in |
| Wrong person accused | As "missed", and one ally gone |

Who the informant is should be **chosen at random** from a small pool each playthrough, so the game rewards attention rather than memory.

Wrong-target leaks on the evidence board also raise HIA suspicion, so careless play makes Level 4 harder even if the informant is caught.

### The newcomer

The newcomer is not always the informant: they are a second random draw, so their arrival makes the player doubt everyone.

- **Two independent draws per playthrough:** who is the informant (any of the eight) and who arrives as the newcomer (any of the eight).
- **Newcomer is the informant:** the HIA planted them once evidence from Levels 1 and 2 started moving.
- **Newcomer is innocent:** the real informant is someone the player met and trusted in Safe Passage I. The newcomer is a red herring.
- **Turning away an innocent newcomer costs something:** their help in Level 3 (a route, a code) and their safe haven in Level 4. Paranoia has a price.
- **Taking in the informant** tips off the HIA unless they are exposed before Level 3.
- **Tells are visible from above,** not hidden in dialogue: loitering by the dead drop, a story that doesn't match another member's, too much interest in the board. Innocent members have harmless quirks too, so **one tell is not proof**: an accusation is only safe with two that corroborate.
- **The mirror:** the resistance once took the nameless player in on trust. An ally can say so: *"We trusted you once, friend, and we didn't know your name either."*

## The resistance

Eight members make up the resistance and the informant pool. Each has a cover story with a reason to doubt it.

| Name | Role | Age | From | Story | The doubt |
| --- | --- | --- | --- | --- | --- |
| Theodore "Theo" Robertson | The writer | 58 | London | A satirist whose works are scathing of the regime | Is he a plant? |
| Ruth Morgan | Strategist | 35 | Bristol | A maths teacher, stern and serious. Her husband was murdered by the CAP | So she says |
| Irfan Ahmed | Organiser; builds the bases' infrastructure (electricity, water) | 44 | Birmingham | A devoted family man who works in an assembly factory. Practical, good-humoured, liked by everyone | Too good to be true |
| Angelica Fraser | Intel supplier | 28 | Stafford | A young scientist in a laboratory where sinister things happen; horrified by what she sees | So she says |
| Nathan McLeod | Loyalist; a leader | 32 | Glasgow | Dock worker; a leading member of the underground dockers' union. Blunt, no nonsense, hardcore | But… |
| Divine Gayle | Intel gatherer | 41 | Nottingham | A London socialite who mixes with CAP and HIA. Hates them; wants a free country for her family | The obvious suspect |
| Dr Vincent Porter-Smythe ("the Doc") | Strategist and intel gatherer | 64 | Salisbury | A respected archaeologist at the University of Reading, horrified at what the regime is doing to Britain's ancient history | — |
| Paula Jones | Organiser of the hideouts: food and supplies | 54 | Swansea | A devoted mother appalled that her son and daughter work for the regime; leads a secret life helping the resistance | Or is she a mole? |

Every member must be playable as both innocent and informant, so each needs two sets of tells: harmless quirks and real ones.

### Tells

Everyone shows harmless quirks every playthrough; only the informant also shows real tells, one in each Safe Passage, so two corroborating tells are needed to be sure.

- **Seen, not told:** most tells are events seen from above (someone walking to the dead drop, standing at the board alone), backed by a line of dialogue.
- **Quirks look suspicious on purpose:** a harmless quirk should be easy to mistake for a tell on its own.
- **The newcomer** shows one harmless quirk and, if they are the informant, one real tell, both in Safe Passage II.

| Member | Harmless quirks (always) | Real tells (only if informant) |
| --- | --- | --- |
| Theo Robertson | Scribbles in a notebook and mutters lines to himself; keeps odd hours | Leaves a folded pamphlet at the dead drop. His banned satire was never seized; his flat has never been searched |
| Ruth Morgan | Chalks equations on tunnel walls; paces and counts under her breath | Her husband's story changes (the date, the street) between passages. Asks to keep a copy of the board "for planning" |
| Irfan Ahmed | Wanders into side tunnels fixing wiring; jokes constantly | A junction box he installed hides a radio set. His "family visits" fall on the nights of CAP sweeps |
| Angelica Fraser | Nervous; flinches at sirens; scrubs her hands | Her lab pass is newer than her story allows. Seen at the lab gate talking to a man in a grey coat |
| Nathan McLeod | Picks arguments; wants to act now, not later | Pushes to move the evidence to the docks early. Every union contact he named has been arrested except him |
| Divine Gayle | Expensive clothes; name-drops CAP and HIA officers; takes calls on a hidden phone (her children) | Her gossip is always a day stale, fed to her by the HIA. Knows James Collins's habits too well; stands at the board when alone |
| Dr Vincent Porter-Smythe | Stops to inspect old brickwork and lectures on it; loses track of time | His survey map of the tunnels is complete and one copy is missing. Kept his university post through a purge that took his colleagues |
| Paula Jones | Mothers everyone; hoards tins; cries over photographs of her children | Her supply runs line up with CAP sweeps. Asks which haven everyone is heading to |

## Level structure

The game runs five main levels with two short Safe Passage mini-levels between them, and ends in one of three endings.

&#91;embedded content: level flow · 5 levels, 2 mini-levels, 3 endings\]

Dashed boxes are mini-levels of 2–3 minutes. There is no mini-level between Levels 3 and 4: the player runs from the HQ straight into a base that is already compromised.

## Level design

Each level is built on the shared core and adds one signature mechanic.

### Level 1 — The City Maze

**Goal:** escape the walled city. **Signature mechanic:** shifting walls.

- The city is a grid of sectors divided by movable wall segments.
- When the **curfew bells** ring, walls rearrange. Segments flicker for about 2 seconds before moving, so shifts are fair.
- Anyone caught in a closing gap is pushed clear, never crushed.
- CAP patrol set routes; loudspeakers broadcast slogans and, sometimes, the next shift.
- Rooftops carry painted slogans: *OBEY · WORK · WORSHIP*.
- Teaches the basics: moving, hiding in doorways, line of sight, alert states.
- **Evidence:** 2–3 minor items (e.g. a CAP duty roster annotated by the HIA).

Stone throwing is introduced here: a rubble pile near the start and a lone CAP officer guarding a gap.

### Safe Passage I

**Goal:** reach the resistance base through the outer tunnels. Short (2–3 minutes).

- Uses the Level 4 tile set and torch lighting.
- Light threat: a single CAP sweep, no HIA.
- Arrival: meet the resistance, tutorial for the **evidence board**, first leaks.
- Informant tells planted.

### Level 2 — The Country Roads

**Goal:** reach the hideout before dawn. **Signature mechanic:** lightning.

- Night, thunderstorm, rain. The screen is dark except for light sources.
- **Lightning** lights the whole map for a moment: the player sees the route, and every patrol sees the player.
- CAP vehicles sweep roads with headlight cones; checkpoints sit at junctions.
- Dark forests are safe but slow; roads are fast but exposed.
- **Evidence:** 2–3 items, one major (e.g. photographs of HIA agents meeting a Committee member in secret).

**The dawn timer:** the only timed level. The timer is the light itself: as dawn nears, the darkness layer slowly thins and the sky turns grey, so the player becomes easier to spot. The taskbar shows time to dawn. Reaching full daylight in the open ends in capture.

### Safe Passage II

**Goal:** return to the base by a different route. Short (2–3 minutes).

- Slightly tougher patrols than Safe Passage I.
- A **newcomer** asks for shelter; more informant tells.
- More leaks on the board. Optional accusation before leaving.

### Level 3 — The Headquarters

**Goal:** infiltrate a regional HIA office and steal the coup dossier. **Signature mechanic:** full stealth.

- Multi-room building: offices, archives, interrogation wing, roof.
- Guards with vision cones; cameras; keycard doors by clearance level.
- Search filing cabinets and desks for minor items; crack the director's safe for the **coup dossier** (critical).
- Escape route opens once the dossier is taken; the alarm may trigger.

### Level 4 — The Tunnels

**Goal:** assemble the full case and reach the docks. **Signature mechanic:** the compromised base.

- The player arrives straight from the HQ to find the tunnels infiltrated.
- Torch light only; CAP sweep teams and HIA agents in plain clothes.
- Visit the **safe havens** (allies' hideouts) to collect the pieces they've kept.
- Final evidence board session: last leaks, then pick what to take for the broadcast.
- Difficulty set by the informant result and HIA suspicion.

### Level 5 — The Voyage

**Goal:** reach the pirate radio ship and broadcast. **Signature mechanic:** the boat.

- Steal a small boat at the docks.
- Fog, harbour searchlights, patrol launches, currents that push the boat off course.
- Board the ship; the broadcast plays as the ending, shaped by the Fracture.

## Tech architecture

One shared core serves all seven levels, so each new level is mostly a map, its art and one signature mechanic.

### Shared systems

| System | Responsibility | Used by |
| --- | --- | --- |
| Scene manager | Title, levels, evidence board, cutscenes, endings; transitions | All |
| Tile map | Loads level data (JSON/CSV), collision, wall layers | All |
| Entity system | Player, guards, vehicles, boats, pickups, allies | All |
| Guard AI | Patrol → suspicious → alert → search → return; vision cones; hearing; investigates thrown stones | All |
| Lighting layer | Offscreen darkness canvas with lights cut out (`destination-out`) | L2, Passages, L4, L5 |
| Camera | Follows the player, clamps to map, screen shake | All |
| Game state | Evidence held, Fracture bonds, informant flag, HIA suspicion | All |
| Save system | `localStorage` save between levels (wrapped in try/catch) | All |
| Audio | Loudspeakers, bells, sirens, rain, thunder | All |
| HUD | Alert indicator, evidence count, slogan ticker | All |

### Guard variants

Every enemy is the same guard AI with different settings:

| Variant | Speed | Vision | Notes |
| --- | --- | --- | --- |
| CAP officer | Medium | Medium cone | Loud; calls backup |
| HIA agent | Medium | Wide cone | Plain clothes in L4; quiet; follows the player instead of attacking |
| CAP vehicle | Fast, roads only | Headlight cone | L2 |
| Patrol launch | Fast, water only | Searchlight | L5 |
| Camera | Static | Sweeping cone | L3 |

### Project structure

```
unfrith/
  index.html
  css/style.css
  js/
    main.js            // boot, loop
    core/              // scene manager, input, camera, audio, save
    world/             // tilemap, collision, lighting
    entities/          // player, guard, vehicle, boat, pickup, ally
    ai/                // guard state machine, vision, pathfinding
    systems/           // fracture, evidence, informant
    scenes/            // title, level1…level5, passage1, passage2, board, ending
    ui/                // HUD, evidence board UI, dialogue
  levels/              // level data (JSON)
  assets/              // sprites, tiles, audio
```

Vite with plain ES modules. The scaffold uses src/ in place of js/ and public/ for levels and assets (see the README).

## Art, audio and UI

The look is a muted, rain-soaked brutalist Britain seen from directly above, where regime red is the loudest colour and resistance is shown by warm light.

### Art

- Strict top-down view, original-GTA style, with small tiles for fine detail (see Display)
- Palette: concrete greys, wet blacks, sodium orange; regime red for CAP, flags and slogans; a single warm amber for the resistance
- Rooftop slogans and the Supreme Father's face on giant posters, readable from above
- The player: a dark hooded coat, no visible features

### Typography

| Role | Font | Why |
| --- | --- | --- |
| Main | Cormorant Garamond | Classical, literary; body text, dialogue, menus |
| Title | Stardos Stencil | A serif stencil: shares Garamond's classical bones but reads like regime crates and resistance graffiti. Has þ and Þ |
| Monospace | Special Elite | Typewriter face for dossiers, logs, telegrams and taskbar data |

All three are self-hosted through Fontsource; the title is set in mixed case (*Unfriþ*) so the lowercase þ shows.

### Palette

Bleak, but never pure black and white. All colours live as CSS variables in `src/styles/theme.css`.

| Group | Colours |
| --- | --- |
| Core | Soot `#1c1d1b`, concrete `#2a2b28` → `#a8a69c`, paper `#d8d2c4` |
| Regime | Regime red `#9e2b25`, dark `#5e1a17` |
| Resistance | Amber `#d9a441`; sodium lamps `#c9822e` |
| City | Wet slate `#2e3236`, brick `#5b3a32`, puddle `#3b4a52` |
| Countryside | Forest `#0f1a14` / `#1d2e22` / `#2f4a35`, moss `#4f6b45`, lightning `#e8ecf2` |
| Headquarters | Mint `#a8cbb7` / `#7fa894`, tile `#c9cfc4`, grime `#6f716a` / `#474943`, fluorescent `#e6f0e8` |
| Tunnels | Brick `#3d3029`, damp `#2b2e2a`, water `#26332f` |
| Docks and sea | Sea `#142028` / `#22343e`, fog `#8e979a`, rust `#7a4a30`, searchlight `#f1ecd6` |

### Display

The game uses 16 px tiles, half the size of earlier projects, on a 1280 × 640 play area above an 80 px taskbar.

| Setting | Value |
| --- | --- |
| Tile size | 16 × 16 px |
| Play area (canvas) | 1280 × 640 px: 80 × 40 tiles on screen |
| Taskbar | 1280 × 80 px, HTML/CSS under the canvas (crisp text, real buttons) |
| Total frame | 1280 × 720 (16:9), scaled to fit the window |
| Scaling | `imageSmoothingEnabled = false`; CSS `image-rendering: pixelated` |
| Characters | Player and guards 16 × 16; vehicles and boats 32 × 16 |
| Level size | Larger than the screen; the camera scrolls (e.g. the city around 240 × 160 tiles) |

**Taskbar contents:** alert state (hidden / suspicious / alerted), objective, evidence count, stones carried, dawn timer (Level 2 only), slogan ticker, and buttons that open modals: Evidence, Fracture, Objectives, Pause.

### Audio

- Loudspeaker announcements (text on the HUD ticker, with an optional muffled voice effect)
- Curfew bells (L1 wall shifts), sirens, rain and thunder (L2), dripping tunnels (L4), foghorns and waves (L5)
- Sparse music; a theme of hope reserved for the Uprising ending

### UI

- No floating HUD: all game info lives in the bottom taskbar and its modals (see Display)
- Evidence board: cork board, pinned items, string links, three "recipient" envelopes (Committee, CAP, HIA)
- The Fracture shown on the board as a triangle whose sides crack as bonds weaken
- Menus styled as regime paperwork stamped and defaced by the resistance

## Build plan

Build the shared core with Level 1 first, then add each level in play order, so a playable game exists at every step. Steps 1 to 7 are done, and polish has begun (v0.9.0, 5 December 2026: the game saves itself as each stage begins, with that stage's layout seed, and the title screen offers Continue; no mid-level saves; audio deliberately kept sparse, adding only a faint 50 Hz fluorescent hum in the HQ and dripping water in the tunnels. Earlier, v0.8.0, 4 December 2026: Level 5 adds the docks on foot, a stolen skiff with a loud motor and silent oars, drifting fog that hides a still boat, currents, searchlights on the mole, patrol launches, the radio ship and the broadcast with its three endings. Earlier, v0.7.0: Level 4 sets agents, safe houses (safe, blown or turned), forgeries and the raided base from the council-table outcome. Earlier, v0.6.0: Level 3 adds keycard doors, cameras with a security switch, searchable furniture with desk-lamp hints, and a wired safe that the newcomer's combination opens silently. Earlier, v0.5.0: Safe Passage II adds the newcomer at the door, second tells and the council-table accusation, with outcomes stored for Levels 3 and 4. Earlier, v0.4.0: Level 2 adds forest cover, a hidden ford, patrol vans and a 5½-minute dawn timer); the informant pool is drawn at new game, and every member speaks three lines so the informant never talks longer than anyone else.

1. **Core + Level 1 prototype:** loop, input, tile map, camera, player, guard AI, shifting walls.
2. **Evidence board + Safe Passage I:** game state, Fracture system, board UI, lighting layer.
3. **Level 2:** lightning, vehicles, rain.
4. **Safe Passage II + informant:** dialogue, tells, accusation, random informant.
5. **Level 3:** cameras, keycards, safe, alarm.
6. **Level 4:** variant layouts by informant result, safe havens, final board.
7. **Level 5 + endings:** boat physics, searchlights, broadcast, three endings.
8. **Polish:** audio, title screen, saves, tuning.

### Open questions

All open questions were answered on 19 November 2026.
