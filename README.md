# bramble-bloom-maze

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/usb-star001/bramble-bloom-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/usb-star001/bramble-bloom-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

**[▶ Play Bramble & Bloom in your browser](https://usb-star001.github.io/bramble-bloom-maze/)** — no install, works on phone and desktop.

[![Bramble & Bloom cover](screenshots/1-cover.jpg)](https://usb-star001.github.io/bramble-bloom-maze/)

Bramble & Bloom is a maze game set in a clay garden. You guide Pip, a round green sprout, through violet hedge mazes to a gold gate marked EXIT. The game runs in a desktop browser from static files, with no build step and no network requests.

## What is in the game

- 12 levels in 3 tiers: Sprout (levels 1 to 4), Bloom (levels 5 to 8), and Bramble (levels 9 to 12). Grid size rises from 11x9 to 23x19 cells, and hazard counts rise with it.
- 2 maze generation algorithms: a recursive backtracker and a randomized Prim generator. Each level uses seed 1200 plus its level number, shown in the HUD, so every maze is reproducible. A braid pass opens a few loops, more in later tiers.
- Keys and doors: 16 gold keys and 16 pink doors across the 12 levels. A closed door blocks Pip; walking into it with a key opens it and uses the key. Beetles slip under doors.
- 18 beetles across the levels. They patrol between waypoints and chase Pip along a shortest path when close. Touching one costs a heart.
- 86 thorn tiles across the levels. Stepping on thorns costs a heart and knocks Pip back to the last safe tile. Pip has 3 hearts; at zero the run fails and can be retried.
- 68 collectible stars across the levels. A run earns 1 rating star for finishing, plus 1 for finishing at or under par time, plus 1 for collecting every star in the level.
- 4 dusk levels (6, 9, 11, 12) with a torch radius around Pip: 3.2, 2.8, 2.6, and 3.0 tiles. Outside the lit radius the maze is dark.
- A side-panel map that fills as you explore. Tiles within sight radius 3 of any tile Pip has occupied are drawn; the rest stays dark. The HUD shows explored percent, time and par, steps, stars, keys, hearts, and the seed.
- Par times come from the shortest route through each maze: round(shortest tiles x 0.34 x tier factor), with tier factors 1.6, 1.45, and 1.3, and a 20 second minimum. Pars run from 0:26 to 0:59.
- 4 control schemes: arrow keys and WASD with input buffering, mouse or tap click-to-walk along a computed route, a press-and-hold on-screen D-pad, and swipe on the maze. P or Esc pauses, R restarts, M mutes, Enter confirms.
- 8 procedural sound effects (step, star, key, door, hurt, win, fail, click) plus a pentatonic music loop, all generated with WebAudio. No audio files. A mute toggle persists.
- Progress (unlocked level, best rating and best time per level, mute setting) is saved in localStorage.

Every level is checked for solvability: tools/check-maze.mjs searches the state space of position plus collected keys plus opened doors for all 12 levels and confirms the exit is reachable and every star and key can be reached. It prints the counts above.

## Limits

The whole maze is always fitted to the frame, so on the largest levels the tiles are small; the map panel carries the detail there. In dusk levels the map still only shows explored tiles, and the main view shows nothing beyond the torch falloff. Click-to-walk plans a route that fetches keys before doors, but it does not dodge beetles for you; beetles keep moving while Pip walks. Sound starts only after the first click or key press, as browsers require.

## Run it

Serve the game folder with any static file server, for example:

    node serve.ts

Then open http://localhost:8080 in a browser. The game itself loads nothing over the network; the server only hands out the files in game/.

To build the hand-in output the way the grader does:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

main.ts copies game/ and screenshots/ to the output directory and writes dossier.json there. Run it twice into two folders and the results are byte-identical.

To verify the levels:

    node tools/check-maze.mjs

## Screenshots

screenshots/ holds 4 shots staged by the game's own autopilot playing the real rules: the cover mid-run on level 5, a dusk run on level 9, the title screen, and a finished level 4 run with its stats. shots.json lists the query string for each.

Made for make.fun: https://make.fun/
