<p align="center"><b>English</b> | <a href="GUIDE.fr.md">Français</a></p>

# Cartouche guide

## Install

1. Open `Installer-Cartouche` and click Install. Windows may say "Windows protected your PC", because the app is not signed: click "More info", then "Run anyway".
2. Launch Cartouche from the Desktop.
3. Choose the folder where you keep your games, or drop it in the window. A single ROM works too. Cartouche then downloads the emulator you need (Azahar for 3DS, melonDS for DS, mGBA for GBA) and the UPR FVX randomizer from their official repositories. You only need Internet that one time.

You need a copy of a game you own: a `.gba` for GBA, a `.nds` for DS, a **decrypted** `.3ds`, `.cci` or `.cxi` for 3DS. Cartouche never modifies this file and does not provide any game.

## Your games folder

Cartouche searches the folder and all its subfolders. Your files are only read, never moved. When it is done, it shows what it found and why a file was refused.

- New games in the folder are added when Cartouche starts and when you come back to its window, or with "Search now" in Options.
- The most played game comes first. To arrange them yourself, drag an icon with the mouse. "Most played first", in Options, brings back the default order.
- A game whose ROM is gone leaves the menu. It comes back with its runs when the ROM does, even from another place in the folder.
- GBA, Game Boy and Switch games are sorted in their own tab, but can't be launched yet. Switch games are recognized by file name.
- A game in an archive (zip, 7z, rar) must be extracted first.

## Start a run

1. Choose your game, then Randomize.
2. Pick a preset: Light, Nuzlocke, Hardcore, Chaos or IronMon.
3. If you like, "Detailed settings" opens every setting, by category. The number next to a category says how many things change in it.
4. "Create the run and play".

Next time, "New run" uses the same settings with new randomness. The old run stays in Saves, except in IronMon: there is only one IronMon run at a time per game. It is deleted when you start another one, after a confirmation, or when you quit after losing. Its statistics stay. Your other saves of the same game (normal, Nuzlocke) are not touched. To keep an IronMon run, rename it in Saves or choose "Keep this run" after losing. "Don't ask again" skips the confirmation; you can turn it back on in Options.

**Shinies.** "Shiny rate" goes from the game's own rate to 1 in 2, and also applies to trainers' Pokémon. It is set when the run is created.

## Keep your settings

In Randomize, "Create my own" saves the settings shown under the name you want. It appears next to the others, for all your games. Light, Nuzlocke, Hardcore and Chaos can be edited too: change what you want, then "Save to". "Restore the original" undoes everything. The four IronMon presets keep their official settings, but you can make a copy.

## Share your settings

In Randomize, "Share a code" copies a code you can send in a message. Your friend opens Randomize, then "Enter a code". They get the same settings as you and can change them, but their own run: the code never contains the randomness, so you won't have the same starters or the same Pokémon.

## Play a Nuzlocke

Pick the "Nuzlocke" preset, or turn on these options in "Run rules":

- **Level caps**: Cartouche shows the level you must not go over before the next boss. It is the level of their strongest Pokémon in your run, even if you raised trainer levels. Once the boss is beaten, press Shift + F2 (or Select + D-pad up) to move to the next one. The game itself blocks nothing.
- **Strict mode**: no going back.

In Sun, Moon, Ultra Sun and Ultra Moon, the bosses are the Totem Pokémon, the Kahunas and the League.

## Play IronMon

IronMon is a very hard challenge: almost everything is random, opponents are much stronger and death is permanent. You lose often, and you start again.

1. In Randomize, pick IronMon, then a difficulty: Standard, Ultimate, Kaizo or Survival. The settings are the community's for your game. Start with Standard.
2. In game, Esc shows the rules for your difficulty. Cartouche reminds you of them; following them is up to you. A link opens the official rules.
3. When your whole team has fainted, Cartouche notices and offers "New attempt". You can also restart at any time with Shift + F1, twice.

**Your favorites.** The starter is picked at random, unless one of your favorites is offered. Choose them with "My favorites", next to the difficulty: 4 in Diamond, Pearl, Platinum, HeartGold and SoulSilver, 5 in Black, White and their sequels, 6 in X, Y, Omega Ruby and Alpha Sapphire, 7 in the Alola games, with only one legendary. Kaizo and Survival refuse some of them, and the list tells you which. In game, until you have a Pokémon, Cartouche shows which position to take. It only names a starter if it is a favorite.

**Survival heals.** Cartouche counts your Pokémon Center visits, out of 10, and any other full heal of your team. The count starts after your first trainer battle, not including the rival's, and stops when the run is lost. You can correct the number in the menu.

**Banned Pokémon.** If your Pokémon's ability or species is not allowed at your difficulty, the tracker warns you.

**Statistics.** In Saves, "Statistics" shows your attempts, play time and deaths.

**Achievements.** The "Achievements" button on the home screen shows those of the chosen game and those that count all games. They unlock as you play, in normal and randomized games, and stay even if you delete the run. The first time, your play time and past runs count. A badge you already had unlocks when you open that game again; a League you already beat does not. In Options, "Achievements" removes the sound or turns them off. "Start over", at the bottom of the page, erases those of the game or of all games: after that, only new saves count.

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

The Pokémon's picture comes from your game. In 3D, it is its real model, including gender, form and shiny colors. The opponent is always shown in its base form, because Cartouche can't read its actual one.

## Home screen background

In Options, "Background" is set for each game: the legendary in 3D, the game's 2D artwork, your last session, your own picture, or a simple landscape.

## The two screens

F10 changes their layout: one large and one small, side by side, one above the other, or only one. F7 swaps them. On DS, click in the bottom screen to touch it. The GBA only has one screen.

## Choose the picture

At first, the picture is the console's own. Each game has its own setting, in Options or mid-game: Esc, then "Settings".

- **Picture style**: "Original", "In between" or "Enhanced". The next lines let you adjust by hand.
- **Resolution**: from x1 (the real console) to x8. x4 is enough for a 1080p screen.
- **Smoothing**: faces, text and drawn scenery. These are Azahar's filters; they can blur small drawings, such as the HP bar.
- **Smooth edges**: removes the staircase effect around characters.

On DS, resolution only changes 3D scenery, and smoothing is simply on or off. On GBA, there is only smoothing: simple, xBR or MMPX.

Mid-game, "Apply picture" restarts the game right where you were, in a few seconds.

## Change the language

Options, "Language". Automatic gives French if Windows is in French, English otherwise. The first time you start a save, the game asks for its own language; it can't be changed later in that save.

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

## Change the controls

Options, then "Change keys". Choose an action, then press the key or button you want. On a controller, you also choose what to move with: left stick, right stick or D-pad.

## Update

When a new version is out, an "Update" banner appears. Cartouche closes, installs it and restarts. Your runs are not touched.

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
| Quick load | F9 | LB |
| Game menu | Esc | Start |
| New attempt (twice) | Shift + F1 | D-pad right |
| Back to home | F1 | |
| Swap the screens | F7 | |
| Change the screen layout | F10 | |
| Full screen | F11 | |

The table lists the buttons of an Xbox controller. In game, Esc then Settings shows yours (PlayStation and Nintendo too). The console's own buttons are changed in Options.

All of these shortcuts can be changed, on keyboard and controller: click a key in Options, or in Settings during a game.

**Speed**: in the Esc menu or with F6. x1 to x5 on 3DS and GBA. On DS, x1, x3 and x5, because melonDS only keeps two fast speeds. If your PC can't keep up, the game runs as fast as it can.

**Windowed**: F11, or "Display" in Options. Cartouche remembers your choice, the window size and its position.

**No sound?** A connected PlayStation controller often becomes the Windows sound output. Click the sound icon in the taskbar and pick your headset or speakers.

## For your videos

- **OBS overlay**: turn it on in Options. In OBS, add a "Browser" source with the address `http://127.0.0.1:47823/`. The attempt, timer, deaths and level cap appear on a transparent background.
- **Recording the game**: in OBS, use a "Display Capture". A "Window Capture" would only get the game or only the tracker.
- **Strict mode**: in Randomize, "Run rules". Loading a save state becomes impossible. Quitting and resuming where you were still works.
- **Log**: in Saves. It lists every encounter and every team, so it is full of spoilers. Cartouche never shows it without warning you.

## On a Mac

Cartouche needs an Apple Silicon Mac (M1 or later). Some things work differently from Windows:

- **The game keeps its own window**, with its title bar, placed over Cartouche's. The tracker always sits beside it.
- **Accessibility access** is required. After an update, macOS may ask again: remove Cartouche from the list, then add it back.
- **Function keys**: hold fn, or turn on "Use F1, F2, etc. keys as standard function keys" in System Settings, Keyboard.
- **DS games have no tracker**, and so no automatic deaths or achievements: macOS doesn't let Cartouche read melonDS's memory. The rest of IronMon works.
- **DS pictures** (saves and captures) need the Screen Recording permission. Without it, saves work but have no picture.
- **Volume** on DS and GBA, and muting on DS, apply the next time the game starts.
- **Updates**: Cartouche downloads the `.dmg` and opens it. Drag the new version into Applications.

## If something goes wrong

- **I'm stuck because of a shuffled building.** Save in the game, quit, then in Saves choose "I'm stuck". Buildings go back to their place, and the rest of the run does not change.
- **The ROM is refused.** The message says why: encrypted, incomplete or unknown game.
- **The game picture is black or broken.** Update your graphics driver (Nvidia, AMD or Intel). If that doesn't help, set "Graphics card" to OpenGL in Options.
- **The game is slow.** Set "Picture style" back to "Original".
- **The disk is filling up.** A run takes about 500 MB (much less on DS and GBA). Lost or replaced IronMon runs are deleted as you go. For the others, delete the ones you no longer need in Saves, then "Free up space" in Options.

Your saves are in `%LOCALAPPDATA%\Cartouche` on Windows and `~/Library/Application Support/Cartouche` on a Mac. Uninstalling the app does not delete them.
