using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>Fait évoluer un Pokémon comme le ferait un échange dans le jeu qui le reçoit.</summary>
internal static class Evolueur
{
    private const int PierreStaseGba = 195;
    private const int PierreStase = 229;

    /// <summary>
    /// Le nom de son évolution, ou null s'il n'évolue pas. « Changees » : les évolutions par échange d'une
    /// version randomisée, vide si le jeu a celles d'origine. « Seul » : Carabing et Escargaume, qui
    /// s'échangent normalement l'un contre l'autre, évoluent aussi.
    /// </summary>
    public static string? Evoluer(PKM pk, List<EvolutionChangee>? changees, bool seul, IReadOnlyList<string> noms)
    {
        if (pk.IsEgg || pk.HeldItem == (pk.Format == 3 ? PierreStaseGba : PierreStase))
            return null;
        // Sur GBA, les objets ont leurs propres numéros : on compare avec ceux des jeux suivants.
        var tenu = pk.Format == 3 ? ItemConverter.GetItemFuture3((ushort)pk.HeldItem) : pk.HeldItem;
        var possibles = changees is null ? DOrigine(pk, seul) : Changees(pk, changees);
        if (possibles.FirstOrDefault(e => e.Objet == 0 || e.Objet == tenu) is not { } evolution)
            return null;
        var experience = pk.EXP;
        var talent = pk.Format == 3 ? (((PK3)pk).AbilityBit ? 1 : 0) : Math.Max(0, pk.AbilityNumber >> 1);
        pk.Species = evolution.Vers;
        pk.Form = evolution.FormeVers;
        pk.EXP = experience;
        pk.RefreshAbility(talent);
        if (evolution.Talents is { } talents && talent < talents.Length && talents[talent] > 0 && pk.Format > 3)
            pk.Ability = talents[talent];
        if (!pk.IsNicknamed)
            pk.Nickname = SpeciesName.GetSpeciesNameGeneration(evolution.Vers, pk.Language, pk.Format);
        if (evolution.Objet != 0)
            pk.HeldItem = 0;
        pk.RefreshChecksum();
        return noms[evolution.Vers];
    }

    private static IEnumerable<EvolutionChangee> DOrigine(PKM pk, bool seul)
    {
        foreach (var methode in EvolutionTree.GetEvolutionTree(pk.Context).Forward.GetForward(pk.Species, pk.Form).ToArray())
            if (
                methode.Method is EvolutionType.Trade or EvolutionType.TradeHeldItem
                || (seul && methode.Method is EvolutionType.TradeShelmetKarrablast)
            )
                yield return new EvolutionChangee(
                    pk.Species,
                    pk.Form,
                    methode.Species,
                    methode.GetDestinationForm(pk.Form),
                    ObjetDemande(pk, methode),
                    null
                );
    }

    private static int ObjetDemande(PKM pk, EvolutionMethod methode) =>
        methode.Method is not EvolutionType.TradeHeldItem ? 0
        : pk.Format == 3 ? ItemConverter.GetItemFuture3(methode.Argument)
        : methode.Argument;

    private static IEnumerable<EvolutionChangee> Changees(PKM pk, List<EvolutionChangee> changees) =>
        changees.Where(e => e.Espece == pk.Species && e.Forme == pk.Form);
}
