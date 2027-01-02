package com.uprfvx.romio.romhandlers;

import com.uprfvx.romio.MiscTweak;
import com.uprfvx.romio.RomFunctions;
import com.uprfvx.romio.constants.Gen3Constants;
import com.uprfvx.romio.constants.Gen7Constants;
import com.uprfvx.romio.constants.GlobalConstants;
import com.uprfvx.romio.constants.ItemIDs;
import com.uprfvx.romio.constants.MoveIDs;
import com.uprfvx.romio.constants.SpeciesIDs;
import com.uprfvx.romio.exceptions.RomIOException;
import com.uprfvx.romio.gamedata.*;
import com.uprfvx.romio.gamedata.basestats.BaseStats;
import com.uprfvx.romio.gamedata.basestats.ShedinjaBaseStats;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.IntStream;

/**
 * Radical Red : Rouge Feu, avec le moteur CFRU greffé par-dessus. Les tables gardent leur forme d'origine, agrandies,
 * mais les attaques, les talents et les objets ont des numéros à eux : ils sont traduits à la lecture et à l'écriture,
 * pour que FVX ne voie jamais que les siens. Voir HackGen3 et romentries/radical_red.txt.
 */
final class Gen3Cfru extends Gen3RomHandler {

    @Override
    void addPointerBlocksToRomEntry() {
        // Les tables sont déjà dans les repères.
    }

    /** Le hack laisse deux grandes places libres ; ailleurs, une suite de 0xFF peut être un dessin. */
    @Override
    protected void freeSpace(int offset, int length) {
        int[] places = romEntry.getArrayValue("FreeZones");
        for (int i = 0; i < places.length; i += 2) {
            if (offset >= places[i] && offset + length <= places[i + 1]) super.freeSpace(offset, length);
        }
    }

    /** Plusieurs espèces partagent une liste : la neuve va toujours dans la place libre, et seulement si elle change. */
    private void ecrireAilleurs(int pointeur, byte[] neuve) {
        int avant = readPointer(pointeur, true);
        if (avant != -1 && Arrays.equals(neuve, Arrays.copyOfRange(rom, avant, Math.min(rom.length, avant + neuve.length)))) return;
        new DataRewriter<byte[]>().repointAndWriteToFreeSpace(pointeur, neuve);
    }

    // ---- Espèces

    private static final int E_TAILLE = 28, E_EV = 10, E_OBJETS = 12, E_SEXE = 16, E_PAS = 17, E_COURBE = 19, E_OEUFS = 20;
    private static final int E_TALENTS = 22, E_TALENT_CACHE = 26;

    private final Map<Integer, String> nomsEspeces = new HashMap<>();

    private int interne(Species pk) {
        return pokedexToInternal[pk.getNumber()];
    }

    private int fiche(Species pk) {
        return romEntry.getIntValue("PokemonStats") + interne(pk) * E_TAILLE;
    }

    private int nom(Species pk) {
        return romEntry.getIntValue("PokemonNames") + interne(pk) * romEntry.getIntValue("PokemonNameLength");
    }

    @Override
    public void loadSpeciesStats() {
        int nombre = romEntry.getIntValue("PokemonCount");
        int dernier = hack.formes.keySet().stream().mapToInt(Integer::intValue).max().orElseThrow();
        int dernierNational = hack.nationaux.values().stream().mapToInt(Integer::intValue).max().orElseThrow();
        pokes = new Species[Math.max(dernier, dernierNational) + 1];
        internalToPokedex = new int[nombre + 1];
        pokedexToInternal = new int[pokes.length];
        pokesInternal = new Species[nombre + 1];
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
        pk.setName(readFixedLengthString(nom(pk), romEntry.getIntValue("PokemonNameLength")));
        nomsEspeces.put(numero, pk.getName());
        lireStats(pk, fiche(pk));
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
    public int[][] numerosDuJeu() {
        return new int[][] { hack.attaquesDuJeu(), hack.talentsDuJeu() };
    }

    private int octet(int o) {
        return rom[o] & 0xFF;
    }

    @Override
    void lireStats(Species pk, int o) {
        pk.setBaseStats(pk.getNumber() == SpeciesIDs.shedinja
                ? new ShedinjaBaseStats(octet(o + 1), octet(o + 2), octet(o + 4), octet(o + 5), octet(o + 3))
                : new BaseStats(octet(o), octet(o + 1), octet(o + 2), octet(o + 4), octet(o + 5), octet(o + 3)));
        pk.setPrimaryType(typeLu(rom[o + 6]));
        pk.setSecondaryType(rom[o + 6] == rom[o + 7] ? null : typeLu(rom[o + 7]));
        pk.setCatchRate(octet(o + 8));
        pk.setEVYield(EVYield.fromWord(readWord(o + E_EV)));
        Item commun = items.get(objetFvx(readWord(o + E_OBJETS))), rare = items.get(objetFvx(readWord(o + E_OBJETS + 2)));
        if (Objects.equals(commun, rare)) {
            pk.setGuaranteedHeldItem(commun);
        } else {
            pk.setCommonHeldItem(commun);
            pk.setRareHeldItem(rare);
        }
        pk.setGenderRatio(octet(o + E_SEXE));
        pk.setGrowthCurve(ExpCurve.fromByte(rom[o + E_COURBE]));
        pk.setBreedingInfo(new BreedingInfo(EggGroup.fromID(octet(o + E_OEUFS)), EggGroup.fromID(octet(o + E_OEUFS + 1)), octet(o + E_PAS)));
        pk.setAbility1(hack.talentFvx(octet(o + E_TALENTS)));
        pk.setAbility2(hack.talentFvx(octet(o + E_TALENTS + 1)));
        pk.setAbility3(hack.talentFvx(octet(o + E_TALENT_CACHE)));
    }

    @Override
    void ecrireStats(Species pk, int o) {
        BaseStats bs = pk.getBaseStats();
        writeBytes(o, new byte[] { (byte) bs.getHp(), (byte) bs.getAttack(), (byte) bs.getDefense(), (byte) bs.getSpeed(),
            (byte) bs.getSpatk(), (byte) bs.getSpdef() });
        Type second = pk.getSecondaryType(false) == null ? pk.getPrimaryType(false) : pk.getSecondaryType(false);
        if (typeLu(rom[o + 6]) != pk.getPrimaryType(false)) writeByte(o + 6, octetDe(pk.getPrimaryType(false)));
        if (typeLu(rom[o + 7]) != second) writeByte(o + 7, octetDe(second));
        writeByte(o + 8, (byte) pk.getCatchRate());
        writeWord(o + E_EV, pk.getEVYield().toWord());
        boolean sur = pk.getGuaranteedHeldItem() != null;
        Item commun = sur ? pk.getGuaranteedHeldItem() : pk.getCommonHeldItem(), rare = sur ? commun : pk.getRareHeldItem();
        writeWord(o + E_OBJETS, commun == null ? 0 : objetJeu(commun.getId()));
        writeWord(o + E_OBJETS + 2, rare == null ? 0 : objetJeu(rare.getId()));
        writeByte(o + E_SEXE, (byte) pk.getGenderRatio());
        writeByte(o + E_PAS, (byte) pk.getBreedingInfo().getEggCycles());
        writeByte(o + E_COURBE, pk.getGrowthCurve().toByte());
        writeByte(o + E_TALENTS, (byte) hack.talentJeu(pk.getAbility1()));
        writeByte(o + E_TALENTS + 1, (byte) hack.talentJeu(pk.getAbility2()));
        writeByte(o + E_TALENT_CACHE, (byte) hack.talentJeu(pk.getAbility3()));
    }

    @Override
    public void saveSpeciesStats() {
        for (Species pk : especes()) {
            if (!pk.getName().equals(nomsEspeces.get(pk.getNumber()))) {
                writeFixedLengthString(pk.getName(), nom(pk), romEntry.getIntValue("PokemonNameLength"));
            }
            ecrireStats(pk, fiche(pk));
        }
        writeEvolutions();
    }

    // ---- Types : ceux d'avant, et la Fée tout au bout d'une table carrée

    private static final int TYPES = 24, FEE = 23, MYSTERE = 9, DERNIER_TYPE = 17;
    /** Dans la table, rien n'est « normal ». */
    private static final int NEUTRE = 0, NUL = 1, MOITIE = 5, DOUBLE = 20;

    @Override
    Type typeLu(int octet) {
        return octet == FEE ? Type.FAIRY : HackGen3.type(octet);
    }

    @Override
    byte octetDe(Type type) {
        return type == Type.FAIRY ? FEE : HackGen3.octet(type);
    }

    private int caseDeType(int attaque, int defense) {
        return romEntry.getIntValue("TypeEffectivenessOffset") + attaque * TYPES + defense;
    }

    @Override
    public TypeTable getTypeTable() {
        TypeTable table = new TypeTable(Type.getAllTypes(6));
        int[] types = IntStream.rangeClosed(0, FEE).filter(t -> t <= DERNIER_TYPE && t != MYSTERE || t == FEE).toArray();
        for (int a : types) {
            for (int d : types) {
                table.setEffectiveness(typeLu(a), typeLu(d), switch (rom[caseDeType(a, d)]) {
                    case NEUTRE -> Effectiveness.NEUTRAL;
                    case NUL -> Effectiveness.ZERO;
                    case MOITIE -> Effectiveness.HALF;
                    case DOUBLE -> Effectiveness.DOUBLE;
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
                writeByte(caseDeType(octetDe(a), octetDe(d)), (byte) switch (table.getEffectiveness(a, d)) {
                    case ZERO -> NUL;
                    case HALF -> MOITIE;
                    case NEUTRAL -> NEUTRE;
                    case DOUBLE -> DOUBLE;
                    default -> throw new IllegalArgumentException("TYPES");
                });
            }
        }
    }

    // ---- Attaques

    private static final int A_TAILLE = 12, A_CATEGORIE = 10;
    private static final int[] DRAPEAU_CONTACT = { 8, 1 };

    private int attaque(int numeroFvx) {
        return romEntry.getIntValue("MoveData") + hack.attaqueJeu(numeroFvx) * A_TAILLE;
    }

    private String nomLong(int numeroFvx) {
        int taille = romEntry.getIntValue("LongMoveNameLength");
        return readFixedLengthString(romEntry.getIntValue("LongMoveNames") + hack.attaqueJeu(numeroFvx) * taille, taille);
    }

    @Override
    public void loadMoves() {
        int court = romEntry.getIntValue("MoveNames"), taille = romEntry.getIntValue("MoveNameLength");
        moves = new Move[romEntry.getIntValue("MoveCount") + 1];
        nomsAttaques = new String[moves.length];
        for (int i : hack.attaquesPresentes()) {
            int o = attaque(i);
            Move a = new Move();
            a.number = a.internalId = i;
            a.name = nomsAttaques[i] = readFixedLengthString(court + hack.attaqueJeu(i) * taille, taille);
            a.effectIndex = octet(o);
            a.power = octet(o + 1);
            a.type = typeLu(rom[o + 2]);
            a.hitratio = octet(o + 3);
            a.pp = octet(o + 4);
            a.target = octet(o + 6);
            a.priority = rom[o + 7];
            a.makesContact = (rom[o + DRAPEAU_CONTACT[0]] & DRAPEAU_CONTACT[1]) != 0;
            a.isSoundMove = Gen3Constants.soundMoves.contains(i);
            a.category = switch (rom[o + A_CATEGORIE]) {
                case 0 -> MoveCategory.PHYSICAL;
                case 1 -> MoveCategory.SPECIAL;
                default -> MoveCategory.STATUS;
            };
            a.hitCount = GlobalConstants.normalMultihitMoves.contains(i) ? 3 : GlobalConstants.doubleHitMoves.contains(i) ? 2
                    : i == MoveIDs.tripleKick ? 2.71 : 1;
            if (i == MoveIDs.swift) perfectAccuracy = (int) a.hitratio;
            moves[i] = a;
        }
    }

    @Override
    public void saveMoves() {
        int court = romEntry.getIntValue("MoveNames"), taille = romEntry.getIntValue("MoveNameLength");
        int longs = romEntry.getIntValue("LongMoveNames"), tailleLong = romEntry.getIntValue("LongMoveNameLength");
        for (int i : hack.attaquesPresentes()) {
            int o = attaque(i), jeu = hack.attaqueJeu(i);
            Move a = moves[i];
            writeByte(o + 1, (byte) a.power);
            if (typeLu(rom[o + 2]) != a.type) writeByte(o + 2, octetDe(a.type));
            writeByte(o + 3, (byte) Math.clamp(Math.round(a.hitratio), 0, 100));
            writeByte(o + 4, (byte) a.pp);
            writeByte(o + A_CATEGORIE, (byte) a.category.ordinal());
            if (a.name.equals(nomsAttaques[i])) continue;
            writeFixedLengthString(a.name, court + jeu * taille, taille);
            writeFixedLengthString(a.name, longs + jeu * tailleLong, tailleLong);
            nomsAttaques[i] = a.name;
        }
    }

    @Override
    public List<Integer> getIllegalMoves() {
        return IntStream.range(1, moves.length).filter(i -> moves[i] == null).boxed().collect(java.util.stream.Collectors.toList());
    }

    /** FVX n'attend pas de trou : une attaque absente du hack a une fiche vide, et reste interdite. */
    @Override
    public List<Move> getMoves() {
        List<Move> toutes = new ArrayList<>(Arrays.asList(moves));
        for (int i : getIllegalMoves()) {
            Move vide = new Move();
            vide.number = vide.internalId = i;
            vide.name = "";
            vide.type = Type.NORMAL;
            vide.category = MoveCategory.STATUS;
            toutes.set(i, vide);
        }
        return toutes;
    }

    // ---- Attaques apprises, en montant de niveau et par les œufs

    private static final int APPRISE = 3;
    private static final byte[] FIN_APPRISES = { 0, 0, (byte) 0xFF };

    private int apprises(Species pk) {
        return romEntry.getIntValue("PokemonMovesets") + interne(pk) * 4;
    }

    @Override
    public Map<Integer, List<MoveLearnt>> getMovesLearnt() {
        Map<Integer, List<MoveLearnt>> toutes = new TreeMap<>();
        for (Species pk : especes()) {
            List<MoveLearnt> liste = new ArrayList<>();
            for (int o = readPointer(apprises(pk)); readWord(o) != 0 || octet(o + 2) != 0xFF; o += APPRISE) {
                liste.add(new MoveLearnt(hack.attaqueFvx(readWord(o)), octet(o + 2)));
            }
            toutes.put(pk.getNumber(), liste);
        }
        return toutes;
    }

    @Override
    public void setMovesLearnt(Map<Integer, List<MoveLearnt>> toutes) {
        for (Species pk : especes()) {
            // Celles de l'évolution, au niveau 0, d'abord : FVX met parfois les attaques de départ devant elles.
            List<MoveLearnt> liste = toutes.get(pk.getNumber()).stream().sorted(Comparator.comparing(a -> a.level != 0)).toList();
            byte[] octets = new byte[(liste.size() + 1) * APPRISE];
            for (int i = 0; i < liste.size(); i++) {
                writeWord(octets, i * APPRISE, hack.attaqueJeu(liste.get(i).move));
                octets[i * APPRISE + 2] = (byte) liste.get(i).level;
            }
            System.arraycopy(FIN_APPRISES, 0, octets, liste.size() * APPRISE, APPRISE);
            ecrireAilleurs(apprises(pk), octets);
        }
    }

    /** Une espèce, puis ses attaques : tout à la suite, dans l'ordre du jeu. */
    private static final int ESPECE_OEUF = 20000, FIN = 0xFFFF;

    @Override
    public Map<Integer, List<Integer>> getEggMoves() {
        Map<Integer, List<Integer>> toutes = new TreeMap<>();
        List<Integer> liste = new ArrayList<>();
        for (int o = romEntry.getIntValue("EggMoves"); readWord(o) != FIN; o += 2) {
            int mot = readWord(o);
            if (mot < ESPECE_OEUF) {
                liste.add(hack.attaqueFvx(mot));
                continue;
            }
            liste = new ArrayList<>();
            if (pokesInternal[mot - ESPECE_OEUF] != null) toutes.putIfAbsent(internalToPokedex[mot - ESPECE_OEUF], liste);
        }
        return toutes;
    }

    @Override
    public void setEggMoves(Map<Integer, List<Integer>> toutes) {
        // FVX garde le nombre d'attaques de chacun : elles reprennent la place des anciennes.
        List<Integer> liste = null;
        int rang = 0;
        for (int o = romEntry.getIntValue("EggMoves"); readWord(o) != FIN; o += 2) {
            int mot = readWord(o);
            if (mot >= ESPECE_OEUF) {
                liste = toutes.get(internalToPokedex[mot - ESPECE_OEUF]);
                rang = 0;
            } else if (liste != null && rang < liste.size()) {
                writeWord(o, hack.attaqueJeu(liste.get(rang++)));
            }
        }
    }

    // ---- CT et tuteurs

    private static final int O_DESCRIPTION = 20, TAILLE_NOM_OBJET = 14, COMPATIBILITE = 16;

    private List<Integer> lireMachines(int debut, int nombre) {
        return IntStream.range(debut, debut + nombre).map(i -> hack.attaqueFvx(readWord(romEntry.getIntValue("TmMoves") + i * 2)))
                .boxed().collect(java.util.stream.Collectors.toList());
    }

    @Override
    public int getTMCount() {
        return romEntry.getIntValue("TmCount");
    }

    @Override
    public int getHMCount() {
        return romEntry.getIntValue("HmCount");
    }

    @Override
    public List<Integer> getTMMoves() {
        return lireMachines(0, getTMCount());
    }

    @Override
    public List<Integer> getHMMoves() {
        return lireMachines(getTMCount(), getHMCount());
    }

    private int imageObjet(int objetJeu) {
        return romEntry.getIntValue("ItemImages") + objetJeu * 8;
    }

    @Override
    public void setTMMoves(List<Integer> voulues) {
        List<Integer> avant = getTMMoves();
        Map<Type, Integer> couleurs = new HashMap<>();
        for (int i = 0; i < avant.size(); i++) {
            couleurs.putIfAbsent(typeLu(rom[attaque(avant.get(i)) + 2]), readPointer(imageObjet(objetJeu(premiereCT() + i)) + 4));
        }
        for (int i = 0; i < avant.size(); i++) {
            int neuve = voulues.get(i), objet = objetJeu(premiereCT() + i);
            if (neuve == avant.get(i)) continue;
            writeWord(romEntry.getIntValue("TmMoves") + i * 2, hack.attaqueJeu(neuve));
            writeLong(romEntry.getIntValue("ItemData") + objet * romEntry.getIntValue("ItemEntrySize") + O_DESCRIPTION,
                    readLong(romEntry.getIntValue("MoveDescriptions") + (hack.attaqueJeu(neuve) - 1) * 4));
            Integer couleur = couleurs.get(moves[neuve].type);
            if (couleur != null) writePointer(imageObjet(objet) + 4, couleur);
        }
        reecrireTextes(true, avant, voulues);
    }

    /** Les places où un tuteur enseigne quelque chose : deux sont vides. */
    private int[] placesTuteurs() {
        return IntStream.range(0, romEntry.getIntValue("MoveTutorMoves"))
                .filter(i -> readWord(romEntry.getIntValue("MoveTutorData") + i * 2) != 0).toArray();
    }

    @Override
    public List<Integer> getMoveTutorMoves() {
        return Arrays.stream(placesTuteurs()).map(i -> hack.attaqueFvx(readWord(romEntry.getIntValue("MoveTutorData") + i * 2)))
                .boxed().collect(java.util.stream.Collectors.toList());
    }

    @Override
    public void setMoveTutorMoves(List<Integer> voulues) {
        List<Integer> avant = getMoveTutorMoves();
        int[] places = placesTuteurs();
        for (int i = 0; i < places.length; i++) {
            writeWord(romEntry.getIntValue("MoveTutorData") + places[i] * 2, hack.attaqueJeu(voulues.get(i)));
        }
        reecrireTextes(false, avant, voulues);
    }

    private static final int LARGEUR_TEXTE = 36;

    /** Les phrases et les menus où le nom d'une attaque enseignée est écrit en toutes lettres. */
    private void reecrireTextes(boolean ct, List<Integer> avant, List<Integer> apres) {
        int[] places = ct ? IntStream.range(0, avant.size()).toArray() : placesTuteurs();
        Map<Integer, Map<String, String>> parTexte = new TreeMap<>();
        for (HackGen3.Texte t : hack.textes) {
            int rang = t.ct() == ct ? Arrays.binarySearch(places, t.rang()) : -1;
            if (rang < 0 || Objects.equals(avant.get(rang), apres.get(rang))) continue;
            Map<String, String> noms = parTexte.computeIfAbsent(t.pointeur(), k -> new TreeMap<>(Comparator.reverseOrder()));
            noms.put(nomLong(avant.get(rang)), nomLong(apres.get(rang)));
            noms.put(nomsAttaques[avant.get(rang)], nomLong(apres.get(rang)));
        }
        parTexte.forEach((pointeur, noms) -> {
            String texte = readVariableLengthString(readPointer(pointeur));
            String neuf = noms.containsKey(texte) ? noms.get(texte)
                    : RomFunctions.formatTextWithReplacements(texte, noms, "\\n", "\\l", "\\p", LARGEUR_TEXTE, s -> translateString(s).length);
            byte[] lettres = translateString(neuf), octets = Arrays.copyOf(lettres, lettres.length + 1);
            octets[lettres.length] = Gen3Constants.textTerminator;
            ecrireAilleurs(pointeur, octets);
        });
    }

    private Map<Species, boolean[]> lireCompatibilite(int table, int[] places) {
        Map<Species, boolean[]> compat = new TreeMap<>();
        for (Species pk : especes()) {
            int o = table + interne(pk) * COMPATIBILITE;
            boolean[] oui = new boolean[places.length + 1];
            for (int i = 0; i < places.length; i++) oui[i + 1] = (rom[o + places[i] / 8] >> places[i] % 8 & 1) != 0;
            compat.put(pk, oui);
        }
        return compat;
    }

    private void ecrireCompatibilite(int table, int[] places, Map<Species, boolean[]> compat) {
        compat.forEach((pk, oui) -> {
            int o = table + interne(pk) * COMPATIBILITE;
            for (int i = 0; i < places.length; i++) {
                int bit = 1 << places[i] % 8, ou = o + places[i] / 8;
                writeByte(ou, (byte) (oui[i + 1] ? rom[ou] | bit : rom[ou] & ~bit));
            }
        });
    }

    private int[] placesMachines() {
        return IntStream.range(0, getTMCount() + getHMCount()).toArray();
    }

    @Override
    public Map<Species, boolean[]> getTMHMCompatibility() {
        return lireCompatibilite(romEntry.getIntValue("PokemonTMHMCompat"), placesMachines());
    }

    @Override
    public void setTMHMCompatibility(Map<Species, boolean[]> compat) {
        ecrireCompatibilite(romEntry.getIntValue("PokemonTMHMCompat"), placesMachines(), compat);
    }

    @Override
    public Map<Species, boolean[]> getMoveTutorCompatibility() {
        return lireCompatibilite(romEntry.getIntValue("TutorCompat"), placesTuteurs());
    }

    @Override
    public void setMoveTutorCompatibility(Map<Species, boolean[]> compat) {
        ecrireCompatibilite(romEntry.getIntValue("TutorCompat"), placesTuteurs(), compat);
    }

    // ---- Évolutions : seize par espèce, Méga-Évolutions comprises

    private static final int V_TAILLE = 8, V_NOMBRE = 16, V_MEGA = 0xFE, V_PIERRE = 7, V_ATTAQUE = 26, V_COEQUIPIER = 27, V_FEMELLE = 0xFE;
    private static final EvolutionType[] METHODES = { null, EvolutionType.HAPPINESS, EvolutionType.HAPPINESS_DAY,
        EvolutionType.HAPPINESS_NIGHT, EvolutionType.LEVEL, EvolutionType.TRADE, EvolutionType.TRADE_ITEM, EvolutionType.STONE,
        EvolutionType.LEVEL_ATTACK_HIGHER, EvolutionType.LEVEL_ATK_DEF_SAME, EvolutionType.LEVEL_DEFENSE_HIGHER,
        EvolutionType.LEVEL_LOW_PV, EvolutionType.LEVEL_HIGH_PV, EvolutionType.LEVEL_CREATE_EXTRA, EvolutionType.LEVEL_IS_EXTRA,
        EvolutionType.HIGH_BEAUTY, EvolutionType.LEVEL_RAIN, EvolutionType.FAIRY_AFFECTION, EvolutionType.LEVEL_WITH_DARK,
        EvolutionType.MAGNETIC_FIELD, EvolutionType.LEVEL_MALE_ONLY, EvolutionType.LEVEL_FEMALE_ONLY, EvolutionType.LEVEL_NIGHT,
        EvolutionType.LEVEL_DAY, EvolutionType.ITEM_NIGHT, EvolutionType.ITEM_DAY, EvolutionType.WITH_MOVE,
        EvolutionType.WITH_OTHER, EvolutionType.LEVEL_DUSK };

    /** Une évolution telle que le jeu la range. */
    private record Brute(int methode, int detail, int cible, int plus) { }

    private final Map<Species, List<Evolution>> evolutionsLues = new IdentityHashMap<>();
    /** Un exemple de chaque façon d'évoluer, pour en écrire une là où il n'y en avait pas. */
    private final Map<List<Object>, Brute> modeles = new HashMap<>();

    /** La façon d'évoluer de FVX, et son détail. Null : rien que FVX doive connaître. */
    private Map.Entry<EvolutionType, Integer> facon(Brute b) {
        if (b.methode == 0 || b.methode == V_MEGA) return null;
        // La nature de Toxizap et l'heure de Rocabot : un niveau suffit à FVX.
        EvolutionType type = b.methode < METHODES.length ? METHODES[b.methode] : EvolutionType.LEVEL;
        if (b.methode == V_PIERRE && b.plus == V_FEMELLE) type = EvolutionType.STONE_FEMALE_ONLY;
        int detail = switch (b.methode) {
            case V_ATTAQUE -> hack.attaqueFvx(b.detail);
            case V_COEQUIPIER -> internalToPokedex[b.detail];
            default -> type.usesItem() ? objetFvx(b.detail) : type == EvolutionType.FAIRY_AFFECTION || type == EvolutionType.MAGNETIC_FIELD ? 0 : b.detail;
        };
        return Map.entry(type, detail);
    }

    private int evolutions(Species pk) {
        return romEntry.getIntValue("PokemonEvolutions") + interne(pk) * V_NOMBRE * V_TAILLE;
    }

    private List<Brute> lireBrutes(Species pk) {
        int debut = evolutions(pk);
        return IntStream.range(0, V_NOMBRE).map(i -> debut + i * V_TAILLE).filter(o -> readWord(o) != 0)
                .mapToObj(o -> new Brute(readWord(o), readWord(o + 2), readWord(o + 4), readWord(o + 6))).toList();
    }

    @Override
    void lireEvolutions(int table) {
        evolutionsLues.clear();
        for (Species pk : especes()) {
            for (Brute b : lireBrutes(pk)) {
                Map.Entry<EvolutionType, Integer> facon = facon(b);
                Species cible = pokesInternal[b.cible];
                if (facon == null || cible == null) continue;
                modeles.putIfAbsent(List.of(facon.getKey(), facon.getValue()), b);
                Evolution evo = new Evolution(pk, cible, facon.getKey(), facon.getValue());
                if (pk.getEvolutionsFrom().contains(evo)) continue;
                pk.getEvolutionsFrom().add(evo);
                cible.getEvolutionsTo().add(evo);
            }
            evolutionsLues.put(pk, pk.getEvolutionsFrom().stream().map(Evolution::new).toList());
        }
    }

    @Override
    void writeEvolutions() {
        for (Species pk : especes()) {
            List<Evolution> voulues = List.copyOf(pk.getEvolutionsFrom());
            if (Gen3Recent.memes(voulues, evolutionsLues.getOrDefault(pk, List.of()))) continue;
            List<Brute> avant = new ArrayList<>(lireBrutes(pk)), neuves = new ArrayList<>();
            avant.stream().filter(b -> facon(b) == null).forEach(neuves::add);
            avant.removeAll(neuves);
            for (Evolution evo : voulues) {
                if (neuves.size() == V_NOMBRE) break;
                Brute trouvee = avant.stream().filter(b -> Map.entry(evo.getType(), evo.getExtraInfo()).equals(facon(b))).findFirst().orElse(null);
                if (trouvee != null) avant.remove(trouvee);
                else trouvee = nouvelle(evo);
                neuves.add(new Brute(trouvee.methode, trouvee.detail, interne(evo.getTo()), trouvee.plus));
            }
            byte[] octets = new byte[V_NOMBRE * V_TAILLE];
            for (int i = 0; i < neuves.size(); i++) {
                Brute b = neuves.get(i);
                int[] mots = { b.methode, b.detail, b.cible, b.plus };
                for (int m = 0; m < mots.length; m++) writeWord(octets, i * V_TAILLE + m * 2, mots[m]);
            }
            writeBytes(evolutions(pk), octets);
            evolutionsLues.put(pk, voulues.stream().map(Evolution::new).toList());
        }
    }

    /** Une façon d'évoluer que l'espèce n'avait pas. */
    private Brute nouvelle(Evolution evo) {
        Brute modele = modeles.get(List.of(evo.getType(), evo.getExtraInfo()));
        if (modele != null) return modele;
        if (evo.getType() == EvolutionType.STONE_FEMALE_ONLY) return new Brute(V_PIERRE, objetJeu(evo.getExtraInfo()), 0, V_FEMELLE);
        int methode = Arrays.asList(METHODES).indexOf(evo.getType());
        if (methode < 1) throw new IllegalStateException("Évolution impossible dans ce hack : " + evo.getType());
        return new Brute(methode, evo.getType().usesItem() ? objetJeu(evo.getExtraInfo()) : evo.getExtraInfo(), 0, 0);
    }

    @Override
    public List<String> getLocationNamesForEvolution(EvolutionType type) {
        return List.of(type == EvolutionType.MAGNETIC_FIELD ? "Power Plant" : "Special");
    }

    @Override
    public void makeEvolutionsEasier(boolean avecAutre, boolean niveauxEstimes) {
        // Le moteur refait ces règles : la valeur d'origine, encore dans la ROM, ne sert plus.
    }

    // ---- Objets

    private static final int O_PRIX = 16;

    @Override
    String nomObjet(int o) {
        return readFixedLengthString(o, TAILLE_NOM_OBJET).trim();
    }

    @Override
    public List<Item> objetsDuJeu() {
        return IntStream.rangeClosed(0, romEntry.getIntValue("ItemCount")).mapToObj(i -> items.get(objetFvx(i))).collect(java.util.stream.Collectors.toList());
    }

    private int prix(int objet) {
        return romEntry.getIntValue("ItemData") + objet * romEntry.getIntValue("ItemEntrySize") + O_PRIX;
    }

    @Override
    public List<Integer> getShopPrices() {
        List<Integer> tous = new ArrayList<>(Collections.nCopies(items.size(), 0));
        for (int i = 1; i <= romEntry.getIntValue("ItemCount"); i++) tous.set(objetFvx(i), readWord(prix(i)));
        return tous;
    }

    @Override
    public void setShopPrices(List<Integer> tous) {
        if (tous.size() != items.size()) throw new IllegalArgumentException("prix : " + tous.size());
        for (int i = 1; i <= romEntry.getIntValue("ItemCount"); i++) writeWord(prix(i), tous.get(objetFvx(i)));
    }

    /** Dix tranches de niveaux : neuf objets courants qui avancent d'un rang à chaque fois, et deux rares. */
    private static final int[] CHANCES = { 30, 10, 10, 10, 10, 10, 10, 4, 4 };
    private static final int COURANTS = 18, TRANCHES = 10;

    private int ramasse(int i) {
        return i < COURANTS ? romEntry.getIntValue("PickupTable") + i * 2 : romEntry.getIntValue("PickupRareTable") + (i - COURANTS) * 2;
    }

    @Override
    public List<PickupItem> getPickupItems() {
        List<PickupItem> lus = new ArrayList<>();
        for (int i = 0; i < romEntry.getIntValue("PickupItemCount"); i++) lus.add(new PickupItem(items.get(objetFvx(readWord(ramasse(i))))));
        for (int t = 0; t < TRANCHES; t++) {
            for (int i = 0; i < CHANCES.length; i++) lus.get(t + i).getProbabilities()[t] = CHANCES[i];
            for (int i = 0; i < 2; i++) lus.get(COURANTS + t + i).getProbabilities()[t] = 1;
        }
        return lus;
    }

    @Override
    public void setPickupItems(List<PickupItem> objets) {
        for (int i = 0; i < objets.size(); i++) writeWord(ramasse(i), objetJeu(objets.get(i).getItem().getId()));
    }

    // ---- Cartes et objets par terre

    private static final int C_REGION = 0x14, PREMIERE_REGION = 0x58, CACHE_TAILLE = 12, CACHE_OBJET = 8;

    @Override
    void determineMapBankSizes() {
        int[] tailles = romEntry.getArrayValue("MapGroupSizes");
        romEntry.putIntValue("MapBankCount", tailles.length);
        romEntry.putArrayValue("MapBankSizes", tailles);
    }

    private boolean utile(int groupe, int carte) {
        return Arrays.binarySearch(romEntry.getArrayValue("MapsUsed"), groupe << 8 | carte) >= 0;
    }

    private String region(int numero) {
        int texte = numero < PREMIERE_REGION ? -1 : readPointer(romEntry.getIntValue("MapLabels") + (numero - PREMIERE_REGION) * 4, true);
        return texte == -1 ? "" : readVariableLengthString(texte);
    }

    @Override
    void preprocessMaps() {
        int[] tailles = romEntry.getArrayValue("MapBankSizes");
        // Les objets visibles sont donnés par un script chacun ; les cachés sont dans la carte.
        itemOffs = new ArrayList<>(Arrays.stream(romEntry.getArrayValue("FieldItemScripts")).boxed().toList());
        mapNames = new String[tailles.length][];
        mapLabelNumbers = new int[tailles.length][];
        for (int groupe = 0; groupe < tailles.length; groupe++) {
            mapNames[groupe] = new String[tailles[groupe]];
            mapLabelNumbers[groupe] = new int[tailles[groupe]];
            int cartes = readPointer(romEntry.getIntValue("MapHeaders") + groupe * 4);
            for (int i = 0; i < tailles[groupe]; i++) {
                int carte = readPointer(cartes + i * 4);
                mapLabelNumbers[groupe][i] = octet(carte + C_REGION);
                mapNames[groupe][i] = region(octet(carte + C_REGION));
                int evenements = readPointer(carte + 4, true);
                if (evenements == -1 || !utile(groupe, i)) continue;
                for (int p = 0; p < octet(evenements + 3); p++) {
                    int o = readPointer(evenements + 16) + p * CACHE_TAILLE, sorte = rom[o + 5];
                    if (sorte >= 5 && sorte <= 7 && readWord(o + CACHE_OBJET) != 0) itemOffs.add(o + CACHE_OBJET);
                }
            }
        }
    }

    // ---- Rencontres : le jour, le soir et la nuit, puis les raids

    private static final int Z_TAILLE = 20, RAID_TAILLE = 30;
    private static final int[] PLACES = { 12, 5, 5, 10 }, NIVEAUX_DE_RAID = { 15, 15, 25, 35, 45, 60, 75 };
    private static final String[] TABLES = { "WildPokemon", "WildPokemonEvening", "WildPokemonNight" }, MOMENTS = { "", " Evening", " Night" };
    private static final String[] SORTES = { " Grass/Cave", " Surfing", " Rock Smash", " Fishing" };
    private static final EncounterType[] TYPES_DE_ZONE = { EncounterType.WALKING, EncounterType.SURFING, EncounterType.INTERACT,
        EncounterType.FISHING };

    private record Zone(String lieu, String moment, int offset, int sorte) { }

    private List<Zone> zones() {
        List<Zone> toutes = new ArrayList<>();
        Set<Integer> vues = new TreeSet<>();
        for (int m = 0; m < TABLES.length; m++) {
            for (int o = romEntry.getIntValue(TABLES[m]); octet(o) != 0xFF; o += Z_TAILLE) {
                int groupe = octet(o), carte = octet(o + 1);
                if (!utile(groupe, carte)) continue;
                for (int s = 0; s < PLACES.length; s++) {
                    int zone = readPointer(o + 4 + s * 4, true);
                    if (zone == -1 || rom[zone] == 0) continue;
                    int lignes = readPointer(zone + 4);
                    // Quelques salles n'ont que des « ? » : personne n'y apparaît.
                    if (IntStream.range(0, PLACES[s]).anyMatch(k -> readWord(lignes + k * 4 + 2) >= pokesInternal.length
                            || pokesInternal[readWord(lignes + k * 4 + 2)] == null) || !vues.add(lignes)) continue;
                    toutes.add(new Zone(mapNames[groupe][carte], MOMENTS[m], zone, s));
                }
            }
        }
        return toutes;
    }

    private static void situer(EncounterArea zone, String lieu) {
        zone.setLocationTag(lieu.toUpperCase(Locale.ROOT).replace('É', 'E').replace('‘', '\''));
    }

    @Override
    public List<EncounterArea> getEncounters(boolean selonHeure) {
        List<EncounterArea> lues = new ArrayList<>();
        for (Zone z : zones()) {
            EncounterArea zone = readEncounterArea(z.offset, PLACES[z.sorte], z.lieu + z.moment + SORTES[z.sorte], TYPES_DE_ZONE[z.sorte]);
            situer(zone, z.lieu);
            lues.add(zone);
        }
        for (HackGen3.Raid r : hack.raids) {
            EncounterArea zone = new EncounterArea();
            zone.setRate(1);
            zone.setDisplayName(r.lieu() + " Raid (" + r.etoiles() + ")");
            zone.setEncounterType(EncounterType.INTERACT);
            for (int i = 0; i < r.nombre(); i++) {
                Species pk = pokesInternal[readWord(r.liste() + i * RAID_TAILLE)];
                Encounter e = new Encounter(pk.getBaseForme(), NIVEAUX_DE_RAID[r.etoiles()]);
                poserForme(e.getSpeciesHolder(), pk);
                e.setMaxLevel(NIVEAUX_DE_RAID[r.etoiles()]);
                zone.add(e);
            }
            situer(zone, r.lieu());
            lues.add(zone);
        }
        return lues;
    }

    @Override
    public List<EncounterArea> getSortedEncounters(boolean selonHeure) {
        List<String> ordre = Gen3Constants.getLocationTagsTraverseOrder(getROMType());
        return getEncounters(selonHeure).stream().sorted(Comparator.comparingInt(z -> {
            int rang = ordre.indexOf(z.getLocationTag());
            return rang < 0 ? ordre.size() : rang;
        })).toList();
    }

    @Override
    public void setEncounters(boolean selonHeure, List<EncounterArea> voulues) {
        List<Zone> ou = zones();
        if (voulues.size() != ou.size() + hack.raids.size()) throw new IllegalArgumentException("zones : " + voulues.size());
        for (int i = 0; i < ou.size(); i++) writeEncounterArea(ou.get(i).offset, PLACES[ou.get(i).sorte], voulues.get(i));
        for (int i = 0; i < hack.raids.size(); i++) {
            HackGen3.Raid r = hack.raids.get(i);
            for (int k = 0; k < r.nombre(); k++) writeWord(r.liste() + k * RAID_TAILLE, interne(voulues.get(ou.size() + i).get(k).getSpecies()));
        }
    }

    // ---- Starters : trois par région, dans l'ordre où le rival prend celui qui suit celui du joueur

    /** Le script range l'espèce dans une variable, puis lit son nom quatre octets plus loin. */
    private static final int STARTER_NOM = 4;

    private boolean memesPartout;

    @Override
    public void memesStartersPartout() {
        memesPartout = true;
    }

    @Override
    public int starterCount() {
        return memesPartout ? 3 : romEntry.getArrayValue("StarterOffsets").length;
    }

    @Override
    public List<Species> getStarters() {
        return Arrays.stream(romEntry.getArrayValue("StarterOffsets")).mapToObj(o -> pokesInternal[readWord(o)]).toList();
    }

    @Override
    public boolean setStarters(List<Species> voulus) {
        int[] ou = romEntry.getArrayValue("StarterOffsets"), rival = romEntry.getArrayValue("StarterRivalOffsets");
        for (int i = 0; i < ou.length; i++) {
            int espece = interne(voulus.get(i % voulus.size()));
            writeWord(ou[i], espece);
            writeWord(ou[i] + STARTER_NOM, espece);
            if (i < rival.length) writeWord(rival[i], espece);
        }
        return true;
    }

    @Override
    public boolean supportsStarterHeldItems() {
        return false;
    }

    // ---- Pokémon fixes et donnés

    @Override
    public List<StaticEncounter> getStaticPokemon() {
        List<StaticEncounter> lus = new ArrayList<>();
        List<StaticPokemon> ici = romEntry.getStaticPokemon();
        List<Integer> oeufs = Arrays.stream(romEntry.getArrayValue("StaticEggPokemonOffsets")).boxed().toList();
        for (int i = 0; i < ici.size(); i++) {
            Species pk = ici.get(i).getPokemon(this);
            StaticEncounter fixe = new StaticEncounter(pk.getBaseForme());
            poserForme(fixe.getSpeciesHolder(), pk);
            fixe.setLevel(ici.get(i).getLevel(rom, 0));
            fixe.setEgg(oeufs.contains(i));
            lus.add(fixe);
        }
        return lus;
    }

    @Override
    public boolean setStaticPokemon(List<StaticEncounter> fixes) {
        List<StaticPokemon> ici = romEntry.getStaticPokemon();
        if (fixes.size() != ici.size()) return false;
        for (int i = 0; i < ici.size(); i++) {
            ici.get(i).setPokemon(this, fixes.get(i).getSpecies());
            ici.get(i).ecrireNiveaux(rom, fixes.get(i).getLevel());
        }
        return true;
    }

    @Override
    public boolean hasStaticAltFormes() {
        return true;
    }

    // ---- Échanges

    private static final int T_TAILLE = 60, T_TAILLE_SURNOM = 12, T_ESPECE = 12, T_IV = 14, T_DRESSEUR = 24, T_OBJET = 40, T_NOM = 43,
        T_TAILLE_NOM = 11, T_VOULU = 56;

    private int troc(int i) {
        return romEntry.getIntValue("TradeTableOffset") + i * T_TAILLE;
    }

    @Override
    public List<InGameTrade> getInGameTrades() {
        List<InGameTrade> lus = new ArrayList<>();
        for (int i = 0; i < romEntry.getIntValue("TradeTableSize"); i++) {
            int o = troc(i);
            Species donnee = pokesInternal[readWord(o + T_ESPECE)];
            InGameTrade t = new InGameTrade(pokesInternal[readWord(o + T_VOULU)].getBaseForme(), donnee.getBaseForme());
            poserForme(t.getGivenSpeciesHolder(), donnee);
            t.setNickname(readFixedLengthString(o, T_TAILLE_SURNOM));
            t.setIVs(IntStream.range(0, 6).map(k -> octet(o + T_IV + k)).toArray());
            t.setOtId(readWord(o + T_DRESSEUR));
            t.setHeldItem(items.get(objetFvx(readWord(o + T_OBJET))));
            t.setOtName(readFixedLengthString(o + T_NOM, T_TAILLE_NOM));
            lus.add(t);
        }
        return lus;
    }

    @Override
    public void setInGameTrades(List<InGameTrade> voulus) {
        for (int i = 0; i < voulus.size(); i++) {
            int o = troc(i);
            InGameTrade t = voulus.get(i);
            if (!t.getNickname().equals(readFixedLengthString(o, T_TAILLE_SURNOM))) writeFixedLengthString(t.getNickname(), o, T_TAILLE_SURNOM);
            writeWord(o + T_ESPECE, interne(t.getGivenSpecies()));
            for (int k = 0; k < 6; k++) writeByte(o + T_IV + k, (byte) t.getIVs()[k]);
            writeWord(o + T_DRESSEUR, t.getOtId());
            writeWord(o + T_OBJET, t.getHeldItem() == null ? 0 : objetJeu(t.getHeldItem().getId()));
            if (!t.getOtName().equals(readFixedLengthString(o + T_NOM, T_TAILLE_NOM))) writeFixedLengthString(t.getOtName(), o + T_NOM, T_TAILLE_NOM);
            if (pokesInternal[readWord(o + T_VOULU)].getBaseForme() != t.getRequestedSpecies()) writeWord(o + T_VOULU, interne(t.getRequestedSpecies()));
        }
    }

    // ---- Dresseurs

    private static final int D_CLASSE = 1, D_NOM = 4, D_DOUBLE = 24, D_NOMBRE = 32, D_EQUIPE = 36;
    private static final int Q_NIVEAU = 2, Q_ESPECE = 4, Q_OBJET = 6, AVEC_ATTAQUES = 1, AVEC_OBJET = 2, TOUT = 3;

    /** Ce qui a été lu : le premier mot est une valeur d'IV, ou le rang d'une répartition (nature, EV, talent). */
    private final Map<TrainerPokemon, Integer> repartitions = new IdentityHashMap<>();
    private final Map<Integer, String> nomsDeClasse = new HashMap<>();
    private final Set<Integer> sansEquipe = new HashSet<>();

    private int dresseur(int i) {
        return romEntry.getIntValue("TrainerData") + i * romEntry.getIntValue("TrainerEntrySize");
    }

    private static int tailleEquipier(int sorte) {
        return (sorte & AVEC_ATTAQUES) == 0 ? 8 : 16;
    }

    /** Les attaques suivent l'objet quand il y en a un, sinon elles prennent sa place. */
    private static int placeAttaques(int sorte) {
        return sorte == TOUT ? 8 : 6;
    }

    @Override
    public void loadTrainerClasses() {
        super.loadTrainerClasses();
        for (int i = 0; i < trainerClasses.size(); i++) nomsDeClasse.put(i, trainerClasses.get(i).getName());
    }

    @Override
    public void saveTrainerClasses() {
        int taille = romEntry.getIntValue("TrainerClassNameLength");
        for (int i = 0; i < trainerClasses.size(); i++) {
            String nom = trainerClasses.get(i).getName();
            if (!nom.equals(nomsDeClasse.get(i))) writeFixedLengthString(nom, romEntry.getIntValue("TrainerClassNames") + i * taille, taille);
        }
    }

    @Override
    public void loadTrainers() {
        trainers.clear();
        sansEquipe.clear();
        for (int i = 1; i < romEntry.getIntValue("TrainerCount"); i++) {
            int o = dresseur(i), sorte = octet(o), equipe = readPointer(o + D_EQUIPE, true);
            Trainer t = new Trainer();
            t.setOffset(o);
            t.setIndex(i);
            t.setTrainerclass(trainerClasses.get(octet(o + D_CLASSE)));
            t.setName(readFixedLengthString(o + D_NOM, romEntry.getIntValue("TrainerNameLength")));
            t.setTag(hack.etiquettes.get(i));
            if (rom[o + D_DOUBLE] != 0) t.getCurrBattleStyle().setStyle(BattleStyle.Style.DOUBLE_BATTLE);
            int nombre = equipe == -1 ? 0 : octet(o + D_NOMBRE), taille = tailleEquipier(sorte);
            if (IntStream.range(0, nombre).anyMatch(k -> pokesInternal[readWord(equipe + k * taille + Q_ESPECE)] == null)) nombre = 0;
            for (int k = 0; k < nombre; k++) t.getPokemon().add(lireEquipier(equipe + k * taille, sorte));
            if (nombre == 0) {
                // FVX compte sur le rang de chaque dresseur et sur une équipe : elle ne sera pas écrite.
                t.getPokemon().add(new TrainerPokemon(speciesList.get(1), 5));
                sansEquipe.add(i);
            }
            trainers.add(t);
        }
    }

    private TrainerPokemon lireEquipier(int o, int sorte) {
        Species pk = pokesInternal[readWord(o + Q_ESPECE)];
        TrainerPokemon tp = new TrainerPokemon(pk.getBaseForme(), readWord(o + Q_NIVEAU));
        poserForme(tp.getSpeciesHolder(), pk);
        tp.setIVs(sorte == TOUT ? 31 : octet(o) * 31 / 255);
        tp.setAbilitySlot(1);
        if ((sorte & AVEC_OBJET) != 0) {
            Item objet = items.get(objetFvx(readWord(o + Q_OBJET)));
            tp.setHeldItem(objet);
            tp.setHasMegaStone(objet != null && hack.formes.values().stream()
                    .anyMatch(f -> f.pierre() > 0 && objetFvx(f.pierre()) == objet.getId()));
        }
        for (int i = 0; i < 4 && (sorte & AVEC_ATTAQUES) != 0; i++) {
            tp.getMoves()[i] = hack.attaqueFvx(readWord(o + placeAttaques(sorte) + i * 2));
        }
        if (Arrays.stream(tp.getMoves()).allMatch(m -> m == 0)) tp.setResetMoves(true);
        repartitions.put(tp, readWord(o));
        return tp;
    }

    private byte[] equipe(Trainer trainer, int avant, int sorte, Map<Integer, List<MoveLearnt>> appris) {
        List<TrainerPokemon> equipe = trainer.getPokemon();
        int taille = tailleEquipier(sorte);
        // Un équipier ajouté par FVX prend la répartition du premier. Son sens change quand la sorte d'équipe change.
        int modele = equipe.stream().map(repartitions::get).filter(Objects::nonNull).findFirst().orElse(0);
        byte[] tout = new byte[equipe.size() * taille];
        for (int i = 0; i < equipe.size(); i++) {
            TrainerPokemon tp = equipe.get(i);
            int o = i * taille;
            writeWord(tout, o, sorte == TOUT && avant != TOUT ? 0 : repartitions.getOrDefault(tp, modele));
            if (sorte != TOUT && tp.getIVs() != (repartitions.getOrDefault(tp, modele) & 0xFF) * 31 / 255) {
                writeWord(tout, o, Math.min(255, 1 + tp.getIVs() * 255 / 31));
            }
            writeWord(tout, o + Q_NIVEAU, tp.getLevel());
            writeWord(tout, o + Q_ESPECE, interne(tp.getSpecies()));
            if ((sorte & AVEC_OBJET) != 0) writeWord(tout, o + Q_OBJET, objetPorte(trainer, tp));
            if ((sorte & AVEC_ATTAQUES) == 0) continue;
            int[] attaques = tp.isResetMoves() || Arrays.stream(tp.getMoves()).allMatch(m -> m == 0)
                    ? getMovesAtLevel(tp.getSpecies(), appris, tp.getLevel()) : tp.getMoves();
            for (int m = 0; m < 4; m++) writeWord(tout, o + placeAttaques(sorte) + m * 2, hack.attaqueJeu(attaques[m]));
        }
        return tout;
    }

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
    public void saveTrainers() {
        Map<Integer, List<MoveLearnt>> appris = getMovesLearnt();
        int tailleNom = romEntry.getIntValue("TrainerNameLength");
        for (Trainer t : trainers) {
            if (sansEquipe.contains(t.getIndex())) continue;
            int o = dresseur(t.getIndex()), avant = octet(o), sorte = avant;
            if (t.getPokemon().stream().anyMatch(tp -> tp.getHeldItem() != null)) sorte |= AVEC_OBJET;
            if (t.getPokemon().stream().anyMatch(tp -> !tp.isResetMoves() && Arrays.stream(tp.getMoves()).anyMatch(m -> m != 0))) sorte |= AVEC_ATTAQUES;
            byte[] equipe = equipe(t, avant, sorte, appris);
            if (!t.getName().equals(readFixedLengthString(o + D_NOM, tailleNom))) writeFixedLengthString(t.getName(), o + D_NOM, tailleNom);
            if (t.isForcedDoubleBattle()) {
                writeByte(o + D_DOUBLE, (byte) (t.getCurrBattleStyle().getStyle() == BattleStyle.Style.DOUBLE_BATTLE ? 1 : 0));
            }
            writeByte(o, (byte) sorte);
            writeByte(o + D_NOMBRE, (byte) t.getPokemon().size());
            ecrireAilleurs(o + D_EQUIPE, equipe);
        }
    }

    /** La huitième arène est celle de Sandra, et non plus celle de Giovanni. */
    @Override
    public Map<String, Type> getGymAndEliteTypeThemes() {
        Map<String, Type> themes = new HashMap<>(Gen3Constants.gymAndEliteThemesFRLG);
        themes.put("GYM8", Type.DRAGON);
        return themes;
    }

    // ---- Talents et divers

    @Override
    public int highestAbilityIndex() {
        return romEntry.getIntValue("AbilityCount");
    }

    @Override
    public String abilityName(int numero) {
        int jeu = numero == 0 ? 0 : hack.talentJeuOuZero(numero), taille = romEntry.getIntValue("AbilityNameLength");
        return numero != 0 && jeu == 0 ? "" : readFixedLengthString(romEntry.getIntValue("AbilityNames") + jeu * taille, taille);
    }

    /** Le moteur a fondu en un seul les talents au même effet : Coque Armure n'y est plus que le nom d'Armurbaston. */
    @Override
    public Map<Integer, List<Integer>> getAbilityVariations() {
        Map<Integer, List<Integer>> toutes = new HashMap<>();
        Gen7Constants.abilityVariations.forEach((talent, copies) ->
                toutes.put(talent, copies.stream().filter(c -> hack.talentJeuOuZero(c) != 0).toList()));
        toutes.values().removeIf(List::isEmpty);
        return toutes;
    }

    @Override
    public List<Integer> getUselessAbilities() {
        List<Integer> inutiles = new ArrayList<>(Gen7Constants.uselessAbilities);
        inutiles.addAll(HackGen3.talentsExclus(talentsPortes, highestAbilityIndex()));
        inutiles.addAll(Arrays.stream(romEntry.getArrayValue("BoundAbilities")).boxed().toList());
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
        // « si les chances dépassent 254, c'est capturé » : sans ce saut, elles les dépassent toujours.
        writeWord(romEntry.getIntValue("CatchBranch"), 0);
    }
}
