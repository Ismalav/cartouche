using PKHeX.Core;

namespace Cartouche.Banque;

/// <summary>
/// Les objets distribués par Nintendo qui ouvrent un lieu du jeu : Passe Éon, Flûte Azur, Passe Liberté… Le
/// jeu veut aussi un signe caché, posé à la réception : sans lui, l'objet seul ne sert à rien.
/// </summary>
internal sealed record Declencheur(ushort Objet, Func<SaveFile, bool> EstActif, Action<SaveFile> Activer)
{
    public static Declencheur? Trouver(SaveFile sauvegarde, int objet) =>
        Pour(sauvegarde).FirstOrDefault(declencheur => declencheur.Objet == objet);

    /// <summary>Numéros relevés dans le code des jeux. Vide : ce jeu n'a pas d'objet de ce genre.</summary>
    public static IReadOnlyList<Declencheur> Pour(SaveFile sauvegarde) =>
        sauvegarde switch
        {
            SAV3RS => [Drapeau(275, 0x853)],
            SAV3E => [Drapeau(275, 0x8B3), Drapeau(376, 0x8D6), Drapeau(371, 0x8D5), Drapeau(370, 0x8E0)],
            SAV3FRLG => [Drapeau(371, 0x84B), Drapeau(370, 0x84A)],
            SAV4DP => [CarteMembre, LettreDeChen, FluteAzur],
            SAV4Pt => [CarteMembre, LettreDeChenPlatine, FluteAzur, CleSecrete],
            SAV4HGSS => [Mystecristal],
            SAV5BW => [PasseLiberte],
            SAV6AO => [PasseEon],
            _ => [],
        };

    private static readonly Declencheur CarteMembre = Valeur(454, 67, 0x1209);
    private static readonly Declencheur LettreDeChen = Valeur(452, 68, 0x1112);
    private static readonly Declencheur FluteAzur = Valeur(455, 69, 0x1123);
    private static readonly Declencheur CleSecrete = Valeur(467, 70, 0x1103);
    private static readonly Declencheur Mystecristal = Valeur(536, 67, 0x06F2);

    /// <summary>Platine fait aussi venir Viviane sur la Route 224, une seule fois.</summary>
    private static readonly Declencheur LettreDeChenPlatine = LettreDeChen with
    {
        Activer = sauvegarde =>
        {
            LettreDeChen.Activer(sauvegarde);
            var platine = (SAV4)sauvegarde;
            if (platine.GetWork(87) == 0)
                platine.SetWork(87, 1);
        },
    };

    private static readonly Declencheur PasseLiberte = new(
        574,
        sauvegarde => ((SAV5BW)sauvegarde).Misc.IsLibertyTicketActivated,
        sauvegarde => ((SAV5BW)sauvegarde).Misc.IsLibertyTicketActivated = true
    );

    private static readonly Declencheur PasseEon = new(
        726,
        sauvegarde => ((SAV6AO)sauvegarde).Blocks.Sango.EonTicketReceivedMagic == WC6.EonTicketConst,
        sauvegarde => ((SAV6AO)sauvegarde).Blocks.Sango.ReceiveEon()
    );

    private static Declencheur Drapeau(ushort objet, int numero) =>
        new(
            objet,
            sauvegarde => ((SAV3)sauvegarde).GetEventFlag(numero),
            sauvegarde => ((SAV3)sauvegarde).SetEventFlag(numero, true)
        );

    private static Declencheur Valeur(ushort objet, int variable, ushort valeur) =>
        new(
            objet,
            sauvegarde => ((SAV4)sauvegarde).GetWork(variable) == valeur,
            sauvegarde => ((SAV4)sauvegarde).SetWork(variable, valeur)
        );
}
