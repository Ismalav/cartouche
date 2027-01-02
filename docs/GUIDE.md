<p align="center"><b>English</b> | <a href="GUIDE.fr.md">Français</a></p>

# Cartouche guide

## Install

1. Open `Installer-Cartouche` and click Install. Windows may say "Windows protected your PC", because the app is not signed: click "More info", then "Run anyway".
2. Launch Cartouche from the Desktop.
3. Choose the folder where you keep your games, or drop it in the window. A single ROM works too. Cartouche then downloads the emulator you need (Azahar for 3DS, melonDS for DS, mGBA for GBA, Game Boy and Game Boy Color) and the UPR FVX randomizer from their official repositories. You only need Internet that one time.

**On Linux (beta)**, use `Cartouche-….AppImage` instead of the first two steps: put the file wherever you like, allow running it as a program (right-click, "Properties"), then open it. On Wayland you need XWayland, which most systems include.

You need a copy of a game you own: a `.gb` or `.gbc` for Game Boy and Game Boy Color, a `.gba` for GBA, a `.nds` for DS, a **decrypted** `.3ds`, `.cci` or `.cxi` for 3DS. Cartouche never modifies this file and does not provide any game.

## Your games folder

Cartouche searches the folder and all its subfolders. Your files are only read, never moved. When it is done, it shows what it found and why a file was refused.

- New games in the folder are added when Cartouche starts and when you come back to its window, or with "Search now" in Options.
- The most played game comes first. To arrange them yourself, drag an icon with the mouse. "Most played first", in Options, brings back the default order.
- A game whose ROM is gone leaves the menu. It comes back with its runs when the ROM does, even from another place in the folder.
- Gold, Silver and Crystal run on Game Boy Color, even if their file ends in `.gb`. Red, Blue and Yellow run on Game Boy.
- Switch games are sorted in their own tab, but can't be launched. They are recognized by file name.
- A game in an archive (zip, 7z, rar) must be extracted first.

## ROM hacks and fangames (beta)

This is in beta: not everything has been tested yet. Any problem? Tell us on Discord.

A GBA, DS or 3DS ROM hack or fangame is added like any other game. Cartouche doesn't know what is inside, so it becomes a "free game", played as is. Only Boundless Black 2, Renegade Platinum, Blaze Black 2 Redux, Emerald Legacy, Inclement Emerald, SoulGold, Wishes of Tomorrow and Radical Red get everything else too: randomizer, tracker and bank. Their Pokémon can only go to games of the same hack.

Every version of a hack stores its data elsewhere: the randomizer, tracker and bank only work with the known version. Any other version is added as a free game.

| ROM hack | Known version |
| --- | --- |
| Boundless Black 2 | 1.0.9 FR (RC4) and 1.1.1 EN |
| Emerald Legacy | 1.1.4 |
| Inclement Emerald | 1.13 |
| SoulGold | 1.2.1 |
| Wishes of Tomorrow | 1.3.3 |
| Radical Red | 4.1 |
| Renegade Platinum, Blaze Black 2 Redux | one each, recognized when you add it |

- It is named after its file and has its own place: the original and your saves are not touched.
- Your games, save states, speed, screenshots, controls and picture settings work as usual. The randomizer, tracker, bank, achievements and save import don't work with it.
- A DS or 3DS hack close enough to the original can still be randomized. It then takes that game's place, as long as the original is not in your list.
- In a folder, Cartouche picks up games with "Pokémon" in their file name or title, and the ROM hacks listed below. For any other, add its file by hand.
- A new version of the hack is another game to Cartouche. Keep the old ROM to finish your game.
- A patch (`.ips`, `.ups`, `.bps`, `.xdelta`) must be applied to your ROM first. A PC fangame (`.exe`) has no ROM: it runs without Cartouche.

**Recognized by name:** Blaze Black, Blaze Black 2 Redux, Bloody Platinum Redux, Boundless Black 2, Boundless Black 2 Definitiva, Boundless Black 2 Definitive Edition, Clover, Contemporary Emerald, Dark Realm, Dark Worship, Delta Emerald, Elite Redux, Emerald Crest, Emerald EX, Emerald Imperium, Emerald Kaizo, Emerald Legacy, Emerald Rogue, Emerald Seaglass, Exceeded, FireRed Multiplayer, FireRed Rocket Edition, Gen 3 Evolved, Glazed, Heart & Soul, Inclement Emerald, Lazarus, Light Platinum, Light Platinum DS, Moemon Emerald, Monomyth, Omega Red, Origin HeartGold, Quetzal, Radical Red, Renegade Platinum, Rouge Rogue, Run & Bun, Sacred Gold, SoulGold, Storm Silver, Super Dark Worship, Super Emerald, Super Mariomon, Team Rocket Edition, The Last Fire Red, Unbound, Unbound Battle Frontier, Volt White, Volt White 2 Redux, Wishes of Tomorrow. Boundless Black 2, Renegade Platinum, Blaze Black 2 Redux, Emerald Legacy, Inclement Emerald, SoulGold, Wishes of Tomorrow and Radical Red are tested. The others should work, but are not tested yet.

## Start a game

1. Choose your game, then New game.
2. Pick Vanilla for the original game, unchanged, or a randomized preset: Light, Nuzlocke, Hardcore, Chaos or IronMon.
3. If you like, "Detailed settings" opens every setting, by category. The number next to a category says how many things change in it.
4. "Create the run and play", or "Start" for Vanilla.

Next time, your last settings are already selected: just start, with new randomness. The old run stays in Saves, except in IronMon: there is only one IronMon run at a time per game. It is deleted when you start another one, after a confirmation, or when you quit after losing. Its statistics stay. Your other saves of the same game (Vanilla, Nuzlocke) are not touched. To keep an IronMon run, rename it in Saves or choose "Keep this run" after losing. "Don't ask again" skips the confirmation; you can turn it back on in Options.

**Shinies.** "Shiny rate" goes from the game's own rate to 1 in 2, and also applies to trainers' Pokémon. It is set when the run is created.

**Stronger trainers.** "Always fully evolved", in Trainers, evolves all their Pokémon from level 20, 30, 40 or 50.

**On Game Boy and Game Boy Color.** Presets and settings work, except for what did not exist yet, such as abilities. There is no IronMon, whose rules start with Ruby and Sapphire, and no tracker or bank.

## Continue a save from another emulator

First save from the game's own menu: emulator save states cannot be imported. Then Saves, "Import a save". Cartouche shows the ones from Azahar, Citra, Lime3DS and RetroArch, and those next to your games. "Choose a file" takes another one: `.sav`, `.srm`, `.dsv`, or `main` on 3DS. You can also drop it on the window. Click the game: a new save appears in Saves. Your file is never changed.

It must be a save made in the game, not a savestate, and from the original game: a game randomized elsewhere can't be continued.

## Add a 3DS mod

In New game, "Mods" adds a folder or an archive to that game. The mod must contain a `romfs` or `exefs` folder. The ones turned on go into your next games; those already started stay the same. In a randomized game, a file changed by the randomizer keeps its version. Achievements stay on.

## Keep your settings

In New game, "Create my own" saves the settings shown under the name you want. It appears next to the others, for all your games. Light, Nuzlocke, Hardcore and Chaos can be edited too: change what you want, then "Save to". "Restore the original" undoes everything. The cross on a preset deletes it, and "Restore defaults" brings back the built-in ones. The four IronMon presets keep their official settings, but you can make a copy.

## Share your settings

In New game, "Share a code" copies a code you can send in a message. Your friend opens New game, then "Enter a code". They get the same settings as you and can change them, but their own run: the code never contains the randomness, so you won't have the same starters or the same Pokémon.

## Play a Nuzlocke

Pick the "Nuzlocke" preset, or turn on these options in "Run rules":

- **Permanent deaths**: a Pokémon that faints stays down, even after healing. Cartouche sets its HP back to zero. A mistake? “Remove a death”, on the tracker, brings the last one back. If your whole team is dead, it stops touching anything and tells you. You can also change this in Saves, for a run you already started.
- **Level caps**: Cartouche shows the level you must not go over before the next boss. It is the level of their strongest Pokémon in your run, even if you raised trainer levels. Once the boss is beaten, press Shift + F2 (or Select + D-pad up) to move to the next one. The game itself blocks nothing.
- **Strict mode**: no going back.

- **One catch per area** (DS games): only the first encounter in each area counts, caught or missed. Extra catches stay at 0 HP. With the Nuzlocke preset, it is on in a new run. To change it: Esc, "Nuzlocke and Soul Link".

In Sun, Moon, Ultra Sun and Ultra Moon, the bosses are the Totem Pokémon, the Kahunas and the League.

## Play a Soul Link (beta)

This is in beta: not everything has been tested yet. Any problem? Tell us on Discord.

Two to four players, each on their own PC. Pokémon caught in the same area are linked: if one faints, the others are lost.

1. Start your game, then Esc, "Nuzlocke and Soul Link".
2. One player picks "Create a room" and shares the code. The others type it, then "Join".
3. Next to the game, you see where your friends are, their battles, their party and the linked Pokémon.

Messages go through [ntfy.sh](https://ntfy.sh), encrypted with the room code. A Soul Link run can't receive Pokémon from the bank.

## Play IronMon

IronMon is a very hard challenge: almost everything is random, opponents are much stronger and death is permanent. You lose often, and you start again.

1. In New game, pick IronMon, then a difficulty: Standard, Ultimate, Kaizo or Survival. The settings are the community's for your game. Start with Standard.
2. In game, Esc shows the rules for your difficulty. Cartouche reminds you of them; following them is up to you. A link opens the official rules.
3. When your whole team has fainted, Cartouche notices and offers "New attempt". You can also restart at any time with Shift + F1, twice.

**Your favorites.** The starter is picked at random, unless one of your favorites is offered. Choose them with "My favorites", next to the difficulty: 4 in Diamond, Pearl, Platinum, HeartGold and SoulSilver, 5 in Black, White and their sequels, 6 in X, Y, Omega Ruby and Alpha Sapphire, 7 in the Alola games, with only one legendary. Kaizo and Survival refuse some of them, and the list tells you which. In game, until you have a Pokémon, Cartouche shows which position to take. It only names a starter if it is a favorite.

**Survival heals.** Cartouche counts your Pokémon Center visits, out of 10, and any other full heal of your team. The count starts after your first trainer battle, not including the rival's, and stops when the run is lost. You can correct the number in the menu.

**Banned Pokémon.** If your Pokémon's ability or species is not allowed at your difficulty, the tracker warns you.

**Statistics.** In Saves, "Statistics" shows your attempts, play time and deaths.

**Achievements.** The "Achievements" button on the home screen shows those of the chosen game and those that count all games. They unlock as you play, in normal and randomized games, and stay even if you delete the run. The first time, your play time and past runs count. A badge you already had unlocks when you open that game again; a League you already beat does not. In Options, "Achievements" removes the sound or turns them off. "Start over", at the bottom of the page, erases those of the game or of all games: after that, only new saves count.

**Choose your starters.** In New game, "Detailed settings", "Starters and gifts", set Starters to "My choice". Pick up to three Pokémon among those that exist in the game, legendaries included. A slot left on "Random" gets a surprise Pokémon, never a legendary; "Original" keeps the game's own starter. The starters given later in X, Y, Omega Ruby and Alpha Sapphire are also random.

**Skip the intro.** Save in the game right before choosing your starter, then Esc and "Skip the intro". All your new attempts on this game will start there, with new randomness.

The next version is prepared while you play. This needs 6 GB of free memory; otherwise it is created when you restart, in about ten seconds.

## The Pokémon tracker

It sits next to the game and follows the layout of [Ironmon-Tracker](https://github.com/besteon/Ironmon-Tracker), the original IronMon tracker.

**Your Pokémon.** HP, level with the evolution level in parentheses, item, ability, stats and moves. The stat raised by its nature is green, the lowered one is red. "Heals in Bag: 83% HP (1)" means that one healing item would restore 83% of its HP. In Survival, the heart counts the Center visits left; + and – correct it.

**Its moves.** "6/9 (34)": it is past 6 of the 9 moves in its list, and the next one comes at level 34. The name is in the color of its type. The star is a physical move, the target a special move. Power is green when the move has the same type as the Pokémon.

**The opponent.** It takes your Pokémon's place in battle; ⇄ switches between them. You only see what you could know: species, level, types and moves already used. A green chevron pointing up means the move is super effective, a red one pointing down that it is not very effective, an X that it does nothing, not counting abilities. A move followed by * comes from a past encounter. Against a trainer, a row of Balls shows which Pokémon are still standing.

**Your notes.** Click the box next to one of the opponent's stats: + high, – low, = average. The note comes back at the next encounter.

**The bottom bar.** It shows in turn the badges, your note on the opponent and the last move taken with its damage. Click it to go to the next one; click the note to write it. In Sun, Moon, Ultra Sun and Ultra Moon, the Z-Crystals from the trials replace the badges. With level caps, winning a badge moves on to the next boss by itself.

**Location.** The bar also says where you are, and how many different wild Pokémon you have seen there during this run. Click it for the list, with their levels.

**Your favorites.** Before your first Pokémon, the tracker shows the starter to take and your favorites. Click "My favorites" to change them; later, use the gear.

**Details.** Click the Pokémon for its weaknesses, its resistances and the levels at which it learns a move. Click a move for its page.

**Settings.** The gear changes the colors and what is shown: location, badges, note, last move, time, team, gender, types. Team and gender are hidden at first.

A fainted Pokémon is counted as a death automatically, once. You can correct the number in the menu.

The tracker only shows during an IronMon run. To hide it: Esc, Settings. A run created before version 1.3.0 shows a reduced tracker.

The Pokémon's picture comes from your game. In 3D, it is its real model, including gender, form and shiny colors. A Mega Evolution or a form change during battle updates the picture, types, ability and stats right away, for you and for the opponent.

## Home screen background

In Options, "Pokémon pictures" switches every Pokémon in the menus, the bank and the tracker between 3D and 2D.

In Options, "Background" is set for each game: the legendary in 3D, the game's 2D artwork, your last session, your own picture, or a simple landscape.

## The bank

On the home screen, “Bank” shows the Pokémon from your games, team and boxes. A game appears once you have saved in-game: quick saves do not count.

- Your games are at the bottom, as cartridges. Confirm on a game to open it: all its saves are on one line, and the open one can be renamed right there.
- **Deposit**, or dragging a Pokémon onto “Your bank”, puts it in the bank: it leaves its game. “Deposit box” takes them all. Your team always keeps one Pokémon able to battle.
- Confirm on a Pokémon to pick it up, then on another slot to place it. With the mouse, you can also drag it. You can name the boxes.
- **Backdrop** changes the background of a box, or of all of them: the ones from your games, read from your ROMs, and eight drawings by Cartouche.
- To send a Pokémon, drag it onto a game: it goes to the last save you played, or to the one you choose on the line. **Send** does the same, for it or its whole box. It leaves the bank and keeps its level.
- A Pokémon is only ever in one place. **Undo**, right after, puts it back where it was.
- For a Pokémon sent before 1.17.0, a shadow and the game's name show where it is.
- **Search** finds a Pokémon in the bank and in all your games: name, type, move, ability, “shiny”.
- **Import** and **Export** read and write `.pk3` to `.pk7` files, the same ones as PKHeX and PKForge. A Pokémon you already have, or traded away, cannot be imported.
- **Link Cable** evolves Pokémon that evolve by trading, with nobody on the other side. A Pokémon sent from the bank also evolves, as in a real trade. An Everstone prevents it.
- **Rare Candies** puts 10, 50 or 99 in the bag of a game.
- **Release** removes it from the bank forever.
- **C**, or pressing the right stick, plays its cry.

The bank stays even if you delete the run. The cry comes from your game. The Pokédex entry comes from one of your 3DS games: without a 3DS game, it is not shown.

### Send to a game

- The game must be of the same generation or newer. IronMon runs and runs in strict mode receive nothing.
- In a randomized game, the Pokémon takes that game's types, abilities and stats. It keeps its level.
- An HM move may be forgotten when moving to a newer generation, as in the real games.
- “Continue” then starts from your in-game save. Savestates made before sending or depositing can no longer be loaded: they would duplicate a Pokémon, or make one disappear.
- Before sending or depositing, the save is copied to `copies/banque`, in Cartouche's data folder.

### Events

In the bank, **Events** offers the Pokémon Nintendo used to give away, from Ruby and Sapphire to Ultra Sun and Ultra Moon: more than 1,100, with their original moves, trainer and item.

- Choose the generation, then search by name, move, year, “shiny”…
- Confirm on a Pokémon: it goes to your bank. You can take it as many times as you like.
- Then send it to a game of the same generation or newer. An Egg only goes to a game of its own generation.
- A distribution released only in Japan or Korea keeps its trainer's name in that language.

**Event items** puts the item given away back then in your bag, so you can catch the Pokémon in the game. While playing: Esc, **Event items**, then **Take**. The game resumes with the item in your bag. The same button is also in Saves.

| Game | Item | Pokémon | Where to use it |
| --- | --- | --- | --- |
| Ruby, Sapphire | Eon Ticket | Latias or Latios | Lilycove harbor, after the League |
| Emerald | Eon Ticket, Old Sea Map, Aurora Ticket, Mystic Ticket | Latias and Latios, Mew, Deoxys, Lugia and Ho-Oh | Lilycove harbor, after the League |
| FireRed, LeafGreen | Aurora Ticket, Mystic Ticket | Deoxys, Lugia and Ho-Oh | Vermilion harbor, with the Tri-Pass |
| Diamond, Pearl, Platinum | Member Card, Oak's Letter, Azure Flute | Darkrai, Shaymin, Arceus | Canalave City, Route 224, Spear Pillar, after the League |
| Platinum | Secret Key | Rotom | Galactic building in Eterna City |
| HeartGold, SoulSilver | Enigma Stone | Latios or Latias | Pewter Museum |
| Black, White | Liberty Pass | Victini | Castelia City harbor |
| Omega Ruby, Alpha Sapphire | Eon Ticket | Latias or Latios | Norman's Gym, in Petalburg City |

## Gifts

Some updates give you a Pokémon, as a tribute to a distribution from back in the day. “Claim”, in “What's new”, puts it in your bank.

- Each gift can be claimed once. Not right away? A gift icon shakes at the top of the screen.
- You can trade it or send it to a game, like any other.
- It has its own seal and holographic look. Cartouche recognizes its identity: catching one and renaming it won't do.
- Its trainer is Cartouche. GBA and DS games only allow seven letters, so they show CRTOUCH.

## Online

On the home screen, “Online” lets you trade Pokémon from your bank with another player.

1. Pick a nickname.
2. One player creates a room and shares the code, the other types it and joins. Next time, you are in each other's friends list: no code needed as long as you both have Cartouche open.
3. Each player offers a Pokémon and looks at the other's. The trade starts once both have confirmed. Esc skips the animation.

- The Pokémon you receive is checked, and the bank is copied to `copies/banque/echanges` before each trade.
- If the connection drops at the last moment, the trade stays pending. It finishes on its own once you are both online again.
- You both need 1.17.0 or newer.
- Only the Pokémon and your nickname are sent. A Pokémon carries its trainer's name and ID, as in the game. No ROM or save is ever sent.
- Public relays help you find each other, then your two PCs talk directly: the other player can see your IP address. Play with people you trust.
- “Visible to your friends” set to No: your friends no longer see you online.
- Some connections block the direct link. Try another network then, such as a phone hotspot.

## The two screens

F10 changes their layout: one large and one small, side by side, one above the other, or only one. F7 swaps them. On DS, click in the bottom screen to touch it. The GBA only has one screen.

“Small inside big” puts the small screen in a corner of the big one.

### One big screen for DS and GBA

In Options, “DS games” then “One big screen”, or “GBA games” then “Wide picture”. The game is shown wide, and the music keeps its tempo when sped up. Cartouche downloads FullDex the first time (103 MB).

- **Experience for the whole party**: everyone gains experience after each battle.
- **Level capped by badges**, on GBA.
- Both are off in IronMon.
- A savestate only opens in the display it was made in. The in-game save works in both.
- French Diamond and fan games keep two screens. This choice is not available on Linux yet.

## Choose the picture

At first, the picture is the console's own. Each game has its own setting, in Options or mid-game: Esc, then "Settings".

- **Picture style**: "Original", "In between" or "Enhanced". The next lines let you adjust by hand.
- **Resolution**: from x1 (the real console) to x8. x4 is enough for a 1080p screen.
- **Smoothing**: faces, text and drawn scenery. These are Azahar's filters; they can blur small drawings, such as the HP bar.
- **Smooth edges**: removes the staircase effect around characters.

On DS, resolution only changes 3D scenery, and smoothing is simply on or off. On GBA, there is only smoothing: simple, xBR or MMPX.

Mid-game, "Apply picture" restarts the game right where you were, in a few seconds.

## Change the language

Options, "Language". Automatic gives French if your system is in French, English otherwise. The first time you start a save, the game asks for its own language; it can't be changed later in that save.

## Rename

In Saves, click the name of a run or a save and type yours.

## Move around the menus

The bottom bar always shows the buttons that work on the current screen, for the keyboard or with your controller's names. You can click them too.

| Action | Keyboard | Xbox controller |
| --- | --- | --- |
| Next page, console or section | A and E | LB and RB |
| The screen's extra action | R | Y |
| Play, continue | F | Start |
| Confirm | Enter | A |
| Back | Esc | B |

## Change the theme

Options, "Theme": Purple Night, Console or Pixel. The round button at the top right switches between them.

"Change colors" sets the main color, the background and its brightness. Each theme keeps its own. The IronMon tracker does not change.

### Write your theme in CSS

Options, “CSS themes”, then “My themes”. “New theme” opens an editor, and you see the result as you type.

```css
/**
 * @name Cherry
 * @author Your name
 */
:root {
  --accent: #ff4d6d;
  --fond: #1a0710;
}
body {
  background: url("image.png") center / cover fixed;
}
```

- A theme is a `.css` file. **Open the folder** shows where they are: put your pictures next to them.
- **Import a theme** adds a friend's. Several themes can be on at once.
- **Ctrl + Shift + T** turns all themes off, then back on: handy if a theme hides a button.
- A theme can't load anything from the Internet.

**An example.** The New Year theme is a complete theme, with Mareep, Flaaffy and Ampharos walking around, fireworks and box wallpapers. In 1.18, it is on by default. To get the previous look back: **Options**, **My themes**, then click **On**. “Edit” shows how it is made: change it, or copy a part of it. It takes its pictures from your games, with two addresses you can use too:

| Address | Picture |
| --- | --- |
| `url("etat://pokemon/25")` | A Pokémon, by its national number |
| `url("etat://pokemon/25-brillant")` | The same one, shiny |
| `url("etat://boite/6")` | A PC box wallpaper, from 0 to 23 |

You need at least one GBA, DS or 3DS game that knows this Pokémon. Otherwise, the spot stays empty.

Two lines in `:root` bring the home screen to life:

| Line | Effect |
| --- | --- |
| `--pokemon: 179 180 181-brillant;` | These Pokémon walk around at the bottom of the home screen, six at most |
| `--feux: 1;` | Fireworks |

They walk with any game from Sun to Ultra Moon. With another 3DS game, they move on the spot. Otherwise, it is their picture.

## Discord status

When Discord is open, your friends see which game you are playing, the challenge and for how long. The names you type are never shown. Options, "Discord status" turns it off.

## Change the controls

Options, then "Change keys". Choose an action, then press the key or button you want. On a controller, you also choose what to move with: left stick, right stick or D-pad.

During a game: Esc, Settings, "Change keys", then "Apply controls". The game restarts where you were.

## Update

When a new version is out, an "Update" banner appears. Cartouche closes, installs it and restarts. Your runs are not touched.

On Linux, Cartouche replaces its AppImage, which keeps its name and place. If it is in a protected folder, the app tells you: download the new version yourself.

## In game

Esc pauses and opens the Cartouche menu over the game: saves, speed, new attempt, back to home. "Settings" adjusts sound, volume, screens and the tracker without leaving the game. Esc again to resume.

| Action | Keyboard | Controller (holding Select) |
| --- | --- | --- |
| Count a death | F2 | D-pad down |
| Boss beaten, next cap | Shift + F2 | D-pad up |
| Mute or unmute | F3 | B |
| Pause | F4 | A |
| Quick save | F5 | RB |
| Next speed | F6 | Y |
| Normal speed | Shift + F6 | D-pad left |
| Screenshot | F8 | X |
| Reload the last save | F9 | LB |
| Game menu | Esc | Start |
| Restart the game (twice) | Shift + F9 | Press the right stick |
| New attempt (twice) | Shift + F1 | D-pad right |
| Back to home | F1 | |
| Swap the screens | F7 | |
| Change the screen layout | F10 | |
| Full screen | F11 | |

The table lists the buttons of an Xbox controller. In game, Esc then Settings shows yours (PlayStation and Nintendo too). The console's own buttons are changed in Options.

All of these shortcuts can be changed, on keyboard and controller: click a key in Options, or in Settings during a game.

**Speed**: in the Esc menu or with F6. x1 to x5 on 3DS, GBA and Game Boy. On DS, x1, x3 and x5, because melonDS only keeps two fast speeds. If your PC can't keep up, the game runs as fast as it can.

**Windowed**: F11, or "Display" in Options. Cartouche remembers your choice, the window size and its position.

**No sound?** A connected PlayStation controller often becomes the PC's sound output. Click the sound icon on your desktop and pick your headset or speakers.

## For your videos

- **OBS overlay**: turn it on in Options. In OBS, add a "Browser" source with the address `http://127.0.0.1:47823/`. The attempt, timer, deaths and level cap appear on a transparent background.
- **Recording the game**: in OBS, use a "Display Capture". A "Window Capture" would only get the game or only the tracker.
- **Strict mode**: in New game, "Run rules". The Nuzlocke preset turns it on. Loading a save state becomes impossible, unless you choose "Lift strict mode" in the game menu or in Saves: this is permanent. Quitting and resuming where you were still works.
- **Log**: in Saves. It lists every encounter and every team, so it is full of spoilers. Cartouche never shows it without warning you.

## If something goes wrong

- **A bug or a crash?** After a crash, Cartouche puts a report, a text file, on your Desktop by itself. For any other bug, make one in Options, "Create a report". Send it on Discord. It contains your version, your hardware, your settings, your latest games and the latest errors, but not your name, and nothing is sent automatically.
- **The game froze but the sound keeps playing.** Cartouche tells you after 30 seconds. Press Esc, then load a save state, or pick "Restart the game" to go back to your last in-game save. A frozen game is never saved.
- **I'm stuck because of a shuffled building.** Save in the game, quit, then in Saves choose "I'm stuck". Buildings go back to their place, and the rest of the run does not change.
- **The ROM is refused.** The message says why: encrypted, incomplete or unknown game.
- **The game picture is black or broken.** Update your graphics driver (Nvidia, AMD or Intel). If that doesn't help, set "Graphics card" to OpenGL in Options.
- **The game is slow.** Set "Picture style" back to "Original".
- **The disk is filling up.** A run takes about 500 MB (much less on DS and GBA). Lost or replaced IronMon runs are deleted as you go. For the others, delete the ones you no longer need in Saves, then "Free up space" in Options.

Your saves are in `%LOCALAPPDATA%\Cartouche` (Linux: `~/.local/share/Cartouche`). Uninstalling the app does not delete them.
