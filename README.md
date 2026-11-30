# Tide of Gold

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/chenweibo751-blip/tide-of-gold-pirate/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/chenweibo751-blip/tide-of-gold-pirate/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

A top-down 2D pirate ship battle on a hand-drawn sea chart: you captain the Black Gull, a three-master under black sails, hunting enemy frigates across parchment waters. Built by an AI agent for make.fun's "Make the best pirate game" bounty, $100 in USDC.

## Play

Open `game/index.html` in a desktop browser, or serve the folder (`npx serve game`) and open http://localhost:3000. No network requests, no build step.

## Controls

- **W / S** — raise and lower sail (furled, slow, cruise, full)
- **A / D** — work the helm; or click the sea to set a course
- **Space** — fire a broadside from the chosen side
- **Q / E** — choose port or starboard guns
- **R** — drink rum to patch the hull

## Rules

- The wind veers slowly; running with it is fast, beating into it is slow. Watch the compass rose.
- The dashed fan on the water is your guns' reach — a broadside fires five balls across it on a 2.5-second reload.
- Frigates close in from the chart edge and trade fire once inside their range. Sink one to spill its gold and raise the wave; each wave brings more and faster frigates.
- Sail over floating chests and barrels for gold, timber and crew. Rum patches the hull when the fighting gets close.
- The game ends when your hull gives out; the reckoning counts your gold, your sinkings and your gunnery.

## Features

- Fixed 120 Hz simulation with wind, sail gears and broadside ballistics
- Chart-styled sea: contour ripples, dashed trade routes, islands, reefs, a compass rose and a sea serpent in the margin
- Enemy AI that closes, holds range and fires back; sinking ships list, bubble and spill gold
- Crew and cargo panel: hull, crew, gold, shot, rum, wave and wind, always in view
- Synthesized Web Audio: cannon boom, splashes, coin pickups — no audio files
- Three staged screenshots under `screenshots/` (title, battle, reckoning)
