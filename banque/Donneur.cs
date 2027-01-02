using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>
/// Ce que le joueur se donne lui-même : des Super Bonbons, un objet d'événement, ou un échange avec
/// personne pour faire évoluer un Pokémon. La sauvegarde d'origine n'est jamais touchée.
/// </summary>
internal static class Donneur
{
    private const ushort SuperBonbonGba = 68;
    private const ushort SuperBonbon = 50;

    /// <summary>« Poses » vide avec « Reussi » faux : la sauvegarde n'a pas pu être lue, ou relue.</summary>
    public static Envoi DonnerDesBonbons(DemandeBonbons demande)
    {
        if (!SaveUtil.TryGetSaveFile(File.ReadAllBytes(demande.Source), out var sauvegarde))
            return new Envoi(false, []);
        var bonbon = sauvegarde.Generation == 3 ? SuperBonbonGba : SuperBonbon;
        var voulus = Math.Min(Maximum(sauvegarde.Inventory, bonbon), Combien(sauvegarde.Inventory, bonbon) + demande.Nombre);
        if (voulus == Combien(sauvegarde.Inventory, bonbon))
            return new Envoi(false, [Refuser("maximum")]);
        return Mettre(sauvegarde, demande.Source, demande.Sortie, bonbon, voulus, _ => true);
    }

    /// <summary>L'objet qui ouvre un événement, et le signe caché que le jeu attend avec lui.</summary>
    public static Envoi DonnerUnDeclencheur(DemandeDeclencheur demande)
    {
        if (!SaveUtil.TryGetSaveFile(File.ReadAllBytes(demande.Source), out var sauvegarde))
            return new Envoi(false, []);
        if (Declencheur.Trouver(sauvegarde, demande.Objet) is not { } declencheur)
            return new Envoi(false, [Refuser("absent")]);
        if (Possede(sauvegarde, declencheur))
            return new Envoi(false, [Refuser("maximum")]);
        declencheur.Activer(sauvegarde);
        return Mettre(sauvegarde, demande.Source, demande.Sortie, declencheur.Objet, 1, declencheur.EstActif);
    }

    public static bool Possede(SaveFile sauvegarde, Declencheur declencheur) =>
        declencheur.EstActif(sauvegarde) && Combien(sauvegarde.Inventory, declencheur.Objet) > 0;

    /// <summary>Met l'objet dans le sac, écrit, puis relit : rien d'autre ne doit avoir bougé.</summary>
    private static Envoi Mettre(SaveFile sauvegarde, string source, string sortie, ushort objet, int voulus, Func<SaveFile, bool> estBon)
    {
        var avant = Ecrivain.Photographier(sauvegarde);
        var sac = sauvegarde.Inventory;
        var autres = Contenu(sac, objet);
        if (Place(sac, objet) is not { } place)
            return new Envoi(false, [Refuser("plein")]);
        place.Index = objet;
        place.Count = voulus;
        sac.CopyTo(sauvegarde);
        File.WriteAllBytes(sortie, sauvegarde.Write().ToArray());
        var relue = Ecrivain.Relire(source, sortie);
        var intacte =
            relue is not null
            && Ecrivain.Photographier(relue).SequenceEqual(avant)
            && Contenu(relue.Inventory, objet).SequenceEqual(autres)
            && Combien(relue.Inventory, objet) == voulus
            && estBon(relue);
        return new Envoi(intacte, [new Pose("objet", null, 0, voulus)]);
    }

    /// <summary>La place où il est déjà, ou la première vide de sa poche.</summary>
    private static InventoryItem? Place(PlayerBag sac, ushort objet)
    {
        var places = sac.Pouches.FirstOrDefault(poche => poche.CanContain(objet))?.Items;
        return places?.FirstOrDefault(place => place.Index == objet && place.Count > 0)
            ?? places?.FirstOrDefault(place => place.Index == 0 || place.Count == 0);
    }

    private static int Maximum(PlayerBag sac, ushort objet) =>
        sac.Pouches.FirstOrDefault(poche => poche.CanContain(objet))?.MaxCount ?? 0;

    public static Envoi Echanger(DemandeCable demande, IReadOnlyList<string> noms)
    {
        if (!SaveUtil.TryGetSaveFile(File.ReadAllBytes(demande.Source), out var sauvegarde))
            return new Envoi(false, []);
        var avant = Ecrivain.Photographier(sauvegarde);
        var rang = demande.Boite is { } boite
            ? boite * sauvegarde.BoxSlotCount + demande.Place
            : sauvegarde.SlotCount + demande.Place;
        if (rang < 0 || rang >= avant.Count - 1 || avant[rang] != demande.Octets)
            return new Envoi(false, [Refuser("change")]);
        var pk = demande.Boite is null ? sauvegarde.PartyData[demande.Place] : sauvegarde.GetBoxSlotAtIndex(rang);
        if (demande.Boite is not null && sauvegarde.IsBoxSlotOverwriteProtected(rang))
            return new Envoi(false, [Refuser("bloque")]);
        var (pv, pvMax) = (pk.Stat_HPCurrent, pk.Stat_HPMax);
        if (Evolueur.Evoluer(pk, demande.Evolutions, true, noms) is not { } evolution)
            return new Envoi(false, [Refuser("evolution")]);
        if (demande.Boite is null)
        {
            // Dans l'équipe, le jeu garde les statistiques : il les refait au prochain niveau ou combat.
            pk.ResetPartyStats();
            pk.Stat_HPCurrent = pv == 0 ? 0 : Math.Clamp(pv + pk.Stat_HPMax - pvMax, 1, pk.Stat_HPMax);
            sauvegarde.SetPartySlotAtIndex(pk, demande.Place);
        }
        else
            sauvegarde.SetBoxSlotAtIndex(pk, rang);
        File.WriteAllBytes(demande.Sortie, sauvegarde.Write().ToArray());
        var relue = Ecrivain.Relire(demande.Source, demande.Sortie);
        var apres = relue is null ? [] : Ecrivain.Photographier(relue);
        var intacte = apres.Count == avant.Count && Enumerable.Range(0, avant.Count).All(i => i == rang ? avant[i] != apres[i] : avant[i] == apres[i]);
        return new Envoi(intacte, [new Pose("cable", null, demande.Boite ?? 0, demande.Place, evolution)]);
    }

    private static Pose Refuser(string raison) => new("", raison, 0, 0);

    private static int Combien(PlayerBag sac, ushort objet) =>
        sac.Pouches.SelectMany(poche => poche.Items).Where(x => x.Index == objet).Sum(x => x.Count);

    private static List<string> Contenu(PlayerBag sac, ushort sauf) =>
        sac.Pouches
            .SelectMany(poche => poche.Items.Where(x => x.Count > 0 && x.Index != sauf).Select(x => $"{poche.Type} {x.Index} {x.Count}"))
            .ToList();
}
