# Neon Swarm: design brief

> Twin-stick neon arena roguelite: blast geometric swarms on a warping grid, draft a new weapon or rule-bending mod after every wave, and beat three bosses.

*Status: shipped · Version: 1.21.0*

Reverse-engineered from the shipped code (`game.js`, `data.js`, `glyphs.js`, `sfx.js`, `grid.js`, `input.js`). It describes what the game does today, not what it could do.

## Fun targets
- **Primary:** Sensation. Every kill sprays glowing particles, the spring-mesh background grid ripples and sinks into gravity wells, bombs flash and shake the screen, and a generative synthwave loop and WebAudio SFX back it up.
- **Secondary:** Expression. Three ships that play very differently (each has its own weapon for the whole run, an LT ability and a rule), a 3-card draft after every wave, and seven synergy families: every card belongs to one, and owning 2 / 4 / 6 of a family unlocks escalating bonuses, so a focused build snowballs into real power. Cards are only offered when they work with your ship. Supply Drops (bonus rare drafts) replace the shop.
- **Secondary:** Challenge. A swarm that scales with your build power, a score multiplier that resets when you're hit, and a boss every 10 waves (Hexacore, The Serpent, The Eye) across 3 sectors.

See [framework.md](../../docs/game-design/framework.md). Each target maps to a mechanic or feedback above.

## Core loop
- **Moment-to-moment (seconds):** move and aim → dodge the swarm and shoot it down → kills drop geoms (collect them to raise the multiplier and fill the bank) with particles, grid ripples and SFX → score climbs
- **Endless (minutes):** one big scrolling arena (2400x1500, the camera follows the ship) with no waves: the swarm spawns non-stop around the screen and gets tougher with time. Geoms fill an XP bar; each level-up banks an upgrade ("Y UPGRADE" on the HUD) and the player presses Y to open the 3-card draft when it's safe. Every 5th upgrade taken is followed by a Supply Drop (a bonus rare-or-better draft). Every 2 minutes "THREAT RISING" shifts the palette and speeds up enemy bullets. Elites arrive from 40s, more often and in bigger groups as the threat rises
- **Round (minutes, campaign):** clear a wave (10 per sector, wave 10 is the boss) → pick 1 of 3 draft cards → a bonus Supply Drop draft after waves 5 and 10 → tougher wave → boss → next sector or victory/death tally
- **Meta (across sessions):** saved best score, furthest sector/wave, total kills and wins. Everything (all ships, mods and Endless) is open from the start; Endless and keeps its own best score and longest survival time

## The 8 formal elements
| Element | This game |
|---|---|
| Players | 1, against the swarm |
| Objectives | Survive and clear waves, beat each sector's boss, and chase a high score |
| Procedures | Move with the left stick, aim and auto-fire with the right stick, use the ship ability, bomb, pick draft cards, reroll and banish |
| Rules | Touching an enemy or enemy bullet costs 1 HP (shields absorb a hit and push nearby enemies back without killing them; brief invulnerability). Shields cap at 3. Geometry Wars-style multiplier: +1 every 25 geoms, capped at x10 (x20 with Harvest III), it slips one step per second after 4s without a geom, and a hit halves it. One weapon per ship (drafts level it up, there is no weapon switching), 2 passives max, each mod once. Cards that need a swarm (drones, blades or turrets) or bombs are only offered to ships that have them. |
| Resources | HP and shields, bombs (start 2, max 3 base, up to 6), geoms (score multiplier; XP in Endless), reroll and banish tokens (Spare Parts card adds more), weapon levels (1 to 5) |
| Conflict | Twelve enemy types unlocking by wave (wanderer, seeker, dodger, splitter, snake, lancer, tank, gravity well, spawner, and the mid-weight Hermit, Pylons and Carapace), four elites with health bars (Gunship, Broodmother, Lance, Juggernaut) plus three bosses; enemy HP and speed scale per wave and with build power |
| Boundaries | Both modes: a 2400x1500 arena with a camera that follows the ship (eased look-ahead along movement only; aiming never moves it), and red arrows at the screen edge for nearby off-screen enemies (elites and a wave's last stragglers are always marked). Boss fights lock the camera onto one screen-sized boss arena with red walls until the boss dies |
| Outcome | Run ends on death ("Signal Lost") or after beating The Eye ("Victory"); in Endless the run lasts until you die. Results show score, best, kills, best multiplier, elites and bosses killed, and the build; A retries at once, B goes to the title |

## Controls
| Input | Action |
|---|---|
| Left stick / d-pad / WASD | Move (menus: navigate). Touch: drag on the left half of the screen |
| Right stick / arrow keys | Aim and fire. Mouse: aim, hold the button to fire. Touch: drag on the right half |
| RT (C; Space on a keyboard) | Bomb (gamepad A doesn't bomb, so a slipping thumb can't waste one). Mouse/touch: BOMB button |
| LT / X (Z / Shift) | Ship ability. Mouse/touch: ability button |
| A (Space/Enter, click, tap) | Confirm in menus; launch from title; retry on game over. In a draft: pick the selected card (mouse and touch: click it, or tap it a second time; the band at its foot says so) |
| B (Backspace, right-click) | Back in menus; resume from pause; title from game over. In a draft: **Skip** (+1 reroll and 500 × multiplier points; a SKIP button for mouse and touch, and the phone's B reads Skip) |
| X (Shift) | Banish the selected draft card (in the draft; also a button) |
| Y (F or R) | Endless: open a banked upgrade draft (mouse/touch: the UPGRADE ×N button under the XP bar, shown while upgrades are banked). Reroll the draft (also a button) |
| Left/right + A in the Next wave choice | As planned, or Hot wave (mouse/touch: tap a card, then tap it again or GO) |
| Title: up/down + A | Menu (menu.js): Campaign, Endless, How to Play, Settings (Settings is also in the pause menu, and holds **Phone controller**) |
| A phone (Settings → Phone controller) | The kit's shared phone layouts (`phone-pads.js`), no app: scan the QR code on the Phone controller screen (Back returns to Settings). The phone is a whole controller on every screen (the kit's `gamepad` layout: two sticks, A B X Y, the shoulders and Start), so nothing moves under the player's thumbs; only the labels change. In play the left stick moves, the right aims and fires, **Power** is on LT (and X), **Bomb** on RT, **Upgrade** on Y in Endless, and the pause button (Start) pauses; on every other screen A B X Y are OK, Back, Banish and Reroll for the menus and the draft. The game reads no Back button, so the phone shows none. Endless's pause menu still offers **Upgrade ×N** while upgrades are banked, for touch and mouse players and anyone who'd rather pause first. One phone at a time; it reads as a controller, so every gamepad text applies |
| Title: left/right, LB/RB, tap ◀ ▶ | Choose ship (shown in its own panel) |
| Start / Esc / P / on-screen pause button | Pause: Resume, Upgrade ×N (Endless, with upgrades banked), Restart, Settings, Quit to title. Mouse/touch: the two-bar button at the bottom centre in play (any finger, so it works while the other thumb steers) and at the right of the Reroll / Banish / Skip row in the draft. Auto-pauses on the launcher overlay, lost focus, a lost controller or a tablet turned upright |

## Inspirations
| Game | Borrow | Change / avoid |
|---|---|---|
| Geometry Wars | Twin-stick neon geometry, warping grid, geoms and multiplier | Adds waves, bosses and a finish line instead of endless survival |
| Vampire Survivors / Brotato | Build-your-run drafting, passives, rare cards and mods, a shop between waves | Manual aiming, bombs and a screen-sized arena instead of auto-fire |
| Nex Machina / Enter the Gungeon | Roguelite structure with bosses, unlockable ships and weapon variety | Short, score-driven runs and no fixed room layouts |

## Art direction
- **Style:** Neon / synthwave
- **Palette:** `#02030d` background, `#5ee0ff` hero ship (cyan), `#ff5ce1` accent (magenta), `#ff4040` danger, `#ffffff` text, plus `#d8ff3a` geoms and `#ffe866` highlights; sector grids `#1f4bff`, `#9b2cff`, `#ff3b1f`
- **Font:** Bungee for the logo and big headings, Chakra Petch for all other text (both bundled in `fonts/`); same fonts in the art
- **Rendering:** 2D canvas with pre-rendered glow sprites (2x supersampled) and a spring-mesh grid
- **Assets:** procedural (vector shapes and WebAudio, no image or audio files)
- **Cover idea:** the "NEON / SWARM" title as the title screen draws it, over the swarm being pulled into a gravity well while the Interceptor fires into it (`art/cover.html`). The cover is filled to its edges with the sector's violet, because a library tile is the bare cover on a near-black ground and a black-edged cover loses its shape there
- **Hero idea:** the same scene laid out from the window, the ship and the well in the middle and the lower left kept calm (`art/hero.html`, drawn by `art/swarm.js` with the game's own shapes and grid)

## Audio
- **SFX:** WebAudio synth in `sfx.js`: shoot, heavy, missile, hit, deflect, explode, pickup, bomb, player hit, shield, menu move/select/deny, buy, wave clear, boss warning, level up. Repeats are rate-limited
- **Music:** generative synthwave loop with three intensity levels (title, wave, boss). Music and SFX volume (0 to 10) are in Settings
- **Rumble:** hits, shield breaks, bombs, death, boss warnings and boss kills (toggle in Settings)

## Scope
## Ships (1.7, 1.8, 1.13, 1.22)
All three are available from the start. Each keeps its weapon for the whole run. 1.22 cut the roster from seven to three (Hunter, Phantom, Carrier and Reaper went, with the Pulse Laser and Homing Swarm), so mods and stat cards can be balanced against fewer ships; a save on a removed ship starts on the Interceptor.
| Ship | Loadout | Ability (LT) | Rule |
|---|---|---|---|
| Interceptor | 3 HP, Twin Blaster | Barrage: 3s of triple fire rate with +1 pierce (9s cooldown) | Every kill during a Barrage adds 0.1s to it, up to +2s |
| Warden | 4 HP, Twin Blaster at 60% damage | Turret: drop a turret (3 at once, 25s) | Turrets inherit damage, fire-rate, crit and swarm upgrades |
| Bombard | 4 HP, Nova Mortar | Detonate: blow every shell in flight where it is | Slow fire (about one shell a second), but a shell bursts in a huge blast and every kill in a blast sets off another, up to 3 to 6 links deep (by weapon level), so a swarm lined up behind you goes up in one shot. Numbers in `TUNING.mortar` |

## Synergy families (1.7)
Every weapon, passive, stat card and mod has a family. Weapons and passives count double at max level; stat cards count every time you take one. Drafts weight cards toward families you already collect. Cards show the family and what they'd add; the HUD lists active tiers.
| Family | 2 | 4 | 6 |
|---|---|---|---|
| Kinetic | +1 pierce | +1 bounce | +35% damage per pierce/bounce |
| Volatile | Explosions 40% bigger | Kills 30% chance to explode | Every kill explodes, double blast damage |
| Precision | +10% crit | Crits deal 5x | +20% crit, crits 6x |
| Swarm | +1 drone, blade, turret | Swarm damage +60% | Swarm damage x2.5, 50% faster |
| Velocity | +10% speed, ability -20% cooldown | +30% damage, +20% fire rate while moving | Burning trail, ability recharges twice as fast |
| Harvest | Geoms count triple toward the multiplier | Multiplier decays half as fast, hits keep 80%, wider magnet | Multiplier cap x20, +5% damage per step |
| Fortress | Shield break fires a nova | +1 max HP, shield every 45s | +1 max HP, shield every 25s |

## Supply Drop (1.8, replaces the shop)
After waves 5 and 10 (Endless: every 5th upgrade) a second, rare-or-better draft follows the normal one. The shop's items live on as cards: Nanite Repair, Hull Plating, Bomb Bay, Shield Cell and the new Spare Parts (+2 rerolls, +1 banish).

## Mid-weight enemies (1.23)
Picked from the canvas "Mid-weight enemies". The swarm mostly dies to one or two hits, so damage, crit and pierce cards had little to work on; these three sit between the swarm and the elites, and each has a weak side a different kind of build is good at. Numbers in `TUNING.mid`. The first time a run meets one, a note names it and says how to beat it.
| Enemy | HP | From wave | Group | How it fights | Weak side |
|---|---|---|---|---|---|
| Hermit (magenta) | 16 | 4 | 2–3 | Drifts in, its open side to the ship. While the ship aims within 30° of it the shell is shut and every bullet glances off; aimed away, it opens and fires a fan of 5 every 2s (never sooner than 0.6s after opening) | Anything that hits while you aim elsewhere: turrets, drones, blades, Tail Gun, Echo, explosions (mortar shells burst on the shell) |
| Pylons (teal, a pair) | 10 each | 6 | 1 pair | Two pylons 300–450px apart, turning at 0.35 rad/s round a middle that keeps ~220px from the ship; the beam between them costs a hit. Kill one and the other rebuilds it after 3s (a dashed line and a filling ring show where); kill both and they're gone. At most one pair per wave plan and two pairs alive | Damage that reaches both: piercing shots, blasts, shards, chains |
| Carapace (silver, gold core) | 24 | 8 | 1–2 | Walks at the ship. Four plates: a hit under 3 damage deals a third; a hit of 3 or more deals all of it and knocks a plate off; with no plates every hit counts | Big single hits: crits, Steady Aim, Last Stand, mortar shells |

## Elites (1.10)
Mini-bosses with a health bar above them and their own attacks. Bombs take 35% of their health instead of killing them; shield blasts, barriers, black holes and wells don't move or eat them. Each kill is worth 1500 points and 16 geoms. Announced with a "ELITE" note and marked on the screen edge in their color.
| Elite | Behaviour | Campaign from wave | Endless from |
|---|---|---|---|
| Gunship | Circles you at ~320px, aimed 3-shot spreads, a 14-bullet ring every 5s | 3 | 40s |
| Broodmother | Slow; lobs mines between you and it (arm after 1.1s, burst into 10 bullets if you get within 85px or after 9s; shoot them to defuse) and hatches 2 swarmers every 6s | 6 | 90s |
| Lance | Keeps ~460px away and strafes; locks a red line for 0.9s, then fires 7 fast bullets down it | 11 | 150s |
| Juggernaut | Telegraphs its charge path for 0.9s, rams at 950px/s, bursts into 12 bullets on impact | 16 | 220s |
Campaign (1.23): one elite joins waves 3, 5 and 7 of every sector, and two of different kinds (where two are unlocked) waves 8 and 9, spread through the wave (`TUNING.elites`). Endless: first at 40s, then every 40s minus 6s per threat level (min 22s), 1 + threat/2 at a time, at most 4 alive.

## Drafts, mods and fusions (1.20)
**The draft screen.** Three cards (four with Wide Draft) under a title that names the kind of draft. Each card has a coloured band with its kind and rarity, a line icon from `glyphs.js` (one per mod and fusion, a family emblem for stat cards; drawn once and cached, glowing on High graphics), the name, the text, a red **But…** line for a trade-off, and a footer with its family and what it adds (★ when it reaches a tier). The selected card grows downward (`DRAFT_EXT`): what its family's next tier gives ("At 2: …", or a gold "★ Unlocks II: …" when this pick reaches it), then a band in the card's colour that picks it: TAP AGAIN TO PICK, CLICK TO PICK, or the A button's name. There is no PICK button. Below the cards only the quiet Reroll / Banish / Skip row with their counts (mouse and touch; CONTINUE alone when no cards are left) or the Y / X / B prompts (controller and keyboard). 1.24 dropped the tier line and the seven-family strip from under the cards (option 3 of the "Draft screen bottom" mock-ups): every family's count is on the pause screen. The HUD is hidden behind it.

**Kinds of draft.**
| Kind | When | Cards |
|---|---|---|
| Choose an upgrade | After every wave; Endless level-ups | Rarity grows with the sector |
| Hot wave reward | After a wave you chose to make hot (+1 reroll) | Rare or better |
| Supply Drop | After waves 5 and 10; Endless every 5th upgrade | Rare or better |
| Elite bounty | One per elite core collected (Endless: the next banked upgrade opens as a bounty) | Rare or better |
| Beacon reward | Endless: a beacon held to full charge (1.21) | Rare or better |
A campaign wave's drafts come one after another (`queueDrafts`), then the Next wave choice. Bonus drafts earned during a wave (`G.bonus`) join the queue; in Endless each is a banked upgrade (UPGRADE ×N) that opens as its kind.

**Next wave choice.** Before campaign waves 2 to 9: **As planned**, or **Hot wave**: an extra elite and a 30% bigger swarm (`TUNING.route.density`), paid with a rare-or-better draft and +1 reroll. The HUD says HOT WAVE while it runs. Boss waves are never hot.

**Elite cores.** A killed elite drops a gold core that flies to the ship after 0.6s (`TUNING.core`); collecting it banks a bounty draft (HUD: ELITE CORE ×N).

**Skip.** B on any draft (not the Next wave choice) takes nothing and pays +1 reroll and 500 × multiplier points, so passing on weak cards is a real choice.

**Mods (24).** 1.20 added 12 to the 20 before it; 1.22 cut the seven that only repeated a family bonus or a stat card (Hive Mind, Aegis Field, Rubber Walls, Slipstream, Momentum, Greed, Overdrive) and Chaos Pact. Trade-offs show their downside on the card (Glass Cannon's, double damage but max HP 1, now has its own line). New trade-offs: Steady Aim (still: +80% damage, shots pierce everything; moving: 30% slower fire), Last Stand (at 1 HP: double damage and fire rate), High Stakes (multiplier cap +10, geoms count double; a hit resets it to x1), Hunted (+50% score and geoms; a 25% bigger, 10% faster swarm). New ways to play: Graze Engine (enemy bullets passing within 46px cut the ability cooldown and score), Deflector Rounds (shots destroy enemy bullets), Tail Gun (the gun fires backwards at half damage), Gravity Rounds (a hit slides enemies within 150px about 22px toward it, easing out over a quarter second, and a violet ring closes in on the hit; 1.24 replaced an instant jump that looked like the swarm stuttering), Geom Sparks (each geom zaps the nearest enemy), Echo (a ghost 0.7s behind the ship fires the gun at 40%). Draft mods: Wide Draft (four cards). Cards that need a swarm (Drone Firmware, Drone Uplink) or bombs are only offered to ships that have them. Numbers in `TUNING.mods`.

**Fusions (5).** Legendary cards offered only once both of their mods are owned, and then often (`fusionWeight`): Meltdown (Fission + Chain Reaction: 6 exploding shards), Comet (Afterimage + Graze Engine since 1.22: ram through small enemies at full speed), Event Horizon (Singularity + Bomb Reactor: bomb black holes last twice as long and pull wider, every 25 eaten is a bomb), Jackpot (High Stakes + Overclock since 1.22: at max multiplier geoms score 5x, every 150 gives a bomb), Frostbite (Cryo Rounds + Chain Reaction: slowed enemies shatter and freeze everything near them for 1.5s).

## Endless risks and pacts (1.21)
Picked from mock-ups (canvas page "Endless risks"): Overdrive option 2, beacons option 2, pacts option 1. 1.22 removed the Surge card (Overdrive option 2) and the Swarm Pact. Numbers in `TUNING.beacon` and `TUNING.pact`.

**Beacons (Endless).** The first appears 70 s in, then 80 s after the last one went, 450–800 px from the ship (a gold arrow at the screen edge points to it). Inside its 150 px ring it charges in 6 s while the swarm is 50% bigger; outside it drains over 10 s, and after 40 s spent outside it it goes. Full charge banks a rare-or-better upgrade. The HUD says GONE IN m:ss, or HOLD THE BEACON while you're in it.

**Pacts (campaign and Endless).** A normal draft has a 30% chance to offer one pact in place of its last card (red band, PACT · its seconds), never while one runs. A pact costs something for a few seconds, then pays; die first and it pays nothing. While it runs the HUD shows a panel with its time left and payoff, and the ship a shrinking red ring with what it costs.
| Pact | For | Then | Offered when |
|---|---|---|---|
| Overheat | 40 s: gun fires 30% slower | Weapon +2 levels | A gun below max level |
| Blackout | 40 s: no bombs | +1 bomb slot, all slots full | The ship has bombs |
| Brittle | 30 s: 1 max HP | Max HP back, +1, full heal | Not Glass Cannon |
| Drought | 30 s: geoms don't raise the multiplier (it doesn't decay either) | Multiplier jumps to its cap | Below the cap |

**Pause and results.** Pause puts its menu on the left and the build on the right: ship and HP, a grid of all seven families (count toward the next tier and a pip per tier reached, dimmed at 0), then the weapon, passives and mods as chips. Results show the score large, four stat tiles (kills, best multiplier, elites, bosses), the build panel and the menu.

## Black holes (1.11, Geometry Wars 2 style)
The gravity well enemy spawns **dormant** (a dashed red ring that doesn't pull). Shooting it wakes it up: an active black hole pulls in you, enemies, geoms and your bullets, swallows enemies and grows. After swallowing 14 enemies it goes **critical** (shudders and flashes for 1.6s) and **overloads**, bursting into a swarm of fast swarmers (4 + swallowed, max 22) and shoving you away. **Destroying** it first sets off a blast (190px + 8px per swallowed enemy) that kills nearby enemies (bosses and elites take 20 damage) and pays 100 x multiplier per swallowed enemy. The Eye's black holes spawn already active. Numbers in `TUNING.well`.

**v1 must-haves**
- Twin-stick movement, aiming and bombs; 2 primary weapons (Twin Blaster, Nova Mortar), 2 passives, 14 stat cards, 24 mods and 5 fusions
- 3 sectors of 10 waves each, 12 enemy types, 3 bosses, Supply Drops after waves 5 and 10
- 3 ships and all mods available from the start, saved stats; title with ship select, pause, game over and victory screens

**Accessibility and settings (1.3)**
- Difficulty: Relaxed (+2 hull, 70% enemy HP, slower swarm and bullets, fewer enemies, longer recovery, half score), Normal, Hard (1.5x score)
- Aiming: Off, Aim assist (snaps to the enemy in a narrow cone), Auto-fire (aims and fires at the nearest enemy while the right stick is idle)
- Reduced shake and flash, rumble toggle, music and SFX volume
- Graphics: Low or High (1.19). Low starts by itself on a TV or a device the launcher or the app calls slow: at most 250 sparks alive and about 40% as many per burst, the grid a point every 80 instead of 40 (bright lines still every 160), glow on HUD panels and big titles drawn once instead of blurred every frame, sprites with half the margin round their glow, and 30 frames a second. High is the game as it always looked

**Stretch**
- Daily seed or challenge mode
- Co-op for two controllers

## Definition of done
Tailored from [complete-game.md](../../docs/game-design/complete-game.md):
- [ ] Onboarding by doing (in-world tips removed in 1.5 at the owner's request; the title lists the controls)
- [x] Clear goal and score to beat (saved best, furthest sector and wave)
- [x] An ending (beat The Eye) and a saved personal best
- [x] Difficulty curve: new enemy types by wave, scaling HP and speed, bosses every 10 waves
- [ ] Fair failure verified at handheld size (spawn warm-up of 0.75s and a clearing shockwave exist, but readability was not checked)
- [x] Retry in one press from game over (A retries with the same ship and mode, B goes to the title)
- [x] Progression and variety: drafts, Supply Drops, synergies, three ships, 24 mods and 5 fusions, random wave plans
- [x] Visual and audio feedback on every action
- [x] Juice: screen shake, particles capped at 900, grid ripples, slow-motion on death
- [x] Rumble (`input.rumble()`, toggle in Settings)
- [x] SFX for every action and a music loop
- [x] Volume / mute setting
- [x] Title menu with the best score for the selected mode and a `select` prompt
- [x] Pause on `menu` (Start / Esc / P / on-screen pause button in play and in the draft) with Resume, Restart, Settings, Quit to title; auto-pauses via `input.onPause`
- [x] Touch-only play on a tablet: starts in touch mode on a touch screen, every action has an on-screen button (BOMB, ability, UPGRADE, pause), taps from a second finger count while the other thumb steers, touch text names what's on screen, the two touch sticks are drawn (resting at bottom left and right, following the thumb), and an upright tablet is asked to turn sideways (`tests/touch.test.mjs`)
- [x] Game over and victory screens with stats and build
- [x] Settings screen (title and pause)
- [x] Saves under a versioned key (`neon-swarm-save-v1`; 1.3 fields `settings`, `taught`, `bestEndless`, `bestTime`, `endless` are merged into older saves)
- [ ] Colorblind-safe (enemies are distinguished by shape as well as color; not verified)
- [x] Reduced shake / flash option
- [x] Text at least 24px
- [x] `TUNING` object at the top of `game.js` for player, enemy scaling, waves, assist, endless and difficulty numbers (weapon and boss numbers still live in their code)
- [x] Delta-time movement, clamped to 1/20 s
- [x] `?debug` hook (`window.__ns`) and `window.__game = { state, TUNING, save, settings, titleMenu, pauseButton, upgradeButton, draftPauseButton, inputMode }`
- [ ] Steady 60fps on the Deck (not measured; `window.__prof` exists)
- [x] `node --test` passes (touch play on a tablet, in Playwright's Chromium)

## Open questions / assumptions
- Assumed Sensation is the primary target: the grid, particles and synth audio carry the identity, and the roguelite drafting builds on it.
- The manifest says 1.2.0 but the folder's git history has a single "Add Neon Swarm" commit, so earlier versions' changes are unknown.
- Enemy HP scales with build power ^0.4 (was ^0.6) and wave size with ^0.2 (was ^0.25), so upgrades feel stronger. Watch whether sector 3 now feels too easy on Normal.
- Auto-fire is strong (standing still clears wave 1). It's meant as an accessibility option, so score isn't reduced for it.
- Endless has no bosses (like Geometry Wars). A boss joining the swarm every few threat levels is a possible follow-up.
- Endless pacing (`TUNING.endless`): threat climbs one campaign wave every 18 s; first level-up at 30 geoms, each level needs 30% more plus 8.

## Changelog
- 1.24.0: **A calmer draft screen, smoother Gravity Rounds.** From the "Draft screen bottom" canvas, option 3: the tier line, the seven-family strip and the PICK button are gone. The selected card shows what its family's next tier gives and a band to pick it with; Reroll, Banish and Skip are a small grey row with their counts; the families' counts moved to the pause screen's build panel as a grid. Gravity Rounds slides enemies in instead of jumping them 22px per hit, with a ring closing in on the hit. Fixed: CONTINUE on a draft with no cards left did nothing. Tests: the touch test that tapped PICK with a second finger now taps the selected card's band; new tests for the band, the Reroll button, CONTINUE and the Gravity slide.
- 1.23.0: **Mid-weight enemies and more elites.** From the "Mid-weight enemies" canvas, all of it: the **Hermit** (shut while aimed at, open it fires a fan), **Pylons** (a pair joined by a beam that hurts; one rebuilds the other unless both die) and the **Carapace** (plates that only hits of 3+ break; small hits deal a third). Elites now join campaign waves 3, 5 and 7, and two at once waves 8 and 9 (was 3, 6 and 8); Endless elites start 40s apart instead of 50s. A first sighting of each new enemy shows a note. After a late-Endless check showed six pairs of pylons parked with their beams across the ship, pylons keep ~220px away and at most two pairs are alive. Tests: `tests/enemies.test.mjs`.
- 1.22.0: **Fewer ships, fewer duplicate cards.** A release that only removes, so the rest can be balanced: ships Hunter, Phantom, Carrier and Reaper (their Salvo, Phase, Frenzy and Reap abilities, the Pulse Laser with its beam and hum, Homing Swarm, Carrier's drone command, and the Drone Bay and Honed Edge ship cards); the mods that repeated a family bonus or stat card (Hive Mind, Aegis Field, Rubber Walls, Slipstream, Momentum, Greed, Overdrive); Chaos Pact and its Legendary draft; the Surge card in Endless drafts (Endless drafts have three cards again); and the Swarm Pact. Comet is now Afterimage + Graze Engine and Jackpot High Stakes + Overclock. Cards no longer check for a gun (every ship has one). A save on a removed ship starts on the Interceptor. No numbers were retuned. Tests: the Chaos Pact, Surge and Swarm Pact tests went with them, the fusion test uses the new Comet pair, the tablet thumb tests aim at a three-card draft, and `tests/ships.test.mjs` checks the three-ship title, the old-save fallback and that no removed card is offered.
- 1.21.0: **Endless risks and pacts.** From the "Endless risks" mock-ups: the **Surge** card in Endless drafts (take nothing now, survive 45 s of a bigger swarm and an elite, then a draft of four, rare or better), **beacons** in the Endless arena (hold the ring to charge it while the swarm grows, for a bonus draft), and **pact cards** in both modes (a downside for 30 to 40 s, then a payoff: Overheat, Blackout, Brittle, Swarm, Drought). New glyphs for them in `glyphs.js`. The two touch tests that held a thumb "over the middle card" at fixed coordinates now read the selected card's rect from `window.__game.draftCardRect`, since an Endless draft has four cards and x 640 fell in a gap.
- 1.20.0: **Better drafts, new mods and fusions.** The draft screen was redrawn (option A of three mock-ups): sharper cards with a rarity band, a line icon per mod (`glyphs.js`), a red **But…** line for trade-offs, the family it adds to, a strip of all seven families, and a SKIP button; the HUD no longer shows through. 12 new mods (five trade-offs, six that change how you fight, and Wide Draft) and 5 fusions offered once both parts are owned. Between campaign waves you choose the next wave as planned or hot for a rare draft; elites drop a core worth a bonus draft; skipping a draft pays a reroll and points; Chaos Pact trades two hot waves for a Legendary-only draft. Pause and results were restyled around the build. Fixed on the way: `openRoute` sets the draft screen itself. The touch test that tapped PICK at fixed coordinates now reads the buttons from `window.__game.draftButtons`, since the row moved from y 684 to 722.
- 1.19.2: **Quieter Pulse Laser.** The Phantom's beam hum was a saw and square wave at 0.05, measured 21 dB louder than Twin Blaster fire and playing the whole time the beam is on. It is now a filtered triangle and sine with a slow pulse at 0.012 (`LASER_VOL` in `sfx.js`): 16 dB quieter, with the same peak as gunfire.
- 1.19.0: **Graphics row for TVs.** Settings has a Graphics row again, Low or High. Low is where a TV or a slow device starts (the runtime's device hint), and it does less where a late wave costs the most: at most 250 sparks alive (900 on High) and fewer per burst, a grid half as fine (the bright lines keep their spacing), no live blur on HUD panels and big titles (the glow is drawn once and reused), tighter sprite margins, and 30 frames a second. High looks and plays exactly as before. With eleven rows, Settings puts them on the left and its title and the focused row's description in a column on the right.
- 1.18.0: **A phone is a whole controller.** In play a phone shows the kit's full-controller layout instead of twin sticks: the same two sticks, plus A B X Y, the shoulders and a Start. Y opens a banked upgrade in Endless and Start pauses, without leaving play; Power is on LT and X, Bomb on RT. Menus and the draft use the same layout with OK, Back, Banish and Reroll, so the phone no longer swaps layouts under the player's thumbs. The pause menu's **Upgrade ×N** stays for touch and mouse players. Runtime files are kit v42 (`update-runtime`; adds `ui.js` and `fonts.js`), and the manifest lists `phones` as an input. Settings leaves out the kit's new Graphics row, which would change nothing here, so every row still fits above the description line.
- 1.17.0: **Connect a phone moved into Settings.** The title menu reads Campaign, Endless, How to Play, Settings, and the pause menu loses its own entry: most players use a pad, keyboard or touch, so a phone option no longer sits beside the game modes. Settings (from the title or the pause menu) ends with **Phone controller**, which shows the same QR code; Back returns to Settings. Settings' heading is smaller so its ten rows and the description line fit the screen.
- 1.16.0: **Play with your phone.** *Connect a phone* (title and pause menus) shows a QR code; the phone that scans it is a twin-stick controller, with no app: left thumb moves, right thumb aims and fires, **Power** and **Bomb** along the top. On the menus and in the draft it turns into a stick with OK, Back, Banish and Reroll, and back to twin sticks when play resumes. In Endless the pause menu gains **Upgrade ×N** while upgrades are banked, so a phone (which has no Y in play) can open them; anyone can use it. The runtime files are kit v24 (they were v2–v11): the same keys and buttons as before; it adds `phone-pads.js` and the shared phone layouts.
- 1.15.0: Fills TVs and wide or tall screens: no more black bars. On a 16:9 TV or monitor the view is wider and shows more of the arena to the sides; on a 4:3 tablet it shows more above and below. The Deck's 1280×800 is unchanged. What decides difficulty doesn't change with the screen: the boss arena stays 1280×800 and enemies spawn around the same 1280×800 middle of the view. The HUD and the touch buttons and sticks keep to the screen's edges; the title, draft, pause, settings and game-over screens stay centred. (`fit.js` is the kit's v11, with `fill`.)
- 1.14.2: A tablet played with a controller stops auto-firing. 1.14.1 only undid 1.14.0's auto-fire once the game was in touch mode, and an iPad with a pad paired starts in gamepad mode, so it never happened; it now runs on any touch screen, whatever is being used. A choice made in Settings still stays. (The Hunter's missiles launch on their own by design, whatever Aiming says.)
- 1.14.1: Touch players aim again. The two touch sticks are drawn: faint at rest (MOVE bottom left, AIM + FIRE bottom right), solid under the thumb, and they follow where the thumb lands. 1.14.0's auto-fire default for touch is gone; a touch player it switched to auto-fire without them choosing it in Settings goes back to Off once. Auto-fire picked in Settings stays.
- 1.14.0: Touch-only tablets. The game starts in touch mode on a touch screen (no controller), so the buttons are there before the first tap. Endless has an **UPGRADE ×N** button under the XP bar (it used to need Y). The draft has a pause button. The pause, draft and game-over buttons answer any finger, so pausing works while the other thumb steers, and a thumb that was steering doesn't choose a menu row or card when it lifts. Touch text says what's on screen (UPGRADE button, pause button, "tap a card, then tap it again", right thumb instead of right stick). New touch players start with Aiming on AUTO-FIRE unless they chose Aiming in Settings. An upright tablet pauses the run and asks to be turned sideways. No page scrolling, zooming, text selection or tap flash on touch.
- 1.13.1: Build kit v6. Inside the launcher the pause menu ends with **Quit to library** (added by `menu.js`), so players can always find their way back to their games.
- 1.13.0: Ship roster. Removed Striker, Prism and Bulwark (and their Spread Shot, Ricochet and Flak weapons). New ship Bombard: Nova Mortar shells fire slowly but burst in a huge blast whose kills chain into more blasts; LT detonates shells in flight. Interceptor's LT is now Barrage (3s of triple fire rate and piercing bolts, kills extend it) instead of Dash. Reaper is safer on a miss: every Reap ends in a shockwave with 0.5s of invulnerability, and a Reap with no kills refunds half its cooldown. The last-picked ship is saved by id.
- 1.12.0: Kit v2 runtime: title, pause (Resume, Restart, Settings, Quit to title) and game-over menus on `menu.js`, Settings on `settings.js` (volumes, reduced shake & flash, text size, plus difficulty, aiming and rumble; old in-save settings migrate once), auto-pause through `input.onPause`, on-screen pause button, `fit.js` scaling with a DPR cap, saves through `save.js` under the same key, prompts from `input.label` / `drawPrompts`. Mouse (aim with the pointer, hold to fire) and touch (two virtual sticks plus BOMB and ability buttons; draft cards and buttons tappable) gameplay. Esc now pauses instead of acting as B; B/Backspace never pauses.
- 1.11.0: Black holes work like Geometry Wars 2: dormant until shot, then pull and swallow; overfed ones go critical and burst into a swarm; destroyed ones blast nearby enemies for a bonus.
- 1.10.0: Campaign now uses the big scrolling arena too; boss fights lock into a screen-sized boss arena with red walls. Four elites (Gunship, Broodmother with mines, Lance, Juggernaut) with health bars, telegraphed attacks and announcements, in campaign waves 3/6/8 and on a rising timer in Endless. Edge arrows always mark elites and a wave's last stragglers.
- 1.9.0: Balance pass. Geom Shield every 400 geoms and only with no shield; shield breaks push instead of kill; slower shield regen (Aegis and Fortress II 45s, Fortress III 25s, Bulwark 30s). Bulwark barrier: 1.5s energy, shoving drains it, slow recharge after a 1s release. Endless levels take longer (30 geoms, then +30% +8). Geometry Wars multiplier (+1 per 25 geoms, cap x10, decays after 4s); Harvest, Greed and Overclock retuned to match.
- 1.8.1: Everything open from the start: the five progress-locked mods (Afterimage, Chain Reaction, Splinter Rounds, Overdrive, Singularity) are now in the pool from the first run.
- 1.8.0: One weapon per ship (no new-weapon cards or switching); new ships Striker (Spread Shot), Hunter (Homing Swarm) and Prism (Ricochet). Cards are only offered when they work with your ship (bullets, swarm, bombs). Shop removed: Supply Drop bonus rare drafts instead, plus a Spare Parts card. Overdrive is now +40% fire rate, +25% damage; Greed doubles multiplier gain. Styled A/B buttons on the game over and victory screens.
- 1.7.0: All ships unlocked. Every ship now has an LT ability and a rule (Interceptor dash, Bulwark barrier, Phantom phase, Carrier drone command and frenzy, plus new Reaper and Warden). Seven synergy families with 2/4/6 bonuses on every card. Supply Depot rebuilt into Supplies / Arsenal / Black Market with a Sell tab. New mods: Drone Uplink, Hive Mind, Slipstream, Aegis Field; new stat card Drone Firmware and ship cards Drone Bay, Honed Edge, Emplacement.
- 1.6.0: Cleaner title screen: a single menu (Campaign, Endless, How to Play, Settings) with a ship panel beside it and a short description of the selected item. New How to Play screen lists the controls.
- 1.5.0: Removed the in-world control tips. Endless level-ups now bank and open with Y instead of popping up mid-fight. Endless camera looks ahead along movement only (eased), so changing aim no longer swings the view.
- 1.4.0: Endless reworked into Geometry Wars-style survival: one big scrolling arena (camera follows the ship, edge arrows for off-screen enemies), non-stop spawns that ramp with time, threat tiers every 2 minutes, XP-bar level-ups that open the draft, a shop every 5th level, best time saved. Endless is unlocked from the start.
- 1.3.0: Settings screen (difficulty, aim assist / auto-fire, reduced shake and flash, rumble, volumes); first-run control hints; one-press retry; bomb moved off gamepad A onto RT/LT; a hit halves the multiplier instead of resetting it; softer enemy scaling with build power; rumble; Endless mode (unlocked by beating The Eye); `TUNING` object; manifest tags.
- 1.2.0: Current version (per `pushplay.json`). Includes three sectors and bosses, four ships, unlocks, shop and drafting. History before this brief is unknown.
- 1.0.0: Added to the repo as "Add Neon Swarm" (git history shows a single commit).
