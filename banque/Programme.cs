// Lit les Pokémon des sauvegardes pour la banque de Cartouche. La demande arrive en JSON sur l'entrée
// standard, la réponse part en JSON sur la sortie standard.
using System.Text.Json;
using Cartouche.Banque;

using var entree = Console.OpenStandardInput();
using var sortie = Console.OpenStandardOutput();

var demande = JsonSerializer.Deserialize(entree, Format.Default.Demande)!;
var lecteur = new Lecteur(demande.Langue);
var reponse = new Reponse(
    demande.Sauvegardes.Select(lecteur.Lire).ToList(),
    demande.Pokemon.ToDictionary(p => p.Id, lecteur.Decrire),
    lecteur.Talents,
    demande.Imports?.Select(lecteur.Importer).ToList() ?? [],
    demande.Envoi is not null ? Ecrivain.Envoyer(demande.Envoi)
        : demande.Retrait is not null ? Retireur.Retirer(demande.Retrait)
        : null,
    demande.Reconnaitre?.Select(Reconnaisseur.Reconnaitre).ToList() ?? [],
    demande.Reprendre is not null && Reconnaisseur.Reprendre(demande.Reprendre)
);
JsonSerializer.Serialize(sortie, reponse, Format.Default.Reponse);
