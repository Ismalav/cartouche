using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>
/// Pose des Pokémon dans les places libres d'une sauvegarde. Le résultat va dans un autre fichier, relu
/// en entier : l'appli ne remplace la sauvegarde que si tout le reste est resté pareil.
/// </summary>
internal static class Ecrivain
{
    public static Envoi Envoyer(DemandeEnvoi demande)
    {
        if (!SaveUtil.TryGetSaveFile(File.ReadAllBytes(demande.Source), out var sauvegarde))
            return new Envoi(false, []);
        var avant = Photographier(sauvegarde);
        var poses = demande.Pokemon.Select(voyageur => Poser(sauvegarde, voyageur)).ToList();
        if (poses.All(pose => pose.Refus is not null))
            return new Envoi(false, poses);
        File.WriteAllBytes(demande.Sortie, sauvegarde.Write().ToArray());
        return new Envoi(EstIntacte(demande, avant, poses), poses);
    }

    private static Pose Poser(SaveFile sauvegarde, Voyageur voyageur)
    {
        var pk = EntityFormat.GetFromBytes(Convert.FromBase64String(voyageur.Octets), (EntityContext)voyageur.Generation);
        if (pk is null)
            return Refuser(voyageur, "illisible");
        if (pk.Format > sauvegarde.Generation)
            return Refuser(voyageur, "ancien");
        if (pk.Format < sauvegarde.Generation && pk.IsEgg)
            return Refuser(voyageur, "oeuf");
        var arrive = EntityConverter.ConvertToType(pk, sauvegarde.PKMType, out _);
        if (arrive is null || !sauvegarde.Personal.IsPresentInGame(arrive.Species, arrive.Form))
            return Refuser(voyageur, "espece");
        if (new[] { arrive.Move1, arrive.Move2, arrive.Move3, arrive.Move4 }.Any(m => m > sauvegarde.MaxMoveID))
            return Refuser(voyageur, "attaque");
        if (arrive.HeldItem > sauvegarde.MaxItemID)
            arrive.HeldItem = 0;
        if (PlaceLibre(sauvegarde) is not { } place)
            return Refuser(voyageur, "plein");
        if (voyageur.Experience is { } experience)
            arrive.EXP = experience;
        else if (arrive.CurrentLevel != voyageur.Niveau)
            arrive.CurrentLevel = voyageur.Niveau;
        // D'une génération à l'autre, la conversion remet un talent de l'espèce.
        if (voyageur.Talent is { } talent && arrive.Format > 3)
            arrive.Ability = talent;
        sauvegarde.SetBoxSlotAtIndex(arrive, place);
        return new Pose(voyageur.Id, null, place / sauvegarde.BoxSlotCount, place % sauvegarde.BoxSlotCount);
    }

    private static Pose Refuser(Voyageur voyageur, string raison) => new(voyageur.Id, raison, 0, 0);

    private static int? PlaceLibre(SaveFile sauvegarde)
    {
        for (var i = 0; i < sauvegarde.SlotCount; i++)
            if (sauvegarde.GetBoxSlotAtIndex(i).Species == 0 && !sauvegarde.IsBoxSlotOverwriteProtected(i))
                return i;
        return null;
    }

    internal static List<string> Photographier(SaveFile sauvegarde) =>
        Enumerable
            .Range(0, sauvegarde.SlotCount)
            .Select(i => sauvegarde.GetBoxSlotAtIndex(i))
            .Concat(sauvegarde.PartyData)
            .Select(Lecteur.Octets)
            .Append($"{sauvegarde.OT} {sauvegarde.ID32} {sauvegarde.PlayTimeString} {sauvegarde.Money}")
            .ToList();

    private static bool EstIntacte(DemandeEnvoi demande, List<string> avant, List<Pose> poses)
    {
        var octets = File.ReadAllBytes(demande.Sortie);
        if (octets.Length != new FileInfo(demande.Source).Length)
            return false;
        if (!SaveUtil.TryGetSaveFile(octets, out var relue) || !relue.ChecksumsValid)
            return false;
        var apres = Photographier(relue);
        var changees = poses
            .Where(pose => pose.Refus is null)
            .Select(pose => pose.Boite * relue.BoxSlotCount + pose.Place)
            .ToHashSet();
        return apres.Count == avant.Count
            && changees.All(place => relue.GetBoxSlotAtIndex(place) is { Species: not 0, ChecksumValid: true })
            && Enumerable.Range(0, avant.Count).All(i => changees.Contains(i) || avant[i] == apres[i]);
    }
}
