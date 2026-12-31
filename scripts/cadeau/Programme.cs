// Fabrique le Pokémon offert avec une mise à jour, au format DS, pour electron/lib/cadeaux.json. Ce format
// est le premier à garder un talent que l'espèce n'a pas.
// Usage : dotnet run --project scripts/cadeau -- <espèce> <niveau> <objet> <attaques> <numéro d'ID>
// [talent=<numéro>] [nature=<numéro>] [shiny]
// Exemple, le Pikachu de la 1.17.0 : 25 10 243 57,84,98,86 1170 talent=11 nature=15 shiny
using PKHeX.Core;

// Les jeux DS s'arrêtent à sept lettres : « Cartouche » n'y tient pas.
const string Dresseur = "CRTOUCH";
const int IvDesCadeaux = 25;
// Les Pokémon distribués lors d'un événement portent ce lieu.
const ushort Evenement = 3075;

var espece = ushort.Parse(args[0]);
var niveau = byte.Parse(args[1]);
var objet = int.Parse(args[2]);
var attaques = args[3].Split(',').Select(ushort.Parse).ToArray();
var numero = ushort.Parse(args[4]);
var talent = Option("talent=");
var nature = Option("nature=");
var shiny = args.Contains("shiny");

// Sur DS, la nature vient de la personnalité.
var personnalite = Util.Rand32();
while (nature is not null && personnalite % 25 != uint.Parse(nature))
    personnalite = Util.Rand32();
Console.WriteLine($"fr : {Octets(LanguageID.French)}");
Console.WriteLine($"en : {Octets(LanguageID.English)}");

string? Option(string nom) => args.FirstOrDefault(texte => texte.StartsWith(nom))?[nom.Length..];

string Octets(LanguageID langue)
{
    var pk = new PK4
    {
        Species = espece,
        PID = personnalite,
        Language = (int)langue,
        OriginalTrainerName = Dresseur,
        TID16 = numero,
        Version = GameVersion.Pt,
        Ball = (byte)Ball.Poke,
        MetLocation = Evenement,
        MetLevel = niveau,
        MetDate = new DateOnly(2027, 1, 1),
        HeldItem = objet,
        // Aucune capture ne donne cette marque ni ce ruban.
        FatefulEncounter = true,
        RibbonNational = true,
    };
    pk.SID16 = SecretPour(shiny);
    pk.CurrentLevel = niveau;
    pk.OriginalTrainerFriendship = pk.PersonalInfo.BaseFriendship;
    pk.Nickname = SpeciesName.GetSpeciesNameGeneration(espece, (int)langue, pk.Format);
    pk.SetIVs([IvDesCadeaux, IvDesCadeaux, IvDesCadeaux, IvDesCadeaux, IvDesCadeaux, IvDesCadeaux]);
    pk.Gender = EntityGender.GetFromPID(espece, personnalite);
    pk.RefreshAbility((int)(personnalite & 1));
    if (talent is not null)
        pk.Ability = int.Parse(talent);
    pk.SetMoves(attaques);
    pk.RefreshChecksum();
    var octets = new byte[pk.SIZE_STORED];
    pk.WriteDecryptedDataStored(octets);
    return Convert.ToBase64String(octets);
}

ushort SecretPour(bool brillant)
{
    var secret = (ushort)(numero ^ (personnalite >> 16) ^ (personnalite & 0xFFFF));
    return brillant ? secret : (ushort)~secret;
}
