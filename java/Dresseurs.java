import com.uprfvx.random.GameRandomizer;
import com.uprfvx.random.Settings;
import com.uprfvx.random.randomizers.TrainerPokemonRandomizer;
import com.uprfvx.romio.gamedata.BattleStyle;
import com.uprfvx.romio.gamedata.Evolution;
import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.gamedata.Trainer;
import com.uprfvx.romio.gamedata.TrainerPokemon;
import com.uprfvx.romio.romhandlers.RomHandler;
import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * À partir d'un niveau, les dresseurs n'ont que des Pokémon arrivés au bout de leurs évolutions. Et quand
 * les duos sont au hasard, les premiers combats restent en solo : le joueur n'a encore qu'un Pokémon.
 */
class Dresseurs extends TrainerPokemonRandomizer {

    /** Plus haut niveau, dans le jeu d'origine, des dresseurs rencontrés au tout début. */
    private static final int DEBUT = 12;
    private static final int AUCUN = Integer.MAX_VALUE;

    private final int niveau;
    private final boolean desQuePossible;
    private final Set<Integer> premiers = new HashSet<>();

    private Dresseurs(RomHandler handler, Settings reglages, Random hasard, int niveau) {
        super(handler, reglages, hasard);
        this.niveau = niveau;
        this.desQuePossible = reglages.isTrainersEvolveTheirPokemon();
        for (Trainer dresseur : handler.getTrainers()) {
            if (dresseur.getPokemon().stream().allMatch(pokemon -> pokemon.getLevel() <= DEBUT)) {
                premiers.add(dresseur.getIndex());
            }
        }
    }

    /**
     * FVX ne sait pas le faire : on prend la place de sa propre étape, qui passe au bon moment, après
     * les niveaux et avant les attaques. Son journal la garde aussi, pour dire ce qui a changé.
     */
    static void brancher(GameRandomizer jeu, RomHandler handler, Settings reglages, String demande, long seed)
        throws ReflectiveOperationException {
        int niveau = demande.equals("non") ? AUCUN : Integer.parseInt(demande);
        Dresseurs etape = new Dresseurs(handler, reglages, new Random(seed), niveau);
        Field journal = GameRandomizer.class.getDeclaredField("logger");
        journal.setAccessible(true);
        remplacer(journal.get(jeu), etape);
        remplacer(jeu, etape);
        if (niveau != AUCUN) reglages.setTrainersEvolveTheirPokemon(true);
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

    @Override
    public void modifyBattleStyle() {
        if (settings.getBattleStyle().getModification() != BattleStyle.Modification.RANDOM) {
            super.modifyBattleStyle();
            return;
        }
        Map<Trainer, BattleStyle.Style> styles = new IdentityHashMap<>();
        Map<Trainer, List<TrainerPokemon>> equipes = new IdentityHashMap<>();
        for (Trainer dresseur : romHandler.getTrainers()) {
            if (!premiers.contains(dresseur.getIndex())) continue;
            styles.put(dresseur, dresseur.getCurrBattleStyle().getStyle());
            equipes.put(dresseur, new ArrayList<>(dresseur.getPokemon()));
        }
        super.modifyBattleStyle();
        styles.forEach((dresseur, style) -> dresseur.getCurrBattleStyle().setStyle(style));
        // FVX a pu leur ajouter des Pokémon pour remplir un duo.
        equipes.forEach(Trainer::setPokemon);
    }

    private void toutEvoluer() {
        if (niveau == AUCUN) return;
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
