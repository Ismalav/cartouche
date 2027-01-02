package com.uprfvx.romio.romhandlers;

import com.uprfvx.romio.MiscTweak;
import com.uprfvx.romio.constants.Gen3Constants;
import com.uprfvx.romio.constants.Gen4Constants;
import com.uprfvx.romio.constants.Gen7Constants;
import com.uprfvx.romio.constants.ItemIDs;
import com.uprfvx.romio.constants.MoveIDs;
import com.uprfvx.romio.gamedata.*;
import com.uprfvx.romio.exceptions.RomIOException;
import com.uprfvx.romio.graphics.images.GBAImage;
import com.uprfvx.romio.graphics.palettes.Palette;

import compressors.DSDecmp;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.IntStream;

/**
 * Les hacks d'Émeraude faits avec une version récente de pokeemerald-expansion (SoulGold, Wishes of Tomorrow). Presque tout y est rangé
 * par pointeurs, dans une seule fiche par espèce, par attaque et par dresseur : seules ces lectures changent, le reste
 * vient de Gen3RomHandler. Le numéro d'une espèce n'y est pas son numéro national : voir HackGen3.
 */
final class Gen3Recent extends Gen3RomHandler {

    private static final int FIN = 0xFFFF;

    // ---- Espèces

    private static final int E_TAILLE_NOM = 13, E_TERA = 9;
    /** La place de ces champs dépend de ce que chaque hack ajoute au moteur. */
    private int eNom, eAttaques, eEnseignables, eOeuf, eEvolutions, eDessinCarte, eFace, eDos, eCouleurs, eCouleursShiny;

    private final Map<Integer, String> nomsEspeces = new HashMap<>();

    @Override
    void addPointerBlocksToRomEntry() {
        // Les tables sont déjà dans les repères : restent les places dans chaque fiche.
        eNom = romEntry.getIntValue("SpeciesNameOffset");
        eFace = romEntry.getIntValue("SpeciesPicOffset");
        eDos = eFace + 4;
        eCouleurs = eFace + 8;
        eCouleursShiny = eFace + 12;
        eAttaques = romEntry.getIntValue("SpeciesMovesOffset");
        eEnseignables = eAttaques + 4;
        eOeuf = eAttaques + 8;
        eEvolutions = eAttaques + 12;
        eDessinCarte = romEntry.getIntValue("SpeciesOverworldOffset");
        dTailleNom = romEntry.getIntValue("TrainerNameLength");
        // Le nom finit sur un nombre pair d'octets, comme tout ce qui le suit.
        dCombat = D_NOM + dTailleNom;
        dNombre = dCombat + 1;
        qTaille = romEntry.getIntValue("TrainerMonSize");
        qTalent = romEntry.getIntValue("TrainerMonAbilityOffset");
        qNiveau = qTalent + 2;
        qTera = qNiveau + 4;
    }

    private boolean johto() {
        return romEntry.getIntValue("Johto") == 1;
    }

    private int nombreInterne() {
        return romEntry.getIntValue("PokemonCount");
    }

    /** Où est la fiche de l'espèce de ce numéro FVX. */
    private int fiche(Species pk) {
        return romEntry.getIntValue("SpeciesData") + pokedexToInternal[pk.getNumber()] * romEntry.getIntValue("SpeciesSize");
    }

    @Override
    public void loadSpeciesStats() {
        int dernier = hack.formes.keySet().stream().mapToInt(Integer::intValue).max().orElse(0);
        int dernierNational = hack.nationaux.values().stream().mapToInt(Integer::intValue).max().orElseThrow();
        pokes = new Species[Math.max(dernier, dernierNational) + 1];
        internalToPokedex = new int[nombreInterne() + 1];
        pokedexToInternal = new int[pokes.length];
        pokesInternal = new Species[nombreInterne() + 1];
        speciesList = new ArrayList<>(Collections.nCopies(dernierNational + 1, null));
        hack.nationaux.forEach((jeu, national) -> lireEspece(jeu, national, null));
        hack.formes.forEach((numero, forme) -> lireEspece(numero - HackGen3.FORMES, numero, forme));
        numRealPokemon = pokedexCount = dernierNational;
    }

    private void lireEspece(int jeu, int numero, HackGen3.Forme forme) {
        Species pk = new Species(numero);
        pokes[numero] = pokesInternal[jeu] = pk;
        internalToPokedex[jeu] = numero;
        pokedexToInternal[numero] = jeu;
        int o = fiche(pk);
        pk.setName(readFixedLengthString(o + eNom, E_TAILLE_NOM).trim());
        nomsEspeces.put(numero, pk.getName());
        lireStats(pk, o);
        pk.setGeneration(HackGen3.generation(forme == null ? numero : forme.base()));
        talentsPortes.addAll(List.of(pk.getAbility1(), pk.getAbility2(), pk.getAbility3()));
        if (forme == null) {
            speciesList.set(numero, pk);
            return;
        }
        pk.setFormeSuffix("-" + forme.nom());
        pokes[forme.base()].addAltForme(forme.rang(), pk);
        if (!forme.irreguliere() && HackGen3.cosmetique(pokes[forme.base()], pk)) pk.setEssentiallyCosmetic();
        if (forme.pierre() > 0) pk.setMegaEvolution(items.get(objetFvx(forme.pierre())));
    }

    @Override
    List<Species> especes() {
        return Arrays.stream(pokes).filter(Objects::nonNull).toList();
    }

    @Override
    public int[][] especesDuJeu() {
        return Arrays.stream(pokesInternal).map(pk -> pk == null ? new int[2]
                : new int[] { pk.getBaseNumber(), pk.getFormeNumber() }).toArray(int[][]::new);
    }

    @Override
    public void saveSpeciesStats() {
        for (Species pk : especes()) {
            int o = fiche(pk);
            if (!pk.getName().equals(nomsEspeces.get(pk.getNumber()))) {
                writeFixedLengthString(pk.getName(), o + eNom, E_TAILLE_NOM);
            }
            byte avant = rom[o + 6], second = rom[o + 7];
            ecrireStats(pk, o);
            // Le type Téracristal suit le premier type, sauf si le hack en a choisi un autre.
            if ((rom[o + 6] != avant || rom[o + 7] != second) && (rom[o + E_TERA] == avant || rom[o + E_TERA] == second)) {
                writeByte(o + E_TERA, rom[o + 6]);
            }
        }
        writeEvolutions();
    }

    @Override
    public Gen3PokemonImageGetter createPokemonImageGetter(Species pk) {
        return new Gen3PokemonImageGetter(pk) {
            @Override
            public BufferedImage get() {
                int image = readPointer(fiche(pk) + (back ? eDos : eFace));
                byte[] points = Smol.reconnait(rom, image) ? Smol.lire(rom, image) : DSDecmp.Decompress(rom, image);
                int palette = readPointer(fiche(pk) + (shiny ? eCouleursShiny : eCouleurs));
                Palette couleurs = new Palette(Arrays.copyOfRange(rom, palette, palette + 32));
                return new GBAImage.Builder(8, 8, couleurs, Arrays.copyOf(points, TAILLE_IMAGE)).transparent(transparentBackground).build();
            }
        };
    }

    /** Un second dessin suit parfois, pour l'animation. */
    private static final int TAILLE_IMAGE = 64 * 64 / 2;

    // ---- Types : les mêmes qu'avant, un cran plus loin, avec la Fée et Stellaire

    private static final int TYPES = 21, MYSTERE = 10, STELLAIRE = 20, UN = 4096;

    @Override
    Type typeLu(int octet) {
        return octet == 0 || octet == STELLAIRE ? Type.NORMAL : HackGen3.type(octet - 1);
    }

    @Override
    byte octetDe(Type type) {
        return (byte) (HackGen3.octet(type) + 1);
    }

    private int caseDeType(int attaque, int defense) {
        return romEntry.getIntValue("TypeEffectivenessOffset") + (attaque * TYPES + defense) * 4;
    }

    @Override
    public TypeTable getTypeTable() {
        TypeTable table = new TypeTable(Type.getAllTypes(6));
        for (int a = 1; a < STELLAIRE; a++) {
            for (int d = 1; d < STELLAIRE; d++) {
                if (a == MYSTERE || d == MYSTERE) continue;
                table.setEffectiveness(typeLu(a), typeLu(d), switch (readLong(caseDeType(a, d))) {
                    case 0 -> Effectiveness.ZERO;
                    case UN / 2 -> Effectiveness.HALF;
                    case UN -> Effectiveness.NEUTRAL;
                    case UN * 2 -> Effectiveness.DOUBLE;
                    default -> throw new RomIOException("TYPES");
                });
            }
        }
        return table;
    }

    @Override
    public void setTypeTable(TypeTable table) {
        for (Type a : table.getTypes()) {
            for (Type d : table.getTypes()) {
                writeLong(caseDeType(octetDe(a), octetDe(d)), switch (table.getEffectiveness(a, d)) {
                    case ZERO -> 0;
                    case HALF -> UN / 2;
                    case NEUTRAL -> UN;
                    case DOUBLE -> UN * 2;
                    default -> throw new IllegalArgumentException("TYPES");
                });
            }
        }
    }

    // ---- Attaques

    /** Après l'effet : type 5 bits, catégorie 2, puissance 9 ; puis précision 7 et cible 9. */
    private static final int A_DESCRIPTION = 4, A_EFFET = 8, A_FORCE = 10, A_PRECISION = 12, A_PP = 14, A_DIVERS = 20;

    private int attaque(int numero) {
        return romEntry.getIntValue("MoveData") + numero * romEntry.getIntValue("MoveSize");
    }

    @Override
    public void loadMoves() {
        int nombre = romEntry.getIntValue("MoveCount");
        moves = new Move[nombre + 1];
        nomsAttaques = new String[nombre + 1];
        for (int i = 1; i <= nombre; i++) {
            int o = attaque(i), force = readWord(o + A_FORCE), precision = readWord(o + A_PRECISION), divers = readLong(o + A_DIVERS);
            Move a = new Move();
            a.number = a.internalId = i;
            a.name = nomsAttaques[i] = readVariableLengthString(readPointer(o));
            a.effectIndex = readWord(o + A_EFFET);
            a.type = typeLu(force & 31);
            a.category = switch (force >> 5 & 3) {
                case 0 -> MoveCategory.PHYSICAL;
                case 1 -> MoveCategory.SPECIAL;
                default -> MoveCategory.STATUS;
            };
            a.power = force >> 7;
            a.hitratio = precision & 127;
            a.target = precision >> 7;
            a.pp = rom[o + A_PP] & 0xFF;
            a.priority = divers << 28 >> 28;
            a.makesContact = (divers >> 16 & 1) != 0;
            a.isSoundMove = (divers >> romEntry.getIntValue("MoveSoundBit") & 1) != 0;
            a.hitCount = (divers >> 8 & 1) != 0 ? 3 : Math.max(1, divers >> 4 & 15);
            if (i == MoveIDs.swift) perfectAccuracy = (int) a.hitratio;
            moves[i] = a;
        }
    }

    @Override
    public void saveMoves() {
        for (int i = 1; i < moves.length; i++) {
            int o = attaque(i), force = readWord(o + A_FORCE);
            Move a = moves[i];
            int type = typeLu(force & 31) == a.type ? force & 31 : octetDe(a.type);
            writeWord(o + A_FORCE, type | a.category.ordinal() << 5 | Math.clamp(a.power, 0, 511) << 7);
            writeWord(o + A_PRECISION, readWord(o + A_PRECISION) & ~127 | (int) Math.clamp(Math.round(a.hitratio), 0, 100));
            writeByte(o + A_PP, (byte) a.pp);
            if (a.name.equals(nomsAttaques[i])) continue;
            ecrireTexte(o, a.name);
            nomsAttaques[i] = a.name;
        }
    }

    private void ecrireTexte(int pointeur, String texte) {
        byte[] lettres = translateString(texte), octets = Arrays.copyOf(lettres, lettres.length + 1);
        octets[lettres.length] = Gen3Constants.textTerminator;
        new DataRewriter<byte[]>().repointAndWriteToFreeSpace(pointeur, octets);
    }

    @Override
    public List<Integer> getIllegalMoves() {
        return hack.attaquesSansEffet;
    }

    // ---- Listes d'attaques de chaque espèce

    /** Plusieurs formes partagent une liste : la neuve va toujours dans la place libre, et seulement si elle change. */
    private void ecrireListe(int pointeur, byte[] neuve) {
        int avant = readPointer(pointeur, true);
        if (avant != -1 && Arrays.equals(neuve, Arrays.copyOfRange(rom, avant, Math.min(rom.length, avant + neuve.length)))) return;
        new DataRewriter<byte[]>().repointAndWriteToFreeSpace(pointeur, neuve);
    }

    private List<Integer> lireListe(int pointeur) {
        List<Integer> lus = new ArrayList<>();
        int o = readPointer(pointeur, true);
        if (o == -1) return lus;
        for (; readWord(o) != FIN; o += 2) lus.add(readWord(o));
        return lus;
    }

    private byte[] enOctets(List<Integer> liste) {
        byte[] octets = new byte[liste.size() * 2 + 2];
        for (int i = 0; i < liste.size(); i++) writeWord(octets, i * 2, liste.get(i));
        writeWord(octets, liste.size() * 2, FIN);
        return octets;
    }

    @Override
    public Map<Integer, List<MoveLearnt>> getMovesLearnt() {
        Map<Integer, List<MoveLearnt>> toutes = new TreeMap<>();
        for (Species pk : especes()) toutes.put(pk.getNumber(), readMovesLearnt(readPointer(fiche(pk) + eAttaques)));
        return toutes;
    }

    @Override
    public void setMovesLearnt(Map<Integer, List<MoveLearnt>> toutes) {
        for (Species pk : especes()) ecrireListe(fiche(pk) + eAttaques, movesLearntToBytes(toutes.get(pk.getNumber())));
    }

    @Override
    public Map<Integer, List<Integer>> getEggMoves() {
        Map<Integer, List<Integer>> toutes = new TreeMap<>();
        for (Species pk : especes()) {
            List<Integer> liste = lireListe(fiche(pk) + eOeuf);
            if (!liste.isEmpty()) toutes.put(pk.getNumber(), liste);
        }
        return toutes;
    }

    @Override
    public void setEggMoves(Map<Integer, List<Integer>> toutes) {
        toutes.forEach((numero, liste) -> ecrireListe(fiche(pokes[numero]) + eOeuf, enOctets(liste)));
    }

    // ---- CT et tuteurs. Une espèce n'a qu'une liste, où tout est mêlé

    /** Ce qu'une espèce apprend : par CT, par tuteur, et le reste, qu'un seul personnage enseigne. */
    private record Enseignables(boolean[] ct, boolean[] tuteurs, List<Integer> autres) { }

    private Map<Species, Enseignables> enseignables;

    @Override
    public int getTMCount() {
        return romEntry.getIntValue("TmCount");
    }

    @Override
    public int getHMCount() {
        return romEntry.getIntValue("HmCount");
    }

    private List<Integer> lireMachines(int debut, int nombre) {
        List<Integer> lues = new ArrayList<>();
        // Un couple objet, attaque.
        for (int i = debut; i < debut + nombre; i++) lues.add(readWord(romEntry.getIntValue("TmMoves") + i * 4 + 2));
        return lues;
    }

    @Override
    public List<Integer> getTMMoves() {
        return lireMachines(0, getTMCount());
    }

    @Override
    public List<Integer> getHMMoves() {
        return lireMachines(getTMCount(), getHMCount());
    }

    @Override
    void writeTMMoves(List<Integer> attaques) {
        // Qui apprend quoi reste attaché au numéro de la CT, comme dans les autres jeux.
        Map<Species, Enseignables> avant = enseignables();
        for (int i = 0; i < getTMCount(); i++) {
            if (readWord(romEntry.getIntValue("TmMoves") + i * 4 + 2) == attaques.get(i)) continue;
            writeWord(romEntry.getIntValue("TmMoves") + i * 4 + 2, attaques.get(i));
            for (int copie : romEntry.getArrayValue("TmMovesCopies")) writeWord(copie + i * 2, attaques.get(i));
            int objet = romEntry.getIntValue("ItemData") + (romEntry.getIntValue("FirstTm") + i) * romEntry.getIntValue("ItemEntrySize");
            writeLong(objet + O_DESCRIPTION, readLong(attaque(attaques.get(i)) + A_DESCRIPTION));
            // « CT01 Exploforce » : le nom de l'objet contient celui de l'attaque.
            String nom = nomObjet(objet).split(" ")[0] + " " + moves[attaques.get(i)].name;
            ecrireTexte(objet + O_NOM, nom.substring(0, Math.min(nom.length(), TAILLE_NOM_OBJET)));
        }
        avant.keySet().forEach(this::ecrireEnseignables);
    }

    private static boolean[] appartient(List<Integer> attaques, Set<Integer> liste) {
        boolean[] oui = new boolean[attaques.size() + 1];
        for (int i = 0; i < attaques.size(); i++) oui[i + 1] = liste.contains(attaques.get(i));
        return oui;
    }

    private List<Integer> machines() {
        List<Integer> toutes = getTMMoves();
        toutes.addAll(getHMMoves());
        return toutes;
    }

    private Map<Species, Enseignables> enseignables() {
        if (enseignables != null) return enseignables;
        List<Integer> machines = machines(), tuteurs = getMoveTutorMoves();
        enseignables = new TreeMap<>();
        for (Species pk : especes()) {
            Set<Integer> liste = new LinkedHashSet<>(lireListe(fiche(pk) + eEnseignables));
            List<Integer> autres = liste.stream().filter(a -> !machines.contains(a) && !tuteurs.contains(a)).toList();
            enseignables.put(pk, new Enseignables(appartient(machines, liste), appartient(tuteurs, liste), autres));
        }
        return enseignables;
    }

    private void ecrireEnseignables(Species pk) {
        Enseignables e = enseignables().get(pk);
        List<Integer> machines = machines(), tuteurs = getMoveTutorMoves();
        Set<Integer> liste = new LinkedHashSet<>();
        for (int i = 0; i < machines.size(); i++) if (e.ct[i + 1]) liste.add(machines.get(i));
        for (int i = 0; i < tuteurs.size(); i++) if (e.tuteurs[i + 1]) liste.add(tuteurs.get(i));
        liste.addAll(e.autres);
        int pointeur = fiche(pk) + eEnseignables;
        if (!liste.equals(new HashSet<>(lireListe(pointeur)))) ecrireListe(pointeur, enOctets(new ArrayList<>(liste)));
    }

    private void retenir(Species pk, Enseignables neuf) {
        enseignables().put(pk, neuf);
        ecrireEnseignables(pk);
    }

    @Override
    public Map<Species, boolean[]> getTMHMCompatibility() {
        Map<Species, boolean[]> compat = new TreeMap<>();
        enseignables().forEach((pk, e) -> compat.put(pk, e.ct.clone()));
        return compat;
    }

    @Override
    public void setTMHMCompatibility(Map<Species, boolean[]> compat) {
        compat.forEach((pk, ct) -> retenir(pk, new Enseignables(ct.clone(), enseignables().get(pk).tuteurs, enseignables().get(pk).autres)));
    }

    @Override
    public boolean hasMoveTutors() {
        return romEntry.getIntValue("MoveTutorMoves") > 0;
    }

    @Override
    void writeMoveTutorMoves(List<Integer> attaques) {
        Map<Species, Enseignables> avant = enseignables();
        int o = romEntry.getIntValue("MoveTutorData");
        for (int i = 0; i < attaques.size(); i++) writeWord(o + i * 2, attaques.get(i));
        avant.keySet().forEach(this::ecrireEnseignables);
    }

    @Override
    public Map<Species, boolean[]> getMoveTutorCompatibility() {
        Map<Species, boolean[]> compat = new TreeMap<>();
        enseignables().forEach((pk, e) -> compat.put(pk, e.tuteurs.clone()));
        return compat;
    }

    @Override
    public void setMoveTutorCompatibility(Map<Species, boolean[]> compat) {
        compat.forEach((pk, tuteurs) -> retenir(pk, new Enseignables(enseignables().get(pk).ct, tuteurs.clone(), enseignables().get(pk).autres)));
    }

    // ---- Évolutions : une méthode, un nombre, une cible, et une liste de conditions

    private static final int V_TAILLE = 12, V_NIVEAU = 1, V_ECHANGE = 2, V_OBJET = 3, V_DOUBLE = 4, V_NIVEAU_EN_COMBAT = 6;
    private static final int NUIT = 3, CREPUSCULE = 2, FEMELLE = 254, TENIR = 7, FIN_DES_CONDITIONS = 39;

    /** Une évolution telle que le jeu la range. */
    private record Brute(int methode, int detail, int cible, int conditions) { }

    private final Map<Species, List<Evolution>> evolutionsLues = new IdentityHashMap<>();
    private final Map<Evolution, Brute> brutes = new IdentityHashMap<>();
    /** Un exemple de chaque façon d'évoluer, pour en écrire une là où il n'y en avait pas. */
    private final Map<List<Object>, Brute> modeles = new HashMap<>();

    private Map<Integer, Integer> conditions(int pointeur) {
        Map<Integer, Integer> lues = new LinkedHashMap<>();
        if (pointeur < 0x8000000 || pointeur >= 0x8000000 + rom.length) return lues;
        for (int o = pointeur - 0x8000000; readWord(o) != FIN_DES_CONDITIONS; o += 8) lues.put(readWord(o), readWord(o + 2));
        return lues;
    }

    /** La façon d'évoluer de FVX la plus proche, et son détail. Null : rien que FVX doive connaître. */
    private Map.Entry<EvolutionType, Integer> facon(Brute b) {
        Map<Integer, Integer> c = conditions(b.conditions);
        Integer sexe = c.get(0), heure = c.get(1), pasHeure = c.get(2), tenu = c.get(TENIR), lieu = c.getOrDefault(17, c.get(18));
        int niveau = Math.max(1, b.detail);
        EvolutionType type;
        int detail = b.methode == V_OBJET ? objetFvx(b.detail) : niveau;
        switch (b.methode) {
            case 0 -> {
                return null;
            }
            case V_OBJET -> type = sexe != null ? sexe == FEMELLE ? EvolutionType.STONE_FEMALE_ONLY : EvolutionType.STONE_MALE_ONLY
                    : EvolutionType.STONE;
            case V_ECHANGE -> type = EvolutionType.TRADE;
            case V_DOUBLE -> type = EvolutionType.LEVEL_IS_EXTRA;
            case V_NIVEAU, V_NIVEAU_EN_COMBAT -> {
                type = EvolutionType.LEVEL;
                if (c.containsKey(3)) {
                    type = c.containsKey(23) ? EvolutionType.FAIRY_AFFECTION : Objects.equals(heure, NUIT) ? EvolutionType.HAPPINESS_NIGHT
                            : pasHeure != null ? EvolutionType.HAPPINESS_DAY : EvolutionType.HAPPINESS;
                    detail = 0;
                } else if (c.containsKey(4)) type = EvolutionType.LEVEL_ATTACK_HIGHER;
                else if (c.containsKey(5)) type = EvolutionType.LEVEL_ATK_DEF_SAME;
                else if (c.containsKey(6)) type = EvolutionType.LEVEL_DEFENSE_HIGHER;
                else if (tenu != null) {
                    type = pasHeure != null ? EvolutionType.ITEM_DAY : heure != null ? EvolutionType.ITEM_NIGHT : EvolutionType.ITEM;
                    detail = objetFvx(tenu);
                } else if (c.containsKey(16)) {
                    // Rémoraid n'est pas dans ce hack : Babimanta n'y évolue pas.
                    detail = internalToPokedex[c.get(16)];
                    type = detail == 0 ? EvolutionType.ICE_ROCK : EvolutionType.WITH_OTHER;
                } else if (c.containsKey(19) || c.containsKey(29)) {
                    type = EvolutionType.WITH_MOVE;
                    detail = c.getOrDefault(19, c.get(29));
                } else if (lieu != null) {
                    type = EvolutionType.MAGNETIC_FIELD;
                    detail = 0;
                } else if (c.containsKey(22)) type = EvolutionType.LEVEL_RAIN;
                else if (c.containsKey(8) || c.containsKey(24)) type = EvolutionType.LEVEL;
                else if (sexe != null) type = sexe == FEMELLE ? EvolutionType.LEVEL_FEMALE_ONLY : EvolutionType.LEVEL_MALE_ONLY;
                else if (heure != null) type = heure == CREPUSCULE ? EvolutionType.LEVEL_DUSK : EvolutionType.LEVEL_NIGHT;
                else if (pasHeure != null) type = EvolutionType.LEVEL_DAY;
            }
            default -> {
                // Fin de combat, lieu à visiter : rien de tel dans FVX, mais l'évolution reste possible.
                type = EvolutionType.ICE_ROCK;
                detail = 0;
            }
        }
        return Map.entry(type, detail);
    }

    private List<Brute> lireBrutes(Species pk) {
        List<Brute> lues = new ArrayList<>();
        int o = readPointer(fiche(pk) + eEvolutions, true);
        if (o == -1) return lues;
        for (; readWord(o) != FIN; o += V_TAILLE) {
            lues.add(new Brute(readWord(o), readWord(o + 2), readWord(o + 4), readLong(o + 8)));
        }
        return lues;
    }

    @Override
    void lireEvolutions(int table) {
        evolutionsLues.clear();
        brutes.clear();
        for (Species pk : especes()) {
            for (Brute b : lireBrutes(pk)) {
                Map.Entry<EvolutionType, Integer> facon = facon(b);
                Species cible = pokesInternal[b.cible];
                if (facon == null || cible == null) continue;
                modeles.putIfAbsent(List.of(facon.getKey(), facon.getValue()), b);
                Evolution evo = new Evolution(pk, cible, facon.getKey(), facon.getValue());
                // Deux façons d'arriver à la même espèce : la seconde reste écrite dans la ROM tant que rien ne change.
                if (pk.getEvolutionsFrom().contains(evo)) continue;
                pk.getEvolutionsFrom().add(evo);
                cible.getEvolutionsTo().add(evo);
                brutes.put(evo, b);
            }
            evolutionsLues.put(pk, pk.getEvolutionsFrom().stream().map(Evolution::new).toList());
        }
    }

    static boolean memes(List<Evolution> a, List<Evolution> b) {
        if (a.size() != b.size()) return false;
        for (int i = 0; i < a.size(); i++) {
            Evolution x = a.get(i), y = b.get(i);
            if (x.getTo() != y.getTo() || x.getType() != y.getType() || x.getExtraInfo() != y.getExtraInfo()) return false;
        }
        return true;
    }

    @Override
    void writeEvolutions() {
        for (Species pk : especes()) {
            List<Evolution> voulues = List.copyOf(pk.getEvolutionsFrom());
            if (memes(voulues, evolutionsLues.getOrDefault(pk, List.of()))) continue;
            List<Brute> avant = new ArrayList<>(lireBrutes(pk)), neuves = new ArrayList<>();
            // Celles qui ne servent qu'à la reproduction restent.
            avant.stream().filter(b -> b.methode == 0).forEach(neuves::add);
            avant.removeIf(b -> b.methode == 0);
            for (Evolution evo : voulues) {
                Brute trouvee = avant.stream().filter(b -> Map.entry(evo.getType(), evo.getExtraInfo()).equals(facon(b))).findFirst().orElse(null);
                if (trouvee != null) avant.remove(trouvee);
                else trouvee = ecrire(evo);
                neuves.add(new Brute(trouvee.methode, trouvee.detail, pokedexToInternal[evo.getTo().getNumber()], trouvee.conditions));
            }
            byte[] octets = new byte[neuves.size() * V_TAILLE + V_TAILLE];
            for (int i = 0; i < neuves.size(); i++) {
                Brute b = neuves.get(i);
                int o = i * V_TAILLE;
                writeWord(octets, o, b.methode);
                writeWord(octets, o + 2, b.detail);
                writeWord(octets, o + 4, b.cible);
                writeWord(octets, o + 8, b.conditions & 0xFFFF);
                writeWord(octets, o + 10, b.conditions >>> 16);
            }
            writeWord(octets, neuves.size() * V_TAILLE, FIN);
            ecrireListe(fiche(pk) + eEvolutions, octets);
            evolutionsLues.put(pk, voulues.stream().map(Evolution::new).toList());
        }
    }

    /** Une façon d'évoluer que l'espèce n'avait pas. */
    private Brute ecrire(Evolution evo) {
        Brute modele = modeles.get(List.of(evo.getType(), evo.getExtraInfo()));
        if (modele != null) return modele;
        if (evo.getType() == EvolutionType.STONE) return new Brute(V_OBJET, objetJeu(evo.getExtraInfo()), 0, 0);
        Brute semblable = modeles.entrySet().stream().filter(m -> m.getKey().getFirst() == evo.getType()).map(Map.Entry::getValue)
                .findFirst().orElse(new Brute(V_NIVEAU, 0, 0, 0));
        if (evo.getType() == EvolutionType.ITEM) {
            // En montant d'un niveau avec l'objet, à n'importe quelle heure.
            byte[] conditions = new byte[16];
            writeWord(conditions, 0, TENIR);
            writeWord(conditions, 2, objetJeu(evo.getExtraInfo()));
            writeWord(conditions, 8, FIN_DES_CONDITIONS);
            int o = findAndUnfreeSpace(conditions.length);
            writeBytes(o, conditions);
            Brute neuve = new Brute(V_NIVEAU, 0, 0, o + 0x8000000);
            modeles.put(List.of(evo.getType(), evo.getExtraInfo()), neuve);
            return neuve;
        }
        if (!evo.getType().usesLevelThreshold()) throw new IllegalStateException("Évolution impossible dans ce hack : " + evo.getType());
        return new Brute(semblable.methode, evo.getExtraInfo(), 0, semblable.conditions);
    }

    @Override
    public List<String> getLocationNamesForEvolution(EvolutionType type) {
        return type == EvolutionType.MAGNETIC_FIELD ? List.of("Power Plant") : List.of("Special");
    }

    // ---- Objets

    private static final int O_DESCRIPTION = 12, O_NOM = 20, TAILLE_NOM_OBJET = 19;

    @Override
    String nomObjet(int o) {
        int nom = readPointer(o + O_NOM, true);
        return nom == -1 ? "" : readVariableLengthString(nom).trim();
    }

    @Override
    public List<Integer> getShopPrices() {
        List<Integer> prix = new ArrayList<>(Collections.nCopies(items.size(), 0));
        for (int i = 1; i <= romEntry.getIntValue("ItemCount"); i++) {
            prix.set(objetFvx(i), readLong(romEntry.getIntValue("ItemData") + i * romEntry.getIntValue("ItemEntrySize")));
        }
        return prix;
    }

    @Override
    public void setShopPrices(List<Integer> prix) {
        if (prix.size() != items.size()) throw new IllegalArgumentException("prix : " + prix.size());
        for (int i = 1; i <= romEntry.getIntValue("ItemCount"); i++) {
            writeLong(romEntry.getIntValue("ItemData") + i * romEntry.getIntValue("ItemEntrySize"), prix.get(objetFvx(i)));
        }
    }

    private static final int R_TAILLE = 12, R_CHANCES = 2;

    @Override
    public List<PickupItem> getPickupItems() {
        List<PickupItem> lus = new ArrayList<>();
        for (int i = 0; i < romEntry.getIntValue("PickupItemCount"); i++) {
            int o = romEntry.getIntValue("PickupTable") + i * R_TAILLE;
            PickupItem objet = new PickupItem(items.get(objetFvx(readWord(o))));
            for (int t = 0; t < 10; t++) objet.getProbabilities()[t] = rom[o + R_CHANCES + t];
            lus.add(objet);
        }
        return lus;
    }

    @Override
    public void setPickupItems(List<PickupItem> objets) {
        for (int i = 0; i < objets.size(); i++) {
            writeWord(romEntry.getIntValue("PickupTable") + i * R_TAILLE, objetJeu(objets.get(i).getItem().getId()));
        }
    }

    // ---- Cartes et objets par terre

    private static final int C_TAILLE = 24, C_DESSIN = 1, C_OBJET = 14, C_SCRIPT = 16, CACHE_TAILLE = 12, CACHE_OBJET = 8;
    /** Un objet caché partage ses seize premiers bits avec autre chose. */
    private static final int BITS_OBJET = 0x7FF;
    private final Set<Integer> caches = new HashSet<>();

    @Override
    void determineMapBankSizes() {
        int[] tailles = romEntry.getArrayValue("MapGroupSizes");
        romEntry.putIntValue("MapBankCount", tailles.length);
        romEntry.putArrayValue("MapBankSizes", tailles);
    }

    @Override
    void preprocessMaps() {
        int[] tailles = romEntry.getArrayValue("MapBankSizes");
        int script = romEntry.getIntValue("FindItemScript");
        itemOffs = new ArrayList<>();
        int[] utiles = romEntry.getArrayValue("MapsUsed");
        mapNames = new String[tailles.length][];
        mapLabelNumbers = new int[tailles.length][];
        for (int groupe = 0; groupe < tailles.length; groupe++) {
            mapNames[groupe] = new String[tailles[groupe]];
            mapLabelNumbers[groupe] = new int[tailles[groupe]];
            // Un groupe vidé de ses cartes n'a plus de pointeur.
            if (tailles[groupe] == 0) continue;
            int cartes = readPointer(romEntry.getIntValue("MapHeaders") + groupe * 4);
            for (int i = 0; i < tailles[groupe]; i++) {
                int carte = readPointer(cartes + i * 4), nom = readWord(carte + 0x14);
                mapLabelNumbers[groupe][i] = nom;
                int texte = readPointer(romEntry.getIntValue("MapLabels") + nom * 8 + 4, true);
                mapNames[groupe][i] = texte == -1 ? "" : readVariableLengthString(texte);
                int evenements = readPointer(carte + 4, true);
                if (evenements == -1 || utiles.length > 0 && Arrays.binarySearch(utiles, groupe << 8 | i) < 0) continue;
                int personnages = rom[evenements] & 0xFF, panneaux = rom[evenements + 3] & 0xFF;
                for (int p = 0; p < personnages; p++) {
                    int o = readPointer(evenements + 4) + p * C_TAILLE;
                    if (readPointer(o + C_SCRIPT, true) == script && readWord(o + C_OBJET) != 0) itemOffs.add(o + C_OBJET);
                }
                for (int p = 0; p < panneaux; p++) {
                    int o = readPointer(evenements + 16) + p * CACHE_TAILLE, sorte = rom[o + 5];
                    if (sorte < 5 || sorte > 7 || (readWord(o + CACHE_OBJET) & BITS_OBJET) == 0) continue;
                    itemOffs.add(o + CACHE_OBJET);
                    caches.add(o + CACHE_OBJET);
                }
            }
        }
        for (int o : romEntry.getArrayValue("FieldItemScripts")) itemOffs.add(o);
    }

    @Override
    int objetATerre(int o) {
        return caches.contains(o) ? readWord(o) & BITS_OBJET : readWord(o);
    }

    @Override
    void poserATerre(int o, int objet) {
        writeWord(o, caches.contains(o) ? readWord(o) & ~BITS_OBJET | objet : objet);
    }

    // ---- Rencontres : quatre moments de la journée, et les grottes cachées

    private static final int Z_TAILLE = 84, Z_SORTES = 5, GROTTE_TAILLE = 24, GROTTE_NIVEAU = 2, GROTTE_ESPECES = 8;
    private static final int[] PLACES = { 12, 5, 5, 10 };
    /** Le matin sert à toute la journée quand le reste est vide. */
    private static final String[] MOMENTS = { "", " Day", " Evening", " Night" };
    private static final String[] SORTES = { " Grass/Cave", " Surfing", " Rock Smash", " Fishing" };
    private static final EncounterType[] TYPES_DE_ZONE = { EncounterType.WALKING, EncounterType.SURFING, EncounterType.INTERACT,
        EncounterType.FISHING };

    private record Zone(String nom, int offset, int sorte) { }

    private List<Zone> zones() {
        List<Zone> toutes = new ArrayList<>();
        Set<Integer> vues = new TreeSet<>();
        int[] utiles = romEntry.getArrayValue("WildPokemonUsed");
        for (int rang = 0, o = romEntry.getIntValue("WildPokemon"); readWord(o) != FIN; o += Z_TAILLE, rang++) {
            // Des cartes d'Émeraude sont restées dans la ROM, sans que rien n'y mène.
            if (utiles.length > 0 && Arrays.binarySearch(utiles, rang) < 0) continue;
            int groupe = rom[o] & 0xFF, carte = rom[o + 1] & 0xFF;
            // Des restes d'Émeraude n'ont plus de carte.
            if (groupe >= mapNames.length || carte >= mapNames[groupe].length) continue;
            for (int m = 0; m < MOMENTS.length; m++) {
                for (int s = 0; s < SORTES.length; s++) {
                    int zone = readPointer(o + 4 + (m * Z_SORTES + s) * 4, true);
                    if (zone == -1 || rom[zone] == 0 || !vues.add(readPointer(zone + 4))) continue;
                    // Une salle sans eau garde une zone de surf vide.
                    int lignes = readPointer(zone + 4);
                    if (IntStream.range(0, PLACES[s]).anyMatch(k -> pokesInternal[readWord(lignes + k * 4 + 2)] == null)) continue;
                    toutes.add(new Zone(mapNames[groupe][carte] + MOMENTS[m] + SORTES[s], zone, s));
                }
            }
        }
        return toutes;
    }

    private int grotte(int i) {
        return romEntry.getIntValue("Grottoes") + i * GROTTE_TAILLE;
    }

    private Encounter rencontre(int interne, int niveau, int niveauMax) {
        Species pk = pokesInternal[interne];
        Encounter e = new Encounter(pk.getBaseForme(), niveau);
        poserForme(e.getSpeciesHolder(), pk);
        e.setMaxLevel(niveauMax);
        return e;
    }

    @Override
    public List<EncounterArea> getEncounters(boolean selonHeure) {
        List<EncounterArea> lues = new ArrayList<>();
        for (Zone z : zones()) {
            lues.add(readEncounterArea(z.offset, PLACES[z.sorte], z.nom, TYPES_DE_ZONE[z.sorte]));
        }
        for (int i = 0; i < romEntry.getIntValue("GrottoCount"); i++) {
            int o = grotte(i), niveau = rom[o + GROTTE_NIVEAU];
            EncounterArea zone = new EncounterArea();
            zone.setRate(1);
            zone.setDisplayName(mapNames[rom[o]][rom[o + 1]] + " Hidden Grotto");
            zone.setEncounterType(EncounterType.INTERACT);
            for (int k = 0; k < 4; k++) zone.add(rencontre(readWord(o + GROTTE_ESPECES + k * 4), niveau, niveau));
            lues.add(zone);
        }
        for (EncounterArea zone : lues) {
            String nom = zone.getDisplayName();
            for (String sorte : SORTES) nom = nom.replace(sorte, "");
            zone.setLocationTag(nom.replaceFirst("( Day| Evening| Night| Hidden Grotto)$", "").toUpperCase(java.util.Locale.ROOT));
        }
        return lues;
    }

    @Override
    public List<EncounterArea> getSortedEncounters(boolean selonHeure) {
        if (!johto()) return getEncounters(selonHeure);
        List<String> ordre = Gen4Constants.getLocationTagsTraverseOrder(Gen4Constants.Type_HGSS);
        return getEncounters(selonHeure).stream().sorted(Comparator.comparingInt(z -> {
            int rang = ordre.indexOf(z.getLocationTag());
            return rang < 0 ? ordre.size() : rang;
        })).toList();
    }

    @Override
    public void setEncounters(boolean selonHeure, List<EncounterArea> zones) {
        List<Zone> ou = zones();
        int grottes = romEntry.getIntValue("GrottoCount");
        if (zones.size() != ou.size() + grottes) throw new IllegalArgumentException("zones : " + zones.size());
        for (int i = 0; i < ou.size(); i++) writeEncounterArea(ou.get(i).offset, PLACES[ou.get(i).sorte], zones.get(i));
        for (int i = 0; i < grottes; i++) {
            EncounterArea zone = zones.get(ou.size() + i);
            writeByte(grotte(i) + GROTTE_NIVEAU, (byte) zone.getFirst().getLevel());
            for (int k = 0; k < 4; k++) {
                int o = grotte(i) + GROTTE_ESPECES + k * 4;
                writeWord(o, pokedexToInternal[zone.get(k).getSpecies().getNumber()]);
                // La forme est déjà dans le numéro.
                writeWord(o + 2, 0);
            }
        }
    }

    // ---- Starters : par trios, dans l'ordre où le rival prend celui qui suit celui du joueur

    private int starter(int place) {
        return romEntry.getIntValue("StarterPokemon") + romEntry.getArrayValue("StarterSlots")[place] * romEntry.getIntValue("StarterSize");
    }

    @Override
    public int starterCount() {
        return romEntry.getArrayValue("StarterSlots").length;
    }

    @Override
    public List<Species> getStarters() {
        List<Species> lus = new ArrayList<>();
        for (int i = 0; i < starterCount(); i++) lus.add(pokesInternal[readWord(starter(i))]);
        return lus;
    }

    @Override
    public boolean setStarters(List<Species> voulus) {
        int[] scripts = romEntry.getArrayValue("StarterScripts"), copies = romEntry.getArrayValue("StarterCopies");
        for (int i = 0; i < starterCount(); i++) {
            int voulu = pokedexToInternal[voulus.get(i).getNumber()];
            if (readWord(starter(i)) == voulu) continue;
            writeWord(starter(i), voulu);
            if (scripts.length == 0) continue;
            writeWord(copies[i], voulu);
            // Le starter d'origine est donné avec des attaques à lui. Le jeu a déjà une autre remise, pour son propre
            // tirage au sort : « goto_if 1, adresse » devient « goto adresse », suivi d'un « nop ».
            if (rom[scripts[i]] != 6) continue;
            int suite = readLong(scripts[i] + 2);
            writeByte(scripts[i], (byte) 5);
            writeLong(scripts[i] + 1, suite);
            writeByte(scripts[i] + 5, (byte) 0);
        }
        return true;
    }

    // ---- Pokémon fixes et donnés

    /** Le dessin d'un Pokémon sur la carte porte son numéro ; les bits d'au-dessus disent Pokémon, shiny et femelle. */
    private static final int DESSIN_ESPECE = 0xFFF;

    @Override
    public List<StaticEncounter> getStaticPokemon() {
        List<StaticEncounter> lus = new ArrayList<>();
        List<StaticPokemon> ici = romEntry.getStaticPokemon();
        int[] oeufs = romEntry.getArrayValue("StaticEggPokemonOffsets");
        for (int i = 0; i < ici.size(); i++) {
            int rang = i;
            Species pk = ici.get(i).getPokemon(this);
            StaticEncounter fixe = new StaticEncounter(pk.getBaseForme());
            fixe.getSpeciesHolder().setAltFormeAllowed();
            fixe.getSpeciesHolder().setFormeNumber(pk.getFormeNumber());
            fixe.setLevel(ici.get(i).getLevel(rom, 0));
            fixe.setEgg(Arrays.stream(oeufs).anyMatch(o -> o == rang));
            lus.add(fixe);
        }
        return lus;
    }

    @Override
    public boolean setStaticPokemon(List<StaticEncounter> fixes) {
        List<StaticPokemon> ici = romEntry.getStaticPokemon();
        if (fixes.size() != ici.size()) return false;
        for (int i = 0; i < ici.size(); i++) {
            Species pk = fixes.get(i).getSpecies();
            ici.get(i).setPokemon(this, pk);
            ici.get(i).ecrireNiveaux(rom, fixes.get(i).getLevel());
            // Quelques formes n'ont pas de dessin : l'ancien reste.
            if (readPointer(fiche(pk) + eDessinCarte, true) == -1) continue;
            for (int o : hack.dessins.getOrDefault(i, List.of())) {
                writeWord(o, readWord(o) & ~DESSIN_ESPECE | pokedexToInternal[pk.getNumber()]);
            }
        }
        return true;
    }

    @Override
    public boolean hasStaticAltFormes() {
        return true;
    }

    // ---- Échanges

    private static final int T_TAILLE = 60, T_ESPECE = 14, T_IV = 16, T_DRESSEUR = 24, T_OBJET = 40, T_VOULU = 58, T_FIN_NOM = 56;

    /** Où sont les trocs, sans ceux qui portent sur une espèce absente du jeu. */
    private int[] trocs() {
        int[] inutiles = romEntry.getArrayValue("TradesUnused");
        return IntStream.range(0, romEntry.getIntValue("TradeTableSize")).filter(i -> Arrays.stream(inutiles).noneMatch(x -> x == i))
                .map(i -> romEntry.getIntValue("TradeTableOffset") + i * T_TAILLE).toArray();
    }

    private int tNom() {
        return T_FIN_NOM - dTailleNom;
    }

    @Override
    public List<InGameTrade> getInGameTrades() {
        List<InGameTrade> lus = new ArrayList<>();
        for (int o : trocs()) {
            Species donnee = pokesInternal[readWord(o + T_ESPECE)];
            InGameTrade t = new InGameTrade(pokesInternal[readWord(o + T_VOULU)].getBaseForme(), donnee.getBaseForme());
            poserForme(t.getGivenSpeciesHolder(), donnee);
            t.setNickname(readFixedLengthString(o, 13));
            int[] iv = new int[6];
            for (int k = 0; k < 6; k++) iv[k] = rom[o + T_IV + k] & 0xFF;
            t.setIVs(iv);
            t.setOtId(readWord(o + T_DRESSEUR));
            t.setHeldItem(items.get(objetFvx(readWord(o + T_OBJET))));
            t.setOtName(readFixedLengthString(o + tNom(), dTailleNom));
            lus.add(t);
        }
        return lus;
    }

    @Override
    public void setInGameTrades(List<InGameTrade> voulus) {
        int[] ou = trocs();
        for (int i = 0; i < voulus.size(); i++) {
            int o = ou[i];
            InGameTrade t = voulus.get(i);
            if (!t.getNickname().equals(readFixedLengthString(o, 13))) writeFixedLengthString(t.getNickname(), o, 13);
            writeWord(o + T_ESPECE, pokedexToInternal[t.getGivenSpecies().getNumber()]);
            for (int k = 0; k < 6; k++) writeByte(o + T_IV + k, (byte) t.getIVs()[k]);
            writeWord(o + T_DRESSEUR, t.getOtId());
            writeWord(o + T_OBJET, t.getHeldItem() == null ? 0 : objetJeu(t.getHeldItem().getId()));
            if (!t.getOtName().equals(readFixedLengthString(o + tNom(), dTailleNom))) writeFixedLengthString(t.getOtName(), o + tNom(), dTailleNom);
            if (pokesInternal[readWord(o + T_VOULU)].getBaseForme() != t.getRequestedSpecies()) {
                writeWord(o + T_VOULU, pokedexToInternal[t.getRequestedSpecies().getNumber()]);
            }
        }
    }

    // ---- Dresseurs : une table en difficulté normale, suivie de la même en difficile

    private static final int D_EQUIPE = 8, D_CLASSE = 28, D_NOM = 31;
    private static final int Q_SURNOM = 0, Q_IV = 8, Q_ATTAQUES = 12, Q_ESPECE = 20, Q_OBJET = 22;
    private int dTailleNom, dCombat, dNombre, qTaille, qTalent, qNiveau, qTera;
    /** Le type Téracristal tient sur cinq bits ; le dernier bit de l'octet change de sens d'un hack à l'autre. */
    private static final int TERA = 31, BIT_DU_HACK = 0x80;
    private static final int TAILLE_NOM_DE_CLASSE = 13;
    private final Map<TrainerPokemon, byte[]> equipiers = new IdentityHashMap<>();
    private final Map<TrainerPokemon, Integer> placesDeTalent = new IdentityHashMap<>();
    private final Map<Integer, String> nomsDeClasse = new HashMap<>();

    private int dresseur(int i) {
        return romEntry.getIntValue("TrainerData") + i * romEntry.getIntValue("TrainerEntrySize");
    }

    @Override
    public void loadTrainerClasses() {
        super.loadTrainerClasses();
        for (int i = 0; i < trainerClasses.size(); i++) nomsDeClasse.put(i, trainerClasses.get(i).getName());
    }

    @Override
    public void saveTrainerClasses() {
        for (int i = 0; i < trainerClasses.size(); i++) {
            if (trainerClasses.get(i).getName().equals(nomsDeClasse.get(i))) continue;
            writeFixedLengthString(trainerClasses.get(i).getName(), romEntry.getIntValue("TrainerClassNames")
                    + i * romEntry.getIntValue("TrainerClassNameLength"), TAILLE_NOM_DE_CLASSE);
        }
    }

    @Override
    public int maxTrainerClassNameLength() {
        return TAILLE_NOM_DE_CLASSE - 1;
    }

    private final Set<Integer> sansEquipe = new HashSet<>();

    @Override
    public void loadTrainers() {
        trainers.clear();
        sansEquipe.clear();
        for (int i = 1; i < romEntry.getIntValue("TrainerCount"); i++) {
            int o = dresseur(i);
            Trainer t = new Trainer();
            t.setOffset(o);
            t.setIndex(i);
            t.setTrainerclass(trainerClasses.get(rom[o + D_CLASSE] & 0xFF));
            t.setName(readFixedLengthString(o + D_NOM, dTailleNom));
            t.setTag(hack.etiquettes.get(i));
            if ((rom[o + dCombat] & 1) != 0) t.getCurrBattleStyle().setStyle(BattleStyle.Style.DOUBLE_BATTLE);
            int equipe = readPointer(o + D_EQUIPE, true);
            // Un Ceriflor oublié, sans données, affronterait sinon FVX : cette équipe reste comme elle est.
            boolean complete = equipe != -1;
            for (int k = 0; complete && k < rom[o + dNombre]; k++) complete = pokesInternal[readWord(equipe + k * qTaille + Q_ESPECE)] != null;
            for (int k = 0; complete && k < rom[o + dNombre]; k++) t.getPokemon().add(lireEquipier(equipe + k * qTaille));
            if (t.getPokemon().isEmpty()) {
                // FVX compte sur le rang de chaque dresseur et sur une équipe : elle ne sera pas écrite.
                t.getPokemon().add(new TrainerPokemon(speciesList.get(1), 5));
                sansEquipe.add(i);
            }
            trainers.add(t);
        }
    }

    private TrainerPokemon lireEquipier(int o) {
        Species pk = pokesInternal[readWord(o + Q_ESPECE)];
        TrainerPokemon tp = new TrainerPokemon(pk.getBaseForme(), rom[o + qNiveau]);
        poserForme(tp.getSpeciesHolder(), pk);
        tp.setIVs(readLong(o + Q_IV) & 31);
        Item objet = items.get(objetFvx(readWord(o + Q_OBJET)));
        tp.setHeldItem(objet);
        tp.setHasMegaStone(objet != null && hack.formes.values().stream()
                .anyMatch(f -> f.pierre() > 0 && objetFvx(f.pierre()) == objet.getId()));
        int talent = readWord(o + qTalent);
        tp.setAbilitySlot(talent != 0 && talent == pk.getAbility2() ? 2 : talent != 0 && talent == pk.getAbility3() ? 3 : 1);
        boolean choisies = false;
        for (int i = 0; i < 4; i++) {
            tp.getMoves()[i] = readWord(o + Q_ATTAQUES + i * 2);
            choisies |= tp.getMoves()[i] != 0;
        }
        // Sans attaque choisie, le jeu donne celles du niveau.
        if (!choisies) tp.setResetMoves(true);
        equipiers.put(tp, Arrays.copyOfRange(rom, o, o + qTaille));
        placesDeTalent.put(tp, tp.getAbilitySlot());
        return tp;
    }

    private byte[] equipe(Trainer trainer) {
        List<TrainerPokemon> equipe = trainer.getPokemon();
        byte[] tout = new byte[equipe.size() * qTaille];
        byte[] modele = equipe.stream().map(equipiers::get).filter(Objects::nonNull).findFirst().orElse(new byte[qTaille]);
        for (int i = 0; i < equipe.size(); i++) {
            TrainerPokemon tp = equipe.get(i);
            byte[] lu = equipiers.get(tp);
            if (obscur(lu)) rendre(tp, lu);
            Species pk = tp.getSpecies();
            byte[] un = (lu == null ? modele : lu).clone();
            int interne = pokedexToInternal[pk.getNumber()];
            boolean autre = lu == null || readWord(un, Q_ESPECE) != interne;
            if (autre) {
                // Le surnom, le sexe et le type Téracristal étaient ceux de l'ancien.
                Arrays.fill(un, Q_SURNOM, Q_SURNOM + 4, (byte) 0);
                writeWord(un, Q_ESPECE, interne);
                un[qNiveau + 3] &= ~SEXE;
                un[qTera] &= ~TERA;
            }
            if (autre || !Objects.equals(placesDeTalent.get(tp), tp.getAbilitySlot())) {
                int place = tp.getAbilitySlot(), talent = place == 2 ? pk.getAbility2() : place == 3 ? pk.getAbility3() : pk.getAbility1();
                writeWord(un, qTalent, talent == 0 ? pk.getAbility1() : talent);
            }
            if (lu == null || (readWord(lu, Q_IV) & 31) != tp.getIVs()) {
                int iv = 0;
                for (int s = 0; s < 6; s++) iv |= tp.getIVs() << 5 * s;
                writeWord(un, Q_IV, iv & 0xFFFF);
                writeWord(un, Q_IV + 2, iv >>> 16);
            }
            un[qNiveau] = (byte) tp.getLevel();
            writeWord(un, Q_OBJET, objetPorte(trainer, tp));
            for (int m = 0; m < 4; m++) writeWord(un, Q_ATTAQUES + m * 2, tp.isResetMoves() || lu == null ? 0 : tp.getMoves()[m]);
            if (romEntry.getIntValue("ExplicitMovesBit") == 1) {
                // Sans ce bit, le jeu choisit les attaques du niveau ; avec lui, il prend celles-ci, même vides.
                boolean choisies = IntStream.range(0, 4).anyMatch(m -> readWord(un, Q_ATTAQUES + m * 2) != 0);
                un[qTera] = (byte) (choisies ? un[qTera] | BIT_DU_HACK : un[qTera] & ~BIT_DU_HACK);
            }
            System.arraycopy(un, 0, tout, i * qTaille, qTaille);
        }
        return tout;
    }

    /**
     * Un Pokémon Obscur, à voler à son dresseur : le journal du jeu, qui compte les vingt-cinq, et son dessin en combat
     * tiennent à son espèce. Il reste donc ce qu'il est ; seul son niveau peut bouger.
     */
    private boolean obscur(byte[] lu) {
        return lu != null && romEntry.getIntValue("ShadowBit") == 1 && (lu[qTera] & BIT_DU_HACK) != 0;
    }

    private void rendre(TrainerPokemon tp, byte[] lu) {
        Species pk = pokesInternal[readWord(lu, Q_ESPECE)];
        tp.getSpeciesHolder().setSpecies(pk.getBaseForme());
        poserForme(tp.getSpeciesHolder(), pk);
        tp.setHeldItem(items.get(objetFvx(readWord(lu, Q_OBJET))));
        tp.setHasMegaStone(false);
        tp.setAbilitySlot(placesDeTalent.get(tp));
        tp.setResetMoves(true);
        for (int m = 0; m < 4; m++) {
            tp.getMoves()[m] = readWord(lu, Q_ATTAQUES + m * 2);
            if (tp.getMoves()[m] != 0) tp.setResetMoves(false);
        }
    }

    /** Nature sur cinq bits, puis le sexe sur deux et le shiny. */
    private static final int SEXE = 0b0110_0000;

    private int objetPorte(Trainer trainer, TrainerPokemon tp) {
        Item objet = tp.getHeldItem();
        // FVX donne au rival le starter tiré au sort, mais lui laisse la pierre de l'ancien.
        if (objet != null && tp.hasMegaStone() && !tp.canMegaEvolve() && trainer.getTag() != null && trainer.getTag().startsWith("RIVAL")) {
            objet = getMegaEvolutions().stream().filter(m -> m.getBaseForme() == tp.getSpecies()).map(Species::getMegaEvolutionItem)
                    .filter(Objects::nonNull).findFirst().orElse(objet);
        }
        return objet == null ? 0 : objetJeu(objet.getId());
    }

    @Override
    public Map<String, Type> getGymAndEliteTypeThemes() {
        return johto() ? Gen4Constants.gymAndEliteThemesHGSS : Map.of();
    }

    @Override
    public void saveTrainers() {
        for (Trainer t : trainers) {
            if (sansEquipe.contains(t.getIndex())) continue;
            int o = dresseur(t.getIndex());
            if (!t.getName().equals(readFixedLengthString(o + D_NOM, dTailleNom))) writeFixedLengthString(t.getName(), o + D_NOM, dTailleNom);
            if (t.isForcedDoubleBattle()) {
                boolean deux = t.getCurrBattleStyle().getStyle() == BattleStyle.Style.DOUBLE_BATTLE;
                writeByte(o + dCombat, (byte) (rom[o + dCombat] & ~3 | (deux ? 1 : 0)));
            }
            writeByte(o + dNombre, (byte) t.getPokemon().size());
            ecrireListe(o + D_EQUIPE, equipe(t));
        }
    }

    // ---- Talents et divers

    private static final List<Integer> TALENTS_LIES_RECENTS = List.of(278, 279, 301, 302, 303, 304, 307, 308, 309);

    @Override
    public int highestAbilityIndex() {
        return romEntry.getIntValue("AbilityCount");
    }

    @Override
    public List<Integer> getUselessAbilities() {
        List<Integer> inutiles = new ArrayList<>(Gen7Constants.uselessAbilities);
        inutiles.addAll(HackGen3.talentsExclus(talentsPortes, highestAbilityIndex()));
        inutiles.addAll(TALENTS_LIES_RECENTS);
        return inutiles;
    }

    @Override
    public int miscTweaksAvailable() {
        return MiscTweak.BAN_LUCKY_EGG.getValue() | MiscTweak.FAST_EGG_HATCHING.getValue() | MiscTweak.NO_EV_YIELDS.getValue();
    }

    @Override
    public void applyMiscTweak(MiscTweak tweak) {
        if (tweak == MiscTweak.BAN_LUCKY_EGG) items.get(ItemIDs.luckyEgg).setAllowed(false);
        else if (tweak == MiscTweak.FAST_EGG_HATCHING) especes().forEach(pk -> pk.getBreedingInfo().setEggCycles(0));
        else if (tweak == MiscTweak.NO_EV_YIELDS) especes().forEach(pk -> pk.setEVYield(new EVYield(0, 0, 0, 0, 0, 0)));
    }

    @Override
    public void enableGuaranteedPokemonCatching() {
        // « if (odds > 254) » mène à la capture : le saut devient obligatoire. La suite du calcul commence
        // par 0xFF, et sa constante 0xFFFF0 n'est pas loin.
        for (int i = 2; i < rom.length - 0x204; i += 2) {
            boolean trouve = (rom[i] & 0xFF) == 0xFE && (rom[i + 1] & 0xF8) == 0x28
                    && (rom[i + 3] & 0xFF) == 0xD8 && (rom[i + 2] & 0x80) == 0
                    && (rom[i + 4] & 0xFF) == 0xFF && rom[i + 5] == 0x20;
            if (!trouve) continue;
            for (int mot = (i + 8) & ~3; mot < i + 0x200; mot += 4) {
                if (readLong(mot) != 0xFFFF0) continue;
                writeByte(i + 3, (byte) 0xE0);
                return;
            }
        }
    }

    /** Ce moteur a déjà CT réutilisables et échanges remplacés. */
    @Override
    public void removeImpossibleEvolutions(boolean attaques, boolean niveauxEstimes) {
    }

    @Override
    public void makeEvolutionsEasier(boolean avecAutre, boolean niveauxEstimes) {
    }
}
