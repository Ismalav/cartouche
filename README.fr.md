<p align="center"><a href="README.md">English</a> | <b>Français</b></p>

<p align="center"><img src="build/icon.png" width="96" alt=""></p>

<h1 align="center">Cartouche</h1>

<p align="center">Tes jeux Pokémon 3DS, DS et GBA dans un menu de console, sur Windows et Linux.<br>Une run randomisée en un clic, l'IronMon avec sa fiche à côté du jeu, à la manette ou au clavier.</p>

<p align="center"><a href="https://discord.gg/yXTdvHwZBx"><b>Rejoindre le Discord</b></a></p>

> [!IMPORTANT]
> **Cartouche ne contient aucun jeu ni aucune ROM, et n'en fournira jamais.** Il te faut la copie d'un jeu que tu possèdes. Merci de ne pas demander de ROM ni de lien ici.

![L'accueil de Cartouche, thème Nuit violette](docs/fr/accueil.jpg)

| En jeu                                                 | En combat                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| ![Le jeu avec la fiche du Pokémon](docs/fr/partie.jpg) | ![Un combat avec la fiche de l'adversaire](docs/fr/combat.jpg) |
| **Nouvelle partie**                                    | **Le menu, avec les règles**                                   |
| ![L'écran Nouvelle partie](docs/fr/randomiser.jpg)     | ![Le menu pendant une partie](docs/fr/menu.jpg)                |

## Installer

1. Télécharge `Installer-Cartouche` depuis la [dernière version](https://github.com/Ismalav/cartouche/releases/latest) et ouvre-le.
2. Si Windows affiche « Windows a protégé votre ordinateur », clique sur « Informations complémentaires », puis « Exécuter quand même ». L'appli n'est pas signée.
3. Choisis le dossier où tu ranges tes jeux. Le reste s'installe tout seul.

**Sous Linux (bêta)**, télécharge plutôt `Cartouche-….AppImage` depuis la même page. Clic droit, « Propriétés », autorise l'exécution, puis ouvre-la. Il n'y a rien à installer.

L'appli est en français si ton système l'est, en anglais sinon. Ça se change dans Options.

Fichiers acceptés : `.gb` et `.gbc` pour la Game Boy et la Game Boy Color, `.gba` pour la Game Boy Advance, `.nds` pour la DS, `.3ds`, `.cci` ou `.cxi` déchiffré pour la 3DS. Ils sont seulement lus, jamais modifiés.

## Ce que fait Cartouche

- **Un dossier, tous tes jeux.** Cartouche fouille les sous-dossiers et range ce qu'il trouve par console. Un jeu n'apparaît que si sa ROM est là.
- **Le jeu d'origine ou randomisé.** Vanilla pour jouer sans rien changer. Sinon Léger, Nuzlocke, Hardcore, Chaos ou IronMon. Plus de 100 réglages se cachent derrière « Régler en détail » : espèces, types, attaques, dresseurs, objets, dialogues, bâtiments, taux de shiny.
- **Tes préréglages.** Modifie les nôtres ou crée les tiens. Un code les envoie à un ami : mêmes réglages, mais chacun sa run.
- **Le jeu dans l'application.** Échap ouvre le menu par-dessus la partie : sauvegardes, vitesse, son, nouvelle tentative.
- **Les jeux DS et GBA en grand.** L'image de la console, ou un seul grand écran large. Là, la musique garde son rythme en accéléré.
- **L'image au choix.** Celle de la console, ou plus nette et lissée. Chaque jeu a son réglage, modifiable en pleine partie.
- **Des runs bien rangées.** Chaque run a son dossier. Les sauvegardes ne se mélangent jamais.
- **Tes anciennes sauvegardes.** Importe celles d'un autre émulateur et reprends où tu en étais.
- **Des mods 3DS.** Ajoute les tiens en créant une partie.
- **Une banque.** Vois les Pokémon de toutes tes parties, garde ceux que tu veux dans des boîtes à part, et envoie-les dans un jeu de la même génération ou plus récent. Une copie de la sauvegarde est faite avant chaque envoi.
- **Les événements d'autrefois.** Plus de 1 100 Pokémon distribués par Nintendo, de Rubis à Ultra-Lune, à prendre dans ta banque. Les objets aussi : Tri-Passe, Passe Éon, Flûte Azur… pour aller attraper le Pokémon dans le jeu.
- **Échanges sans personne.** Un câble link pour faire évoluer Kadabra ou Spectrum, et des Super Bonbons si tu en veux.
- **Des cadeaux.** Certaines mises à jour offrent un Pokémon, en hommage aux distributions d'autrefois.
- **En ligne.** Échange des Pokémon de ta banque avec un ami, grâce à un code. Ni compte ni serveur : vos deux PC se parlent directement.
- **Un vrai Nuzlocke.** Un Pokémon mort reste K.O., même soigné.
- **Pour les vidéos.** Tentatives, chrono, morts, mode strict, et un affichage pour OBS.
- **À ta façon.** Trois thèmes avec tes propres couleurs, ou le tien écrit en CSS (un thème du Nouvel An sert d'exemple), français ou anglais, touches au choix, statut Discord. En bas de chaque menu, les touches utiles sont toujours affichées.

| Thème Console                                            | Thème Pixel                                          |
| -------------------------------------------------------- | ---------------------------------------------------- |
| ![L'accueil, thème Console](docs/fr/accueil-console.jpg) | ![L'accueil, thème Pixel](docs/fr/accueil-pixel.jpg) |

## IronMon

Presque tout est au hasard, les adversaires sont bien plus forts et la mort est définitive. Cartouche reprend les réglages de la communauté pour chaque jeu, et rappelle les règles pendant la partie.

| Difficulté | En bref                                             |
| ---------- | --------------------------------------------------- |
| Standard   | Une capture par route, la mort est définitive       |
| Ultimate   | 6 Pokémon pour toute la run, des arènes sans retour |
| Kaizo      | Un seul Pokémon à la fois, aucun K.O. sauvage       |
| Survival   | Kaizo, avec 10 soins au Centre Pokémon en tout      |

- **La fiche** reprend l'affichage d'Ironmon-Tracker, le tracker d'origine de l'IronMon, pour les jeux GBA, DS et 3DS : statistiques, nature, talent, objet, soins du sac, attaques et badges. Le lieu et les Pokémon sauvages que tu y as vus, tes favoris et tes notes y sont aussi. En combat, l'adversaire prend sa place, avec ses attaques au fur et à mesure. Clique sur un Pokémon ou une attaque pour ses détails.
- **Le Soul Link (bêta)** se joue à deux, trois ou quatre, chacun sur son PC. Dans le menu de la partie, l'un crée un salon et donne son code aux autres. Les Pokémon attrapés dans la même zone sont liés, et Cartouche prévient quand un lien tombe. À côté du jeu, on voit où est l'autre, contre qui il se bat et son équipe ; survoler un Pokémon lié montre ses IV. Les échanges passent par [ntfy.sh](https://ntfy.sh), chiffrés avec le code du salon. En Nuzlocke (jeux DS), seule la première rencontre de chaque zone compte, prise ou ratée : les captures en trop et ceux qui sont perdus restent à 0 PV.
- **Tes favoris** : 4 à 7 selon le jeu, dont un seul légendaire. Si l'un d'eux est proposé comme starter, Cartouche te le dit. Sinon, le hasard choisit, sans rien révéler.
- **Les règles suivies de près** : soins au Centre comptés en Survival, alerte si un talent ou un Pokémon est interdit, lien vers les règles officielles.
- **Tes statistiques** : tentatives, temps de jeu, morts et plus longue run, dans une page à part.
- **Des succès** pour chaque jeu : champions, Ligue, équipe, combats, IronMon. Ils restent sur ton PC, sans compte, et marchent aussi en randomisé.
- **Une nouvelle tentative** en quelques secondes. La suivante se prépare pendant que tu joues.

![Le choix des favoris](docs/fr/favoris.jpg)

## Jeux

| Jeu                                                                                                                                                     | État                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **3DS** : Soleil, Ultra-Soleil, Y, Rubis Oméga                                                                                                          | Essayés                                              |
| **3DS** : Lune, Ultra-Lune, X, Saphir Alpha                                                                                                             | Devraient marcher, pas encore essayés                |
| **DS** : Platine, Noir, Noir 2                                                                                                                          | Essayés                                              |
| **DS** : Diamant, Perle, HeartGold, SoulSilver, Blanc, Blanc 2                                                                                          | Devraient marcher, pas encore essayés                |
| **GBA** : Émeraude, Rouge Feu                                                                                                                           | Essayés                                              |
| **GBA** : Rubis, Saphir, Vert Feuille                                                                                                                   | Devraient marcher, pas encore essayés                |
| **ROM hacks (bêta)** : Boundless Black 2, Renegade Platinum, Blaze Black 2 Redux, Emerald Legacy, Inclement Emerald, SoulGold, Wishes of Tomorrow, Radical Red | Essayés, avec randomizer, fiche et banque            |
| **Autres ROM hacks et fangames (bêta)** GBA, DS et 3DS                                                                                                         | Joués tels quels, sans randomizer (« jeu libre »)    |
| **Game Boy Color** : Or                                                                                                                                 | Essayé                                               |
| **Game Boy Color** : Argent, Cristal                                                                                                                    | Devraient marcher, pas encore essayés                |
| **Game Boy** : Rouge                                                                                                                                    | Essayé                                               |
| **Game Boy** : Bleu, Jaune                                                                                                                              | Devraient marcher, pas encore essayés                |
| Switch                                                                                                                                                  | Reconnus et rangés dans le menu, pas encore jouables |

Sur Game Boy et Game Boy Color, la randomisation, les sauvegardes et les succès marchent. Il n'y a ni IronMon, ni fiche, ni banque.

## En savoir plus

- **Mode d'emploi** : [docs/GUIDE.fr.md](docs/GUIDE.fr.md), avec toutes les touches et les soucis courants.
- **Mises à jour** : l'application te prévient et s'en occupe.
- **Tes parties** sont dans `%LOCALAPPDATA%\Cartouche` (Linux : `~/.local/share/Cartouche`). Désinstaller l'appli ne les efface pas.
- **Les images des jeux** sont tirées de tes jeux, sur ton PC. L'appli n'en contient aucune.
- **Un souci ou une idée ?** [Ouvre un ticket](https://github.com/Ismalav/cartouche/issues), en français ou en anglais. Dis le jeu, ta carte graphique et le message d'erreur.

## Logiciels utilisés

Téléchargés au premier lancement depuis leurs dépôts officiels, et vérifiés :

- [Azahar](https://github.com/azahar-emu/azahar), émulateur 3DS, GPL-3.0
- [melonDS](https://github.com/melonDS-emu/melonDS), émulateur DS, GPL-3.0
- [FullDex](https://github.com/mamesj/fulldex) de mamesj, GPL-3.0, affiche les jeux DS et GBA en grand, seulement si tu le choisis
- [mGBA](https://github.com/mgba-emu/mgba), émulateur GBA, MPL-2.0
- [7-Zip](https://github.com/ip7z/7zip) d'Igor Pavlov, LGPL-2.1, ouvre l'archive de mGBA sur Windows 10
- [Universal Pokemon Randomizer FVX](https://github.com/upr-fvx/universal-pokemon-randomizer-fvx), GPL-3.0

Le mélange des bâtiments et des dialogues et le taux de shiny sont propres à Cartouche.

## Contributeurs

- [ErwanH7 (R1)](https://github.com/ErwanH7) construit Cartouche avec Ismalav : les ROM hacks, le Soul Link, la version Linux, et l'aide aux joueurs.

## Remerciements

- IronMon est un défi créé par [iateyourpie](https://www.twitch.tv/iateyourpie). Règles : [valiant-code](https://gist.github.com/valiant-code/adb18d248fa0fae7da6b639e2ee8f9c1). Réglages par jeu : [UTDZac](https://gist.github.com/UTDZac/a147c497424dfbd537d8c4b0c22b5621).
- [Ironmon-Tracker](https://github.com/besteon/Ironmon-Tracker) de Besteon et ses contributeurs, licence MIT : la fiche reprend son affichage, ses pages, ses couleurs et ses icônes, et il a montré où les jeux GBA rangent l'équipe et les combats en mémoire. Merci à eux. Sa licence est dans [LICENCES-TIERCES.md](LICENCES-TIERCES.md).
- [Citra-Tracker-v2](https://github.com/kcblack42/Citra-Tracker-v2) de kcblack42 a aidé à trouver où les jeux rangent l'équipe, les combats et les badges en mémoire.
- [NDS-Ironmon-Tracker](https://github.com/Brian0255/NDS-Ironmon-Tracker) de Brian0255 a aidé à faire de même pour la DS, et à savoir où est le joueur.
- [PKForge](https://github.com/sofianeelhor/PKForge) de sofianeelhor a inspiré le thème Pixel et la barre des touches.
- [PKHeX](https://github.com/kwsch/PKHeX) de Kaphotics et ses contributeurs, licence GPL-3.0, lit les sauvegardes et y pose les Pokémon pour la banque.
- [Trystero](https://github.com/dmotz/trystero) de Dan Motzenbecker, licence MIT, relie les deux joueurs en ligne.
- Polices : [Archivo](https://github.com/Omnibus-Type/Archivo) et [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c), [DotGothic16](https://fonts.google.com/specimen/DotGothic16) et [Jersey 10](https://fonts.google.com/specimen/Jersey+10), licence OFL.
- Construit avec [Electron](https://github.com/electron/electron), [React](https://github.com/facebook/react), [Vite](https://github.com/vitejs/vite) et [Koffi](https://koffi.dev).
- [SPICA](https://github.com/gdkchan/SPICA) de gdkchan a permis de comprendre les modèles 3D des jeux.
- [Simple Icons](https://github.com/simple-icons/simple-icons) fournit le logo Discord.

## Compiler

Node 24 et un JDK 25 (dossier `.jdk` ou variable `CARTOUCHE_JDK`). Pour la banque, le SDK .NET 10 (dossier `.dotnet` ou installé).

```
npm install
npm start          # lancer
npm run lint       # style du code
npm test           # vérifier
npm run build:java # recompiler l'outil Java
npm run build:banque # compiler l'outil de la banque
npm run dist       # fabriquer l'installateur
npm run build:agent # sur Mac : compiler l'agent des émulateurs (outils Xcode)
npm run dist:mac   # sur Mac : fabriquer l'image disque pour Apple Silicon
npm run dist:linux # fabriquer l'AppImage, sous Linux
npm run release -- minor "Ce qui change" "What changed"  # nouvelle version, proposée par l'appli installée sur ce PC
npm run release -- envoyer                # la mettre en ligne sur GitHub
```

Licence GPL-3.0-or-later. Projet sans lien avec Nintendo, Game Freak ou The Pokémon Company.

Projet créé par Ismalav. Une IA a aidé à la création de l'application.
