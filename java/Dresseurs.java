import com.uprfvx.random.GameRandomizer;
import com.uprfvx.random.Settings;
import com.uprfvx.random.randomizers.TrainerPokemonRandomizer;
import com.uprfvx.romio.gamedata.Evolution;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.gamedata.Trainer;
import com.uprfvx.romio.gamedata.TrainerPokemon;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.lang.reflect.Field;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/** À partir d'un niveau, les dresseurs n'ont que des Pokémon arrivés au bout de leurs évolutions. */
class Dresseurs extends TrainerPokemonRandomizer {

    private final int niveau;
    private final boolean desQuePossible;

    private Dresseurs(RomHandler handler, Settings reglages, Random hasard, int niveau) {
        super(handler, reglages, hasard);
        this.niveau = niveau;
        this.desQuePossible = reglages.isTrainersEvolveTheirPokemon();
    }

    /**
     * FVX ne sait pas le faire : on prend la place de sa propre étape, qui passe au bon moment, après
     * les niveaux et avant les attaques. Son journal la garde aussi, pour dire ce qui a changé.
     */
    static void brancher(GameRandomizer jeu, RomHandler handler, Settings reglages, int niveau, long seed)
        throws ReflectiveOperationException {
        Dresseurs etape = new Dresseurs(handler, reglages, new Random(seed), niveau);
        Field journal = GameRandomizer.class.getDeclaredField("logger");
        journal.setAccessible(true);
        remplacer(journal.get(jeu), etape);
        remplacer(jeu, etape);
        reglages.setTrainersEvolveTheirPokemon(true);
    }

    private static void remplacer(Object proprietaire, Dresseurs etape) throws IllegalAccessException {
        for (Field champ : proprietaire.getClass().getDeclaredFields()) {
            if (champ.getType() != TrainerPokemonRandomizer.class) continue;
            champ.setAccessible(true);
            champ.set(proprietaire, etape);
        }
    }

    /** FVX passe par ici quand les équipes sont au hasard. */
    @Override
    public void randomizeTrainerPokes() {
        settings.setTrainersEvolveTheirPokemon(desQuePossible);
        super.randomizeTrainerPokes();
        toutEvoluer();
    }

    /** Et par ici quand elles restent d'origine. */
    @Override
    public void evolveTrainerPokemonAsFarAsLegal() {
        if (desQuePossible) super.evolveTrainerPokemonAsFarAsLegal();
        toutEvoluer();
    }

    private void toutEvoluer() {
        for (Trainer dresseur : romHandler.getTrainers()) {
            for (TrainerPokemon pokemon : dresseur.getPokemon()) {
                if (pokemon.getLevel() >= niveau) evoluer(pokemon);
            }
        }
        changesMade = true;
    }

    private void evoluer(TrainerPokemon pokemon) {
        Species finale = derniere(pokemon.getSpecies());
        if (finale == pokemon.getSpecies()) return;
        pokemon.getSpeciesHolder().setSpecies(finale);
        // Un talent que la forme évoluée n'a pas laisserait le Pokémon sans talent.
        if (pokemon.getAbilitySlot() == 2 && finale.getAbility2() == 0) pokemon.setAbilitySlot(1);
    }

    /** Des évolutions tirées au hasard peuvent tourner en rond : on ne repasse jamais par la même. */
    private Species derniere(Species depart) {
        Set<Species> vues = new HashSet<>(Set.of(depart));
        Species espece = depart;
        while (true) {
            List<Species> suites = espece
                .getEvolutionsFrom()
                .stream()
                .map(Evolution::getTo)
                .filter(suite -> !vues.contains(suite))
                .toList();
            if (suites.isEmpty()) return espece;
            espece = suites.get(random.nextInt(suites.size()));
            vues.add(espece);
        }
    }
}
