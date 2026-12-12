# Ashen Sigil

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/shiqixjiang/ashen-sigil/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/shiqixjiang/ashen-sigil/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Climb fifteen floors of a burning tower, forge your deck from ember and ash,
and break the Sigil Keeper. A complete roguelike deckbuilder in plain static
files: no build step, no libraries, no network requests — every card, creature
and chime is drawn and synthesised in code.

![Battle: hand, energy and enemy intent](screenshots/1-battle.jpg)
![The branching tower map](screenshots/2-map.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works too, and `game/index.html`
plays straight from disk in a desktop browser.

## How to play

- **Goal** — climb 15 floors of the branching map and defeat the Sigil Keeper.
- **Combat** — 3 Energy, draw 5 cards a turn. Click a card to play it;
  attacks ask for a target. Enemies telegraph their next move (intent) above
  their heads, so Block before the big hits land.
- **Statuses** — Vulnerable takes +50% damage, Weak deals −25%, Frail gains
  −25% Block, Scorch burns at the start of the victim's turn and decays.
- **Deckbuilding** — after each battle add 1 of 3 cards (or skip: a lean deck
  draws its best cards more often). Elites and treasure grant relics, rest
  sites heal or upgrade a card, merchants sell cards/relics/potions and will
  burn a card out of your deck, and unknown rooms hold story events.
- **Potions** — three slots in the top bar; click one during combat to use it.
- **Keys** — `1`–`9` play cards, `E` / `Space` ends the turn, `D` views the
  deck, `M` toggles sound, `Esc` cancels targeting.

Three difficulties (Story / Standard / Ashen), seeded runs with a daily-seed
shortcut, a saved run you can continue, and a persistent best score.

## What's inside

- 34 cards (attacks, skills, powers; common to rare; every card upgrades),
  15 enemies across three tiers plus elites and a two-phase boss,
  12 relics, 6 potions, 5 story events.
- `game/src/data.js` — all content as declarative tables.
- `game/src/engine.js` — pure run/combat logic with a seeded RNG; the same
  code the browser plays is exercised headlessly by the tests.
- `game/src/main.js`, `art.js`, `audio.js`, `style.css` — UI, inline-SVG art,
  synthesized WebAudio effects, ember-particle backdrop.
- `test.mjs` — `node test.mjs` drives 120 full runs with a greedy bot and
  asserts map reachability, combat termination and balance sanity
  (bot win rates at last run: Story 11/40, Standard 6/40, Ashen 0/40).
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
