using System.Text.RegularExpressions;
using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>
/// Les Pokémon distribués par Nintendo de 2003 à 2019, dans la base de PKHeX. Une distribution sortie en
/// plusieurs langues ou à plusieurs dates ne compte qu'une fois, dans la langue du joueur si elle existe.
/// </summary>
internal sealed partial class Evenements(string langue, Lecteur lecteur)
{
    private const int DernierPokemonGba = 386;
    private const int EssaisParJeu = 20;
    private const string Dresseur = "CRTOUCH";

    private sealed record Distribution(int Generation, int Numero, IEncounterable Carte, string Titre, string Langue, int? Annee);

    public List<Evenement> Lister() =>
        Enumerable.Range(3, 5).SelectMany(generation => Toutes(generation)
            .GroupBy(Cle)
            .Select(Meilleure)
            .DistinctBy(CeQueLeJoueurRecoit)
            .OrderBy(x => x.Langue is "ja" or "ko" or "zh")
            .Select(Montrer)).ToList();

    /// <summary>Le Pokémon tel que la distribution le donnait, ou null s'il est introuvable.</summary>
    public Pokemon? Prendre(DemandeEvenement demande)
    {
        var distribution = Toutes(demande.Generation).FirstOrDefault(x => x.Numero == demande.Numero);
        return distribution is null ? null : lecteur.Decrire(Fabriquer(distribution));
    }

    private static IEnumerable<Distribution> Toutes(int generation)
    {
        var cartes = generation switch
        {
            3 => CartesGba(),
            4 => EncounterEvent.MGDB_G4,
            5 => EncounterEvent.MGDB_G5,
            6 => EncounterEvent.MGDB_G6,
            7 => EncounterEvent.MGDB_G7.Where(carte => carte is WC7),
            _ => [],
        };
        return cartes
            .Select((carte, numero) => (carte, numero))
            .Where(x => x.carte is not MysteryGift { IsEntity: false })
            .Select(x => Lire(generation, x.numero, x.carte));
    }

    /// <summary>Sur GBA, PKHeX ne donne ses distributions qu'en cherchant Pokémon par Pokémon.</summary>
    private static IEnumerable<IEncounterable> CartesGba()
    {
        EncounterMovesetGenerator.PriorityList = [EncounterTypeGroup.Mystery];
        GameVersion[] jeux = [GameVersion.R, GameVersion.S, GameVersion.E, GameVersion.FR, GameVersion.LG];
        return Enumerable
            .Range(1, DernierPokemonGba)
            .SelectMany(espece => EncounterMovesetGenerator
                .GenerateEncounters(new PK3 { Species = (ushort)espece, Language = (int)LanguageID.English }, default, jeux)
                .Where(carte => carte is EncounterGift3 && carte.Species == espece))
            .Distinct();
    }

    private static Distribution Lire(int generation, int numero, IEncounterable carte)
    {
        var titre = carte is MysteryGift cadeau ? cadeau.CardTitle.Replace('\n', ' ').Trim() : "";
        var nom = NomDuDresseur(carte);
        return new Distribution(generation, numero, carte, titre, Langue(carte, $"{titre} {nom}"), Annee(carte, $"{titre} {nom}"));
    }

    private static string NomDuDresseur(IEncounterable carte) => carte switch
    {
        MysteryGift cadeau => cadeau.OriginalTrainerName,
        EncounterGift3 cadeau => cadeau.OriginalTrainerName,
        _ => "",
    };

    private static int NumeroDuDresseur(IEncounterable carte) => carte switch
    {
        MysteryGift cadeau => cadeau.TID16,
        EncounterGift3 cadeau => cadeau.TID16,
        _ => 0,
    };

    private static int? Annee(IEncounterable carte, string texte)
    {
        var date = carte switch
        {
            PGF { Date: { } jour } => jour.Year,
            WC6 { Date: { } jour } => jour.Year,
            WC7 { Date: { } jour } => jour.Year,
            _ => 0,
        };
        // Sans date sur la carte, PKHeX répond celle d'aujourd'hui.
        if (date is > 2002 and < 2020)
            return date;
        return AnneeEcrite().Match(texte) is { Success: true } ecrite ? int.Parse(ecrite.Value) : null;
    }

    [GeneratedRegex("20(0[3-9]|1[0-9])")]
    private static partial Regex AnneeEcrite();

    private static readonly Dictionary<string, string> MotsParLangue = new()
    {
        ["fr"] = "un une le les du des aux et ton ta votre pour avec c'est est voici été obtenez reçois offert cadeau noël",
        ["en"] = "a an the of and your for with it's is get here from gift present to receive special it",
        ["de"] = "ein eine der die das den und dein für mit von vom zum ist es geschenk erhalte",
        ["es"] = "un una el los del y tu para con es al banco regalo consigue especial",
        ["it"] = "un uno una il lo gli della di e tuo per con è dono regalo ricevi speciale",
    };

    private static string Langue(IEncounterable carte, string texte)
    {
        var ecrite = carte switch
        {
            WC7 { Language: not 0 } carte7 => carte7.Language,
            WC6 { Language: not 0 } carte6 => carte6.Language,
            PGF { Language: not 0 } carte5 => carte5.Language,
            PCD carte4 => carte4.Gift.PK.Language,
            EncounterGift3 carte3 => (int)carte3.Language,
            _ => 0,
        };
        if (ecrite is > 0 and <= (int)LanguageID.ChineseT)
            return ((LanguageID)ecrite).GetLanguageCode()[..2];
        if (texte.Any(c => c is >= '\uac00' and <= '\ud7a3'))
            return "ko";
        if (texte.Any(c => c is >= '\u3040' and <= '\u30ff' or >= '\uff00' and <= '\uffef'))
            return "ja";
        if (texte.Any(c => c is >= '\u4e00' and <= '\u9fff'))
            return "zh";
        if (texte.Contains('¡') || texte.Contains('¿'))
            return "es";
        var mots = texte.ToLowerInvariant().Replace('’', '\'').Split([' ', '!', ',', '.', ':', '(', ')'], StringSplitOptions.RemoveEmptyEntries);
        var (langue, nombre) = MotsParLangue
            .Select(x => (x.Key, mots.Count(x.Value.Split(' ').Contains)))
            .MaxBy(x => x.Item2);
        return nombre == 0 ? "en" : langue;
    }

    /// <summary>Ce qui reste pareil d'une langue à l'autre pour une même distribution.</summary>
    private static object Cle(Distribution x)
    {
        var carteNumerotee = x.Carte is MysteryGift { CardID: not 0 } cadeau ? cadeau.CardID : 0;
        var identifiant = carteNumerotee == 0 ? NumeroDuDresseur(x.Carte) : 0;
        return (carteNumerotee, identifiant, Contenu(x.Carte));
    }

    private static object CeQueLeJoueurRecoit(Distribution x) => (NomDuDresseur(x.Carte), Contenu(x.Carte));

    private static object Contenu(IEncounterable carte)
    {
        var objet = carte is MysteryGift cadeau ? cadeau.HeldItem : 0;
        var attaques = string.Join(' ', Attaques(carte).Order());
        return (carte.Species, carte.Form, carte.LevelMin, EstShiny(carte), carte.IsEgg, objet, attaques);
    }

    private static IEnumerable<ushort> Attaques(IEncounterable carte) =>
        carte switch
    {
        PCD { Gift.PK: var pk } => new[] { pk.Move1, pk.Move2, pk.Move3, pk.Move4 }.Where(attaque => attaque != 0),
        IMoveset { Moves: { HasMoves: true } m } => new[] { m.Move1, m.Move2, m.Move3, m.Move4 }.Where(attaque => attaque != 0),
        _ => [],
    };

    private Distribution Meilleure(IEnumerable<Distribution> groupe) =>
        groupe.OrderBy(x => x.Langue == langue ? 0 : x.Langue == "en" ? 1 : 2).First();

    private static bool EstShiny(IEncounterable carte) =>
        carte is MysteryGift cadeau ? cadeau.IsShiny : carte is EncounterGift3 { Shiny: Shiny.Always };

    private Evenement Montrer(Distribution x) =>
        new(
            x.Generation,
            x.Numero,
            x.Carte.Species,
            x.Carte.Form,
            lecteur.Especes[x.Carte.Species],
            x.Carte.LevelMin,
            EstShiny(x.Carte),
            x.Carte.IsEgg,
            x.Titre,
            NomDuDresseur(x.Carte),
            x.Langue,
            x.Annee,
            Attaques(x.Carte).Select(attaque => lecteur.Attaques[attaque]).ToArray()
        );

    /// <summary>Le premier jeu qui donne un Pokémon que PKHeX juge identique à un vrai.</summary>
    private PKM Fabriquer(Distribution x)
    {
        var essais = Jeux(x.Generation).SelectMany(jeu => Enumerable.Range(0, EssaisParJeu).Select(_ => Convertir(x, jeu)));
        PKM? dernier = null;
        foreach (var pk in essais)
        {
            if (new LegalityAnalysis(pk).Valid)
                return pk;
            dernier = pk;
        }
        return dernier!;
    }

    private PKM Convertir(Distribution x, GameVersion jeu)
    {
        var langueDuPokemon = (LanguageID)LanguageDe(x.Langue);
        var joueur = new SimpleTrainerInfo(jeu)
        {
            OT = x.Langue is "ja" or "ko" or "zh" ? "カートリ" : Dresseur,
            TID16 = 28122,
            SID16 = 2026,
            Language = (int)langueDuPokemon,
        };
        var pk = ((IEncounterConvertible)x.Carte).ConvertToPKM(joueur);
        // La date de rencontre d'un œuf ne s'écrit qu'à l'éclosion, mais PKHeX la remplit déjà.
        if (pk is { IsEgg: true, Format: >= 4 })
        {
            pk.EggMetDate ??= pk.MetDate;
            pk.MetDate = null;
        }
        pk.RefreshChecksum();
        return pk;
    }

    private static int LanguageDe(string langue) => langue switch
    {
        "ja" => (int)LanguageID.Japanese,
        "fr" => (int)LanguageID.French,
        "it" => (int)LanguageID.Italian,
        "de" => (int)LanguageID.German,
        "es" => (int)LanguageID.Spanish,
        "ko" => (int)LanguageID.Korean,
        "zh" => (int)LanguageID.ChineseS,
        _ => (int)LanguageID.English,
    };

    private static GameVersion[] Jeux(int generation) => generation switch
    {
        3 => [GameVersion.E, GameVersion.R, GameVersion.S, GameVersion.FR, GameVersion.LG],
        4 => [GameVersion.Pt, GameVersion.D, GameVersion.P, GameVersion.HG, GameVersion.SS],
        5 => [GameVersion.W2, GameVersion.B2, GameVersion.W, GameVersion.B],
        6 => [GameVersion.OR, GameVersion.AS, GameVersion.X, GameVersion.Y],
        _ => [GameVersion.US, GameVersion.UM, GameVersion.SN, GameVersion.MN],
    };
}
