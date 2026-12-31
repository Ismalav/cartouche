<p align="center"><b>English</b> | <a href="README.fr.md">Français</a></p>

<p align="center"><img src="build/icon.png" width="96" alt=""></p>

<h1 align="center">Cartouche</h1>

<p align="center">Your Pokémon 3DS, DS and GBA games in a console-style menu, on Windows and Mac.<br>A randomized run in one click, IronMon with its tracker next to the game, on a controller or keyboard.</p>

<p align="center"><a href="https://discord.gg/yXTdvHwZBx"><b>Join the Discord</b></a></p>

> [!IMPORTANT]
> **Cartouche does not include any game or ROM, and never will.** You need a copy of a game you own. Please don't ask for ROMs or links here.

![Cartouche home screen, Purple Night theme](docs/en/accueil.jpg)

| In game | In battle |
| --- | --- |
| ![The game with the Pokémon tracker](docs/en/partie.jpg) | ![A battle with the opponent's tracker](docs/en/combat.jpg) |
| **New game** | **The menu, with the rules** |
| ![The New game screen](docs/en/randomiser.jpg) | ![The in-game menu](docs/en/menu.jpg) |

## Install

1. Download `Installer-Cartouche` from the [latest release](https://github.com/Ismalav/cartouche/releases/latest) and open it.
2. If Windows says "Windows protected your PC", click "More info", then "Run anyway". The app is not signed.
3. Choose the folder where you keep your games. Everything else installs itself.

**On a Mac** (Apple Silicon, M1 or later):

1. Download the `.dmg` from the same page, open it and drag Cartouche into Applications.
2. The first time, macOS blocks the app because it is not signed by Apple: open System Settings, Privacy & Security, then click "Open Anyway".
3. When you start a game, allow Cartouche under Privacy & Security, Accessibility. It needs this to place the game window and send it your keys.

[What is different on a Mac](docs/GUIDE.md#on-a-mac)

The app is in English unless your system is in French. You can change it in Options.

Accepted files: `.gba` for Game Boy Advance, `.nds` for DS, decrypted `.3ds`, `.cci` or `.cxi` for 3DS. They are only read, never modified.

## What Cartouche does

- **One folder, all your games.** Cartouche looks through subfolders and sorts what it finds by console. A game only shows up if its ROM is there.
- **The original game or a randomized one.** Vanilla to play without changing anything. Otherwise Light, Nuzlocke, Hardcore, Chaos or IronMon. More than 100 settings sit behind "Detailed settings": species, types, moves, trainers, items, dialogue, buildings, shiny rate.
- **Your own presets.** Edit ours or create yours. A code sends them to a friend: same settings, but each player gets their own run.
- **The game inside the app.** Esc opens the menu over the game: saves, speed, sound, new attempt.
- **Pick your picture.** The console's own, or sharper and smoothed. Each game has its own setting, which you can change mid-game.
- **Tidy runs.** Each run has its own folder. Saves never mix.
- **Your old saves.** Import them from another emulator and pick up where you left off.
- **3DS mods.** Add your own when you create a game.
- **A bank.** See the Pokémon from all your games, keep the ones you want in separate boxes, and send them to a game of the same generation or newer. The save is backed up before each transfer.
- **Gifts.** Some updates give you a Pokémon, as a tribute to the distributions of old.
- **Online.** Trade Pokémon from your bank with a friend, using a code. No account, no server: your two PCs talk directly.
- **Made for videos.** Attempts, timer, deaths, strict mode, and an OBS overlay.
- **Your way.** Three themes with your own colors, Discord status, English or French, custom controls. Useful buttons are always shown at the bottom of each menu.

| Console theme | Pixel theme |
| --- | --- |
| ![Home screen, Console theme](docs/en/accueil-console.jpg) | ![Home screen, Pixel theme](docs/en/accueil-pixel.jpg) |

## IronMon

Almost everything is random, opponents are much stronger and death is permanent. Cartouche uses the community settings for each game and shows the rules while you play.

| Difficulty | In short |
| --- | --- |
| Standard | One catch per route, death is permanent |
| Ultimate | 6 Pokémon for the whole run, no leaving a gym once inside |
| Kaizo | One Pokémon at a time, no wild K.O.s |
| Survival | Kaizo, with 10 Pokémon Center heals in total |

- **The tracker** follows the layout of Ironmon-Tracker, the original IronMon tracker, for GBA, DS and 3DS games: stats, nature, ability, item, heals in the bag, moves and badges. It also has your location, the wild Pokémon you have seen there, your favorites and your notes. In battle, the opponent takes its place, with its moves as they are revealed. Click a Pokémon or a move for details.
- **Your favorites**: 4 to 7 depending on the game, with only one legendary. If one of them is offered as a starter, Cartouche tells you. Otherwise the pick is random, with no spoilers.
- **Rules closely followed**: Center heals counted in Survival, a warning if an ability or a Pokémon is banned, links to the official rules.
- **Your statistics**: attempts, play time, deaths and longest run, on their own page.
- **Achievements** for every game: gym leaders, League, team, battles, IronMon. They stay on your PC, need no account, and work with randomized games too.
- **A new attempt** in seconds. The next one is prepared while you play.

![Choosing favorites](docs/en/favoris.jpg)

## Games

| Game | Status |
| --- | --- |
| **3DS**: Sun, Ultra Sun, Y, Omega Ruby | Tested |
| **3DS**: Moon, Ultra Moon, X, Alpha Sapphire | Should work, not tested yet |
| **DS**: Platinum, Black, Black 2 | Tested |
| **DS**: Diamond, Pearl, HeartGold, SoulSilver, White, White 2 | Should work, not tested yet |
| **GBA**: Emerald, FireRed | Tested |
| **GBA**: Ruby, Sapphire, LeafGreen | Should work, not tested yet |
| Game Boy, Switch | Recognized and sorted in the menu, not playable yet |

## Learn more

- **User guide**: [docs/GUIDE.md](docs/GUIDE.md), with every control and common problems.
- **Updates**: the app tells you and takes care of it.
- **Your saves** are in `%LOCALAPPDATA%\Cartouche` on Windows and `~/Library/Application Support/Cartouche` on a Mac. Uninstalling the app does not delete them.
- **Game pictures** are taken from your own games, on your PC. The app contains none.
- **A problem or an idea?** [Open an issue](https://github.com/Ismalav/cartouche/issues), in English or French. Tell us the game, your graphics card, and the error message.

## Software used

Downloaded on first launch from their official repositories, and verified:

- [Azahar](https://github.com/azahar-emu/azahar), 3DS emulator, GPL-3.0
- [melonDS](https://github.com/melonDS-emu/melonDS), DS emulator, GPL-3.0
- [mGBA](https://github.com/mgba-emu/mgba), GBA emulator, MPL-2.0
- [7-Zip](https://github.com/ip7z/7zip) by Igor Pavlov, LGPL-2.1, opens the mGBA archive on Windows 10
- [Universal Pokemon Randomizer FVX](https://github.com/upr-fvx/universal-pokemon-randomizer-fvx), GPL-3.0

Shuffled buildings and dialogue, and the shiny rate, are Cartouche's own.

## Contributors

- [ErwanH7](https://github.com/ErwanH7): helps with the project and with players.

## Thanks

- IronMon is a challenge created by [iateyourpie](https://www.twitch.tv/iateyourpie). Rules: [valiant-code](https://gist.github.com/valiant-code/adb18d248fa0fae7da6b639e2ee8f9c1). Settings per game: [UTDZac](https://gist.github.com/UTDZac/a147c497424dfbd537d8c4b0c22b5621).
- [Ironmon-Tracker](https://github.com/besteon/Ironmon-Tracker) by Besteon and contributors, MIT license: our tracker uses its layout, pages, colors and icons, and it showed where the GBA games keep the party and battles in memory. Thank you. Its license is in [LICENCES-TIERCES.md](LICENCES-TIERCES.md).
- [Citra-Tracker-v2](https://github.com/kcblack42/Citra-Tracker-v2) by kcblack42 helped find where the games keep the party, battles and badges in memory.
- [NDS-Ironmon-Tracker](https://github.com/Brian0255/NDS-Ironmon-Tracker) by Brian0255 helped do the same for DS, and find where the player is.
- [PKForge](https://github.com/sofianeelhor/PKForge) by sofianeelhor inspired the Pixel theme and the button bar.
- [PKHeX](https://github.com/kwsch/PKHeX) by Kaphotics and its contributors, GPL-3.0, reads the saves and places the Pokémon for the bank.
- [Trystero](https://github.com/dmotz/trystero) by Dan Motzenbecker, MIT license, connects the two players online.
- Fonts: [Archivo](https://github.com/Omnibus-Type/Archivo), [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c), [DotGothic16](https://fonts.google.com/specimen/DotGothic16) and [Jersey 10](https://fonts.google.com/specimen/Jersey+10), OFL license.
- Built with [Electron](https://github.com/electron/electron), [React](https://github.com/facebook/react), [Vite](https://github.com/vitejs/vite) and [Koffi](https://koffi.dev).
- [SPICA](https://github.com/gdkchan/SPICA) by gdkchan made it possible to understand the games' 3D models.
- [Simple Icons](https://github.com/simple-icons/simple-icons) provides the Discord logo.

## Build

Node 24 and a JDK 25 (`.jdk` folder or `CARTOUCHE_JDK` variable). For the bank, the .NET 10 SDK (`.dotnet` folder or installed).

```
npm install
npm start          # run
npm run lint       # code style
npm test           # check
npm run build:java # rebuild the Java tool
npm run dist       # build the Windows installer
npm run dist:mac   # build the Mac .dmg, on a Mac
npm run build:banque # build the bank tool
npm run dist       # build the installer
```

License: GPL-3.0-or-later. Not affiliated with Nintendo, Game Freak or The Pokémon Company.

Created by Ismalav. AI helped create this application.
