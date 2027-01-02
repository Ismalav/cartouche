<p align="center"><a href="GUIDE.md">English</a> | <b>Français</b></p>

# Guide de Cartouche

## Installer

1. Ouvre `Installer-Cartouche` et clique sur Installer. Windows peut afficher « Windows a protégé votre ordinateur », car l'appli n'est pas signée : clique sur « Informations complémentaires », puis « Exécuter quand même ».
2. Lance Cartouche depuis le Bureau.
3. Choisis le dossier où tu ranges tes jeux, ou dépose-le dans la fenêtre. Une seule ROM marche aussi. Cartouche télécharge alors l'émulateur qu'il faut (Azahar pour la 3DS, melonDS pour la DS, mGBA pour la GBA, la Game Boy et la Game Boy Color) et le randomizer UPR FVX depuis leurs dépôts officiels. Il faut Internet cette fois-là seulement.

**Sous Linux (bêta)**, prends `Cartouche-….AppImage` à la place des deux premières étapes : range le fichier où tu veux, autorise son exécution (clic droit, « Propriétés »), puis ouvre-le. Sous Wayland, il faut XWayland, présent d'office sur la plupart des systèmes.

Il te faut la copie d'un jeu que tu possèdes : un `.gb` ou `.gbc` pour la Game Boy et la Game Boy Color, un `.gba` pour la GBA, un `.nds` pour la DS, un `.3ds`, `.cci` ou `.cxi` **déchiffré** pour la 3DS. Cartouche ne modifie jamais ce fichier et ne fournit aucun jeu.

## Ton dossier de jeux

Cartouche cherche dans le dossier et tous ses sous-dossiers. Tes fichiers sont seulement lus, jamais déplacés. À la fin, il montre ce qu'il a trouvé et pourquoi un fichier est refusé.

- Les nouveaux jeux du dossier s'ajoutent au démarrage de Cartouche et quand tu reviens sur sa fenêtre, ou avec « Chercher maintenant » dans Options.
- Le jeu le plus joué est en premier. Pour les ranger autrement, tire une icône à la souris. « Le plus joué en premier », dans Options, rend l'ordre de départ.
- Un jeu dont la ROM a disparu quitte le menu. Il revient avec ses runs quand la ROM revient, même rangée ailleurs dans le dossier.
- Or, Argent et Cristal tournent sur Game Boy Color, même si leur fichier finit par `.gb`. Rouge, Bleu et Jaune tournent sur Game Boy.
- Les jeux Switch sont rangés dans leur onglet, mais ne se lancent pas. Ils sont reconnus au nom du fichier.
- Un jeu dans une archive (zip, 7z, rar) doit être décompressé d'abord.

## ROM hacks et fangames (bêta)

C'est en bêta : tout n'a pas encore été essayé. Un souci ? Dis-le sur le Discord.

Un ROM hack ou un fangame GBA, DS ou 3DS s'ajoute comme les autres jeux. Cartouche ne connaît pas son contenu : il devient un « jeu libre », joué tel quel. Seuls Boundless Black 2, Renegade Platinum, Blaze Black 2 Redux, Emerald Legacy, Inclement Emerald, SoulGold, Wishes of Tomorrow et Radical Red ont tout le reste aussi : randomizer, fiche et banque. Leurs Pokémon ne vont que dans les parties du même hack.

Chaque version d'un hack range ses données ailleurs : le randomizer, la fiche et la banque ne marchent qu'avec la version connue. Une autre version s'ajoute en jeu libre.

| ROM hack | Version connue |
| --- | --- |
| Boundless Black 2 | 1.0.9 FR (RC4) et 1.1.1 EN |
| Emerald Legacy | 1.1.4 |
| Inclement Emerald | 1.13 |
| SoulGold | 1.2.1 |
| Wishes of Tomorrow | 1.3.3 |
| Radical Red | 4.1 |
| Renegade Platinum, Blaze Black 2 Redux | une seule chacun, reconnue à l'ajout |

- Il porte le nom de son fichier et a sa propre place : l'original et tes parties ne bougent pas.
- Tes parties, les sauvegardes instantanées, la vitesse, les captures, les touches et les réglages d'image marchent comme d'habitude. Le randomizer, la fiche, la banque, les succès et l'import de sauvegarde ne marchent pas avec lui.
- Un hack DS ou 3DS assez proche de l'original peut encore être randomisé. Il prend alors la place de ce jeu, tant que l'original n'est pas dans ta liste.
- Dans un dossier, Cartouche prend les jeux qui ont « Pokémon » dans leur nom de fichier ou dans leur titre, et les ROM hacks de la liste ci-dessous. Pour un autre, ajoute son fichier à la main.
- Une nouvelle version du hack est un autre jeu pour Cartouche. Garde l'ancienne ROM pour finir ta partie.
- Un patch (`.ips`, `.ups`, `.bps`, `.xdelta`) doit d'abord être appliqué à ta ROM. Un fangame PC (`.exe`) n'a pas de ROM : il se lance sans Cartouche.

**Reconnus par leur nom :** Blaze Black, Blaze Black 2 Redux, Bloody Platinum Redux, Boundless Black 2, Boundless Black 2 Definitiva, Boundless Black 2 Definitive Edition, Clover, Contemporary Emerald, Dark Realm, Dark Worship, Delta Emerald, Elite Redux, Emerald Crest, Emerald EX, Emerald Imperium, Emerald Kaizo, Emerald Legacy, Emerald Rogue, Emerald Seaglass, Exceeded, FireRed Multiplayer, FireRed Rocket Edition, Gen 3 Evolved, Glazed, Heart & Soul, Inclement Emerald, Lazarus, Light Platinum, Light Platinum DS, Moemon Emerald, Monomyth, Omega Red, Origin HeartGold, Quetzal, Radical Red, Renegade Platinum, Rouge Rogue, Run & Bun, Sacred Gold, SoulGold, Storm Silver, Super Dark Worship, Super Emerald, Super Mariomon, Team Rocket Edition, The Last Fire Red, Unbound, Unbound Battle Frontier, Volt White, Volt White 2 Redux, Wishes of Tomorrow. Boundless Black 2, Renegade Platinum, Blaze Black 2 Redux, Emerald Legacy, Inclement Emerald, SoulGold, Wishes of Tomorrow et Radical Red sont essayés. Les autres devraient marcher, mais pas encore essayés.

## Commencer une partie

1. Choisis ton jeu, puis Nouvelle partie.
2. Prends Vanilla pour le jeu d'origine, sans aucun changement, ou un préréglage randomisé : Léger, Nuzlocke, Hardcore, Chaos ou IronMon.
3. Si tu veux, « Régler en détail » ouvre tous les réglages, par catégorie. Le nombre à côté d'une catégorie dit combien de choses y changent.
4. « Créer la run et jouer », ou « Commencer » pour Vanilla.

La fois suivante, tes derniers réglages sont déjà choisis : il ne reste qu'à lancer, avec un nouveau hasard. L'ancienne run reste dans Sauvegardes, sauf en IronMon : il n'y a qu'une run IronMon à la fois par jeu. Elle est effacée quand tu en lances une autre, après confirmation, ou quand tu quittes après une défaite. Ses statistiques restent. Tes autres parties du même jeu (Vanilla, Nuzlocke) ne bougent pas. Pour garder une run IronMon, renomme-la dans Sauvegardes ou choisis « Garder cette run » après la défaite. « Ne plus demander » passe la confirmation ; elle se remet dans Options.

**Les shiny.** « Taux de shiny » va de celui du jeu à 1 sur 2, et vaut aussi pour les Pokémon des dresseurs. Il est fixé à la création de la run.

**Des dresseurs plus forts.** « Toujours au dernier stade », dans Dresseurs, fait évoluer tous leurs Pokémon à partir du niveau 20, 30, 40 ou 50.

**Sur Game Boy et Game Boy Color.** Les préréglages et les réglages marchent, sauf ce qui n'existait pas encore, comme les talents. Il n'y a ni IronMon, dont les règles commencent avec Rubis et Saphir, ni fiche, ni banque.

## Reprendre une partie d'un autre émulateur

Sauvegarde d'abord dans le jeu, avec son menu : les sauvegardes rapides de l'émulateur ne se reprennent pas. Ensuite, Sauvegardes, puis « Importer une sauvegarde ». Cartouche montre celles d'Azahar, Citra, Lime3DS et RetroArch, et celles rangées à côté de tes jeux. « Choisir un fichier » en prend une autre : `.sav`, `.srm`, `.dsv`, ou `main` sur 3DS. Tu peux aussi la glisser dans la fenêtre. Clique sur le jeu : une nouvelle partie apparaît dans Sauvegardes. Ton fichier n'est jamais modifié.

Il faut une sauvegarde faite dans le jeu, pas une sauvegarde instantanée, et une partie du jeu d'origine : un jeu randomisé ailleurs ne peut pas être repris.

## Ajouter un mod 3DS

Dans Nouvelle partie, « Mods » ajoute un dossier ou une archive à ce jeu. Le mod doit contenir un dossier `romfs` ou `exefs`. Ceux qui sont activés vont dans tes prochaines parties ; celles déjà commencées ne changent pas. Dans une partie randomisée, un fichier changé par la randomisation garde sa version. Les succès restent actifs.

## Garder tes réglages

Dans Nouvelle partie, « Créer le mien » enregistre les réglages affichés sous le nom que tu veux. Il apparaît à côté des autres, pour tous tes jeux. Léger, Nuzlocke, Hardcore et Chaos se modifient aussi : change ce que tu veux, puis « Enregistrer dans ». « Rendre l'original » annule tout. La croix d'un préréglage le supprime, et « Remettre ceux d'origine » fait revenir ceux de Cartouche. Les quatre IronMon gardent leurs réglages officiels, mais tu peux en faire une copie.

## Partager tes réglages

Dans Nouvelle partie, « Partager un code » copie un code à envoyer par message. Ton ami ouvre Nouvelle partie, puis « Entrer un code ». Il a les mêmes réglages que toi et peut les changer, mais sa propre run : le code ne contient jamais le hasard, donc vous n'avez ni les mêmes starters ni les mêmes Pokémon.

## Faire un Nuzlocke

Prends le préréglage « Nuzlocke », ou active ces options dans « Règles de la run » :

- **Morts définitives** : un Pokémon mis K.O. le reste, même soigné. Cartouche remet ses PV à zéro. Une erreur ? « Enlever une mort », sur la fiche, fait revenir le dernier. Si toute ton équipe est morte, il ne touche plus à rien et te prévient. Ce choix se change aussi dans Sauvegardes, pour une partie déjà commencée.
- **Limites de niveau** : Cartouche affiche le niveau à ne pas dépasser avant le prochain boss. C'est celui de son Pokémon le plus fort dans ta run, même si tu as monté le niveau des dresseurs. Une fois le boss battu, appuie sur Maj + F2 (ou Select + croix haut) pour passer au suivant. Le jeu lui-même ne bloque rien.
- **Mode strict** : pas de retour en arrière.

- **Une capture par zone** (jeux DS) : seule la première rencontre de chaque zone compte, prise ou ratée. Les captures en trop restent à 0 PV. Avec le préréglage Nuzlocke, c'est activé dans une nouvelle partie. Pour changer : Échap, « Nuzlocke et Soul Link ».

Dans Soleil, Lune, Ultra-Soleil et Ultra-Lune, les boss sont les Pokémon dominants, les Doyens et la Ligue.

## Jouer en Soul Link (bêta)

C'est en bêta : tout n'a pas encore été essayé. Un souci ? Dis-le sur le Discord.

De deux à quatre joueurs, chacun sur son PC. Les Pokémon attrapés dans la même zone sont liés : si l'un tombe, les autres sont perdus.

1. Lance ta partie, puis Échap, « Nuzlocke et Soul Link ».
2. L'un choisit « Créer un salon » et donne son code. Les autres le tapent, puis « Rejoindre ».
3. À côté du jeu, tu vois où sont tes amis, leurs combats, leur équipe et les Pokémon liés.

Les messages passent par [ntfy.sh](https://ntfy.sh), chiffrés avec le code du salon. Une run Soul Link ne reçoit pas de Pokémon de la banque.

## Jouer à IronMon

IronMon est un défi très dur : presque tout est au hasard, les adversaires sont bien plus forts et la mort est définitive. On perd souvent, et on recommence.

1. Dans Nouvelle partie, prends IronMon, puis une difficulté : Standard, Ultimate, Kaizo ou Survival. Les réglages sont ceux de la communauté pour ton jeu. Commence par Standard.
2. En jeu, Échap affiche les règles de ton niveau. Cartouche les rappelle, à toi de les respecter. Un lien ouvre les règles officielles.
3. Quand toute ton équipe est K.O., Cartouche le voit et te propose « Nouvelle tentative ». Tu peux aussi relancer à tout moment avec Maj + F1, deux fois.

**Tes favoris.** Le starter se prend au hasard, sauf si l'un de tes favoris est proposé. Choisis-les avec « Mes favoris », à côté de la difficulté : 4 dans Diamant, Perle, Platine, HeartGold et SoulSilver, 5 dans Noir, Blanc et leurs suites, 6 dans X, Y, Rubis Oméga et Saphir Alpha, 7 dans les jeux d'Alola, dont un seul légendaire. Kaizo et Survival en refusent certains, et la liste te dit lesquels. En jeu, tant que tu n'as pas de Pokémon, Cartouche indique la place à prendre. Il ne nomme un starter que si c'est un favori.

**Les soins de Survival.** Cartouche compte tes passages au Centre Pokémon, sur 10, et les autres soins complets de ton équipe. Le compte commence après ton premier combat de dresseur, sans celui du rival, et s'arrête quand la run est perdue. Le nombre se corrige dans le menu.

**Pokémon interdit.** Si le talent ou l'espèce de ton Pokémon n'est pas permis à ton niveau de difficulté, la fiche te prévient.

**Statistiques.** Dans Sauvegardes, « Statistiques » montre tes tentatives, ton temps de jeu et tes morts.

**Succès.** Le bouton « Succès » de l'accueil montre ceux du jeu choisi et ceux qui comptent tous les jeux. Ils se débloquent en jouant, en partie normale comme en randomisé, et restent même si tu supprimes la run. À la première ouverture, ton temps de jeu et tes runs déjà jouées comptent. Un badge gagné avant se débloque quand tu relances la partie ; une Ligue déjà terminée, non. Dans Options, « Succès » enlève le son ou les désactive. « Repartir de zéro », en bas de la page, efface ceux du jeu ou de tous les jeux : ensuite, seules tes nouvelles parties comptent.

**Choisir tes starters.** Dans Nouvelle partie, « Régler en détail », « Starters et cadeaux », mets Starters sur « Je choisis ». Prends jusqu'à trois Pokémon parmi ceux qui existent dans le jeu, légendaires compris. Une place laissée « Au hasard » reçoit un Pokémon surprise, jamais légendaire ; « D'origine » garde le starter du jeu. Les starters offerts plus tard dans X, Y, Rubis Oméga et Saphir Alpha sont aussi tirés au hasard.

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

L'image du Pokémon vient de ta cartouche. En 3D, c'est son vrai modèle : sexe, forme et couleurs chromatiques compris. Une Méga-Évolution ou un changement de forme en plein combat met aussitôt à jour l'image, les types, le talent et les statistiques, pour toi comme pour l'adversaire.

## L'arrière-plan de l'accueil

Dans Options, « Images des Pokémon » met tous les Pokémon des menus, de la banque et de la fiche en 3D ou en 2D.

Dans Options, « Arrière-plan » se règle pour chaque jeu : le légendaire en 3D, l'illustration 2D du jeu, ta dernière partie, ton image, ou un simple paysage.

## La banque

Sur l'accueil, « Banque » montre les Pokémon de tes parties, équipe et boîtes. Une partie apparaît quand tu as sauvegardé dans le jeu : les sauvegardes rapides ne comptent pas.

- Tes jeux sont en bas, en cartouches. Valide un jeu pour l'ouvrir : toutes ses parties sont sur une ligne, et celle qui est ouverte se renomme sur place.
- **Déposer**, ou glisser un Pokémon sur « Ta banque », le range dans la banque : il quitte son jeu. « Déposer la boîte » les prend tous. Ton équipe garde toujours un Pokémon en forme.
- Valide un Pokémon pour le prendre, puis une autre place pour le poser. À la souris, tu peux aussi le tirer. Tu peux nommer les boîtes.
- **Décor** change le fond d'une boîte, ou de toutes : ceux de tes jeux, lus dans tes ROM, et huit dessins de Cartouche.
- Pour envoyer un Pokémon, glisse-le sur un jeu : il va dans la dernière partie jouée, ou dans celle que tu choisis sur la ligne. **Envoyer** fait pareil, pour lui ou toute sa boîte. Il quitte la banque et garde son niveau.
- Un Pokémon n'est qu'à un seul endroit. **Annuler**, juste après, le remet où il était.
- Pour un Pokémon envoyé avant la 1.17.0, une ombre et le nom du jeu montrent où il se trouve.
- **Chercher** trouve un Pokémon dans la banque et tous tes jeux : nom, type, attaque, talent, « shiny ».
- **Importer** et **Exporter** lisent et écrivent les fichiers `.pk3` à `.pk7`, les mêmes que PKHeX et PKForge. Un Pokémon que tu as déjà, ou que tu as donné en échange, ne s'importe pas.
- **Câble link** fait évoluer les Pokémon qui évoluent par échange, sans personne en face. Un Pokémon envoyé de la banque évolue aussi, comme dans un vrai échange. Une Pierre Stase l'en empêche.
- **Super Bonbons** en met 10, 50 ou 99 dans le sac d'une partie.
- **Relâcher** le retire de la banque pour toujours.
- **C**, ou le stick droit enfoncé, joue son cri.

La banque reste même si tu supprimes la run. Le cri vient de ton jeu. La description du Pokédex vient d'un de tes jeux 3DS : sans jeu 3DS, elle n'apparaît pas.

### Envoyer vers un jeu

- Le jeu doit être de la même génération ou plus récent. Les runs IronMon et en mode strict ne reçoivent rien.
- Dans un jeu randomisé, le Pokémon prend les types, talents et statistiques de ce jeu. Il garde son niveau.
- Une attaque de CS peut être oubliée en passant à une génération plus récente, comme dans les vrais jeux.
- « Continuer » repart ensuite de ta sauvegarde faite dans le jeu. Les sauvegardes instantanées d'avant un envoi ou un dépôt ne peuvent plus être chargées : elles mettraient un Pokémon en double, ou en feraient disparaître un.
- Avant chaque envoi ou dépôt, la sauvegarde est copiée dans `copies/banque`, dans le dossier de données de Cartouche.

### Les événements

Dans la banque, **Événements** propose les Pokémon distribués autrefois par Nintendo, de Rubis et Saphir à Ultra-Soleil et Ultra-Lune : plus de 1 100, avec leurs attaques, leur dresseur et leur objet d'origine.

- Choisis la génération, puis cherche par nom, attaque, année, « shiny »…
- Valide un Pokémon : il arrive dans ta banque. Tu peux le reprendre autant de fois que tu veux.
- Envoie-le ensuite dans un jeu de la même génération ou plus récent. Un œuf ne va que dans un jeu de sa génération.
- Une distribution sortie seulement au Japon ou en Corée garde le nom de son dresseur dans cette langue.

**Objets d'événement** met dans le sac l'objet distribué à l'époque, pour attraper le Pokémon dans le jeu. En pleine partie : Échap, **Objets d'événement**, puis **Prendre**. Le jeu reprend avec l'objet dans le sac. Le même bouton est aussi dans Sauvegardes.

| Jeu | Objet | Pokémon | Où l'utiliser |
| --- | --- | --- | --- |
| Rubis, Saphir | Passe Éon | Latias ou Latios | Port de Nénucrique, après la Ligue |
| Émeraude | Passe Éon, Vieillecarte, Ticketaurora, Ticketmystik | Latias et Latios, Mew, Deoxys, Lugia et Ho-Oh | Port de Nénucrique, après la Ligue |
| Rouge Feu, Vert Feuille | Ticketaurora, Ticketmystik | Deoxys, Lugia et Ho-Oh | Port de Carmin sur Mer, avec le Tri-Passe |
| Diamant, Perle, Platine | Carte Membre, Lettre Chen, Flûte Azur | Darkrai, Shaymin, Arceus | Joliberges, Route 224, Colonnes Lances, après la Ligue |
| Platine | Clé Secrète | Motisma | Immeuble Galaxie de Vestigion |
| HeartGold, SoulSilver | Mystécristal | Latios ou Latias | Musée d'Argenta |
| Noir, Blanc | Passe Liberté | Victini | Port de Volucité |
| Rubis Oméga, Saphir Alpha | Passe Éon | Latias ou Latios | Chez Norman, à Clémenti-Ville |

## Les cadeaux

Certaines mises à jour offrent un Pokémon, en hommage à une distribution d'autrefois. « Récupérer », dans « Quoi de neuf », le range dans ta banque.

- Chaque cadeau se prend une seule fois. Pas pris tout de suite ? Une icône de cadeau se secoue en haut de l'écran.
- Tu peux l'échanger ou l'envoyer dans un jeu, comme les autres.
- Il a un sceau et des reflets à lui. Cartouche le reconnaît à son identité : en capturer un et le renommer ne suffit pas.
- Son dresseur est Cartouche. Les jeux GBA et DS n'acceptent que sept lettres : ils affichent CRTOUCH.

## En ligne

Sur l'accueil, « En ligne » sert à échanger des Pokémon de ta banque avec un autre joueur.

1. Choisis un pseudo.
2. L'un crée un salon et donne le code, l'autre le tape et rejoint. La fois d'après, vous êtes dans la liste d'amis : plus besoin de code si vous avez tous les deux Cartouche ouvert.
3. Chacun propose un Pokémon et regarde la fiche de l'autre. L'échange part quand les deux ont validé. Échap passe l'animation.

- Le Pokémon reçu est contrôlé, et la banque est copiée dans `copies/banque/echanges` avant chaque échange.
- Si la connexion coupe au dernier moment, l'échange reste en attente. Il se termine tout seul quand vous êtes de nouveau connectés tous les deux.
- Vous devez avoir tous les deux la 1.17.0 ou une version plus récente.
- Seuls le Pokémon et ton pseudo sont envoyés. Un Pokémon porte le nom et le numéro de son dresseur, comme dans le jeu. Aucune ROM ni sauvegarde ne part.
- Des relais publics servent à vous trouver, puis vos deux PC se parlent directement : l'autre joueur peut voir ton adresse IP. Joue avec des gens de confiance.
- « Visible par tes amis » sur Non : tes amis ne te voient plus connecté.
- Certaines connexions bloquent la liaison directe. Essaie alors un autre réseau, comme le partage d'un téléphone.

## Les deux écrans

F10 change leur disposition : un grand et un petit, côte à côte, l'un sur l'autre, ou un seul. F7 les inverse. Sur DS, clique dans l'écran du bas pour toucher. La GBA n'a qu'un écran.

« Petit dans le grand » pose le petit écran dans un coin du grand.

### Un grand écran pour la DS et la GBA

Dans Options, « Jeux DS » puis « Un grand écran », ou « Jeux GBA » puis « Image large ». Le jeu s'affiche en large, et la musique garde son rythme en accéléré. Cartouche télécharge FullDex la première fois (103 Mo).

- **Expérience pour toute l'équipe** : toute l'équipe gagne de l'expérience à chaque combat.
- **Niveau limité par les badges**, sur GBA.
- Ces deux options sont coupées en IronMon.
- Une sauvegarde instantanée ne s'ouvre que dans l'affichage où elle a été faite. La sauvegarde du jeu marche dans les deux.
- Diamant en français et les jeux de fans gardent deux écrans. Ce choix n'existe pas encore sous Linux.

## Choisir l'image

Au départ, l'image est celle de la console. Chaque jeu a son propre réglage, dans Options ou en pleine partie : Échap, puis « Paramètres ».

- **Style de l'image** : « D'origine », « Entre-deux » ou « Amélioré ». Les lignes suivantes permettent de régler à la main.
- **Résolution** : de x1 (la vraie console) à x8. x4 suffit pour un écran 1080p.
- **Lissage** : les visages, textes et décors dessinés. Ce sont les filtres d'Azahar ; ils peuvent rendre flous les petits dessins, comme la barre de PV.
- **Contours lisses** : enlève les marches d'escalier autour des personnages.

Sur DS, la résolution ne change que les décors en 3D, et le lissage est simplement activé ou non. Sur GBA, il n'y a que le lissage : simple, xBR ou MMPX.

En pleine partie, « Appliquer l'image » relance le jeu là où tu en étais, en quelques secondes.

## Changer la langue

Options, « Langue ». Automatique donne le français si ton système est en français, l'anglais sinon. Au premier démarrage d'une partie, le jeu propose lui-même sa langue ; elle ne peut plus changer ensuite dans cette partie.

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

« Changer les couleurs » règle la couleur principale, le fond et sa luminosité. Chaque thème garde les siennes. La fiche IronMon ne change pas.

### Écrire ton thème en CSS

Options, « Thèmes CSS », puis « Mes thèmes ». « Nouveau thème » ouvre un éditeur, et le résultat se voit pendant que tu écris.

```css
/**
 * @name Cerise
 * @author Ton pseudo
 */
:root {
  --accent: #ff4d6d;
  --fond: #1a0710;
}
body {
  background: url("image.png") center / cover fixed;
}
```

- Un thème est un fichier `.css`. **Ouvrir le dossier** montre où ils sont : range tes images à côté.
- **Importer un thème** ajoute celui d'un ami. Plusieurs thèmes peuvent être activés ensemble.
- **Ctrl + Maj + T** coupe tous les thèmes, puis les remet : pratique si un thème cache un bouton.
- Un thème ne peut rien charger depuis Internet.

**Un exemple.** Le thème du Nouvel An est un thème complet, avec Wattouat, Lainergie et Pharamp qui se promènent, un feu d'artifice et des fonds de boîtes. Dans la 1.18, il est allumé d'office. Pour retrouver le thème d'avant : **Options**, **Mes thèmes**, puis clique sur **Activé**. « Modifier » montre comment il est fait : change-le, ou copies-en un morceau. Il prend ses images dans tes jeux, avec deux adresses que tu peux utiliser aussi :

| Adresse | Image |
| --- | --- |
| `url("etat://pokemon/25")` | Un Pokémon, par son numéro national |
| `url("etat://pokemon/25-brillant")` | Le même, shiny |
| `url("etat://boite/6")` | Un fond de boîte PC, de 0 à 23 |

Il faut au moins un jeu GBA, DS ou 3DS qui connaît ce Pokémon. Sinon, la place reste vide.

Deux lignes dans `:root` animent l'accueil :

| Ligne | Effet |
| --- | --- |
| `--pokemon: 179 180 181-brillant;` | Ces Pokémon se promènent en bas de l'accueil, six au plus |
| `--feux: 1;` | Un feu d'artifice |

Ils marchent avec un jeu de Soleil à Ultra-Lune. Avec un autre jeu 3DS, ils bougent sur place. Sinon, c'est leur image.

## Statut Discord

Quand Discord est ouvert, tes amis voient le jeu auquel tu joues, le défi et depuis quand. Les noms que tu écris ne sont jamais montrés. Options, « Statut Discord » le coupe.

## Changer les touches

Options, puis « Changer les touches ». Choisis une action, appuie sur la touche ou le bouton voulu. À la manette, tu choisis aussi avec quoi te déplacer : stick gauche, stick droit ou croix.

En pleine partie : Échap, Paramètres, « Changer les touches », puis « Appliquer les touches ». Le jeu redémarre au même endroit.

## Mettre à jour

Quand une nouvelle version existe, un bandeau « Mettre à jour » apparaît. Cartouche se ferme, s'installe et se relance. Tes runs ne bougent pas.

Sous Linux, Cartouche remplace son AppImage, qui garde son nom et sa place. Si elle est dans un dossier protégé, il te le dit : télécharge alors la nouvelle version toi-même.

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
| Recharger la dernière sauvegarde | F9 | LB |
| Menu du jeu | Échap | Start |
| Redémarrer le jeu (deux fois) | Maj + F9 | Stick droit enfoncé |
| Nouvelle tentative (deux fois) | Maj + F1 | Croix droite |
| Retour à l'accueil | F1 | |
| Inverser les écrans | F7 | |
| Changer la disposition des écrans | F10 | |
| Plein écran | F11 | |

Le tableau donne les boutons d'une manette Xbox. Dans le jeu, Échap puis Paramètres montre ceux de ta manette (PlayStation et Nintendo aussi). Les touches de la console se changent dans Options.

Tous ces raccourcis se changent, au clavier comme à la manette : clique sur une touche dans Options, ou dans Paramètres pendant une partie.

**Vitesse** : dans le menu Échap ou avec F6. x1 à x5 sur 3DS, GBA et Game Boy. Sur DS, x1, x3 et x5 : melonDS ne garde que deux vitesses rapides. Si ton PC ne suit pas, le jeu va aussi vite qu'il peut.

**Fenêtré** : F11, ou « Affichage » dans Options. Cartouche retient ton choix, la taille et la place de la fenêtre.

**Plus de son ?** Une manette PlayStation branchée devient souvent la sortie de son du PC. Clique sur l'icône du son du bureau et choisis ton casque ou tes enceintes.

## Pour tes vidéos

- **Affichage OBS** : active-le dans Options. Dans OBS, ajoute une source « Navigateur » avec l'adresse `http://127.0.0.1:47823/`. La tentative, le chrono, les morts et la limite de niveau s'affichent sur fond transparent.
- **Filmer le jeu** : dans OBS, prends une « Capture d'écran ». Une « Capture de fenêtre » ne prendrait que le jeu ou que la fiche.
- **Mode strict** : dans Nouvelle partie, « Règles de la run ». Le préréglage Nuzlocke l'active. Charger une sauvegarde instantanée devient impossible, sauf si tu choisis « Lever le mode strict » dans le menu du jeu ou dans Sauvegardes : c'est définitif. Quitter et reprendre où tu en étais marche toujours.
- **Journal** : dans Sauvegardes. Il contient toutes les rencontres et toutes les équipes, donc des spoilers. Cartouche ne le montre jamais sans te prévenir.

## En cas de souci

- **Un bug ou un plantage ?** Après un plantage, Cartouche pose tout seul un rapport, un fichier texte, sur ton Bureau. Pour un autre bug, fais-le dans Options, « Créer un rapport ». Envoie-le sur le Discord. Il contient ta version, ton matériel, tes réglages, tes dernières parties et les dernières erreurs, mais pas ton nom, et rien ne part tout seul.
- **Le jeu s'est figé, mais le son continue.** Cartouche te prévient au bout de 30 secondes. Appuie sur Échap, puis charge une sauvegarde instantanée, ou choisis « Redémarrer le jeu » pour repartir de ta dernière sauvegarde dans le jeu. Un jeu figé n'est jamais enregistré.
- **Je suis bloqué par un bâtiment mélangé.** Sauvegarde dans le jeu, quitte, puis dans Sauvegardes choisis « Je suis bloqué ». Les bâtiments reprennent leur place, le reste de la run ne change pas.
- **La ROM est refusée.** Le message dit pourquoi : chiffrée, incomplète ou jeu non reconnu.
- **L'image du jeu est noire ou abîmée.** Mets à jour le pilote de ta carte graphique (Nvidia, AMD ou Intel). Sinon, dans Options, passe « Carte graphique » sur OpenGL.
- **Le jeu rame.** Remets « Style de l'image » sur « D'origine ».
- **Le disque se remplit.** Une run pèse environ 500 Mo (beaucoup moins sur DS et GBA). Les runs IronMon perdues ou remplacées sont effacées au fur et à mesure. Pour les autres, supprime celles qui ne servent plus dans Sauvegardes, puis « Libérer de la place » dans Options.

Tes parties sont dans `%LOCALAPPDATA%\Cartouche` (Linux : `~/.local/share/Cartouche`). Désinstaller l'appli ne les efface pas.
