// Ce que FVX ne sait pas faire : mélanger les bâtiments et les dialogues.
// Format des portes de la génération 7, relevé sur le jeu puis vérifié (678 portes, chaque destination
// existe, 665 aller-retour exacts) :
// carte n = fichier 11n de l'archive des cartes, paquet « ED », section 2, un bloc par zone : nombre de
// portes, puis 88 octets par porte.
//   +36 drapeau, +44 n° de la porte, +48 n° de la porte d'en face, +52 zone, +54 zone d'en face, +56
// genre (1 bâtiment, 9 sa sortie)
import com.uprfvx.romio.ctr.GARCArchive;
import com.uprfvx.romio.romhandlers.Abstract3DSRomHandler;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.*;

final class Monde {

    private static final int TAILLE = 88,
        PIECES_MAX = 5;
    /** Première zone de chaque île : Mele-Mele, Akala, Ula-Ula, Poni, puis Æther et la suite. */
    private static final int[] ILES = { 0, 80, 164, 264, 301 };

    static GARCArchive garc(RomHandler handler, String chemin, boolean brut) throws Exception {
        Method methode = Abstract3DSRomHandler.class.getDeclaredMethod(
            "readGARC",
            String.class,
            boolean.class
        );
        methode.setAccessible(true);
        return (GARCArchive) methode.invoke(handler, chemin, brut);
    }

    private static void ecrire(RomHandler handler, String chemin, GARCArchive archive) throws Exception {
        Method methode = Abstract3DSRomHandler.class.getDeclaredMethod(
            "writeGARC",
            String.class,
            GARCArchive.class
        );
        methode.setAccessible(true);
        methode.invoke(handler, chemin, archive);
    }

    private static GARCArchive champ(RomHandler handler, String nom) throws Exception {
        Field attribut = handler.getClass().getDeclaredField(nom);
        attribut.setAccessible(true);
        return (GARCArchive) attribut.get(handler);
    }

    /** Valeur de la fiche du jeu dans FVX. */
    static Object fiche(RomHandler handler, String methode, String cle) throws Exception {
        // Le lecteur d'un hack peut descendre de celui de son jeu.
        Class<?> lecteur = handler.getClass();
        while (Arrays.stream(lecteur.getDeclaredFields()).noneMatch(f -> f.getName().equals("romEntry"))) lecteur = lecteur.getSuperclass();
        Field attribut = lecteur.getDeclaredField("romEntry");
        attribut.setAccessible(true);
        Object e = attribut.get(handler);
        for (Class<?> k = e.getClass(); k != null; k = k.getSuperclass()) {
            for (Method m : k.getDeclaredMethods()) {
                if (
                    m.getName().equals(methode) &&
                    Arrays.equals(m.getParameterTypes(), new Class<?>[] { String.class })
                ) {
                    m.setAccessible(true);
                    return m.invoke(e, cle);
                }
            }
        }
        throw new NoSuchMethodException(methode);
    }

    private static void p16(byte[] octets, int o, int v) {
        octets[o] = (byte) v;
        octets[o + 1] = (byte) (v >> 8);
    }

    /**
     * Une porte et l'endroit du fichier où sa destination est écrite. « maison » : elle ressemble à
     * l'entrée ou à la sortie d'un bâtiment.
     */
    private record Porte(
        int fichier,
        int posZone,
        int posNum,
        int zone,
        int num,
        int versZone,
        int versNum,
        boolean entree,
        boolean sortie
    ) {
        long cle() {
            return ((long) zone << 32) | num;
        }

        long vers() {
            return ((long) versZone << 32) | versNum;
        }
    }

    /** Un bâtiment vu de dehors : ses portes d'entrée (parfois plusieurs côte à côte) et ses sorties. */
    private record Batiment(List<Porte> dehors, List<Porte> dedans, Set<Integer> pieces) {
        int zone() {
            return dehors.get(0).zone;
        }
    }

    static String portes(RomHandler handler, String mode, long seed) throws Exception {
        if (mode.equals("origine")) return "";
        if (!mode.equals("ville") && !mode.equals("ile")) {
            throw new IllegalArgumentException("portes : " + mode);
        }
        boolean sept = handler.generationOfPokemon() == 7;
        String chemin = (String) fiche(handler, "getFile", "WildPokemon");
        GARCArchive archive = sept ? champ(handler, "encounterGarc") : garc(handler, chemin, false);
        Map<Integer, byte[]> cartes = new TreeMap<>();
        Map<Long, Porte> portes = new LinkedHashMap<>();
        if (sept) lire7(archive, cartes, portes);
        else lire6(archive, cartes, portes);
        Map<Integer, List<Porte>> parZone = new HashMap<>();
        for (Porte porte : portes.values()) {
            if (!portes.containsKey(porte.vers())) {
                throw new IllegalStateException("Porte sans destination, zone " + porte.zone);
            }
            parZone.computeIfAbsent(porte.zone, x -> new ArrayList<>()).add(porte);
        }
        // Seulement les bâtiments en cul-de-sac, sans verrou : aucun chemin ne passe à travers, rien ne
        // peut être coupé.
        List<Batiment> bats = new ArrayList<>();
        Set<Integer> interieur = new HashSet<>();
        Set<Long> vus = new HashSet<>();
        for (Porte p : portes.values()) {
            if (!p.entree || p.zone == p.versZone || !vus.add(((long) p.zone << 32) | p.versZone)) continue;
            Set<Integer> pieces = new TreeSet<>(List.of(p.versZone));
            Deque<Integer> file = new ArrayDeque<>(pieces);
            while (!file.isEmpty() && pieces.size() <= PIECES_MAX)
                for (Porte x : parZone.getOrDefault(file.pop(), List.of())) {
                    if (x.versZone != p.zone && pieces.add(x.versZone)) file.push(x.versZone);
                }
            if (pieces.size() > PIECES_MAX) continue;
            List<Porte> dehors = new ArrayList<>(),
                dedans = new ArrayList<>();
            for (Porte x : parZone.get(p.zone)) {
                if (pieces.contains(x.versZone)) dehors.add(x);
            }
            for (int z : pieces) {
                for (Porte x : parZone.getOrDefault(z, List.of())) {
                    if (x.versZone == p.zone) dedans.add(x);
                }
            }
            // Une seule arrivée de chaque côté : sinon c'est un passage, pas un bâtiment.
            if (
                dedans.isEmpty() ||
                dehors.stream().map(Porte::vers).distinct().count() != 1 ||
                dedans.stream().map(Porte::vers).distinct().count() != 1
            ) continue;
            interieur.addAll(pieces);
            if (dehors.stream().allMatch(Porte::entree) && dedans.stream().allMatch(Porte::sortie)) {
                bats.add(new Batiment(dehors, dedans, pieces));
            }
        }
        bats.removeIf(batiment -> interieur.contains(batiment.zone()));
        Map<Integer, List<Batiment>> groupes = new TreeMap<>();
        for (Batiment b : bats) {
            int cle = b.zone();
            if (mode.equals("ile")) {
                int i = 0;
                while (sept && i + 1 < ILES.length && cle >= ILES[i + 1]) i++;
                cle = i;
            }
            groupes.computeIfAbsent(cle, x -> new ArrayList<>()).add(b);
        }
        Random hasard = new Random(seed ^ 0x506F72746573L);
        StringBuilder sortie = new StringBuilder("\n--Bâtiments mélangés--\n");
        int n = 0;
        for (List<Batiment> l : groupes.values()) {
            if (l.size() < 2) continue;
            // Mélange de Sattolo : une seule boucle, donc aucun bâtiment ne reste à sa place.
            List<Batiment> m = new ArrayList<>(l);
            for (int i = m.size() - 1; i > 0; i--) {
                Collections.swap(m, i, hasard.nextInt(i));
            }
            for (int i = 0; i < l.size(); i++) {
                Batiment a = l.get(i),
                    b = m.get(i);
                long arrivee = b.dehors.get(0).vers(),
                    retour = a.dedans.get(0).vers();
                for (Porte p : a.dehors) {
                    viser(cartes, p, arrivee);
                }
                for (Porte p : b.dedans) {
                    viser(cartes, p, retour);
                }
                sortie
                    .append("Zone ")
                    .append(a.zone())
                    .append(", porte ")
                    .append(a.dehors.get(0).num)
                    .append(" : intérieur ")
                    .append(a.dehors.get(0).versZone)
                    .append(" -> ")
                    .append(arrivee >> 32)
                    .append('\n');
                n++;
            }
        }
        for (Map.Entry<Integer, byte[]> e : cartes.entrySet()) {
            if (!Arrays.equals(e.getValue(), archive.getFile(e.getKey()))) archive.setFile(
                e.getKey(),
                e.getValue()
            );
        }
        // Génération 7 : FVX garde cette archive en mémoire et l'écrit lui-même.
        if (!sept) ecrire(handler, chemin, archive);
        System.out.println("PORTES=" + n);
        return sortie.toString();
    }

    private static void viser(Map<Integer, byte[]> cartes, Porte porte, long vers) {
        byte[] octets = cartes.get(porte.fichier);
        p16(octets, porte.posZone, (int) (vers >> 32));
        p16(octets, porte.posNum, (int) vers);
    }

    private static void lire7(
        GARCArchive archive,
        Map<Integer, byte[]> cartes,
        Map<Long, Porte> portes
    ) throws Exception {
        for (int i = 0; i < archive.size(); i += 11) {
            byte[] octets = archive.getFile(i);
            if (octets == null || octets.length < 20 || octets[0] != 'E' || octets[1] != 'D') continue;
            octets = octets.clone();
            cartes.put(i, octets);
            int s = Texture.u32(octets, 4 + 2 * 4),
                zones = Texture.u16(octets, s + 2);
            for (int z = 0; z < zones; z++) {
                int d = s + Texture.u32(octets, s + 4 + z * 4),
                    fin = s + Texture.u32(octets, s + 8 + z * 4);
                if (fin - d < 4) continue;
                for (int k = 0, n = Texture.u32(octets, d); k < n; k++) {
                    int o = d + 4 + k * TAILLE;
                    if (o + TAILLE > fin) {
                        throw new IllegalStateException("Portes illisibles, carte " + i / 11);
                    }
                    boolean libre = Texture.u32(octets, o + 36) == 0 && Texture.u32(octets, o + 40) == 0;
                    int genre = Texture.u32(octets, o + 56);
                    Porte porte = new Porte(
                        i,
                        o + 54,
                        o + 48,
                        Texture.u16(octets, o + 52),
                        Texture.u32(octets, o + 44),
                        Texture.u16(octets, o + 54),
                        Texture.u32(octets, o + 48),
                        libre && genre == 1,
                        libre && genre == 9
                    );
                    portes.put(porte.cle(), porte);
                }
            }
        }
    }

    /** Génération 6 (871 portes sur Y, 911 sur Rubis Oméga, toutes les destinations existent) : fichier n = zone n, paquet « ZO », section 1.
     *  Longueur, nombres de meubles (0x14 octets), personnages (0x30), portes (0x18) et déclencheurs, puis les listes dans cet ordre.
     *  Porte : zone d'arrivée, n° de porte d'arrivée, genre. Une sortie de bâtiment est toujours de genre 0x200. */
    private static void lire6(
        GARCArchive archive,
        Map<Integer, byte[]> cartes,
        Map<Long, Porte> portes
    ) throws Exception {
        for (int z = 0; z < archive.size(); z++) {
            byte[] octets = archive.getFile(z);
            if (octets == null || octets.length < 20 || octets[0] != 'Z' || octets[1] != 'O') continue;
            octets = octets.clone();
            cartes.put(z, octets);
            int e = Texture.u32(octets, 8),
                fin = Texture.u32(octets, 12),
                n = octets[e + 6] & 255,
                o = e + 12 + (octets[e + 4] & 255) * 0x14 + (octets[e + 5] & 255) * 0x30;
            if (o + n * 0x18 > fin) throw new IllegalStateException("Portes illisibles, zone " + z);
            for (int k = 0; k < n; k++, o += 0x18) {
                int genre = Texture.u16(octets, o + 4);
                Porte porte = new Porte(
                    z,
                    o,
                    o + 2,
                    z,
                    k,
                    Texture.u16(octets, o),
                    Texture.u16(octets, o + 2),
                    genre == 0x301 || genre == 0x303 || genre >> 8 == 7,
                    genre == 0x200
                );
                portes.put(porte.cle(), porte);
            }
        }
    }

    /* Dialogues : une archive par langue (dix en génération 7, huit en génération 6), qui se suivent autour de l'anglaise. On déplace les répliques telles quelles, sans les réécrire. */
    private record Place(int fichier, int ligne) {}

    static String dialogues(RomHandler handler, String mode, long seed) throws Exception {
        if (mode.equals("origine")) return "";
        if (!mode.equals("scene") && !mode.equals("partout")) {
            throw new IllegalArgumentException("dialogues : " + mode);
        }
        int total = 0;
        boolean sept = handler.generationOfPokemon() == 7;
        // « a/0/8/2 » = archive n° 82. L'anglais est toujours la troisième langue.
        String anglais = (String) fiche(handler, "getFile", "StoryText");
        int premiere = Integer.parseInt(anglais.replace("a/", "").replace("/", "")) - 2;
        // Lignes où FVX écrit les noms des Pokémon choisis : starter et échanges.
        Set<Integer> reserves = sept
            ? Set.of(
                  (Integer) fiche(handler, "getIntValue", "StarterTextOffset"),
                  (Integer) fiche(handler, "getIntValue", "IngameTradesTextOffset")
              )
            : anglais.equals("a/0/8/2")
              ? Set.of(129, 349)
              : Set.of();
        for (int langue = 0; langue < (sept ? 10 : 8); langue++) {
            String chemin = String.format("%03d", premiere + langue).replaceAll("(.)(.)(.)", "a/$1/$2/$3");
            // FVX garde l'archive anglaise en mémoire et l'écrit à la fin : il faut modifier celle-là.
            GARCArchive archive = langue == 2 ? champ(handler, "storyTextGarc") : garc(handler, chemin, true);
            Map<String, List<Place>> groupes = new TreeMap<>();
            int[][][] textes = new int[archive.size()][][];
            for (int f = 0; f < archive.size(); f++) {
                if (reserves.contains(f)) continue;
                int[][] t = (textes[f] = lireTextes(archive.getFile(f)));
                if (t == null) continue;
                for (int i = 0; i < t.length; i++) {
                    String c = famille(t[i], f, mode);
                    if (c != null) groupes.computeIfAbsent(c, x -> new ArrayList<>()).add(new Place(f, i));
                }
            }
            Random hasard = new Random(seed ^ 0x4469616C6FL ^ langue);
            Set<Integer> change = new TreeSet<>();
            for (List<Place> l : groupes.values()) {
                if (l.size() < 2) continue;
                List<int[]> v = new ArrayList<>();
                for (Place p : l) {
                    v.add(textes[p.fichier][p.ligne]);
                }
                Collections.shuffle(v, hasard);
                for (int i = 0; i < l.size(); i++) {
                    textes[l.get(i).fichier][l.get(i).ligne] = v.get(i);
                    change.add(l.get(i).fichier);
                }
                if (langue == 3) total += l.size();
            }
            for (int f : change) {
                archive.setFile(f, ecrireTextes(textes[f]));
            }
            if (langue != 2) ecrire(handler, chemin, archive);
        }
        System.out.println("DIALOGUES=" + total);
        return "\n--Dialogues mélangés--\n" + total + " répliques\n";
    }

    /**
     * Répliques échangeables entre elles, ou null si la ligne doit rester en place (menus, réponses
     * courtes).
     */
    private static String famille(int[] t, int fichier, String mode) {
        StringBuilder variables = new StringBuilder();
        int lettres = 0;
        for (int i = 1; i < t.length && t[i] != 0; i++) {
            if (t[i] != 0x10) {
                lettres++;
                continue;
            }
            if (i + 2 >= t.length) return null;
            int n = t[i + 1],
                v = t[i + 2];
            if (v < 0xBDFF || v > 0xBE02) {
                variables.append(v);
                for (int k = 1; k < n && i + 2 + k < t.length; k++) {
                    variables.append(',').append(t[i + 2 + k]);
                }
                variables.append(';');
            }
            if (v == 0xBDFF) return null;
            i += 1 + n;
        }
        if (lettres < 18) return null;
        // Une réplique qui cite un nom ou un objet dépend de sa scène : elle ne quitte jamais son fichier.
        return mode.equals("partout") && variables.isEmpty() ? "*" : fichier + "|" + variables;
    }

    /** Une ligne = [drapeaux, caractère, caractère…]. */
    private static int[][] lireTextes(byte[] octets) {
        if (
            octets == null || octets.length < 20 || Texture.u16(octets, 0) != 1 || Texture.u32(octets, 8) != 0
        ) return null;
        int n = Texture.u16(octets, 2),
            s = Texture.u32(octets, 12);
        int[][] r = new int[n][];
        for (int i = 0, cle = 0x7C89; i < n; i++, cle = (cle + 0x2983) & 0xFFFF) {
            int o = s + Texture.u32(octets, s + 4 + i * 8),
                l = Texture.u16(octets, s + 8 + i * 8),
                k = cle;
            r[i] = new int[l + 1];
            r[i][0] = Texture.u16(octets, s + 10 + i * 8);
            for (int c = 0; c < l; c++) {
                r[i][c + 1] = Texture.u16(octets, o + c * 2) ^ k;
                k = ((k << 3) | (k >>> 13)) & 0xFFFF;
            }
        }
        return r;
    }

    private static byte[] ecrireTextes(int[][] t) {
        int taille = 4 + t.length * 8;
        for (int[] l : t) {
            taille += ((l.length - 1) * 2 + 3) & ~3;
        }
        byte[] octets = new byte[16 + taille];
        p16(octets, 0, 1);
        p16(octets, 2, t.length);
        p32(octets, 4, taille);
        p32(octets, 12, 16);
        p32(octets, 16, taille);
        int o = 4 + t.length * 8;
        for (int i = 0, cle = 0x7C89; i < t.length; i++, cle = (cle + 0x2983) & 0xFFFF) {
            int l = t[i].length - 1,
                k = cle;
            p32(octets, 20 + i * 8, o);
            p16(octets, 24 + i * 8, l);
            p16(octets, 26 + i * 8, t[i][0]);
            for (int c = 0; c < l; c++) {
                p16(octets, 16 + o + c * 2, t[i][c + 1] ^ k);
                k = ((k << 3) | (k >>> 13)) & 0xFFFF;
            }
            o += (l * 2 + 3) & ~3;
        }
        return octets;
    }

    private static void p32(byte[] octets, int o, int v) {
        p16(octets, o, v);
        p16(octets, o + 2, v >>> 16);
    }

    /** Contrôle sans mélange : une archive relue puis réécrite doit être identique. */
    static int[] controleTextes(RomHandler handler, String chemin) throws Exception {
        GARCArchive archive = garc(handler, chemin, true);
        int ok = 0,
            diff = 0;
        for (int f = 0; f < archive.size(); f++) {
            byte[] octets = archive.getFile(f);
            int[][] t = lireTextes(octets);
            if (t == null) continue;
            if (Arrays.equals(octets, ecrireTextes(t))) ok++;
            else diff++;
        }
        return new int[] { ok, diff };
    }
}
