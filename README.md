# Outbreak

Top-down zombie mutation survival game that runs in a browser.

## Team members
- Ethan Kirby Z. Nueve
- Tito G. Crisol Jr.
- James Nicolas P. Reginan
- Jose Joshua Dela Peña
- Ike Blu Lanzaderas
- Keenan Yurong

## Features
- Accounts and a leaderboard
- Waves last 30 seconds and get harder
- Level-up upgrades
- Dodge dash with a short invincibility window (2 second cooldown)

## Survivors
| Survivor | How it plays |
|---|---|
| Butcher | Melee. Starts with a knife. Picks a sword, axe or spear at level 3, which upgrades at levels 6 and 10 |
| Ranger | Shoots toward the mouse. Picks a shotgun, rifle or SMG |
| Builder | Places towers inside a base and levels up by holding it. Picks gun, tesla or mortar towers |
| Mutant | Melee. Health drains, kills heal and fill a rage meter. Picks tentacles, bone blades or plague cloud |

Every survivor picks a path at level 3, which upgrades at levels 6 and 10.

## Zombies
| Zombie | Starts at | Behaviour |
|---|---|---|
| Walker | Wave 1 | Normal speed and health |
| Runner | Wave 2 | Fast, low health |
| Spitter | Wave 3 | Lobs acid that leaves a pool |
| Tank | Wave 4 | Slow, high health, heavy damage |

## Stack
HTML canvas and JavaScript (UI), Node.js with Express (server), SQLite (database)

## Run
Requires Node.js 22.13 or newer.

    npm install
    npm start

Open http://localhost:3000

## Controls
| Key | Action |
|---|---|
| WASD | Move |
| Mouse | Aim (Ranger, Butcher) |
| Space | Dodge |
| M | Mute music |
| E | Place a tower (Builder, up to 6, cost starts at 50 scrap and rises by 25) |

## Files
- `server.js`: server, accounts, database and leaderboard
- `public/game.js`: game logic and drawing
- `public/art.js`: survivor, zombie and effect drawings
- `public/fx.js`: attack and hit effects, plague clouds
- `public/index.html`: page layout and style
- `game.db`: database, created on first run. Do not commit it

## To do
- Playtest all four survivors and balance the waves
- Record the video demo
- Submit the GitHub URL and video demo on MOLE

## Testing
Open http://localhost:3000/?dev, log in, and use the panel to pick a survivor, path and level. Test runs are not saved.

## Limits
Scores are sent by the browser, so a player can fake them. Logins reset when the server restarts.
