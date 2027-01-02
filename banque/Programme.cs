// Lit les Pokémon des sauvegardes pour la banque de Cartouche. La demande arrive en JSON sur l'entrée
// standard, la réponse part en JSON sur la sortie standard.
using System.Text.Json;
using Cartouche.Banque;

using var entree = Console.OpenStandardInput();
using var sortie = Console.OpenStandardOutput();

var demande = JsonSerializer.Deserialize(entree, Format.Default.Demande)!;
var lecteur = new Lecteur(demande.Langue);
var evenements = new Evenements(demande.Langue, lecteur);
var reponse = new Reponse(
    demande.Sauvegardes.Select(lecteur.Lire).ToList(),
    demande.Pokemon.ToDictionary(p => p.Id, lecteur.Decrire),
    lecteur.Talents,
    demande.Imports?.Select(lecteur.Importer).ToList() ?? [],
    demande.Envoi is not null ? Ecrivain.Envoyer(demande.Envoi, lecteur.Especes)
        : demande.Bonbons is not null ? Donneur.DonnerDesBonbons(demande.Bonbons)
        : demande.Declencheur is not null ? Donneur.DonnerUnDeclencheur(demande.Declencheur)
        : demande.Cable is not null ? Donneur.Echanger(demande.Cable, lecteur.Especes)
        : demande.Retrait is not null ? Retireur.Retirer(demande.Retrait)
        : null,
    demande.Reconnaitre?.Select(Reconnaisseur.Reconnaitre).ToList() ?? [],
    demande.Reprendre is not null && Reconnaisseur.Reprendre(demande.Reprendre),
    demande.Evenements ? evenements.Lister() : null,
    demande.Evenement is not null ? evenements.Prendre(demande.Evenement) : null
);
JsonSerializer.Serialize(sortie, reponse, Format.Default.Reponse);
