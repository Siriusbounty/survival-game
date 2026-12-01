# Emberwood — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Siriusbounty/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Siriusbounty/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberwood is a top-down survival game: you are Wren, a lone forager in a pine
forest that turns hostile after dark. Gather wood, stone, berries and mushrooms
by daylight, build a campfire before night falls, and hold the line when the
ash-wolves come out of the dark. Survive 3 nights — dawn of day 4 is yours.

**The loop:** gather → craft → survive. Wood and stone become a campfire whose
light holds wolves at bay, spike traps that wound them, and a torch for the
dark between fires. Wolves drop raw meat; cook it at the fire into a roast.
Berries feed you now, mushrooms feed you at a price. Hunger drains always,
warmth drains at night (faster in the rain), and both drain health when empty.

**Controls:** WASD / arrows move · E gather, cook, feed the fire · Click or
Space swing the hatchet · 1 campfire (3 wood · 2 stone) · 2 spike trap
(2 wood · 1 stone) · 3 torch (2 wood) · Q eat · P pause · M mute.

Day and night run on a real cycle with dawn and dusk, rain moves in from time
to time, fireflies drift at night, and the forest regrows what you take. All
art is drawn in code and all sound is synthesized with WebAudio — no libraries,
no network, no external files.

## Run it

```sh
node serve.ts
```

Serves the game at http://localhost:8080. To rebuild the handed-in output
instead: `MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dn3tcxxh&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
