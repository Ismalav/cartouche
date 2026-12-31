// Les cadeaux des mises à jour : les montrer, puis les ranger dans la banque, une seule fois chacun.
const { app } = require("electron");
const banque = require("../lib/banque.cjs");
const cadeaux = require("../lib/cadeaux.cjs");
const { Souci } = require("../lib/util.cjs");
const page = require("./banque.cjs");
const { enregistrer, langueVoulue, reglages } = require("./reglages.cjs");

const suivis = () => reglages().cadeaux ?? {};
const accessibles = () => cadeaux.accessibles(suivis(), reglages().versionLue, app.getVersion());

/** Au moins un cadeau à prendre : l'icône du haut de la page se secoue. */
const enAttente = () => accessibles().some(({ pris }) => !pris);

const enRange = ({ generation, octets }) => ({
  octets: octets[langueVoulue()],
  generation,
  propre: null,
});

const lister = () =>
  Promise.all(
    accessibles().map(async (cadeau) => ({
      version: cadeau.version,
      pris: cadeau.pris,
      histoire: cadeau.histoire[langueVoulue()],
      pokemon: await page.apercu(enRange(cadeau)),
    })),
  );

function recuperer(version) {
  const cadeau = accessibles().find((c) => c.version === version);
  if (!cadeau || cadeau.pris) throw new Souci("Ce cadeau n'est plus disponible.");
  banque.ranger([{ ...enRange(cadeau), date: Date.now() }]);
  enregistrer({ cadeaux: { ...suivis(), [version]: "pris" } });
}

/** « Quoi de neuf » est fermé : un cadeau pas encore pris attend sous l'icône du haut de la page. */
function marquerNouveautesLues() {
  const vus = accessibles().map(({ version, pris }) => [version, pris ? "pris" : "laisse"]);
  enregistrer({ versionLue: app.getVersion(), cadeaux: { ...suivis(), ...Object.fromEntries(vus) } });
}

module.exports = { enAttente, lister, recuperer, marquerNouveautesLues };
