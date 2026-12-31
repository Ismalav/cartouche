using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>Reconnaît une sauvegarde faite avec un autre émulateur, et la remet au format du jeu.</summary>
internal static class Reconnaisseur
{
    public static Reconnue Reconnaitre(Fichier fichier)
    {
        try
        {
            return Lire(fichier.Chemin) is { } sauvegarde
                ? Decrire(fichier.Id, sauvegarde)
                : new Reconnue(fichier.Id, [], "", 0, 0);
        }
        catch (Exception erreur)
        {
            Console.Error.WriteLine($"{fichier.Chemin} : {erreur.Message}");
            return new Reconnue(fichier.Id, [], "", 0, 0);
        }
    }

    /// <summary>Certains émulateurs ajoutent leurs propres octets au fichier : ils ne sont pas repris.</summary>
    public static bool Reprendre(DemandeReprise demande)
    {
        if (Lire(demande.Source) is not { } sauvegarde)
            return false;
        File.WriteAllBytes(demande.Sortie, sauvegarde.Write(BinaryExportSetting.ExcludeFooter | BinaryExportSetting.ExcludeHeader).ToArray());
        return true;
    }

    private static SaveFile? Lire(string chemin) =>
        SaveUtil.TryGetSaveFile(File.ReadAllBytes(chemin), out var sauvegarde) ? sauvegarde : null;

    private static Reconnue Decrire(string id, SaveFile sauvegarde)
    {
        var secondes = (sauvegarde.PlayedHours * 60 + sauvegarde.PlayedMinutes) * 60 + sauvegarde.PlayedSeconds;
        var pokemon = sauvegarde.PartyData.Concat(sauvegarde.BoxData).Count(pk => pk.Species != 0);
        return new Reconnue(id, Jeux(sauvegarde), sauvegarde.OT, secondes, pokemon);
    }

    /// <summary>Les jeux possibles : une sauvegarde de Rubis ne dit pas qu'elle n'est pas de Saphir.</summary>
    private static string[] Jeux(SaveFile sauvegarde) => sauvegarde switch
    {
        SAV3E => ["emeraude"],
        SAV3RS => ["rubis", "saphir"],
        SAV3FRLG => ["rouge-feu", "vert-feuille"],
        SAV4DP => ["diamant", "perle"],
        SAV4Pt => ["platine"],
        SAV4HGSS => ["heartgold", "soulsilver"],
        _ => sauvegarde.Version switch
        {
            GameVersion.B => ["noir"],
            GameVersion.W => ["blanc"],
            GameVersion.B2 => ["noir2"],
            GameVersion.W2 => ["blanc2"],
            GameVersion.X => ["x"],
            GameVersion.Y => ["y"],
            GameVersion.OR => ["rubis-omega"],
            GameVersion.AS => ["saphir-alpha"],
            GameVersion.SN => ["soleil"],
            GameVersion.MN => ["lune"],
            GameVersion.US => ["ultra-soleil"],
            GameVersion.UM => ["ultra-lune"],
            _ => [],
        },
    };
}
