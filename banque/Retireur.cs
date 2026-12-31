using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>
/// Enlève des Pokémon d'une sauvegarde. Comme pour l'envoi, le résultat va dans un autre fichier, relu en
/// entier : tout ce qui devait rester doit être resté pareil.
/// </summary>
internal static class Retireur
{
    public static Envoi Retirer(DemandeRetrait demande)
    {
        if (!SaveUtil.TryGetSaveFile(File.ReadAllBytes(demande.Source), out var sauvegarde))
            return new Envoi(false, []);
        var attendu = Ecrivain.Photographier(sauvegarde);
        var vides = new HashSet<int>();
        var poses = new List<Pose>();
        // De la fin vers le début : retirer un Pokémon de l'équipe avance ceux qui le suivent.
        foreach (var partant in demande.Pokemon.OrderByDescending(p => p.Place))
        {
            var refus = partant.Boite is { } boite
                ? RetirerDeLaBoite(sauvegarde, boite * sauvegarde.BoxSlotCount + partant.Place, partant.Octets, vides)
                : RetirerDeLEquipe(sauvegarde, partant, attendu);
            poses.Add(new Pose(partant.Id, refus, partant.Boite ?? 0, partant.Place));
        }
        if (poses.All(pose => pose.Refus is not null))
            return new Envoi(false, poses);
        File.WriteAllBytes(demande.Sortie, sauvegarde.Write().ToArray());
        return new Envoi(EstIntacte(demande, attendu, vides), poses);
    }

    private static string? RetirerDeLaBoite(SaveFile sauvegarde, int place, string octets, HashSet<int> vides)
    {
        if (place < 0 || place >= sauvegarde.SlotCount || Lecteur.Octets(sauvegarde.GetBoxSlotAtIndex(place)) != octets)
            return "change";
        if (sauvegarde.IsBoxSlotOverwriteProtected(place))
            return "bloque";
        sauvegarde.SetBoxSlotAtIndex(sauvegarde.BlankPKM, place);
        vides.Add(place);
        return null;
    }

    private static string? RetirerDeLEquipe(SaveFile sauvegarde, Partant partant, List<string> attendu)
    {
        var equipe = sauvegarde.PartyData;
        if (partant.Place < 0 || partant.Place >= equipe.Count || Lecteur.Octets(equipe[partant.Place]) != partant.Octets)
            return "change";
        // Comme au PC du jeu : il faut garder un Pokémon capable de se battre.
        if (!equipe.Where((pk, i) => i != partant.Place && !pk.IsEgg && pk.Stat_HPCurrent > 0).Any())
            return "dernier";
        sauvegarde.DeletePartySlot(partant.Place);
        attendu.RemoveAt(sauvegarde.SlotCount + partant.Place);
        return null;
    }

    private static bool EstIntacte(DemandeRetrait demande, List<string> attendu, HashSet<int> vides)
    {
        var octets = File.ReadAllBytes(demande.Sortie);
        if (octets.Length != new FileInfo(demande.Source).Length)
            return false;
        if (!SaveUtil.TryGetSaveFile(octets, out var relue) || !relue.ChecksumsValid)
            return false;
        var apres = Ecrivain.Photographier(relue);
        return apres.Count == attendu.Count
            && vides.All(place => relue.GetBoxSlotAtIndex(place).Species == 0)
            && Enumerable.Range(0, attendu.Count).All(i => vides.Contains(i) || attendu[i] == apres[i]);
    }
}
