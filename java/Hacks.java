// Les ROM hacks qui gardent le code de leur jeu d'origine. FVX sait les lire, à condition de lui dire où
// chercher : leurs scripts sont réécrits, et les Pokémon fixes n'y sont plus à la place d'origine.
// Repères : hacks_emeraude.ini pour Émeraude, hacks_gen4.ini pour Platine, hacks_noire2.ini pour Noire 2.
import com.uprfvx.romio.constants.Gen4Constants;
import com.uprfvx.romio.gamedata.Effectiveness;
import com.uprfvx.romio.gamedata.Type;
import com.uprfvx.romio.gamedata.TypeTable;
import com.uprfvx.romio.romhandlers.AbstractDSRomHandler;
import com.uprfvx.romio.romhandlers.Gen3RomHandler;
import com.uprfvx.romio.romhandlers.Gen4RomHandler;
import com.uprfvx.romio.romhandlers.Gen5RomHandler;
import com.uprfvx.romio.romhandlers.RomHandler;
import com.uprfvx.romio.romhandlers.romentries.Gen3RomEntry;
import com.uprfvx.romio.romhandlers.romentries.Gen4RomEntry;
import com.uprfvx.romio.romhandlers.romentries.Gen5RomEntry;
import com.uprfvx.romio.romhandlers.romentries.RomEntry;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

final class Hacks {

    /** Empreinte de l'en-tête (la même que dans rom.cjs) et nom dans les repères. */
    private static final Map<String, String> PLATINE = Map.of(
        "09dc86af4de8cc55486fdefad5dfadf54967b038c8a93f54749fe25a6fab83db",
        "Renegade Platinum"
    );
    private static final Map<String, String> NOIRE2 = Map.of(
        "36475f8a531d09529b5479d98ac6b2329740c464e066925129f4c3b5081fd34d",
        "Blaze Black 2 Redux"
    );

    /** Sur GBA, l'en-tête est souvent celui de l'original : l'empreinte est celle de tout le fichier. */
    private static final Map<String, String> GBA = Map.of(
        "9ca1c7be17fa26a52f4a8f24517e21438684b49a916d1f85ad8c8cd955520f68",
        "Emerald Legacy",
        "9623d05908aa5ea086535c6830a69bb3fcfe9bfd1b017e0101352e520587571a",
        "Inclement Emerald",
        "355fd4271330bddefcd8bda4f6d34dcc188ff27db8d57f1a69aafc043366d387",
        "SoulGold",
        "42402f53fe5842651f48477f1f8a5e72277658cb6f12d540da9d9f965961e309",
        "Wishes of Tomorrow",
        "679d112cdfe699c2793d82c7e7999ac9dfca9e222ad5a85d4f8f1e457cd0283f",
        "Radical Red"
    );

    /**
     * Des correctifs de FVX faits pour les scripts d'origine : ici, ils écriraient n'importe où. Redux donne
     * déjà le Pokédex national avec le premier.
     */
    private static final List<String> RETIRES = List.of(
        "NewRoamerSubroutineTweak",
        "NationalDexAtStartTweak",
        "FastDistortionWorldTweak"
    );

    /** Le hack ouvert, s'il est connu. */
    private static String ouvert;

    private static final int FEE = 9;

    /** Renegade Platinum : les 18 types, dans l'overlay 21. FVX lit l'ancienne table, qui ne sert plus. */
    private static final int OVERLAY_TYPES = 21,
        TABLE_TYPES = 0x19200;

    /** À appeler avant d'ouvrir la ROM : FVX cherche le jeu par son code, que le hack partage avec l'original. */
    static void preparer(File rom) {
        try {
            String tete = empreinte(rom, 0x200);
            if (PLATINE.containsKey(tete)) {
                ouvert = PLATINE.get(tete);
                ajouter(Gen4RomHandler.class, Gen4RomEntry.READER.readFromString(reperes("gen4_offsets.ini", "hacks_gen4.ini")));
                Gen4Constants.typeTable[FEE] = Type.FAIRY;
            } else if (NOIRE2.containsKey(tete)) {
                ouvert = NOIRE2.get(tete);
                ajouter(Gen5RomHandler.class, Gen5RomEntry.READER.readFromString(reperes("gen5_offsets.ini", "hacks_noire2.ini")));
            } else if (rom.length() <= 0x2000000 && GBA.containsKey(tete = empreinte(rom, (int) rom.length()))) {
                ouvert = GBA.get(tete);
                ajouter(Gen3RomHandler.class, Gen3RomEntry.READER.readFromString(reperes("gen3_offsets.ini", "hacks_emeraude.ini")
                    + "\n" + texte("hacks_inclement.ini") + "\n" + texte("hacks_soulgold.ini")
                    + "\n" + texte("hacks_wishes.ini") + "\n" + texte("hacks_radical.ini")));
            }
        } catch (IOException | ReflectiveOperationException e) {
            throw new IllegalStateException("HACK", e);
        }
    }

    /** À appeler après l'ouverture : sans cette table, tout réglage qui regarde les types échoue sur la Fée. */
    static void completer(RomHandler handler) {
        if (ouvert == null) return;
        // Même en-tête, mais autre contenu : les repères ne valent plus rien.
        if (!handler.isRomValid(null)) throw new IllegalStateException("HACK_MODIFIE");
        // Gen5RomHandler lit lui-même les 18 types.
        if (!(handler instanceof Gen4RomHandler)) return;
        try {
            Method overlay = AbstractDSRomHandler.class.getDeclaredMethod("readOverlay", int.class);
            overlay.setAccessible(true);
            byte[] code = (byte[]) overlay.invoke(handler, OVERLAY_TYPES);
            TypeTable table = new TypeTable(Type.getAllTypes(6));
            int lus = 0;
            // 0xFE sépare les immunités que Clairvoyance retire, 0xFF finit la table.
            for (int i = TABLE_TYPES; code[i] != -1; i += 3) {
                if (code[i] == -2) continue;
                Type attaque = Gen4Constants.typeTable[code[i]],
                    defense = Gen4Constants.typeTable[code[i + 1]];
                table.setEffectiveness(attaque, defense, effet(code[i + 2]));
                lus++;
            }
            if (lus != 18 * 18) throw new IllegalStateException("TYPES " + lus);
            Field champ = Gen4RomHandler.class.getDeclaredField("typeTable");
            champ.setAccessible(true);
            champ.set(handler, table);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("HACK", e);
        }
    }

    private static Effectiveness effet(int valeur) {
        return switch (valeur) {
            case 20 -> Effectiveness.DOUBLE;
            case 10 -> Effectiveness.NEUTRAL;
            case 5 -> Effectiveness.HALF;
            case 0 -> Effectiveness.ZERO;
            default -> throw new IllegalStateException("TYPES");
        };
    }

    /** Met les repères du hack ouvert devant ceux des jeux officiels. */
    private static void ajouter(Class<?> lecteur, Iterable<? extends RomEntry> lus) throws IOException, ReflectiveOperationException {
        for (RomEntry jeu : lus) {
            if (!jeu.getName().equals(ouvert)) continue;
            Field correctifs = RomEntry.class.getDeclaredField("tweakFiles");
            correctifs.setAccessible(true);
            ((Map<?, ?>) correctifs.get(jeu)).keySet().removeAll(RETIRES);
            Field champ = lecteur.getDeclaredField("roms");
            champ.setAccessible(true);
            List<Object> jeux = new ArrayList<>(List.of(jeu));
            jeux.addAll((List<?>) champ.get(null));
            champ.set(null, jeux);
            return;
        }
        throw new IOException(ouvert);
    }

    /** « CopyFrom » ne voit que les jeux de la même lecture. */
    private static String reperes(String officiels, String hacks) throws IOException {
        return texte(officiels) + "\n" + texte(hacks);
    }

    private static String texte(String fichier) throws IOException {
        try (InputStream flux = Hacks.class.getResourceAsStream("/com/uprfvx/romio/romentries/" + fichier)) {
            if (flux == null) throw new IOException(fichier);
            return new String(flux.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static String empreinte(File rom, int longueur) throws IOException {
        byte[] tete = new byte[longueur];
        try (RandomAccessFile f = new RandomAccessFile(rom, "r")) {
            if (f.length() < tete.length) return "";
            f.readFully(tete);
        }
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(tete));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }
}
