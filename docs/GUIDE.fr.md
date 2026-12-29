<p align="center"><a href="GUIDE.md">English</a> | <b>Français</b></p>

# Guide de Cartouche

## Installer

1. Ouvre `Installer-Cartouche` et clique sur Installer. Windows peut afficher « Windows a protégé votre ordinateur », car l'appli n'est pas signée : clique sur « Informations complémentaires », puis « Exécuter quand même ».
2. Lance Cartouche depuis le Bureau.
3. Choisis le dossier où tu ranges tes jeux, ou dépose-le dans la fenêtre. Une seule ROM marche aussi. Cartouche télécharge alors l'émulateur qu'il faut (Azahar pour la 3DS, melonDS pour la DS, mGBA pour la GBA) et le randomizer UPR FVX depuis leurs dépôts officiels. Il faut Internet cette fois-là seulement.

Il te faut la copie d'un jeu que tu possèdes : un `.gba` pour la GBA, un `.nds` pour la DS, un `.3ds`, `.cci` ou `.cxi` **déchiffré** pour la 3DS. Cartouche ne modifie jamais ce fichier et ne fournit aucun jeu.

## Ton dossier de jeux

Cartouche cherche dans le dossier et tous ses sous-dossiers. Tes fichiers sont seulement lus, jamais déplacés. À la fin, il montre ce qu'il a trouvé et pourquoi un fichier est refusé.

- Les nouveaux jeux du dossier s'ajoutent au démarrage de Cartouche et quand tu reviens sur sa fenêtre, ou avec « Chercher maintenant » dans Options.
- Le jeu le plus joué est en premier. Pour les ranger autrement, tire une icône à la souris. « Le plus joué en premier », dans Options, rend l'ordre de départ.
- Un jeu dont la ROM a disparu quitte le menu. Il revient avec ses runs quand la ROM revient, même rangée ailleurs dans le dossier.
- Les jeux GBA, Game Boy et Switch sont rangés dans leur onglet, mais ne se lancent pas encore. Ceux de la Switch sont reconnus au nom du fichier.
- Un jeu dans une archive (zip, 7z, rar) doit être décompressé d'abord.

## Commencer une run

1. Choisis ton jeu, puis Randomiser.
2. Prends un préréglage : Léger, Nuzlocke, Hardcore, Chaos ou IronMon.
3. Si tu veux, « Régler en détail » ouvre tous les réglages, par catégorie. Le nombre à côté d'une catégorie dit combien de choses y changent.
4. « Créer la run et jouer ».

La fois suivante, « Nouvelle run » reprend les mêmes réglages avec un nouveau hasard. L'ancienne run reste dans Sauvegardes, sauf en IronMon : il n'y a qu'une run IronMon à la fois par jeu. Elle est effacée quand tu en lances une autre, après confirmation, ou quand tu quittes après une défaite. Ses statistiques restent. Tes autres parties du même jeu (normale, Nuzlocke) ne bougent pas. Pour garder une run IronMon, renomme-la dans Sauvegardes ou choisis « Garder cette run » après la défaite. « Ne plus demander » passe la confirmation ; elle se remet dans Options.

**Les shiny.** « Taux de shiny » va de celui du jeu à 1 sur 2, et vaut aussi pour les Pokémon des dresseurs. Il est fixé à la création de la run.

## Garder tes réglages

Dans Randomiser, « Créer le mien » enregistre les réglages affichés sous le nom que tu veux. Il apparaît à côté des autres, pour tous tes jeux. Léger, Nuzlocke, Hardcore et Chaos se modifient aussi : change ce que tu veux, puis « Enregistrer dans ». « Rendre l'original » annule tout. Les quatre IronMon gardent leurs réglages officiels, mais tu peux en faire une copie.

## Partager tes réglages

Dans Randomiser, « Partager un code » copie un code à envoyer par message. Ton ami ouvre Randomiser, puis « Entrer un code ». Il a les mêmes réglages que toi et peut les changer, mais sa propre run : le code ne contient jamais le hasard, donc vous n'avez ni les mêmes starters ni les mêmes Pokémon.

## Faire un Nuzlocke

Prends le préréglage « Nuzlocke », ou active ces options dans « Règles de la run » :

- **Limites de niveau** : Cartouche affiche le niveau à ne pas dépasser avant le prochain boss. C'est celui de son Pokémon le plus fort dans ta run, même si tu as monté le niveau des dresseurs. Une fois le boss battu, appuie sur Maj + F2 (ou Select + croix haut) pour passer au suivant. Le jeu lui-même ne bloque rien.
- **Mode strict** : pas de retour en arrière.

Dans Soleil, Lune, Ultra-Soleil et Ultra-Lune, les boss sont les Pokémon dominants, les Doyens et la Ligue.

## Jouer à IronMon

IronMon est un défi très dur : presque tout est au hasard, les adversaires sont bien plus forts et la mort est définitive. On perd souvent, et on recommence.

1. Dans Randomiser, prends IronMon, puis une difficulté : Standard, Ultimate, Kaizo ou Survival. Les réglages sont ceux de la communauté pour ton jeu. Commence par Standard.
2. En jeu, Échap affiche les règles de ton niveau. Cartouche les rappelle, à toi de les respecter. Un lien ouvre les règles officielles.
3. Quand toute ton équipe est K.O., Cartouche le voit et te propose « Nouvelle tentative ». Tu peux aussi relancer à tout moment avec Maj + F1, deux fois.

**Tes favoris.** Le starter se prend au hasard, sauf si l'un de tes favoris est proposé. Choisis-les avec « Mes favoris », à côté de la difficulté : 4 dans Diamant, Perle, Platine, HeartGold et SoulSilver, 5 dans Noir, Blanc et leurs suites, 6 dans X, Y, Rubis Oméga et Saphir Alpha, 7 dans les jeux d'Alola, dont un seul légendaire. Kaizo et Survival en refusent certains, et la liste te dit lesquels. En jeu, tant que tu n'as pas de Pokémon, Cartouche indique la place à prendre. Il ne nomme un starter que si c'est un favori.

**Les soins de Survival.** Cartouche compte tes passages au Centre Pokémon, sur 10, et les autres soins complets de ton équipe. Le compte commence après ton premier combat de dresseur, sans celui du rival, et s'arrête quand la run est perdue. Le nombre se corrige dans le menu.

**Pokémon interdit.** Si le talent ou l'espèce de ton Pokémon n'est pas permis à ton niveau de difficulté, la fiche te prévient.

**Statistiques.** Dans Sauvegardes, « Statistiques » montre tes tentatives, ton temps de jeu et tes morts.

**Succès.** Le bouton « Succès » de l'accueil montre ceux du jeu choisi et ceux qui comptent tous les jeux. Ils se débloquent en jouant, en partie normale comme en randomisé, et restent même si tu supprimes la run. À la première ouverture, ton temps de jeu et tes runs déjà jouées comptent. Un badge gagné avant se débloque quand tu relances la partie ; une Ligue déjà terminée, non. Dans Options, « Succès » enlève le son ou les désactive. « Repartir de zéro », en bas de la page, efface ceux du jeu ou de tous les jeux : ensuite, seules tes nouvelles parties comptent.

**Sauter l'introduction.** Sauvegarde dans le jeu juste avant de choisir ton starter, puis Échap et « Sauter l'intro ». Toutes tes nouvelles tentatives sur ce jeu commenceront là, avec un nouveau hasard.

La version suivante se prépare pendant que tu joues. Il faut 6 Go de mémoire libre ; sinon elle se crée au moment de relancer, en une dizaine de secondes.

## La fiche du Pokémon

Elle est à côté du jeu et reprend l'affichage d'[Ironmon-Tracker](https://github.com/besteon/Ironmon-Tracker), le tracker d'origine de l'IronMon.

**Ton Pokémon.** PV, niveau et niveau d'évolution entre parenthèses, objet, talent, statistiques et attaques. La statistique montée par sa nature est en vert, celle qui baisse en rouge. « Soins dans le sac : 83 % PV (1) » veut dire qu'un objet de soin rendrait 83 % de ses PV. En Survival, le cœur compte les passages au Centre qui restent ; + et – le corrigent.

**Ses attaques.** « 6/9 (34) » : il a déjà passé 6 des 9 attaques de sa liste, la suivante vient au niveau 34. Le nom a la couleur du type. L'étoile est une attaque physique, la cible une attaque spéciale. La puissance est verte quand l'attaque est du même type que lui.

**L'adversaire.** Il prend la place de ton Pokémon en combat ; ⇄ passe de l'un à l'autre. Tu vois seulement ce que tu peux savoir : espèce, niveau, types et attaques déjà utilisées. Un chevron vert vers le haut dit que l'attaque est très efficace, un rouge vers le bas qu'elle l'est peu, un X qu'elle ne fait rien, sans compter les talents. Une attaque suivie de * date d'une rencontre passée. Contre un dresseur, une ligne de Balls montre les Pokémon encore debout.

**Tes notes.** Clique sur la case à côté d'une statistique de l'adversaire : + forte, – faible, = moyenne. La note revient à la prochaine rencontre.

**La barre du bas.** Elle montre tour à tour les badges, ta note sur l'adversaire et la dernière attaque reçue avec ses dégâts. Clique dessus pour passer à la suite ; clique sur la note pour l'écrire. Dans Soleil, Lune, Ultra-Soleil et Ultra-Lune, les cristaux Z des épreuves remplacent les badges. Avec les limites de niveau, un badge gagné fait passer tout seul au boss suivant.

**Le lieu.** La barre dit aussi où tu es, et combien de Pokémon sauvages différents tu y as vus pendant cette run. Clique dessus pour la liste, avec leurs niveaux.

**Tes favoris.** Avant ton premier Pokémon, la fiche montre le starter à prendre et tes favoris. Clique sur « Mes favoris » pour les changer ; ensuite, passe par la roue.

**Les détails.** Clique sur le Pokémon pour ses faiblesses, ses résistances et les niveaux où il apprend une attaque. Clique sur une attaque pour sa page.

**Les réglages.** La roue change les couleurs et ce qui s'affiche : lieu, badges, note, dernière attaque, temps, équipe, sexe, types. L'équipe et le sexe sont cachés au départ.

Un Pokémon K.O. est compté comme une mort tout seul, une fois. Tu peux corriger le nombre dans le menu.

La fiche s'affiche seulement pendant une run IronMon. Pour la cacher : Échap, Paramètres. Une run créée avant la version 1.3.0 affiche une fiche réduite.

L'image du Pokémon vient de ta cartouche. En 3D, c'est son vrai modèle : sexe, forme et couleurs chromatiques compris. L'adversaire est toujours montré sous sa forme de base, car Cartouche ne sait pas lire la sienne.

## L'arrière-plan de l'accueil

Dans Options, « Arrière-plan » se règle pour chaque jeu : le légendaire en 3D, l'illustration 2D du jeu, ta dernière partie, ton image, ou un simple paysage.

## Les deux écrans

F10 change leur disposition : un grand et un petit, côte à côte, l'un sur l'autre, ou un seul. F7 les inverse. Sur DS, clique dans l'écran du bas pour toucher. La GBA n'a qu'un écran.

## Choisir l'image

Au départ, l'image est celle de la console. Chaque jeu a son propre réglage, dans Options ou en pleine partie : Échap, puis « Paramètres ».

- **Style de l'image** : « D'origine », « Entre-deux » ou « Amélioré ». Les lignes suivantes permettent de régler à la main.
- **Résolution** : de x1 (la vraie console) à x8. x4 suffit pour un écran 1080p.
- **Lissage** : les visages, textes et décors dessinés. Ce sont les filtres d'Azahar ; ils peuvent rendre flous les petits dessins, comme la barre de PV.
- **Contours lisses** : enlève les marches d'escalier autour des personnages.

Sur DS, la résolution ne change que les décors en 3D, et le lissage est simplement activé ou non. Sur GBA, il n'y a que le lissage : simple, xBR ou MMPX.

En pleine partie, « Appliquer l'image » relance le jeu là où tu en étais, en quelques secondes.

## Changer la langue

Options, « Langue ». Automatique donne le français si Windows est en français, l'anglais sinon. Au premier démarrage d'une partie, le jeu propose lui-même sa langue ; elle ne peut plus changer ensuite dans cette partie.

## Renommer

Dans Sauvegardes, clique sur le nom d'une run ou d'une sauvegarde et écris le tien.

## Se déplacer dans les menus

La barre du bas montre toujours les touches qui servent sur l'écran affiché, au clavier ou avec les noms de ta manette. Tu peux aussi cliquer dessus.

| Action | Clavier | Manette Xbox |
| --- | --- | --- |
| Page, console ou rubrique d'à côté | A et E | LB et RB |
| L'action en plus de l'écran | R | Y |
| Jouer, continuer | F | Start |
| Valider | Entrée | A |
| Retour | Échap | B |

## Changer le thème

Options, « Thème » : Nuit violette, Console ou Pixel. Le bouton rond en haut à droite passe de l'un à l'autre.

## Changer les touches

Options, puis « Changer les touches ». Choisis une action, appuie sur la touche ou le bouton voulu. À la manette, tu choisis aussi avec quoi te déplacer : stick gauche, stick droit ou croix.

## Mettre à jour

Quand une nouvelle version existe, un bandeau « Mettre à jour » apparaît. Cartouche se ferme, s'installe et se relance. Tes runs ne bougent pas.

## En jeu

Échap met la partie en pause et ouvre le menu de Cartouche par-dessus : sauvegardes, vitesse, nouvelle tentative, retour à l'accueil. « Paramètres » y règle le son, le volume, les écrans et la fiche sans quitter la partie. Échap encore pour reprendre.

| Action | Clavier | Manette (en tenant Select) |
| --- | --- | --- |
| Compter une mort | F2 | Croix bas |
| Boss battu, limite suivante | Maj + F2 | Croix haut |
| Couper ou remettre le son | F3 | B |
| Pause | F4 | A |
| Sauvegarde rapide | F5 | RB |
| Vitesse suivante | F6 | Y |
| Vitesse normale | Maj + F6 | Croix gauche |
| Capture | F8 | X |
| Chargement rapide | F9 | LB |
| Menu du jeu | Échap | Start |
| Nouvelle tentative (deux fois) | Maj + F1 | Croix droite |
| Retour à l'accueil | F1 | |
| Inverser les écrans | F7 | |
| Changer la disposition des écrans | F10 | |
| Plein écran | F11 | |

Le tableau donne les boutons d'une manette Xbox. Dans le jeu, Échap puis Paramètres montre ceux de ta manette (PlayStation et Nintendo aussi). Les touches de la console se changent dans Options.

Tous ces raccourcis se changent, au clavier comme à la manette : clique sur une touche dans Options, ou dans Paramètres pendant une partie.

**Vitesse** : dans le menu Échap ou avec F6. x1 à x5 sur 3DS et GBA. Sur DS, x1, x3 et x5 : melonDS ne garde que deux vitesses rapides. Si ton PC ne suit pas, le jeu va aussi vite qu'il peut.

**Fenêtré** : F11, ou « Affichage » dans Options. Cartouche retient ton choix, la taille et la place de la fenêtre.

**Plus de son ?** Une manette PlayStation branchée devient souvent la sortie de son de Windows. Clique sur l'icône du son dans la barre des tâches et choisis ton casque ou tes enceintes.

## Pour tes vidéos

- **Affichage OBS** : active-le dans Options. Dans OBS, ajoute une source « Navigateur » avec l'adresse `http://127.0.0.1:47823/`. La tentative, le chrono, les morts et la limite de niveau s'affichent sur fond transparent.
- **Filmer le jeu** : dans OBS, prends une « Capture d'écran ». Une « Capture de fenêtre » ne prendrait que le jeu ou que la fiche.
- **Mode strict** : dans Randomiser, « Règles de la run ». Charger une sauvegarde instantanée devient impossible. Quitter et reprendre où tu en étais marche toujours.
- **Journal** : dans Sauvegardes. Il contient toutes les rencontres et toutes les équipes, donc des spoilers. Cartouche ne le montre jamais sans te prévenir.

## Sur Mac

Cartouche demande un Mac Apple Silicon (M1 ou plus récent). Quelques différences avec Windows :

- **Le jeu garde sa propre fenêtre**, avec sa barre de titre, posée par-dessus celle de Cartouche. La fiche est toujours à côté.
- **L'accès Accessibilité** est obligatoire. Après une mise à jour, macOS peut le redemander : enlève Cartouche de la liste, puis remets-la.
- **Touches de fonction** : tiens fn, ou active « Utiliser les touches F1, F2, etc. comme des touches de fonction standard » dans Réglages Système, Clavier.
- **Pas de fiche sur les jeux DS**, donc ni morts automatiques ni succès : macOS ne laisse pas Cartouche lire la mémoire de melonDS. Le reste de l'IronMon marche.
- **Les images des jeux DS** (sauvegardes et captures) demandent l'accès à l'enregistrement de l'écran. Sans lui, les sauvegardes marchent mais n'ont pas d'image.
- **Le volume** sur DS et GBA, et couper le son sur DS, s'appliquent au prochain lancement du jeu.
- **Mises à jour** : Cartouche télécharge le `.dmg` et l'ouvre. Glisse la nouvelle version dans Applications.

## En cas de souci

- **Je suis bloqué par un bâtiment mélangé.** Sauvegarde dans le jeu, quitte, puis dans Sauvegardes choisis « Je suis bloqué ». Les bâtiments reprennent leur place, le reste de la run ne change pas.
- **La ROM est refusée.** Le message dit pourquoi : chiffrée, incomplète ou jeu non reconnu.
- **L'image du jeu est noire ou abîmée.** Mets à jour le pilote de ta carte graphique (Nvidia, AMD ou Intel). Sinon, dans Options, passe « Carte graphique » sur OpenGL.
- **Le jeu rame.** Remets « Style de l'image » sur « D'origine ».
- **Le disque se remplit.** Une run pèse environ 500 Mo (beaucoup moins sur DS et GBA). Les runs IronMon perdues ou remplacées sont effacées au fur et à mesure. Pour les autres, supprime celles qui ne servent plus dans Sauvegardes, puis « Libérer de la place » dans Options.

Tes parties sont dans `%LOCALAPPDATA%\Cartouche` sur Windows et `~/Library/Application Support/Cartouche` sur Mac. Désinstaller l'appli ne les efface pas.
