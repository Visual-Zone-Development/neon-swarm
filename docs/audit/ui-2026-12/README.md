# Menus, screens and HUD audit (December 2026)

The audit half of #6 (issue #8). No game code changed. Every screen #6 names was captured at three sizes, then checked against the style in `DESIGN.md` (neon/synthwave, Bungee for the logo and big headings, Chakra Petch for everything else) and the `game-ui` skill (one focus style, readable text at handheld size, HUD kept out of the action, prompts that match the input in use).

**Sizes:** TV is 1920×1080 with a keyboard, the Steam Deck is 1280×800 with a keyboard, the phone is an iPhone 13 held sideways (844×390, touch). The phone shots are stored at 1266×577.

**How they were made:** Playwright opened `index.html?debug` and reached each screen through `window.__ns` (`newRun`, `startWave`, `openDraft`, `screen`). Banners were held on screen by setting `G.banner` directly, so the run behind some of them is a fresh one (score 0, few enemies), and the THREAT RISING shot's HUD still says THREAT 1 while its banner says level 2: both come from the capture, not the game. The phone controller screen shows "Can't reach the game server" because the capture ran with no network; with a network that panel holds the QR code. No page errors on any screen.

## Screenshots

The Deck shots are shown below. Click through for the TV and phone versions.

| Screen | TV 1920×1080 | Steam Deck 1280×800 | Phone landscape |
|---|---|---|---|
| Title and ship select | [tv](tv/title.jpg) | <img src="deck/title.jpg" width="320" alt="Title and ship select on the Deck"> | [phone](phone/title.jpg) |
| How to Play | [tv](tv/howto.jpg) | <img src="deck/howto.jpg" width="320" alt="How to Play on the Deck"> | [phone](phone/howto.jpg) |
| Settings | [tv](tv/settings.jpg) | <img src="deck/settings.jpg" width="320" alt="Settings on the Deck"> | [phone](phone/settings.jpg) |
| Phone controller (the phone-connect card) | [tv](tv/phones.jpg) | <img src="deck/phones.jpg" width="320" alt="Phone controller (the phone-connect card) on the Deck"> | [phone](phone/phones.jpg) |
| Wave start banner | [tv](tv/wave-banner.jpg) | <img src="deck/wave-banner.jpg" width="320" alt="Wave start banner on the Deck"> | [phone](phone/wave-banner.jpg) |
| Sector play HUD | [tv](tv/sector-play.jpg) | <img src="deck/sector-play.jpg" width="320" alt="Sector play HUD on the Deck"> | [phone](phone/sector-play.jpg) |
| Boss warning | [tv](tv/boss-warning.jpg) | <img src="deck/boss-warning.jpg" width="320" alt="Boss warning on the Deck"> | [phone](phone/boss-warning.jpg) |
| Boss destroyed / sector cleared | [tv](tv/boss-destroyed.jpg) | <img src="deck/boss-destroyed.jpg" width="320" alt="Boss destroyed / sector cleared on the Deck"> | [phone](phone/boss-destroyed.jpg) |
| Upgrade draft | [tv](tv/draft.jpg) | <img src="deck/draft.jpg" width="320" alt="Upgrade draft on the Deck"> | [phone](phone/draft.jpg) |
| Pause | [tv](tv/pause.jpg) | <img src="deck/pause.jpg" width="320" alt="Pause on the Deck"> | [phone](phone/pause.jpg) |
| Endless HUD (XP bar, banked upgrade) | [tv](tv/endless-hud.jpg) | <img src="deck/endless-hud.jpg" width="320" alt="Endless HUD (XP bar, banked upgrade) on the Deck"> | [phone](phone/endless-hud.jpg) |
| Threat rising | [tv](tv/threat-rising.jpg) | <img src="deck/threat-rising.jpg" width="320" alt="Threat rising on the Deck"> | [phone](phone/threat-rising.jpg) |
| Game over (Signal lost) | [tv](tv/gameover.jpg) | <img src="deck/gameover.jpg" width="320" alt="Game over (Signal lost) on the Deck"> | [phone](phone/gameover.jpg) |
| Victory | [tv](tv/victory.jpg) | <img src="deck/victory.jpg" width="320" alt="Victory on the Deck"> | [phone](phone/victory.jpg) |

## Problems found

Each item names the screen, the sizes where it shows, the rule it breaks and a suggested fix. Numbered so the owner can answer "agree 1–5, skip 9".

### Consistency across screens

1. **Four different focus styles.** Title: white outline with a lime arrow. Pause: solid cyan fill, sentence case. Settings: solid orange fill. Game over: solid green fill. *All sizes.* Breaks `game-ui`'s "one focus style everywhere"; the orange and green aren't in the neon palette in `DESIGN.md`. **Fix:** use the title's style (dark panel, neon outline, glow on the focused row, arrow marker) for every menu, with colour kept for meaning (e.g. Retry in the sector's accent).
2. **Two families of menu panel.** Title, How to Play, the draft and the phone controls list use sharp-cornered dark panels with a neon edge. Pause, Settings, game over and the phone's QR card use the kit's rounded, flat, edge-less rows. *All sizes.* Breaks `DESIGN.md`'s neon look and `game-ui` consistency. **Fix:** one panel style (sharp corners, thin neon edge, faint glow) for every menu row and card.
3. **Mixed case in menus.** Title rows are upper case (CAMPAIGN, ENDLESS); pause rows are sentence case (Resume, Quit to title); Settings values mix NORMAL, OFF with Off, On, Normal, High. *All sizes.* **Fix:** upper case for menu rows and option values, sentence case only for descriptions.
4. **Key prompts drawn three ways.** Grey key caps with a label (`Space Bomb`, `Backspace Back`), a bare key letter in the label (`Z BARRAGE`, `F UPGRADE ×2`), and plain text (title: `Space select · ◀ ▶ ship · Esc pause`). *TV, Deck.* Breaks `game-ui`'s "one prompt style". **Fix:** use the key-cap chip for every prompt, including the ability and upgrade labels and the title's hint line.

### Settings

5. **The list runs into the top and bottom edges.** The first row (Master volume) almost touches the top of the screen and Back sits on the bottom edge; on the phone there is no margin at all. *All sizes, worst on the phone.* Breaks `game-ui` safe margins. **Fix:** a smaller row height (11 rows fit in about 620 px at 56 px a row) with the same margin as the other screens.
6. **The right-hand column is empty.** `DESIGN.md` 1.19.0 says Settings shows the focused row's description under the title; with Master volume focused the column is blank, and the heading sits off to the right on its own. *All sizes.* **Fix:** give every row a one-line description, or centre the heading above the list when there is none.

### HUD

7. **The banked-upgrade prompt is hard to read.** With a keyboard, `F UPGRADE ×2` is drawn in dark olive on navy at the end of the XP bar: the lowest-contrast text on the HUD, and the one telling you to act. *TV, Deck* (touch shows a clear UPGRADE ×2 button). Breaks `game-ui` contrast. **Fix:** draw it at full lime with a gentle pulse while upgrades are banked, as a key-cap chip (item 4).
8. **The HUD shows through every overlay at about 40%.** Pause, the draft and game over all dim the HUD but leave it readable, so the weapon box, the BARRAGE bar and the `Space Bomb` chip sit beside and under menu buttons; in the draft the BANISH button overlaps the dimmed BARRAGE label (Deck) and the player's ship draws under it (phone). *All sizes.* **Fix:** dim the HUD to about 15% under overlays, or hide the bottom corners, so only the menu reads.
9. **The score and multiplier are small and alone in the corner.** The score is about 24 px on the Deck with the multiplier bar a thin grey line beside it; the top-centre sector line is larger than the score. *Deck, phone.* Breaks `game-ui` hierarchy (the score is the number a twin-stick player watches). **Fix:** a larger score in Bungee, the multiplier bar in the lime of the `×N` and twice as thick.
10. **The weapon box and the pause button use different frames.** Bottom-left is a yellow-edged box, bottom-centre a grey-edged square, bottom-right a filled bar with no box. *All sizes.* **Fix:** one frame for every HUD widget (ties to item 2).

### Draft

11. **The actions are shown twice.** PICK / REROLL (1) / BANISH (1) buttons, and right under them a prompt row saying `Space Pick · F Reroll · Shift Banish · Esc Pause`. *TV, Deck.* **Fix:** put the key cap inside each button (`[Space] PICK`) and drop the second row; keep `Esc Pause` on its own.
12. **The focused card's top bar changes colour with rarity, the others don't move.** The focused card is outlined white and raised, but its coloured top bar matches its rarity, so a rare focused card and a rare unfocused card look alike except for the outline. *All sizes.* **Fix:** keep the rarity bar, and add the same glow/scale as the title's focused row so focus reads at a glance on a TV.

### Game over and victory

13. **No prompts on game over.** Pause and the draft show what each key does; game over shows only the two buttons. *TV, Deck.* Breaks `game-ui`'s "every screen says how to leave it". **Fix:** the same prompt row as pause (`Space Retry · Backspace Title`).
14. **A lot of empty space between the run summary and the buttons.** The build line ends about a third of the way up and the buttons sit at the bottom. *All sizes.* **Fix:** list the run's full build (weapon, passives, mods with their family tiers) in that space, as the pause menu's YOUR BUILD does, or move the buttons up under the summary.

### How to Play and phone controller

15. **How to Play has a large gap between the controls and the rules paragraph, and the paragraph is plain grey text.** *All sizes.* **Fix:** move the paragraph up under the table in a panel of the same style, with the key words (multiplier, synergy family) in their HUD colours.
16. **The phone controller's QR card is a different panel.** Rounded and edge-less beside the sharp neon controls list. *All sizes.* **Fix:** same panel as item 2, with a neon edge round the QR code.

### Banners and transitions

17. **Banners have no backing.** WAVE 1, WARNING, BOSS DESTROYED and THREAT RISING are drawn straight over the grid and enemies, and the subtitle is plain white Chakra Petch. They read well on an empty arena but are drawn over spawning enemies at the start of a wave. *All sizes.* **Fix:** a short dark band behind the banner (full width, fading at the ends) and the subtitle in the banner's colour.

### Already good

- Title and ship panel read well at all three sizes; the touch hint line changes for touch ("Tap a mode to start").
- How to Play, the draft and the HUD labels change with the input in use (keys, touch buttons).
- Text stays readable on the phone: the smallest text (draft card details, prompt chips) is still about 14 px tall there.
- The TV view fills the screen with no bars; the HUD keeps to the edges.
