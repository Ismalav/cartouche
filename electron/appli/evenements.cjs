// Les distributions officielles d'autrefois : les montrer, et en ranger une dans la banque.
const banque = require("../lib/banque.cjs");
const { langue, t } = require("../lib/langue.cjs");
const { Souci } = require("../lib/util.cjs");
const page = require("./banque.cjs");

const interroger = (demande) =>
  banque.interroger({ langue: langue(), sauvegardes: [], pokemon: [], ...demande });

async function lister() {
  const { evenements } = await interroger({ evenements: true });
  const jeuParEspece = new Map();
  const jeuDe = (espece) => {
    if (!jeuParEspece.has(espece)) jeuParEspece.set(espece, page.jeuxDuPokemon(espece, null)[0]?.cle ?? null);
    return jeuParEspece.get(espece);
  };
  return evenements.map((evenement) => ({
    ...evenement,
    image: {
      jeu: jeuDe(evenement.espece),
      nom: `${evenement.espece}-${evenement.forme}-0-${evenement.shiny ? 1 : 0}`,
    },
  }));
}

async function recuperer(generation, numero) {
  const { distribue } = await interroger({ evenement: { generation, numero } });
  if (!distribue) throw new Souci("Cet événement est introuvable.");
  const { octets } = distribue;
  banque.ranger([{ octets, generation, date: Date.now(), propre: null }]);
  const nom = distribue.oeuf ? t("Œuf") : distribue.nom;
  return { texte: t`${nom} est dans ta banque.`, vue: await page.relire() };
}

module.exports = { lister, recuperer };
