using System.Text.Json.Serialization;

namespace Cartouche.Banque;

/// <summary>
/// Ce que l'appli envoie : des sauvegardes à lire, des Pokémon déjà rangés à décrire, des fichiers .pk à
/// importer. « Envoi » : des Pokémon à poser dans une sauvegarde. « Retrait » : des Pokémon à en enlever.
/// </summary>
internal sealed record Demande(
    string Langue,
    List<Fichier> Sauvegardes,
    List<Range> Pokemon,
    List<Fichier>? Imports,
    DemandeEnvoi? Envoi,
    DemandeRetrait? Retrait,
    List<Fichier>? Reconnaitre,
    DemandeReprise? Reprendre,
    DemandeBonbons? Bonbons,
    DemandeDeclencheur? Declencheur,
    DemandeCable? Cable,
    DemandeEvenement? Evenement,
    bool Evenements = false
);

/// <summary>« Source » n'est jamais modifiée : le résultat est écrit dans « Sortie ».</summary>
internal sealed record DemandeEnvoi(string Source, string Sortie, List<Voyageur> Pokemon, List<EvolutionChangee>? Evolutions);

/// <summary>
/// Un Pokémon à poser. « Experience » : ses points dans un jeu dont la courbe est changée. Sinon, « Niveau »
/// est celui qu'il doit garder. « Talent » : celui d'un cadeau, que son espèce n'a pas.
/// </summary>
internal sealed record Voyageur(string Id, int Generation, string Octets, byte Niveau, uint? Experience, int? Talent);

/// <summary>
/// Une évolution par échange d'une version randomisée. « Objet » : celui qu'il doit tenir, ou 0. « Talents » :
/// ceux de l'espèce obtenue, dans l'ordre.
/// </summary>
internal sealed record EvolutionChangee(ushort Espece, byte Forme, ushort Vers, byte FormeVers, int Objet, int[]? Talents);

internal sealed record DemandeBonbons(string Source, string Sortie, int Nombre);

internal sealed record DemandeDeclencheur(string Source, string Sortie, int Objet);

/// <summary>Un échange avec personne. « Boite » vide : l'équipe. « Octets » : celui que le joueur a vu là.</summary>
internal sealed record DemandeCable(string Source, string Sortie, int? Boite, int Place, string Octets, List<EvolutionChangee>? Evolutions);

/// <summary>« Numero » : le rang de la distribution dans la base de sa génération.</summary>
internal sealed record DemandeEvenement(int Generation, int Numero);

internal sealed record DemandeRetrait(string Source, string Sortie, List<Partant> Pokemon);

/// <summary>Un Pokémon à enlever. « Boite » vide : l'équipe. « Octets » : celui que le joueur a vu là.</summary>
internal sealed record Partant(string Id, int? Boite, int Place, string Octets);

/// <summary>Une sauvegarde d'un autre émulateur, à copier au format du jeu.</summary>
internal sealed record DemandeReprise(string Source, string Sortie);

/// <summary>« Jeux » : ceux dont elle peut venir, vide si ce n'est pas une sauvegarde Pokémon.</summary>
internal sealed record Reconnue(string Id, string[] Jeux, string Dresseur, int Secondes, int Pokemon);

internal sealed record Envoi(bool Reussi, List<Pose> Poses);

/// <summary>
/// « Refus » : illisible, ancien, oeuf, espece, attaque ou plein ; pour un retrait, change, bloque ou dernier.
/// Vide si le Pokémon est posé ou enlevé. « Evolution » : le nom de ce qu'il est devenu en route.
/// </summary>
internal sealed record Pose(string Id, string? Refus, int Boite, int Place, string? Evolution = null);

internal sealed record Fichier(string Id, string Chemin);

/// <summary>Un Pokémon de la banque : ses octets d'origine et la génération de son jeu.</summary>
internal sealed record Range(string Id, int Generation, string Octets);

/// <summary>« Talents » : tous les noms, car une version randomisée peut en donner un autre.</summary>
internal sealed record Reponse(
    List<Sauvegarde> Sauvegardes,
    Dictionary<string, Pokemon?> Pokemon,
    IReadOnlyList<string> Talents,
    List<Pokemon?> Imports,
    Envoi? Envoi,
    List<Reconnue> Reconnues,
    bool Repris,
    List<Evenement>? Evenements,
    Pokemon? Distribue
);

/// <summary>« Etat » : lue, vide (le joueur n'a jamais sauvegardé dans le jeu) ou illisible.</summary>
internal sealed record Sauvegarde(string Id, string Etat, string Dresseur, List<Pokemon> Equipe, List<Boite> Boites, List<ObjetCle> Objets);

/// <summary>Un objet qui ouvre un événement de ce jeu. « Possede » : le joueur l'a, et il marche.</summary>
internal sealed record ObjetCle(int Numero, string Nom, bool Possede);

/// <summary>« Fond » : le décor choisi dans le jeu, ou null si on ne sait pas le lire.</summary>
internal sealed record Boite(string Nom, int? Fond, List<Pokemon?> Places);

internal sealed record Attaque(int Id, string Nom, string Type, int Pp, int PpMax, int Plus);

/// <summary>
/// « Eclat » : le nombre qui décide si le Pokémon est shiny, selon le taux du jeu. « Plus » : PP Plus utilisés.
/// « Numero » : tiré à la naissance du Pokémon, il ne change jamais. Les listes de six nombres suivent l'ordre PV, attaque, défense, spéciales, vitesse.
/// </summary>
internal sealed record Pokemon(
    string Octets,
    int Generation,
    int Espece,
    int Forme,
    string Nom,
    string? Surnom,
    int Niveau,
    long Experience,
    string? Sexe,
    uint Eclat,
    bool Oeuf,
    string[] Types,
    int NumeroTalent,
    bool SecondTalent,
    string Talent,
    int NumeroNature,
    string Nature,
    string? Objet,
    string Ball,
    Attaque[] Attaques,
    int[] Base,
    int[] Individuelles,
    int[] Effort,
    string Dresseur,
    long NumeroDresseur,
    uint Numero,
    string Origine,
    string Lieu,
    int NiveauRencontre,
    string? Date
);

/// <summary>
/// Une distribution d'autrefois. « Langue » : celle où elle est sortie. « Annee » : vide si rien ne la dit.
/// </summary>
internal sealed record Evenement(
    int Generation,
    int Numero,
    int Espece,
    int Forme,
    string Nom,
    int Niveau,
    bool Shiny,
    bool Oeuf,
    string Titre,
    string Dresseur,
    string Langue,
    int? Annee,
    string[] Attaques
);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Demande))]
[JsonSerializable(typeof(Reponse))]
internal sealed partial class Format : JsonSerializerContext;
