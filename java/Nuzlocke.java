// Aide au Nuzlocke : niveau de chaque boss après la randomisation.
import com.uprfvx.romio.gamedata.TotemPokemon;
import com.uprfvx.romio.gamedata.Trainer;
import com.uprfvx.romio.gamedata.TrainerPokemon;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.util.List;
import java.util.stream.Collectors;

final class Nuzlocke {

    /**
     * « 335;804 » : pour chaque combat, l'équipe de chacun de ses dresseurs, en numéros du Pokédex et
     * niveaux.
     */
    static String equipes(RomHandler handler, String finales) {
        List<Trainer> dresseurs = handler.getTrainers();
        StringBuilder sortie = new StringBuilder("[");
        for (String combat : finales.split(";")) {
            sortie.append(sortie.length() == 1 ? "[" : ",[");
            String v = "";
            for (String x : combat.split("\\+")) {
                for (Trainer dresseur : designes(dresseurs, x)) {
                    sortie.append(v).append(equipe(dresseur));
                    v = ",";
                }
            }
            sortie.append("]");
        }
        return sortie.append("]").toString();
    }

    /**
     * Un dresseur par son numéro, ou tous ceux dont l'étiquette de FVX commence ainsi. Sur Game Boy, les
     * numéros changent d'une version à l'autre, pas les étiquettes.
     */
    private static List<Trainer> designes(List<Trainer> dresseurs, String nom) {
        if (!Character.isDigit(nom.charAt(0))) {
            return dresseurs
                .stream()
                .filter(dresseur -> dresseur.getTag() != null && dresseur.getTag().startsWith(nom))
                .toList();
        }
        int place = Integer.parseInt(nom) - 1;
        return place < dresseurs.size() ? List.of(dresseurs.get(place)) : List.of();
    }

    private static String equipe(Trainer dresseur) {
        return dresseur
            .getPokemon()
            .stream()
            .map(pokemon -> "[" + pokemon.getSpecies().getBaseNumber() + "," + pokemon.getLevel() + "]")
            .collect(Collectors.joining(",", "[", "]"));
    }

    /**
     * « 6;303+525;t1+t2 » : pour chaque combat, le plus haut niveau parmi ses dresseurs (numéros) et ses
     * Pokémon dominants (t + position).
     */
    static String niveaux(RomHandler handler, String boss) {
        List<Trainer> dresseurs = handler.getTrainers();
        List<TotemPokemon> totems = boss.contains("t") ? handler.getTotemPokemon() : List.of();
        StringBuilder sortie = new StringBuilder();
        for (String combat : boss.split(";")) {
            int max = 0;
            for (String x : combat.split("\\+")) {
                if (x.startsWith("t")) {
                    max = Math.max(max, totems.get(Integer.parseInt(x.substring(1))).getLevel());
                } else {
                    for (Trainer dresseur : designes(dresseurs, x)) {
                        for (TrainerPokemon k : dresseur.getPokemon()) max = Math.max(max, k.getLevel());
                    }
                }
            }
            sortie.append(sortie.length() == 0 ? "" : ",").append(max);
        }
        return sortie.toString();
    }
}
