import com.uprfvx.random.Settings;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Random;

/** Les starters choisis par le joueur, un par place. */
class Starters {

    /** X, Y, Rubis Oméga et Saphir Alpha en offrent d'autres plus tard : FVX les tire, sans légendaire. */
    static void regler(Settings reglages, RomHandler handler, String demande, long seed) {
        reglages.setCustomStarters(choisir(handler, demande, seed));
        reglages.setStartersNoLegendaries(true);
    }

    static String resume(RomHandler handler) {
        StringBuilder texte = new StringBuilder("\nStarters choisis :\n");
        for (Species starter : handler.getStarters()) texte.append(starter.getFullName()).append("\n");
        return texte.toString();
    }

    /**
     * « 4,0,150 » : numéros du Pokédex, 0 pour une place au hasard. FVX saute les zéros et décale les
     * suivants : on les remplit donc avant lui, sans légendaire ni doublon.
     */
    private static int[] choisir(RomHandler handler, String demande, long seed) {
        // La même liste que FVX, qui désigne un Pokémon par sa place dedans.
        List<Species> especes = handler
            .getSpeciesInclFormes()
            .stream()
            .filter(espece -> espece == null || !espece.isEssentiallyCosmetic())
            .toList();
        List<Integer> libres = new ArrayList<>(
            especes
                .stream()
                .filter(Objects::nonNull)
                .filter(espece -> espece.isBaseForme() && !espece.isLegendary())
                .map(Species::getNumber)
                .toList()
        );
        String[] numeros = demande.split(",");
        for (String numero : numeros) libres.remove(Integer.valueOf(numero));
        Random hasard = new Random(seed);
        int[] places = new int[numeros.length];
        for (int i = 0; i < numeros.length; i++) {
            int numero = Integer.parseInt(numeros[i]);
            if (numero == 0) numero = libres.remove(hasard.nextInt(libres.size()));
            places[i] = place(especes, numero);
        }
        return places;
    }

    private static int place(List<Species> especes, int numero) {
        for (int i = 0; i < especes.size(); i++) {
            Species espece = especes.get(i);
            if (espece != null && espece.isBaseForme() && espece.getNumber() == numero) return i;
        }
        throw new IllegalArgumentException("Starter absent de ce jeu : " + numero);
    }
}
