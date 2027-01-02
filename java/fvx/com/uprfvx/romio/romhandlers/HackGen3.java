package com.uprfvx.romio.romhandlers;

import com.uprfvx.romio.constants.AbilityIDs;
import com.uprfvx.romio.constants.Gen3Constants;
import com.uprfvx.romio.gamedata.basestats.BaseStats;
import com.uprfvx.romio.gamedata.EvolutionType;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.gamedata.Type;
import com.uprfvx.romio.romhandlers.romentries.Gen3RomEntry;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Ce qu'un hack d'Émeraude au moteur refait (pokeemerald-expansion) change pour FVX : plus d'espèces et de formes, le
 * type Fée, les talents cachés et d'autres objets. Ses formes et ses objets sont dans romentries/<nom>.txt. Le numéro
 * d'une espèce y est son numéro national ; les formes viennent après.
 */
final class HackGen3 {

    /** Une forme : son espèce, son rang, son nom, et l'objet qui la déclenche en combat (0 sinon). */
    record Forme(int base, int rang, boolean irreguliere, String nom, int pierre) { }

    static final int TAILLE_STATS = 36, TAILLE_ATTAQUE = 20, TAILLE_EVOLUTION = 8, EVOLUTIONS = 10;
    static final int TAILLE_EQUIPIER = 16, TYPES = 19, CT = 100, CS = 8;
    static final int HERBE = 12, EAU = 4, ROCHE = 4, PECHE = 10, MIEL = 6, TAILLE_ZONES = 24;
    static final int DERNIER_TALENT = 277, DERNIERE_COMPATIBILITE = 1206;
    /** Méga-Évolutions et Primo-Résurgences : rangées avec les évolutions, mais valables le temps d'un combat. */
    static final int PREMIERE_EVOLUTION_DE_COMBAT = 0xFFFD;
    private static final byte FEE = 18;
    private static final int MYSTERE = 9;

    private static final Set<Integer> TALENTS_LIES = Set.of(AbilityIDs.multitype, 176, 197, 208, 209, 210, 211, 225,
            241, 248, 258, 266, 267);

    private static final EvolutionType[] METHODES = new EvolutionType[34];

    static {
        EvolutionType[] debut = { null, EvolutionType.HAPPINESS, EvolutionType.HAPPINESS_DAY, EvolutionType.HAPPINESS_NIGHT,
            EvolutionType.LEVEL, EvolutionType.TRADE, EvolutionType.TRADE_ITEM, EvolutionType.STONE,
            EvolutionType.LEVEL_ATTACK_HIGHER, EvolutionType.LEVEL_ATK_DEF_SAME, EvolutionType.LEVEL_DEFENSE_HIGHER,
            EvolutionType.LEVEL_LOW_PV, EvolutionType.LEVEL_HIGH_PV, EvolutionType.LEVEL_CREATE_EXTRA,
            EvolutionType.LEVEL_IS_EXTRA, EvolutionType.HIGH_BEAUTY, EvolutionType.LEVEL_FEMALE_ONLY,
            EvolutionType.LEVEL_MALE_ONLY, EvolutionType.LEVEL_NIGHT, EvolutionType.LEVEL_DAY, EvolutionType.LEVEL_DUSK,
            EvolutionType.ITEM_DAY, EvolutionType.ITEM_NIGHT, EvolutionType.WITH_MOVE, EvolutionType.FAIRY_AFFECTION,
            EvolutionType.MAGNETIC_FIELD, EvolutionType.STONE_MALE_ONLY, EvolutionType.STONE_FEMALE_ONLY,
            EvolutionType.LEVEL_RAIN, EvolutionType.WITH_OTHER, EvolutionType.LEVEL_WITH_DARK,
            EvolutionType.TRADE_SPECIAL, null, EvolutionType.ITEM };
        System.arraycopy(debut, 0, METHODES, 0, debut.length);
    }

    final Map<Integer, Forme> formes = new HashMap<>();
    private final Map<Integer, Integer> versFvx = new HashMap<>();
    private final Map<Integer, Integer> versJeu = new HashMap<>();
    private final Set<Integer> permis = new HashSet<>();
    private final Map<Integer, Integer> niveaux = new HashMap<>();
    private final Map<Integer, String> boutiques = new HashMap<>();
    private final int dernierObjet;
    final int premiereCT;
    /** Une forme porte ce nombre plus son numéro dans le jeu, quand le Pokédex national ne suit pas l'ordre du jeu. */
    static final int FORMES = 1025;
    /** Numéro dans le jeu, numéro national. */
    final Map<Integer, Integer> nationaux = new HashMap<>();
    final List<Integer> attaquesSansEffet = new ArrayList<>();
    /** Dresseur, étiquette de FVX. */
    final Map<Integer, String> etiquettes = new HashMap<>();
    /** Rang du Pokémon fixe, adresses de ses dessins sur la carte. */
    final Map<Integer, List<Integer>> dessins = new HashMap<>();
    /** Un moteur greffé sur Rouge Feu numérote à sa façon les attaques et les talents : numéro du jeu, numéro de FVX. */
    private final Map<Integer, Integer> attaquesFvx = new HashMap<>(), attaquesJeu = new TreeMap<>();
    private final Map<Integer, Integer> talentsFvx = new HashMap<>(), talentsJeu = new HashMap<>();
    /** Un texte qui nomme l'attaque d'une CT ou d'un tuteur. */
    record Texte(boolean ct, int rang, int pointeur) { }
    final List<Texte> textes = new ArrayList<>();
    /** Les Pokémon d'un raid : leur liste, leur nombre, la difficulté et le lieu. */
    record Raid(int liste, int nombre, int etoiles, String lieu) { }
    final List<Raid> raids = new ArrayList<>();

    /** Le hack de ces repères, ou null pour un jeu qui garde le moteur d'origine. */
    static HackGen3 pour(Gen3RomEntry jeu) {
        return jeu.getIntValue("Modern") == 1 ? new HackGen3(jeu) : null;
    }

    private HackGen3(Gen3RomEntry repere) {
        String nom = repere.getName();
        premiereCT = repere.getIntValue("FirstTm");
        String fichier = "/com/uprfvx/romio/romentries/" + nom.toLowerCase(Locale.ROOT).replace(' ', '_') + ".txt";
        try (InputStream flux = HackGen3.class.getResourceAsStream(fichier);
             BufferedReader lignes = new BufferedReader(new InputStreamReader(flux, StandardCharsets.UTF_8))) {
            for (String ligne; (ligne = lignes.readLine()) != null; ) {
                String[] m = ligne.split(" ");
                switch (m[0]) {
                    case "O" -> {
                        int jeu = Integer.parseInt(m[1]), fvx = Integer.parseInt(m[2]);
                        versFvx.put(jeu, fvx);
                        versJeu.put(fvx, jeu);
                        if (m[3].equals("1")) permis.add(fvx);
                    }
                    case "F" -> formes.put(Integer.parseInt(m[1]), new Forme(Integer.parseInt(m[2]),
                            Integer.parseInt(m[3]), m[4].equals("1"), m[5], Integer.parseInt(m[6])));
                    case "B" -> boutiques.put(Integer.parseInt(m[1]), ligne.split(" ", 3)[2]);
                    case "D" -> niveaux.put(Integer.parseInt(m[1]), Integer.parseInt(m[2]));
                    case "E" -> {
                        for (int i = 0; i <= Integer.parseInt(m[3]); i++) nationaux.put(Integer.parseInt(m[1]) + i, Integer.parseInt(m[2]) + i);
                    }
                    case "X" -> Arrays.stream(m).skip(1).map(Integer::parseInt).forEach(attaquesSansEffet::add);
                    case "T" -> etiquettes.put(Integer.parseInt(m[1]), m[2]);
                    case "G" -> dessins.computeIfAbsent(Integer.parseInt(m[1]), k -> new ArrayList<>()).add(Integer.decode(m[2]));
                    case "M" -> relier(m, attaquesFvx, attaquesJeu);
                    case "H" -> relier(m, talentsFvx, talentsJeu);
                    case "P" -> textes.add(new Texte(m[1].equals("c"), Integer.parseInt(m[2]), Integer.parseInt(m[3])));
                    case "R" -> raids.add(new Raid(Integer.parseInt(m[1]), Integer.parseInt(m[2]), Integer.parseInt(m[3]),
                            ligne.split(" ", 5)[4]));
                    default -> { }
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        dernierObjet = versJeu.keySet().stream().mapToInt(Integer::intValue).max().orElseThrow();
    }

    private static void relier(String[] m, Map<Integer, Integer> versFvx, Map<Integer, Integer> versJeu) {
        for (int i = 0; i <= Integer.parseInt(m[3]); i++) {
            versFvx.put(Integer.parseInt(m[1]) + i, Integer.parseInt(m[2]) + i);
            versJeu.put(Integer.parseInt(m[2]) + i, Integer.parseInt(m[1]) + i);
        }
    }

    // ---- Attaques et talents d'un moteur qui a ses propres numéros

    private static int traduire(Map<Integer, Integer> table, int numero) {
        if (numero == 0) return 0;
        Integer trouve = table.get(numero);
        if (trouve == null) throw new IllegalArgumentException("Absent du hack : " + numero);
        return trouve;
    }

    int attaqueFvx(int jeu) {
        return traduire(attaquesFvx, jeu);
    }

    int attaqueJeu(int fvx) {
        return traduire(attaquesJeu, fvx);
    }

    Set<Integer> attaquesPresentes() {
        return attaquesJeu.keySet();
    }

    int talentFvx(int jeu) {
        return traduire(talentsFvx, jeu);
    }

    int talentJeu(int fvx) {
        return traduire(talentsJeu, fvx);
    }

    private static int[] parPlace(Map<Integer, Integer> table) {
        int[] tous = new int[table.keySet().stream().mapToInt(Integer::intValue).max().orElse(-1) + 1];
        table.forEach((jeu, fvx) -> tous[jeu] = fvx);
        return tous;
    }

    int[] attaquesDuJeu() {
        return parPlace(attaquesFvx);
    }

    int[] talentsDuJeu() {
        return parPlace(talentsFvx);
    }

    int talentJeuOuZero(int fvx) {
        return talentsJeu.getOrDefault(fvx, 0);
    }

    // ---- Objets

    int objetFvx(int jeu) {
        return jeu == 0 ? 0 : versFvx.getOrDefault(jeu, 0);
    }

    int objetJeu(int fvx) {
        if (fvx == 0) return 0;
        Integer trouve = versJeu.get(fvx);
        if (trouve == null) throw new IllegalArgumentException("Objet absent du hack : " + fvx);
        return trouve;
    }

    int dernierObjet() {
        return dernierObjet;
    }

    boolean objetPermis(int fvx) {
        return permis.contains(fvx);
    }

    String boutique(int rang) {
        return boutiques.getOrDefault(rang, "Boutique " + (rang + 1));
    }

    /** Les objets de FVX que ce hack possède aussi. */
    List<Integer> presents(List<Integer> fvx) {
        return fvx.stream().filter(versJeu::containsKey).toList();
    }

    // ---- Types

    static Type type(int octet) {
        return octet == FEE ? Type.FAIRY : octet == MYSTERE ? Type.NORMAL : Gen3Constants.typeTable[octet];
    }

    static byte octet(Type type) {
        return type == Type.FAIRY ? FEE : Gen3Constants.typeToByte(type);
    }

    static boolean typeExiste(int octet) {
        return octet != MYSTERE;
    }

    // ---- Espèces et talents

    static int generation(int national) {
        int[] derniers = { 151, 251, 386, 493, 649, 721, 809, 905 };
        int g = 1;
        for (int d : derniers) {
            if (national > d) g++;
        }
        return g;
    }

    static boolean cosmetique(Species base, Species forme) {
        BaseStats a = base.getBaseStats(), b = forme.getBaseStats();
        return a.getHp() == b.getHp() && a.getAttack() == b.getAttack() && a.getDefense() == b.getDefense()
                && a.getSpatk() == b.getSpatk() && a.getSpdef() == b.getSpdef() && a.getSpeed() == b.getSpeed()
                && base.getPrimaryType(false) == forme.getPrimaryType(false)
                && base.getSecondaryType(false) == forme.getSecondaryType(false)
                && base.getAbility1() == forme.getAbility1() && base.getAbility2() == forme.getAbility2()
                && base.getAbility3() == forme.getAbility3();
    }

    /** Les talents qu'aucun Pokémon du hack ne porte et ceux qui ne marchent que sur une espèce. */
    static List<Integer> talentsExclus(Set<Integer> portes, int dernier) {
        List<Integer> exclus = new ArrayList<>(TALENTS_LIES);
        for (int t = 1; t <= dernier; t++) {
            if (!portes.contains(t)) exclus.add(t);
        }
        return exclus;
    }

    // ---- Évolutions

    /** Null : ce n'est pas une évolution durable, ou elle demande un objet qui n'existe pas dans ce hack. */
    static EvolutionType methode(int numero, int detail) {
        EvolutionType type = numero < METHODES.length ? METHODES[numero] : null;
        return type != null && type.usesItem() && detail == 0 ? null : type;
    }

    static int methode(EvolutionType type) {
        int i = type == null ? -1 : Arrays.asList(METHODES).indexOf(type);
        if (i < 0) throw new IllegalStateException("Évolution impossible dans ce hack : " + type);
        return i;
    }

    // ---- Dresseurs

    /** Au-delà, l'écart ne veut plus rien dire : un reste du jeu d'origine, que le jeu ramène au niveau 100. */
    private static final int ECART_MAXIMAL = 10;

    /** Le jeu ajoute un écart au plus haut niveau du joueur ; FVX, lui, veut un niveau. */
    int niveau(int dresseur, int ecart) {
        if (ecart > ECART_MAXIMAL) return ecart;
        return Math.clamp(niveaux.getOrDefault(dresseur, 30) + ecart, 1, 100);
    }

    byte ecart(int dresseur, int niveau, int ecartLu, int niveauLu) {
        if (ecartLu > ECART_MAXIMAL || niveau == niveauLu) return (byte) ecartLu;
        return (byte) Math.clamp(ecartLu + niveau - niveauLu, -99, 99);
    }
}
