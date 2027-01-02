package com.uprfvx.romio.romhandlers;

import com.uprfvx.romio.constants.Gen5Constants;
import com.uprfvx.romio.constants.SpeciesIDs;
import com.uprfvx.romio.gamedata.Evolution;
import com.uprfvx.romio.gamedata.EvolutionType;
import com.uprfvx.romio.gamedata.Item;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.gamedata.Trainer;
import com.uprfvx.romio.gamedata.Type;
import com.uprfvx.romio.gamedata.basestats.BaseStats;
import com.uprfvx.romio.newnds.NARCArchive;
import com.uprfvx.romio.romhandlers.romentries.DSStaticPokemon;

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
import java.util.Map;
import java.util.Set;

/**
 * Ce qu'un hack de la cinquième génération change par rapport au jeu dont il descend. Boundless Black 2 (IMWE),
 * tiré de Noire 2, est le seul connu ; ses espèces et ses formes sont dans romentries/IMWE.txt.
 */
final class HackGen5 {

    static final byte FEE = 17;
    /** Plaque Pixie : le seul objet du hack qui renforce le type Fée. */
    static final List<Integer> OBJETS_FEE = List.of(798);

    /** Objet de la CT96 ; les suivantes, jusqu'à la CT119, viennent juste après. */
    static final int CT96 = 1024;
    private static final int CT_EN_PLUS = 24;

    private static final int ESPECES = 1025, ATTAQUES = 919, DERNIER_TALENT = 314;
    private static final int PREMIERE_ESPECE = 710, PREMIERE_FORME = 1222;
    private static final int DRESSEURS_D_ORIGINE = 813;
    /** Bonheur demandé par les évolutions propres au hack ; celles du jeu d'origine en demandent 220. */
    private static final int BONHEUR = 160;

    // Talents qui ne marchent que sur leur Pokémon : Déclic Tactique, Banc, Fantômasque, Synergie…
    private static final Set<Integer> TALENTS_LIES = Set.of(176, 197, 208, 209, 210, 211, 225, 241, 248, 258,
            266, 267, 278, 279, 303, 304, 305, 306);

    private static final Map<Integer, EvolutionType> EVOLUTIONS = Map.ofEntries(
            Map.entry(32, EvolutionType.LEVEL_DAY), Map.entry(33, EvolutionType.LEVEL_NIGHT),
            Map.entry(34, EvolutionType.LEVEL_WITH_DARK), Map.entry(35, EvolutionType.LEVEL_RAIN),
            Map.entry(36, EvolutionType.HAPPINESS_DAY), Map.entry(37, EvolutionType.HAPPINESS_NIGHT),
            Map.entry(38, EvolutionType.STEPS), Map.entry(39, EvolutionType.HAPPINESS),
            Map.entry(41, EvolutionType.STONE_NIGHT), Map.entry(42, EvolutionType.FAIRY_AFFECTION),
            Map.entry(43, EvolutionType.LEVEL_DUSK), Map.entry(44, EvolutionType.STONE_ULTRA),
            Map.entry(45, EvolutionType.LEVEL_NATURE));

    private final Map<Integer, Integer> national = new HashMap<>();
    private final Map<Integer, Integer> rom = new HashMap<>();
    private final Map<Integer, String> suffixes = new HashMap<>();
    private final Set<Integer> irregulieres = new HashSet<>();
    private final Map<Integer, Integer> pierres = new HashMap<>();

    /**
     * Ce qui change de place d'une version à l'autre. « scripts » : décalage des Pokémon fixes, script par script,
     * par rapport à hacks_gen5.ini. « ct » : la table des CT en plus, et la taille d'une ligne.
     */
    private record Version(Map<Integer, Integer> scripts, int types, int ct, int ligneCT) { }

    private static final List<Version> VERSIONS = List.of(
            // 1.0.9 française
            new Version(Map.of(), 0xADD26, 0xB0B52, 6),
            // 1.1.1 anglaise
            new Version(Map.ofEntries(
                    Map.entry(192, 4), Map.entry(304, 8), Map.entry(310, 4), Map.entry(316, 4), Map.entry(396, 4),
                    Map.entry(464, 4), Map.entry(478, 0x48), Map.entry(510, 4), Map.entry(770, 4), Map.entry(916, 4),
                    Map.entry(950, 8), Map.entry(1008, 4), Map.entry(1323, 4), Map.entry(1327, 4)),
                    0xAEE0E, 0xB222E, 8));

    private Version version;

    /** Le hack qui porte ce code, ou null pour un jeu officiel. */
    static HackGen5 pour(String code) {
        return "IMWE".equals(code) ? new HackGen5(code) : null;
    }

    private HackGen5(String code) {
        try (InputStream flux = HackGen5.class.getResourceAsStream("/com/uprfvx/romio/romentries/" + code + ".txt");
             BufferedReader lignes = new BufferedReader(new InputStreamReader(flux, StandardCharsets.UTF_8))) {
            for (String ligne; (ligne = lignes.readLine()) != null; ) {
                String[] mots = ligne.split(" ");
                if (mots[0].equals("E")) {
                    national.put(Integer.parseInt(mots[1]), Integer.parseInt(mots[2]));
                    rom.put(Integer.parseInt(mots[2]), Integer.parseInt(mots[1]));
                } else if (mots[0].equals("F")) {
                    int fichier = Integer.parseInt(mots[1]);
                    if (mots[2].equals("1")) irregulieres.add(fichier);
                    suffixes.put(fichier, "-" + mots[3]);
                    if (mots.length > 4) pierres.put(fichier, Integer.parseInt(mots[4]));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Retrouve la version du jeu, qui ne change ni de code ni de numéro. */
    void reconnaitre(List<DSStaticPokemon> fixes, NARCArchive scripts) {
        int derniereDansLaRom = national.keySet().stream().mapToInt(Integer::intValue).max().orElseThrow();
        for (Version essayee : VERSIONS) {
            fixes.forEach(fixe -> fixe.decaler(essayee.scripts()));
            if (fixes.stream().allMatch(fixe -> fixe.estBienPlace(scripts, derniereDansLaRom))) {
                version = essayee;
                return;
            }
        }
        throw new IllegalStateException("Version inconnue du hack : ses Pokémon fixes ne sont pas à leur place");
    }

    int tableDesTypes() {
        return version.types();
    }

    /** La ligne d'une CT en plus : son objet, puis son attaque. */
    int ligneCT(int ct) {
        return version.ct() + ct * version.ligneCT();
    }

    String codeOfficiel() {
        return "IREO";
    }

    int nombreEspeces() {
        return ESPECES;
    }

    int nombreAttaques() {
        return ATTAQUES;
    }

    int nombreFormes() {
        return suffixes.size();
    }

    int depuisRom(int numero) {
        return numero <= Gen5Constants.pokemonCount ? numero : national.getOrDefault(numero, 0);
    }

    int versRom(int numero) {
        if (numero <= Gen5Constants.pokemonCount) return numero;
        Integer trouve = rom.get(numero);
        if (trouve == null) throw new IllegalArgumentException("Espèce absente du hack : " + numero);
        return trouve;
    }

    static int generation(int national) {
        return national <= 721 ? 6 : national <= 809 ? 7 : national <= 905 ? 8 : 9;
    }

    // ---- Formes

    String suffixe(int fichier) {
        return suffixes.getOrDefault(fichier, "");
    }

    /** Une forme qui n'existe qu'en combat, avec un objet, ou qu'on n'attrape pas : jamais tirée au sort. */
    boolean irreguliere(int fichier) {
        return irregulieres.contains(fichier);
    }

    /** L'objet qui déclenche cette Méga-Évolution, forme Gigamax ou Primo, ou 0. */
    int pierre(int fichier) {
        return pierres.getOrDefault(fichier, 0);
    }

    boolean estPierre(Item objet) {
        return objet != null && pierres.containsValue(objet.getId());
    }

    boolean cosmetique(Species base, Species forme, int fichier) {
        return !irreguliere(fichier) && memesStats(base.getBaseStats(), forme.getBaseStats())
                && base.getPrimaryType(false) == forme.getPrimaryType(false)
                && base.getSecondaryType(false) == forme.getSecondaryType(false)
                && base.getAbility1() == forme.getAbility1() && base.getAbility2() == forme.getAbility2()
                && base.getAbility3() == forme.getAbility3();
    }

    private static boolean memesStats(BaseStats a, BaseStats b) {
        return a.getHp() == b.getHp() && a.getAttack() == b.getAttack() && a.getDefense() == b.getDefense()
                && a.getSpatk() == b.getSpatk() && a.getSpdef() == b.getSpdef() && a.getSpeed() == b.getSpeed();
    }

    /**
     * Premier des vingt fichiers de dessins. Les nouveautés suivent les palettes d'Arceus : d'abord les espèces,
     * puis les formes. Celles d'Arceus n'ont pas de dessin ; Bargantua et Darumacho gardent leur ancienne forme.
     */
    int dessins(int fichier, Species pk, int premierDessinDeForme) {
        final int nouveaux = 15065;
        Species base = pk.isBaseForme() ? pk : pk.getBaseForme();
        int forme = pk.isBaseForme() ? 0 : pk.getFormeNumber();
        if (forme == 0 || base.getNumber() == SpeciesIDs.arceus) {
            int n = versRom(base.getNumber());
            return n < PREMIERE_ESPECE ? 20 * n : nouveaux + 20 * (n - PREMIERE_ESPECE);
        }
        boolean ancienne = fichier < PREMIERE_FORME
                || forme == 1 && (base.getNumber() == SpeciesIDs.basculin || base.getNumber() == SpeciesIDs.darmanitan);
        if (ancienne) return 20 * (premierDessinDeForme + forme - 1);
        int absents = fichier < 1359 ? 0 : fichier < 1382 ? 16 : fichier < 1385 ? 17 : 18;
        return nouveaux + 20 * (especesAvecTrous() + fichier - PREMIERE_FORME - absents);
    }

    private int especesAvecTrous() {
        return national.keySet().stream().mapToInt(Integer::intValue).max().orElseThrow() + 1 - PREMIERE_ESPECE;
    }

    // ---- Talents et objets

    int dernierTalent() {
        return DERNIER_TALENT;
    }

    /** Les talents qu'aucun Pokémon du hack ne porte (certains n'y existent pas) et ceux liés à une forme. */
    Set<Integer> talentsExclus(Set<Integer> portes) {
        Set<Integer> exclus = new HashSet<>(TALENTS_LIES);
        for (int t = 1; t <= DERNIER_TALENT; t++) {
            if (!portes.contains(t)) exclus.add(t);
        }
        return exclus;
    }

    boolean objetPermis(int id, List<String> noms) {
        if (id < noms.size() && noms.get(id).startsWith("???")) return false;
        return id <= 638 || id >= 731 && id <= 773 || id == 798 || id == 803 || id >= 811 && id <= 816
                || id >= 819 && id <= 823 || id >= CT96 && id < CT96 + CT_EN_PLUS;
    }

    List<Integer> objetsEvolution() {
        List<Integer> objets = new ArrayList<>();
        for (int id = 731; id <= 748; id++) {
            if (id != 742) objets.add(id); // 742 : Énergie Booster
        }
        return objets;
    }

    int ctEnPlus() {
        return CT_EN_PLUS;
    }

    /** Son rang change à chaque version, pas sa signature. */
    static int fichierDesCT(NARCArchive archive) {
        byte[] signature = "TML1".getBytes(StandardCharsets.US_ASCII);
        for (int i = 0; i < archive.files.size(); i++) {
            byte[] fichier = archive.files.get(i);
            if (fichier.length > 4 && Arrays.equals(fichier, 0, 4, signature, 0, 4)) return i;
        }
        throw new IllegalStateException("Compatibilité des CT introuvable");
    }

    // Le fichier « TML1 » : nombre de Pokémon, octets par CT, puis pour chaque CT un bit par Pokémon.
    private static int octetCT(byte[] compat, int ct, int pokemon) {
        if (pokemon >= mot(compat, 4)) throw new IllegalStateException("Compatibilité des CT : Pokémon " + pokemon);
        return 8 + mot(compat, 6) * ct + pokemon / 8;
    }

    /** Glisse les CT en plus entre la CT95 et les CS, là où FVX les attend. */
    boolean[] ajouterCT(boolean[] flags, byte[] compat, int pokemon) {
        boolean[] tout = Arrays.copyOf(flags, flags.length + CT_EN_PLUS);
        System.arraycopy(flags, Gen5Constants.tmCount + 1, tout, Gen5Constants.tmCount + 1 + CT_EN_PLUS,
                Gen5Constants.hmCount);
        for (int ct = 0; ct < CT_EN_PLUS; ct++) {
            tout[Gen5Constants.tmCount + 1 + ct] = (compat[octetCT(compat, ct, pokemon)] >> pokemon % 8 & 1) != 0;
        }
        return tout;
    }

    /** L'inverse : range les CT en plus dans leur fichier et rend les autres. */
    boolean[] retirerCT(boolean[] tout, byte[] compat, int pokemon) {
        boolean[] flags = Arrays.copyOf(tout, tout.length - CT_EN_PLUS);
        System.arraycopy(tout, Gen5Constants.tmCount + 1 + CT_EN_PLUS, flags, Gen5Constants.tmCount + 1,
                Gen5Constants.hmCount);
        for (int ct = 0; ct < CT_EN_PLUS; ct++) {
            int o = octetCT(compat, ct, pokemon), bit = 1 << pokemon % 8;
            compat[o] = (byte) (tout[Gen5Constants.tmCount + 1 + ct] ? compat[o] | bit : compat[o] & ~bit);
        }
        return flags;
    }

    /** La phrase qui présente un starter, en français ou en anglais. */
    static String changerType(String phrase, Type type) {
        return phrase.replaceFirst("de type [\\p{L}]+", "de type " + nomType(type))
                .replaceFirst("[\\p{L}]+-type", type.camelCase() + "-type");
    }

    private static String nomType(Type type) {
        return switch (type) {
            case NORMAL -> "Normal";
            case FIGHTING -> "Combat";
            case FLYING -> "Vol";
            case GRASS -> "Plante";
            case WATER -> "Eau";
            case FIRE -> "Feu";
            case ROCK -> "Roche";
            case GROUND -> "Sol";
            case PSYCHIC -> "Psy";
            case BUG -> "Insecte";
            case DRAGON -> "Dragon";
            case ELECTRIC -> "Électrik";
            case GHOST -> "Spectre";
            case POISON -> "Poison";
            case ICE -> "Glace";
            case STEEL -> "Acier";
            case DARK -> "Ténèbres";
            case FAIRY -> "Fée";
            default -> throw new IllegalArgumentException("Type inconnu du hack : " + type);
        };
    }

    // ---- Dresseurs

    /** Les champions, chefs et rivaux ajoutés par le hack : eux seuls ont une équipe complète. */
    void marquerBoss(List<Trainer> dresseurs, int nombre) {
        for (Trainer d : dresseurs) {
            // Le hack a des dresseurs sans équipe : rien à renforcer ni à passer en combat double.
            if (d.getPokemon().isEmpty()) d.setTag("NOTSTRONG");
            if (d.getIndex() >= DRESSEURS_D_ORIGINE && d.getIndex() < nombre && d.getTag() == null
                    && d.getPokemon().size() == 6) {
                d.setTag("UBER_HACK"); // « UBER » tout court réserve un type à chacun : ils sont trop nombreux
            }
        }
    }

    // ---- Évolutions

    Evolution lireEvolution(byte[] b, int o, Species de, Species[] especes) {
        int methode = mot(b, o), detail = mot(b, o + 2), cible = mot(b, o + 4);
        if (methode == 0 || cible == 0) return null;
        EvolutionType type = methode <= Gen5Constants.evolutionMethodCount
                ? Gen5Constants.evolutionTypeFromIndex(methode) : EVOLUTIONS.get(methode);
        if (type == null) throw new IllegalStateException("Évolution inconnue : méthode " + methode);
        if (type == EvolutionType.HIGH_BEAUTY) return null; // comme FVX : Barpau garde son autre évolution
        Species vers = especes[depuisRom(cible & 0x7FF)];
        if (vers == null) return null;
        int forme = formeVisee(cible >> 11, de);
        if (vers.isValidFormeNumber(forme)) vers = vers.getForme(forme);
        switch (type) {
            case WITH_OTHER -> detail = depuisRom(detail);
            case LEVEL_WITH_DARK -> detail &= 0xFF;
            case LEVEL_NATURE -> {
                if (detail > 0xFF) type = EvolutionType.LEVEL_OTHER_NATURE;
                detail &= 0xFF;
            }
            default -> { }
        }
        return new Evolution(de, vers, type, detail);
    }

    void ecrireEvolution(byte[] b, int o, Evolution evo) {
        EvolutionType type = evo.getType();
        int detail = evo.getExtraInfo();
        int methode = Gen5Constants.evolutionTypeToIndex(type);
        if (methode == -1 || detail == BONHEUR && bonheur(type)) {
            EvolutionType cherche = type == EvolutionType.LEVEL_OTHER_NATURE ? EvolutionType.LEVEL_NATURE : type;
            methode = EVOLUTIONS.entrySet().stream().filter(e -> e.getValue() == cherche)
                    .map(Map.Entry::getKey).findFirst()
                    .orElseThrow(() -> new IllegalStateException("Évolution impossible dans ce hack : " + cherche));
        }
        switch (type) {
            case WITH_OTHER -> detail = versRom(detail);
            case LEVEL_WITH_DARK -> detail |= 0x1000;
            case LEVEL_OTHER_NATURE -> detail |= 0x100;
            default -> { }
        }
        Species vers = evo.getTo();
        int forme = vers.isBaseForme() ? 0 : vers.getFormeNumber();
        // Revenir à la forme de base se dit, sauf si l'arrivée n'a pas la forme du départ.
        boolean gardee = forme == 0 && (evo.getFrom().isBaseForme()
                || !vers.isValidFormeNumber(evo.getFrom().getFormeNumber()));
        poser(b, o, methode);
        poser(b, o + 2, detail);
        poser(b, o + 4, versRom(vers.getBaseNumber()) | (gardee ? 0 : forme + 1) << 11);
    }

    /** Au-dessus du numéro de l'espèce, 0 garde la forme du Pokémon qui évolue ; sinon c'est la forme plus un. */
    private static int formeVisee(int champ, Species de) {
        return champ > 0 ? champ - 1 : de.isBaseForme() ? 0 : de.getFormeNumber();
    }

    private static boolean bonheur(EvolutionType type) {
        return type == EvolutionType.HAPPINESS || type == EvolutionType.HAPPINESS_DAY
                || type == EvolutionType.HAPPINESS_NIGHT;
    }

    // ---- Lieux

    /** Le hack met dans les Trouées Cachées des espèces que FVX n'y attend pas. */
    void completerGrottes(List<byte[]> grottes, List<Species> permises, Species[] especes) {
        for (byte[] g : grottes) {
            for (int rarete = 0; rarete < 3; rarete++) {
                for (int i = 0; i < 4; i++) {
                    Species pk = especes[depuisRom(mot(g, 78 + rarete * 26 + i * 2))]; // 78 : Noire 2
                    if (pk != null && !permises.contains(pk)) permises.add(pk);
                }
            }
        }
    }

    /** Les boutiques du hack : des objets, 0xFFFF, puis leurs prix. */
    static List<Integer> lireBoutique(byte[] b) {
        List<Integer> objets = new ArrayList<>();
        for (int o = 0; o + 1 < b.length && mot(b, o) != 0xFFFF; o += 2) objets.add(mot(b, o));
        return objets;
    }

    /** Remplace les objets sans toucher aux prix ; la boutique garde sa taille. */
    static byte[] ecrireBoutique(byte[] b, List<Integer> objets) {
        byte[] neuve = b.clone();
        int places = lireBoutique(b).size();
        for (int i = 0; i < places && i < objets.size(); i++) poser(neuve, i * 2, objets.get(i));
        return neuve;
    }

    /**
     * Ajoute le Pokédex national à celui que donne Bianca. La place manque dans le script : on y met un saut vers
     * la fin du fichier, où l'on refait les deux commandes remplacées avant de revenir.
     */
    byte[] pokedexNational(byte[] script) {
        byte[] place = {0x23, 0x00, 0x62, 0x09, (byte) 0xA9, 0x00, 0x17, 0x05}; // drapeau 2402, puis la fanfare
        int ici = -1;
        for (int i = 0; i + place.length <= script.length; i++) {
            if (Arrays.equals(script, i, i + place.length, place, 0, place.length)) {
                if (ici != -1) throw new IllegalStateException("Script du Pokédex : deux emplacements possibles");
                ici = i;
            }
        }
        if (ici == -1) throw new IllegalStateException("Script du Pokédex : emplacement introuvable");
        int suite = (script.length + 3) & ~3;
        byte[] neuf = Arrays.copyOf(script, suite + 16);
        poser(neuf, ici, 0x1E); // sauter
        poserLong(neuf, ici + 2, suite - (ici + 6));
        System.arraycopy(place, 0, neuf, suite, 4);
        poser(neuf, suite + 4, 0x1C6); // Pokédex national
        System.arraycopy(place, 4, neuf, suite + 6, 4);
        poser(neuf, suite + 10, 0x1E);
        poserLong(neuf, suite + 12, ici + place.length - (suite + 16));
        return neuf;
    }

    private static int mot(byte[] b, int o) {
        return (b[o] & 0xFF) | (b[o + 1] & 0xFF) << 8;
    }

    private static void poser(byte[] b, int o, int v) {
        b[o] = (byte) v;
        b[o + 1] = (byte) (v >> 8);
    }

    private static void poserLong(byte[] b, int o, int v) {
        poser(b, o, v);
        poser(b, o + 2, v >> 16);
    }
}
