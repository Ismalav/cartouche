// Petit outil d'appoint de Cartouche (GPL-3.0-or-later).
// Il appelle les classes publiques d'UPR FVX, sans modifier FVX. La ligne de commande de FVX 1.6.3 ne
// convient pas : elle n'appelle jamais RomOpener.setExtraMemoryAvailable et refuse donc tous les jeux 3DS.
//   verifier <rom>                      : ouvrir la ROM avec FVX et dire si elle est exploitable
//   reglages <sortie.rnqs> cle=valeur…  : écrire un fichier de réglages FVX
//   randomiser <rom> <sortie> <reglages.rnqs> <seed> [portes=… dialogues=… chromatiques=… boss=…
// famille=… fiche=… finales=… starters=…] : créer le mod LayeredFS et <sortie>.log
//   fiche <rom> <famille> <sortie.json> <finales> : écrire les données d'origine pour la fiche du Pokémon
//   lieux <rom> <famille> <sortie.json>  : écrire le nom de chaque carte
//   dessins <rom> <dossier> <numero-forme> : écrire les dessins des Pokémon d'un jeu DS, GBA ou Game Boy, et
// un grand pour l'accueil
//   image <rom> <sortie.png> <garc> <fichier> <position> : tirer une image de la ROM
import com.uprfvx.random.GameRandomizer;
import com.uprfvx.random.Settings;
import com.uprfvx.romio.MiscTweak;
import com.uprfvx.romio.gamedata.BattleStyle;
import com.uprfvx.romio.gamedata.ExpCurve;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.romhandlers.AbstractDSRomHandler.DSPokemonImageGetter;
import com.uprfvx.romio.romhandlers.Gen3RomHandler;
import com.uprfvx.romio.romhandlers.PokemonImageGetter;
import com.uprfvx.romio.romhandlers.RomHandler;
import com.uprfvx.romio.romio.RomOpener;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.lang.reflect.Method;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Map;
import java.util.ResourceBundle;
import javax.imageio.ImageIO;

public class OutilCartouche {

    public static void main(String[] args) throws Exception {
        for (int i = 0; i < args.length; i++) {
            if (args[i].startsWith("utf8:")) {
                args[i] = URLDecoder.decode(args[i].substring(5), StandardCharsets.UTF_8);
            }
        }
        if (args.length >= 2 && args[0].equals("verifier")) verifier(args[1]);
        else if (args.length >= 2 && args[0].equals("reglages")) reglages(args);
        else if (args.length >= 5 && args[0].equals("randomiser")) randomiser(args);
        else if (args.length == 5 && args[0].equals("fiche")) fiche(args[1], args[2], args[3], args[4]);
        else if (args.length == 4 && args[0].equals("lieux")) lieux(args[1], args[2], args[3]);
        else if (args.length == 4 && args[0].equals("dessins")) dessins(args[1], new File(args[2]), args[3]);
        else if (args.length == 6 && args[0].equals("image")) {
            image(args[1], args[2], args[3], Integer.parseInt(args[4]), Integer.parseInt(args[5]));
        } else {
            System.out.println("ERREUR=USAGE");
            System.exit(2);
        }
        System.exit(0);
    }

    private static RomOpener.Results ouvrir(String chemin) {
        RomOpener ouvreur = new RomOpener();
        // Cartouche lance toujours Java avec -Xmx4608M, comme le lanceur officiel de FVX.
        ouvreur.setExtraMemoryAvailable(true);
        Hacks.preparer(new File(chemin));
        RomOpener.Results ouverture = ouvreur.openRomFile(new File(chemin));
        if (ouverture.wasOpeningSuccessful()) Hacks.completer(ouverture.getRomHandler());
        return ouverture;
    }

    /** Même déroulement que CliRandomizer dans FVX. */
    private static void randomiser(String[] args) throws Exception {
        String rom = args[1],
            sortie = args[2],
            reglages = args[3];
        long seed = Long.parseLong(args[4]);
        Map<String, String> monde = lire(args, 5);
        RomOpener.Results ouverture = ouvrir(rom);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        Settings reglagesFvx;
        try (FileInputStream flux = new FileInputStream(reglages)) {
            reglagesFvx = Settings.readFromFileFormat(flux);
        }
        String demande = reglagesFvx.toString();
        reglagesFvx.tweakForRom(ouverture.getRomHandler());
        if (!demande.equals(reglagesFvx.toString())) System.out.println(
            "AJUSTE=" + demande + " -> " + reglagesFvx
        );
        if (
            ouverture.getRomHandler() instanceof Gen3RomHandler gba &&
            reglagesFvx.getStartersTypeMod() != Settings.StartersTypeMod.NONE &&
            reglagesFvx.getStartersTypeMod() != Settings.StartersTypeMod.UNIQUE
        ) gba.memesStartersPartout();
        if (monde.containsKey("starters")) {
            Starters.regler(reglagesFvx, ouverture.getRomHandler(), monde.get("starters"), seed);
        }
        // Un jeu 3DS donne un dossier de fichiers changés, un jeu DS ou GBA une ROM entière. L'original
        // n'est jamais touché.
        boolean ds = ouverture.getRomHandler().generationOfPokemon() < 6;
        // Avant FVX : il enregistre ensuite tout le monde avec ses propres changements.
        String resume = ds
            ? ""
            : Monde.portes(ouverture.getRomHandler(), monde.getOrDefault("portes", "origine"), seed) +
              Monde.dialogues(ouverture.getRomHandler(), monde.getOrDefault("dialogues", "origine"), seed);
        RomHandler handler = ouverture.getRomHandler();
        resume += Chromatiques.changer(handler, monde.getOrDefault("chromatiques", "origine"));
        ResourceBundle textes = textes();
        try (PrintStream log = new PrintStream(new FileOutputStream(sortie + ".log"), false, "UTF-8")) {
            GameRandomizer jeu = new GameRandomizer(reglagesFvx, null, handler, textes, !ds);
            Dresseurs.brancher(jeu, handler, reglagesFvx, monde.getOrDefault("evoluesDes", "non"), seed);
            GameRandomizer.Results res = jeu.randomize(sortie, log, seed);
            // FVX garde ses erreurs dans le résultat au lieu de les lever.
            if (!res.wasSaveSuccessful()) throw res.getException();
            if (!res.wasLogSuccessful()) throw res.getLogException();
            log.print(resume);
            // Quand tout est choisi d'avance, FVX écrit que rien n'a changé.
            if (monde.containsKey("starters")) log.print(Starters.resume(handler));
        }
        if (monde.containsKey("famille")) {
            Fiche.ecrire(
                ouverture.getRomHandler(),
                monde.get("famille"),
                monde.get("fiche"),
                monde.get("finales")
            );
        }
        if (monde.containsKey("boss")) {
            System.out.println("NIVEAUX=" + Nuzlocke.niveaux(ouverture.getRomHandler(), monde.get("boss")));
        }
        System.out.println("RANDOMISE=" + seed);
    }

    /**
     * Les textes de FVX, avec un nom pour EvolutionType.NONE : il manque dans FVX 1.6.3, et le journal
     * de Soleil s'arrête dessus.
     */
    private static ResourceBundle textes() {
        ResourceBundle fvx = ResourceBundle.getBundle("com/uprfvx/random/gui/Bundle");
        return new ResourceBundle() {
            {
                setParent(fvx);
            }

            @Override
            protected Object handleGetObject(String cle) {
                return switch (cle) {
                    case "Log.pe.NONE" -> "None";
                    // Méthodes d'évolution des hacks, que FVX ne connaît pas.
                    case "Log.pe.STEPS" -> "Walk %s steps together";
                    case "Log.pe.STONE_NIGHT" -> "Use %s at night";
                    case "Log.pe.LEVEL_NATURE", "Log.pe.LEVEL_OTHER_NATURE" -> "Level-up, depending on nature";
                    default -> null;
                };
            }

            @Override
            public Enumeration<String> getKeys() {
                return fvx.getKeys();
            }
        };
    }

    private static void verifier(String chemin) {
        RomOpener.Results ouverture = ouvrir(chemin);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        RomHandler handler = ouverture.getRomHandler();
        System.out.println("NOM=" + handler.getROMName());
        System.out.println("GENERATION=" + handler.generationOfPokemon());
        System.out.println("INTACTE=" + handler.isRomValid(null));
    }

    private static void fiche(String rom, String famille, String sortie, String finales) throws Exception {
        RomOpener.Results ouverture = ouvrir(rom);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        Fiche.ecrire(ouverture.getRomHandler(), famille, sortie, finales);
        System.out.println("FICHE=" + sortie);
    }

    private static void lieux(String rom, String famille, String sortie) throws Exception {
        RomOpener.Results ouverture = ouvrir(rom);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        Lieux.ecrire(ouverture.getRomHandler(), famille, sortie);
        System.out.println("LIEUX=" + sortie);
    }

    private static Map<String, String> lire(String[] args, int debut) {
        Map<String, String> o = new HashMap<>();
        for (int i = debut; i < args.length; i++) {
            String[] kv = args[i].split("=", 2);
            o.put(kv[0], kv[1]);
        }
        return o;
    }

    private static void reglages(String[] args) throws Exception {
        Settings reglagesFvx = construire(lire(args, 2));
        // Mêmes octets relus = mêmes réglages : on contrôle avant de rendre la main.
        try (FileOutputStream flux = new FileOutputStream(args[1])) {
            reglagesFvx.writeToFileFormat(flux);
        }
        try (FileInputStream f = new FileInputStream(args[1])) {
            if (!Settings.readFromFileFormat(f).toString().equals(reglagesFvx.toString())) {
                System.out.println("ERREUR=RELECTURE");
                System.exit(1);
            }
        }
        System.out.println("REGLAGES=" + reglagesFvx);
    }

    /**
     * Applique « Reglage=valeur » en appelant Settings.setReglage. Un nom ou une valeur inconnus
     * arrêtent tout.
     */
    private static Settings construire(Map<String, String> o) throws Exception {
        Settings reglagesFvx = new Settings();
        reglagesFvx.setRomName("Cartouche");
        // Obligatoire pour écrire le fichier ; sans effet tant que les courbes ne sont pas uniformisées.
        reglagesFvx.setSelectedEXPCurve(ExpCurve.MEDIUM_FAST);
        reglagesFvx.setTrainersBlockEarlyWonderGuard(true);
        int bidouilles = 0;
        for (Map.Entry<String, String> e : o.entrySet()) {
            if (e.getKey().startsWith("tweak:")) {
                bidouilles |= (
                    (MiscTweak) MiscTweak.class.getField(e.getKey().substring(6)).get(null)
                ).getValue();
                continue;
            }
            if (e.getKey().equals("BattleStyle")) {
                String[] args = e.getValue().split(":");
                reglagesFvx.setBattleStyle(
                    new BattleStyle(
                        BattleStyle.Modification.valueOf(args[0]),
                        BattleStyle.Style.valueOf(args[1])
                    )
                );
                continue;
            }
            Method methode = null;
            for (Method x : Settings.class.getMethods()) {
                if (
                    x.getName().equals("set" + e.getKey()) &&
                    x.getParameterCount() == 1 &&
                    !x.getParameterTypes()[0].isArray()
                ) methode = x;
            }
            if (methode == null) throw new IllegalArgumentException("Réglage inconnu : " + e.getKey());
            Class<?> t = methode.getParameterTypes()[0];
            String v = e.getValue();
            if (t == boolean.class) methode.invoke(reglagesFvx, Boolean.parseBoolean(v));
            else if (t == int.class) methode.invoke(reglagesFvx, Integer.parseInt(v));
            else {
                Object c = null;
                for (Object k : t.getEnumConstants()) {
                    if (((Enum<?>) k).name().equals(v)) c = k;
                }
                if (c == null) throw new IllegalArgumentException(e.getKey() + " : " + v);
                methode.invoke(reglagesFvx, c);
            }
        }
        reglagesFvx.setCurrentMiscTweaks(bidouilles);
        return reglagesFvx;
    }

    /**
     * Le dessin de face de chaque Pokémon, sans les bords vides : espece-forme-femelle-brillant.png. Le
     * Pokémon de l'accueil est aussi agrandi huit fois.
     */
    private static void dessins(String rom, File dossier, String heros) throws Exception {
        RomOpener.Results ouverture = ouvrir(rom);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        RomHandler handler = ouverture.getRomHandler();
        dossier.mkdirs();
        int n = 0;
        boolean gba = handler.generationOfPokemon() == 3;
        for (Species espece : gba ? handler.getSpeciesInclFormes() : handler.getSpecies()) {
            if (espece == null) continue;
            if (handler.generationOfPokemon() < 4) {
                // Un hack GBA range ses formes à la suite des espèces.
                String nom = espece.getBaseNumber() + "-" + espece.getFormeNumber();
                int couleurs = handler.generationOfPokemon() == 1 ? 1 : 2;
                for (int b = 0; b < couleurs; b++) {
                    PokemonImageGetter dessin = handler
                        .createPokemonImageGetter(espece)
                        .setTransparentBackground(true);
                    if (b == 1) dessin.setShiny(true);
                    BufferedImage image = rogner(dessin.get());
                    if (image == null) continue;
                    ImageIO.write(image, "png", new File(dossier, nom + "-0-" + b + ".png"));
                    n++;
                    if (b == 0 && heros.equals(nom)) {
                        ImageIO.write(grandir(image, 8), "png", new File(dossier, heros + "-0-0-grand.png"));
                    }
                }
                continue;
            }
            DSPokemonImageGetter getter = (DSPokemonImageGetter) handler.createPokemonImageGetter(espece);
            for (int forme = 0; forme < getter.getGraphicalFormeAmount(); forme++) {
                for (int f = 0; f < 2; f++) {
                    for (int b = 0; b < 2; b++) {
                        try {
                            getter
                                .setGraphicalForme(forme)
                                .setShiny(b == 1)
                                .setTransparentBackground(true);
                            if (f == 1 && !getter.hasGenderedImages()) continue;
                            BufferedImage im = rogner(
                                getter
                                    .setGender(
                                        f == 1 ? DSPokemonImageGetter.FEMALE : DSPokemonImageGetter.MALE
                                    )
                                    .get()
                            );
                            if (im == null) continue;
                            ImageIO.write(
                                im,
                                "png",
                                new File(
                                    dossier,
                                    espece.getNumber() + "-" + forme + "-" + f + "-" + b + ".png"
                                )
                            );
                            n++;
                            if (f + b == 0 && heros.equals(espece.getNumber() + "-" + forme)) {
                                ImageIO.write(
                                    grandir(im, 8),
                                    "png",
                                    new File(dossier, heros + "-0-0-grand.png")
                                );
                            }
                        } catch (RuntimeException e) {
                            System.out.println("ABSENT=" + espece.getNumber() + "-" + forme + " " + e);
                        }
                    }
                }
            }
        }
        System.out.println("DESSINS=" + n);
    }

    private static BufferedImage grandir(BufferedImage image, int k) {
        BufferedImage r = new BufferedImage(
            image.getWidth() * k,
            image.getHeight() * k,
            BufferedImage.TYPE_INT_ARGB
        );
        for (int y = 0; y < r.getHeight(); y++) {
            for (int x = 0; x < r.getWidth(); x++) {
                r.setRGB(x, y, image.getRGB(x / k, y / k));
            }
        }
        return r;
    }

    /** Enlève les bords vides, ou rend null si l'image est vide. */
    private static BufferedImage rogner(BufferedImage image) {
        int x0 = image.getWidth(),
            y0 = image.getHeight(),
            x1 = -1,
            y1 = -1;
        for (int y = 0; y < image.getHeight(); y++) {
            for (int x = 0; x < image.getWidth(); x++) {
                if (image.getRGB(x, y) >>> 24 > 8) {
                    x0 = Math.min(x0, x);
                    x1 = Math.max(x1, x);
                    y0 = Math.min(y0, y);
                    y1 = Math.max(y1, y);
                }
            }
        }
        return x1 < 0 ? null : image.getSubimage(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    }

    /** Image de la ROM du joueur, gardée sur son PC. Rien n'est livré avec l'appli. */
    private static void image(
        String rom,
        String sortie,
        String garc,
        int fichier,
        int pied
    ) throws Exception {
        RomOpener.Results ouverture = ouvrir(rom);
        if (!ouverture.wasOpeningSuccessful()) {
            System.out.println("ERREUR=" + ouverture.getFailType());
            return;
        }
        byte[] octets = Monde.garc(ouverture.getRomHandler(), garc, false).getFile(fichier);
        if (
            pied + 0x28 > octets.length ||
            (octets[pied] != 'F' && octets[pied] != 'C') ||
            octets[pied + 1] != 'L'
        ) {
            System.out.println("ERREUR=IMAGE");
            return;
        }
        BufferedImage image = Texture.lire(octets, pied);
        image = rogner(image);
        if (image == null) {
            System.out.println("ERREUR=IMAGE");
            return;
        }
        ImageIO.write(image, "png", new File(sortie));
        System.out.println("IMAGE=" + sortie);
    }
}
