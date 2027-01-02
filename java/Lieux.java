// Le nom de chaque carte du jeu, lu dans la ROM du joueur. Les tables sont celles que FVX utilise pour
// nommer les rencontres.
import com.uprfvx.romio.ctr.GARCArchive;
import com.uprfvx.romio.romhandlers.AbstractDSRomHandler;
import com.uprfvx.romio.romhandlers.Gen3RomHandler;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.io.PrintStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.List;

final class Lieux {

    /** Où trouver, pour la carte n, le numéro de son nom : debut + n * pas, sur « masque ». */
    private record Table(byte[] octets, int cartes, int debut, int pas, int masque) {
        int nom(int n) {
            int p = debut + n * pas;
            return ((octets[p] & 0xFF) | ((octets[p + 1] & 0xFF) << 8)) & masque;
        }
    }

    private static Object valeur(RomHandler handler, String cle) throws Exception {
        return Monde.fiche(handler, "getIntValue", cle);
    }

    private static String fichier(RomHandler handler, String cle) throws Exception {
        return (String) Monde.fiche(handler, "getFile", cle);
    }

    private static Table table(RomHandler handler) throws Exception {
        switch (handler.generationOfPokemon()) {
            case 4: {
                Field attribut = AbstractDSRomHandler.class.getDeclaredField("arm9");
                Method methode = AbstractDSRomHandler.class.getDeclaredMethod("readFile", String.class);
                attribut.setAccessible(true);
                methode.setAccessible(true);
                int cartes = ((byte[]) methode.invoke(handler, fichier(handler, "MapTableFile"))).length / 16;
                int masque = (Integer) valeur(handler, "MapTableNameIndexSize") == 2 ? 0xFFFF : 0xFF;
                return new Table(
                    (byte[]) attribut.get(handler),
                    cartes,
                    (Integer) valeur(handler, "MapTableARM9Offset") + 18,
                    24,
                    masque
                );
            }
            case 5: {
                byte[] octets = ((AbstractDSRomHandler) handler)
                    .readNARC(fichier(handler, "MapTableFile"))
                    .files.getFirst();
                return new Table(octets, octets.length / 48, 26, 48, 0xFF);
            }
            case 6: {
                int cartes = (Integer) valeur(handler, "MapTableFileOffset");
                GARCArchive archive = Monde.garc(handler, fichier(handler, "WildPokemon"), false);
                return new Table(archive.getFile(cartes), cartes, 0x1C, 56, 0x1FF);
            }
            default: {
                byte[] t = Monde.garc(handler, fichier(handler, "ZoneData"), false).getFile(0);
                return new Table(t, t.length / 0x54, 0x1C, 0x54, 0xFFFF);
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static List<String> nomsDs(RomHandler handler, int place) throws Exception {
        boolean quatre = handler.generationOfPokemon() == 4;
        Method methode = quatre
            ? handler.getClass().getDeclaredMethod("getStrings", int.class)
            : handler.getClass().getDeclaredMethod("getStrings", boolean.class, int.class);
        methode.setAccessible(true);
        return (List<String>) (
            quatre ? methode.invoke(handler, place) : methode.invoke(handler, false, place)
        );
    }

    /**
     * Jusqu'à la GBA, une carte porte deux numéros, son groupe et sa place dedans : groupe × 256 + place.
     * La génération 1 n'a qu'un groupe.
     */
    private static void gba(RomHandler handler, String sortie) throws Exception {
        Field attribut = handler.getClass().getDeclaredField("mapNames");
        attribut.setAccessible(true);
        Object cartes = attribut.get(handler);
        String[][] noms = cartes instanceof String[] seule ? new String[][] { seule } : (String[][]) cartes;
        // Dans un hack GBA, le numéro du nom suit, comme sur DS : PKHeX ne connaît pas ses lieux.
        int[][] numeros = null;
        if (handler instanceof Gen3RomHandler) {
            Field rangs = Gen3RomHandler.class.getDeclaredField("mapLabelNumbers");
            rangs.setAccessible(true);
            numeros = (int[][]) rangs.get(handler);
        }
        try (PrintStream ecrit = new PrintStream(sortie, "UTF-8")) {
            ecrit.print("{");
            String v = "";
            for (int i = 0; i < noms.length; i++) {
                for (int j = 0; j < noms[i].length; j++) {
                    if (noms[i][j] == null) continue;
                    String n = Fiche.txt(Fiche.gba(handler, noms[i][j].replace(" (Building)", "")));
                    String numero = numeros == null ? "" : "," + numeros[i][j];
                    ecrit.print(v + "\"" + (i * 256 + j) + "\":[" + n + "," + n + numero + "]");
                    v = ",\n";
                }
            }
            ecrit.print("}\n");
        }
    }

    /**
     * Français puis anglais pour chaque carte, dans l'ordre du jeu. Une cartouche DS n'a qu'une langue :
     * elle sert deux fois. Le numéro du nom suit : un Pokémon garde celui de l'endroit de sa capture.
     */
    static void ecrire(RomHandler handler, String famille, String sortie) throws Exception {
        if (handler.generationOfPokemon() < 4) {
            gba(handler, sortie);
            return;
        }
        Table t = table(handler);
        int place = (Integer) valeur(handler, "MapNamesTextOffset");
        List<List<String>> noms =
            handler.generationOfPokemon() < 6
                ? List.of(nomsDs(handler, place))
                : Fiche.textes3ds(handler, famille, place);
        try (PrintStream ecrit = new PrintStream(sortie, "UTF-8")) {
            ecrit.print("[");
            for (int i = 0; i < t.cartes; i++) {
                int n = t.nom(i);
                String fr = n < noms.getFirst().size() ? noms.getFirst().get(n) : "",
                    en = n < noms.getLast().size() ? noms.getLast().get(n) : "";
                ecrit.print((i == 0 ? "" : ",\n") + "[" + Fiche.txt(fr) + "," + Fiche.txt(en) + "," + n + "]");
            }
            ecrit.print("]\n");
        }
    }
}
