using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>Lit les sauvegardes et décrit les Pokémon avec PKHeX, sans rien écrire.</summary>
internal sealed class Lecteur(string langue)
{
    private const int PlacesParBoite = 30;

    private readonly GameStrings _textes = GameInfo.GetStrings(langue);

    public IReadOnlyList<string> Talents => _textes.Ability;

    public IReadOnlyList<string> Attaques => _textes.Move;

    public IReadOnlyList<string> Especes => _textes.Species;

    public Sauvegarde Lire(Fichier fichier)
    {
        if (LireOctets(fichier.Chemin) is not { } octets)
            return new Sauvegarde(fichier.Id, "illisible", "", [], [], []);
        try
        {
            return Lire(fichier.Id, octets);
        }
        catch (Exception erreur)
        {
            // Une sauvegarde abîmée ne doit pas empêcher de lire les autres.
            Console.Error.WriteLine($"{fichier.Chemin} : {erreur.Message}");
            return new Sauvegarde(fichier.Id, "illisible", "", [], [], []);
        }
    }

    private Sauvegarde Lire(string id, byte[] octets)
    {
        if (!SaveUtil.TryGetSaveFile(octets, out var sauvegarde))
            return new Sauvegarde(id, "vide", "", [], [], []);
        var equipe = sauvegarde.PartyData.Where(Present).Select(pk => Decrire(pk)).ToList();
        var boites = Enumerable.Range(0, sauvegarde.BoxCount).Select(i => LireBoite(sauvegarde, i)).ToList();
        return new Sauvegarde(id, "lue", sauvegarde.OT, equipe, boites, LireObjets(sauvegarde));
    }

    private List<ObjetCle> LireObjets(SaveFile sauvegarde)
    {
        var noms = _textes.GetItemStrings(sauvegarde.Context, sauvegarde.Version);
        return Declencheur
            .Pour(sauvegarde)
            .Select(x => new ObjetCle(x.Objet, Texte(noms, x.Objet), Donneur.Possede(sauvegarde, x)))
            .ToList();
    }

    public Pokemon? Decrire(Range range)
    {
        var contexte = (EntityContext)range.Generation;
        var pk = EntityFormat.GetFromBytes(Convert.FromBase64String(range.Octets), contexte);
        return pk is not null && Present(pk) ? Decrire(pk) : null;
    }

    /// <summary>Un fichier .pk3 à .pk7, comme en échangent PKHeX et PKForge.</summary>
    public Pokemon? Importer(Fichier fichier)
    {
        if (LireOctets(fichier.Chemin) is not { } octets || !EntityDetection.IsSizePlausible(octets.Length))
            return null;
        var voulu = EntityFileExtension.GetContextFromExtension(Path.GetExtension(fichier.Chemin));
        var pk = EntityFormat.GetFromBytes(octets, voulu);
        return pk is { Format: >= 3 and <= 7 } && Present(pk) ? Decrire(pk) : null;
    }

    public static string Octets(PKM pk)
    {
        var octets = new byte[pk.SIZE_STORED];
        pk.WriteDecryptedDataStored(octets);
        return Convert.ToBase64String(octets);
    }

    /// <summary>L'émulateur peut avoir le fichier ouvert : on le lit sans le réserver.</summary>
    private static byte[]? LireOctets(string chemin)
    {
        try
        {
            using var flux = new FileStream(chemin, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            var octets = new byte[flux.Length];
            flux.ReadExactly(octets);
            return octets;
        }
        catch (Exception erreur) when (erreur is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private static bool Present(PKM pk) => pk.Species != 0 && pk.ChecksumValid;

    private Boite LireBoite(SaveFile sauvegarde, int numero)
    {
        var nom = (sauvegarde as IBoxDetailNameRead)?.GetBoxName(numero) ?? "";
        var places = Enumerable
            .Range(0, PlacesParBoite)
            .Select(place => sauvegarde.GetBoxSlotAtIndex(numero, place))
            .Select(pk => Present(pk) ? Decrire(pk) : null)
            .ToList();
        var fond = (sauvegarde as IBoxDetailWallpaper)?.GetBoxWallpaper(numero);
        return new Boite(nom, fond, places);
    }

    public Pokemon Decrire(PKM pk)
    {
        var espece = pk.PersonalInfo;
        return new Pokemon(
            Octets: Octets(pk),
            Generation: pk.Format,
            Espece: pk.Species,
            Forme: pk.Form,
            Nom: _textes.Species[pk.Species],
            Surnom: pk.IsNicknamed && !pk.IsEgg ? pk.Nickname : null,
            Niveau: pk.CurrentLevel,
            Experience: pk.EXP,
            Sexe: pk.Gender switch { 0 => "♂", 1 => "♀", _ => null },
            Eclat: pk.ShinyXor,
            Oeuf: pk.IsEgg,
            Types: new[] { espece.Type1, espece.Type2 }.Distinct().Select(NomType).ToArray(),
            NumeroTalent: pk.Ability,
            SecondTalent: pk is PK3 { AbilityBit: true },
            Talent: Texte(_textes.Ability, pk.Ability),
            NumeroNature: (int)pk.Nature,
            Nature: Texte(_textes.Natures, (int)pk.Nature),
            Objet: pk.HeldItem > 0 ? Texte(_textes.GetItemStrings(pk.Context, pk.Version), pk.HeldItem) : null,
            Ball: Texte(_textes.balllist, pk.Ball),
            Attaques: LireAttaques(pk),
            Base: [espece.HP, espece.ATK, espece.DEF, espece.SPA, espece.SPD, espece.SPE],
            Individuelles: [pk.IV_HP, pk.IV_ATK, pk.IV_DEF, pk.IV_SPA, pk.IV_SPD, pk.IV_SPE],
            Effort: [pk.EV_HP, pk.EV_ATK, pk.EV_DEF, pk.EV_SPA, pk.EV_SPD, pk.EV_SPE],
            Dresseur: pk.OriginalTrainerName,
            NumeroDresseur: pk.DisplayTID,
            Numero: pk.EncryptionConstant,
            Origine: Texte(_textes.gamelist, (int)pk.Version),
            Lieu: _textes.GetLocationName(false, pk.MetLocation, pk.Format, pk.Generation, pk.Version),
            NiveauRencontre: pk.MetLevel,
            Date: pk.MetDate?.ToString("yyyy-MM-dd")
        );
    }

    private Attaque[] LireAttaques(PKM pk)
    {
        (ushort Id, int Pp, int Plus)[] apprises =
        [
            (pk.Move1, pk.Move1_PP, pk.Move1_PPUps),
            (pk.Move2, pk.Move2_PP, pk.Move2_PPUps),
            (pk.Move3, pk.Move3_PP, pk.Move3_PPUps),
            (pk.Move4, pk.Move4_PP, pk.Move4_PPUps),
        ];
        return apprises
            .Where(a => a.Id != 0)
            .Select(a => new Attaque(
                a.Id,
                Texte(_textes.Move, a.Id),
                NomType(MoveInfo.GetType(a.Id, pk.Context)),
                a.Pp,
                pk.GetMovePP(a.Id, a.Plus),
                a.Plus
            ))
            .ToArray();
    }

    private static string NomType(byte type) => ((MoveType)type).ToString().ToUpperInvariant();

    private static string Texte(IReadOnlyList<string> liste, int numero) =>
        numero >= 0 && numero < liste.Count ? liste[numero] : "";
}
