# Emberfall Tactics — The Ashen Vale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Fajargh/best-turn-based-tactics-game-20261213-1600-001/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Fajargh/best-turn-based-tactics-game-20261213-1600-001/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics campaign that plays offline in a desktop
browser from static files — no build step, no network requests, no external
fonts or libraries. Four heroes cross the Ashen Vale over **3 maps**: rout the
enemy at the Ashen Ford, seize the Shrine of Embers, then defeat the Ashen
Warlord on his pyre hill. Between maps you choose a party-wide blessing.

## The game

- **Grid tactics on a 12×9 board** with terrain that matters: Emberwood cover
  (+2 DEF, +15 avoid), Cinder Hills (+1 ranged range, +2 downhill damage),
  Sunken Ruins (+3 DEF), an impassable Glass River with a Burnt Bridge, and a
  healing Ember Shrine. Movement is Dijkstra over terrain costs.
- **Four heroes, distinct classes** — Kael the Bladewarden, Lyra the Thorn
  Archer, Mira the Cinder Mage, Sera the Dawn Cleric — each with move/range
  stats and **2 abilities with cooldowns**: Ember Cleave (splash), Rallying Cry,
  Piercing Shot, Thorn Snare (root), Cinderfall (splash + burn), Glass Frost
  (chill), Dawn Mend (heal), Aegis Ward (shield).
- **Enemy force with real AI**: Ash Husks, Glass Stingers, Cinder Brutes and the
  Ashen Warlord evaluate every reachable tile × target by expected damage,
  lethal chances, counterattack risk and target value (they hunt your healer),
  and advance through cover when they cannot attack.
- **Damage forecast before you commit**: damage, hit %, crit %, counterattack,
  flanking bonus (+3 damage / +10 hit / +10 crit with an ally on the far side),
  high-ground and terrain defense — all shown, with a dashed aim line.
- **Initiative turn-order bar**, move-range and attack-range highlights, path
  preview, status effects (burn, root, chill, shield, rally), floating damage
  numbers, particles, screen shake, procedural WebAudio sound effects with mute.
- **Campaign structure**: title screen with difficulty select (Story / Normal /
  Heroic), how-to-play overlay, 3 maps with different objectives (rout / seize
  / defeat the commander), upgrade choice between maps, victory and defeat
  screens with full battle statistics. Fallen heroes stay fallen.
- **Keyboard + mouse**: arrows/WASD move the cursor, Enter selects/confirms,
  Esc cancels, Tab cycles heroes, Space ends your phase, H help, M mute.
  Deterministic with `?seed=N`; `?shot=title|battle|forecast|victory` sets up
  real game scenes (used for the screenshots).

## How to run

Play it: serve the `game/` folder with any static server and open it in a
desktop browser, for example:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Hand it in (Node 22): copies `game/` + `screenshots/` to the output directory
and writes `dossier.json` via the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — make.fun dossier library, copied from the kit unchanged
- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — terrain, classes, abilities, the 3 campaign maps
- `game/src/engine.js` — movement, ranges, combat forecast, status, enemy AI
- `game/src/render.js` — all canvas rendering (terrain, units, panels, screens)
- `game/src/audio.js` — procedural WebAudio sound effects
- `game/src/main.js` — game state, input, turn flow, campaign, screenshot scenes
- `screenshots/` — real renders of the game (battle, forecast, title, victory)

<sub>Entered on [make.fun](https://make.fun/?ref=8cvj6bwy&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
