import { useEffect, useState } from "react";
import { agir, type Etat, type Question } from "../pont";
import { t } from "../../electron/lib/langue.cjs";
import { premier } from "../navigation";
import { court } from "../Vignette";
import { Bonbons } from "./Bonbons";
import { ToutesLesBoites } from "./Boites";
import { ChoixDecor } from "./ChoixDecor";
import { Chercher, type Lieu } from "./Chercher";
import { couleurDe } from "./couleurs";
import { avertissements, avertissementsDepot, refusDe, retourAuJeu } from "./envoi";
import { Envoyer } from "./Envoyer";
import { Evenements } from "./Evenements";
import { ObjetsEvenement } from "./ObjetsEvenement";
import { Etagere } from "./Etagere";
import { Fiche } from "./Fiche";
import { useGlisser } from "./glisser";
import { LigneParties } from "./LigneParties";
import { Message } from "./Message";
import { Outil } from "./Outil";
import { parJeu } from "./parJeu";
import { Rangement } from "./Rangement";
import {
  annulerTransfert,
  appeler,
  brancherCable,
  compte,
  decorer,
  deplacer,
  deposer,
  donnerBonbons,
  donnerObjet,
  envoyer,
  exporter,
  fondDe,
  importer,
  recupererEvenement,
  type Evenement,
  nommer,
  ouvrir,
  relacher,
  type Banque,
  type Boite,
  type Partie,
  type Place,
} from "./modele";

/** Une partie montre d'abord son équipe, comme une boîte de plus. */
const pagesDe = (partie: Partie): Boite[] =>
  partie.equipe.length
    ? [
        {
          nom: t("Équipe"),
          equipe: true,
          places: Array.from({ length: 6 }, (_, i) => partie.equipe[i] ?? null),
        },
        ...partie.boites,
      ]
    : partie.boites;

/** Le numéro que l'outil connaît : celui de la boîte, ou null pour l'équipe. */
const numeroDansLeJeu = (pages: Boite[], rang: number) =>
  pages[rang].equipe ? null : rang - (pages[0].equipe ? 1 : 0);

export function PageBanque({
  etat,
  objetsPour,
  fermer,
  demander,
}: {
  etat: Etat;
  /** Arrivée depuis les sauvegardes d'une partie : ses objets d'événement s'ouvrent tout de suite. */
  objetsPour: string | null;
  fermer: () => void;
  demander: (q: Question) => void;
}) {
  const [banque, setBanque] = useState<Banque | null>(null);
  const [lue, setLue] = useState(false);
  /** Le lieu affiché : une partie, ou null pour la banque. */
  const [lieu, setLieu] = useState<string | null>(objetsPour);
  const [numero, setNumero] = useState(0);
  const [choisie, setChoisie] = useState(0);
  const [survolee, setSurvolee] = useState<number | null>(null);
  const [tenue, setTenue] = useState<Place | null>(null);
  /** Sous le curseur, en bas de la page : « banque », « jeu:… », « partie:… », ou null. */
  const [regardee, setRegardee] = useState<string | null>(null);
  /** Le jeu dont la planche montre les parties. */
  const [deploye, setDeploye] = useState<string | null>(null);
  /** Ce qui vient de se passer. « run » : la partie qui a reçu un Pokémon. */
  const [nouvelle, setNouvelle] = useState<{ texte: string; run?: string; annulable?: boolean } | null>(null);
  const [fenetre, setFenetre] = useState<
    "boites" | "chercher" | "decor" | "envoyer" | "bonbons" | "objets" | "evenements" | null
  >(objetsPour ? "objets" : null);
  useEffect(() => {
    ouvrir().then((ouverte) => {
      setBanque(ouverte ?? null);
      setLue(true);
      if (objetsPour && !ouverte?.parties.some(({ run }) => run === objetsPour))
        setNouvelle({ texte: t("Sauvegarde d'abord une fois dans le menu du jeu.") });
    });
  }, [etat.langue]);
  useEffect(() => () => void agir("fermerBanque"), []);
  useEffect(() => {
    if (lue && !fenetre) requestAnimationFrame(premier);
  }, [lue, fenetre]);

  const partie = banque?.parties.find((p) => p.run === lieu);
  const boites = partie ? pagesDe(partie) : (banque?.boites ?? []);
  const rang = Math.min(numero, Math.max(0, boites.length - 1));
  const boite = boites[rang];
  const pokemon = boite?.places[choisie] ?? null;
  const pris = tenue && ((partie ? boites : banque?.boites)?.[tenue.boite]?.places[tenue.place] ?? null);
  const rayons = parJeu(banque?.parties ?? []);
  const nomDe = (cle: string) => {
    const jeu = etat.jeux.find((j) => j.cle === cle);
    return jeu ? court(jeu) : "";
  };
  const recevoir = (vue: Banque | undefined) => vue && setBanque(vue);
  const aller = (nouveau: string | null, page = 0, place = 0) => {
    setNouvelle(null);
    setLieu(nouveau);
    setNumero(page);
    setTenue(null);
    setSurvolee(null);
    setChoisie(place);
  };
  const allerA = ({ run, boite: laBoite, place }: Lieu) => {
    const aUneEquipe = !!banque?.parties.find((p) => p.run === run)?.equipe.length;
    aller(run, laBoite === null ? 0 : laBoite + (aUneEquipe ? 1 : 0), place);
    setFenetre(null);
  };

  const direCopies = (copies: number) =>
    setNouvelle({
      texte: copies ? t`${copies} Pokémon dans la banque.` : t("Déjà dans la banque."),
    });
  const garder = (page: number, place: number | null) => {
    const sortir = async () => {
      const resultat = await deposer(partie!.run, numeroDansLeJeu(boites, page), place);
      if (!resultat) return;
      setBanque(resultat.vue);
      setNouvelle({ texte: resultat.texte, annulable: true });
    };
    const alertes = avertissementsDepot(partie!);
    if (!alertes.length) return void sortir();
    demander({
      titre: t("Déposer dans ta banque ?"),
      texte: alertes.join(" "),
      oui: t("Déposer"),
      faire: sortir,
    });
  };
  const envoyerVers = async (run: string, page: number, place: number | null) => {
    const resultat = await envoyer(run, page, place);
    if (!resultat) return;
    setBanque(resultat.vue);
    setNouvelle({ texte: resultat.texte, run, annulable: true });
  };
  /** Demande d'abord si l'envoi a une conséquence que le joueur ne voit pas. */
  const proposerEnvoi = (run: string, depuis: Place) => {
    const destination = banque!.parties.find((p) => p.run === run)!;
    const voyageur = banque!.boites[depuis.boite].places[depuis.place]!;
    const partir = () => envoyerVers(run, depuis.boite, depuis.place);
    const alertes = avertissements(destination, [voyageur]);
    if (!alertes.length) return void partir();
    demander({
      titre: t`Envoyer ${appeler(voyageur)} dans ${nomDe(destination.jeu)}, ${destination.nom} ?`,
      texte: alertes.join(" "),
      oui: t("Envoyer"),
      faire: partir,
    });
  };
  const montrerDon = (resultat: { texte: string; vue: Banque } | undefined) => {
    if (!resultat) return;
    setBanque(resultat.vue);
    setNouvelle({ texte: resultat.texte, annulable: true });
  };
  const ajouterBonbons = async (nombre: number) => {
    setFenetre(null);
    montrerDon(await donnerBonbons(partie!.run, nombre));
  };
  const ajouterObjet = async (numero: number) => {
    setFenetre(null);
    montrerDon(await donnerObjet(partie!.run, numero));
  };
  const evoluerParCable = () =>
    demander({
      titre: t`Échanger ${appeler(pokemon!)} avec le câble link ?`,
      texte: [t("Il évolue comme après un échange, et reste dans cette partie."), ...retourAuJeu(partie!)]
        .filter(Boolean)
        .join(" "),
      oui: t("Échanger"),
      faire: async () => montrerDon(await brancherCable(partie!.run, numeroDansLeJeu(boites, rang), choisie)),
    });
  const annuler = async () => {
    setNouvelle(null);
    recevoir(await annulerTransfert());
  };

  /** Sur un jeu, c'est la dernière partie jouée qui peut le recevoir. */
  const partieDe = (cible: string | null) => {
    const siennes = rayons.find(({ jeu }) => `jeu:${jeu}` === cible)?.parties;
    if (!siennes) return banque?.parties.find((p) => `partie:${p.run}` === cible);
    return siennes.find((p) => !pris || !refusDe(p, [pris])) ?? siennes[0];
  };
  const accepte = (cible: string) => {
    if (!pris) return false;
    if (cible === "banque") return !!partie;
    if (cible.startsWith("place:")) return !partie;
    const destination = partieDe(cible);
    return !partie && !!destination && !refusDe(destination, [pris]);
  };
  /** Le Pokémon tenu arrive : sur une place, dans une partie, ou dans la banque. */
  const lacher = async (cible: string | null) => {
    if (!tenue) return;
    setTenue(null);
    if (!cible) return;
    const [genre, valeur] = cible.split(":");
    if (genre === "banque") return garder(tenue.boite, tenue.place);
    if (genre !== "place") return proposerEnvoi(partieDe(cible)!.run, tenue);
    const arrivee = { boite: rang, place: Number(valeur) };
    setChoisie(arrivee.place);
    if (arrivee.boite !== tenue.boite || arrivee.place !== tenue.place)
      recevoir(await deplacer(tenue, arrivee));
  };
  const prendre = (place: number) => {
    setNouvelle(null);
    setTenue({ boite: rang, place });
  };
  const changer = (nouveau: number) => {
    setSurvolee(null);
    setNumero(nouveau);
  };
  const { glisse, cible, saisir, main } = useGlisser({
    accepte,
    lacher,
    tourner: (sens) => changer((rang + sens + boites.length) % boites.length),
  });

  const porte = glisse ? null : pris;
  const visee = glisse ? cible : regardee;
  useEffect(() => {
    if (visee?.startsWith("jeu:")) setDeploye(visee.slice(4));
    if (visee === "banque") setDeploye(null);
  }, [visee]);
  const rayon = rayons.find(({ jeu }) => jeu === (deploye ?? partie?.jeu));
  const montre = pris ?? boite?.places[survolee ?? choisie] ?? null;
  const surLaPlace = (place: number) => {
    if (partie) return void (boite.places[place] && garder(rang, place));
    if (tenue) return void lacher(`place:${place}`);
    if (boite.places[place]) prendre(place);
  };
  const choisirEnBas = (but: string) => {
    if (pris) return void (accepte(but) && lacher(but));
    const run = partieDe(but)?.run ?? null;
    aller(but.startsWith("jeu:") && partie?.jeu === but.slice(4) ? null : run);
  };
  const renommer = async (run: string, nom: string) => {
    if (!(await agir("renommer", run, nom))) return;
    setBanque({ ...banque!, parties: banque!.parties.map((p) => (p.run === run ? { ...p, nom } : p)) });
  };
  /** Échap repose d'abord le Pokémon tenu, puis revient à la banque. */
  const revenir = () => {
    if (tenue) return setTenue(null);
    if (partie && !objetsPour) return aller(null);
    fermer();
  };

  const demanderRelacher = () =>
    demander({
      titre: t`Relâcher ${appeler(pokemon!)} ?`,
      texte: t("Il quitte la banque pour toujours."),
      oui: t("Relâcher"),
      faire: async () => recevoir(await relacher({ boite: rang, place: choisie })),
    });
  const importerFichiers = async () => {
    const resultat = await importer();
    if (typeof resultat !== "object") return;
    setBanque(resultat.vue);
    direCopies(resultat.copies);
  };
  const recuperer = async (evenement: Evenement) => {
    const resultat = await recupererEvenement(evenement);
    if (resultat) setBanque(resultat.vue);
    return resultat?.texte;
  };
  const exporterFichier = async () => {
    const resultat = await exporter(rang, choisie);
    if (typeof resultat === "object") setNouvelle({ texte: t("Fichier enregistré.") });
  };

  return (
    <section className="page banque">
      <nav className="outils-b">
        <button className="outil-b" data-retour onClick={revenir}>
          {tenue ? t("Reposer") : t("Retour")}
        </button>
        <h1>{t("Banque")}</h1>
        {boite && (
          <>
            <Outil icone="chercher" nom={t("Chercher")} start faire={() => setFenetre("chercher")} />
            <Outil icone="banque" nom={t("Boîtes")} faire={() => setFenetre("boites")} />
            {partie ? (
              <>
                <Outil
                  icone="importer"
                  nom={t("Déposer")}
                  bloque={!pokemon}
                  faire={() => garder(rang, choisie)}
                />
                <Outil
                  icone="importer"
                  nom={boite.equipe ? t("Déposer l'équipe") : t("Déposer la boîte")}
                  y
                  bloque={!compte(boite.places)}
                  faire={() => garder(rang, null)}
                />
                <Outil
                  icone="echanger"
                  nom={t("Câble link")}
                  bloque={!pokemon || !!partie.refus}
                  faire={evoluerParCable}
                />
                <Outil
                  icone="bonbon"
                  nom={t("Super Bonbons")}
                  bloque={!!partie.refus}
                  faire={() => setFenetre("bonbons")}
                />
                <Outil
                  icone="cadeau"
                  nom={t("Objets")}
                  bloque={!!partie.refus}
                  faire={() => setFenetre("objets")}
                />
              </>
            ) : (
              <>
                <Outil icone="decor" nom={t("Décor")} faire={() => setFenetre("decor")} />
                <Outil
                  icone="envoyer"
                  nom={t("Envoyer")}
                  y
                  bloque={!pokemon || !!tenue || !banque!.parties.length}
                  faire={() => setFenetre("envoyer")}
                />
                <Outil icone="cadeau" nom={t("Événements")} faire={() => setFenetre("evenements")} />
                <Outil icone="importer" nom={t("Importer")} faire={importerFichiers} />
                <Outil
                  icone="exporter"
                  nom={t("Exporter")}
                  bloque={!pokemon || !!tenue}
                  faire={exporterFichier}
                />
                <Outil
                  icone="relacher"
                  nom={t("Relâcher")}
                  bloque={!pokemon || !!tenue}
                  faire={demanderRelacher}
                />
              </>
            )}
          </>
        )}
      </nav>
      {!lue && <p role="status">{t("Lecture de tes sauvegardes")}</p>}
      {boite && (
        <>
          <Fiche
            pokemon={montre}
            etat={etat}
            ici={
              partie
                ? { nom: nomDe(partie.jeu), couleur: couleurDe(partie.jeu) }
                : montre?.dans
                  ? { nom: nomDe(montre.dans.jeu), couleur: couleurDe(montre.dans.jeu) }
                  : { nom: t("dans ta banque") }
            }
            vide={!partie && !banque!.boites.some((b) => compte(b.places))}
          />
          <Rangement
            lieu={lieu ?? "banque"}
            boites={boites}
            rang={rang}
            couleur={partie && couleurDe(partie.jeu)}
            changer={changer}
            nommer={partie ? undefined : async (nom) => recevoir(await nommer(rang, nom))}
            etat={{
              choisie,
              tenue: tenue?.boite === rang ? tenue.place : null,
              porte: porte && !regardee ? porte : null,
              visee: !partie && cible?.startsWith("place:") ? Number(cible.slice(6)) : null,
              nomDuJeu: nomDe,
            }}
            gestes={{
              choisir: (place) => {
                setChoisie(place);
                setSurvolee(null);
                setDeploye(null);
              },
              agir: surLaPlace,
              survoler: (place) => {
                setSurvolee(place);
                if (!pris) setDeploye(null);
              },
              saisir: (place, evenement) => {
                if (!tenue) saisir(evenement, boite.places[place]!, () => prendre(place));
              },
            }}
          />
          <Etagere
            rayons={rayons}
            jeux={etat.jeux}
            ouvert={partie?.jeu ?? null}
            visee={visee}
            recu={banque!.parties.find((p) => p.run === nouvelle?.run)?.jeu}
            porte={porte}
            tenu={!!pris}
            refuse={(but) => !accepte(but)}
            choisir={choisirEnBas}
            surveiller={setRegardee}
          >
            {rayon && !pris && !nouvelle ? (
              <b>{nomDe(rayon.jeu)}</b>
            ) : (
              <Message
                vide={!rayons.length}
                ouverte={partie}
                visee={visee}
                but={partieDe(visee)}
                tenu={pris}
                nouvelle={nouvelle?.texte ?? null}
                nomDe={nomDe}
                annuler={nouvelle?.annulable ? annuler : undefined}
              />
            )}
            {rayon && (
              <LigneParties
                rayon={rayon}
                ouverte={lieu}
                visee={pris ? (partieDe(visee)?.run ?? null) : null}
                refuse={(destination) => !!pris && !accepte(`partie:${destination.run}`)}
                choisir={choisirEnBas}
                surveiller={setRegardee}
                renommer={renommer}
              />
            )}
          </Etagere>
          {main}
        </>
      )}
      {fenetre === "boites" && (
        <ToutesLesBoites
          boites={boites}
          rang={rang}
          choisir={(choix) => {
            changer(choix);
            setFenetre(null);
          }}
          fermer={() => setFenetre(null)}
        />
      )}
      {fenetre === "decor" && (
        <ChoixDecor
          fonds={banque!.fonds}
          actuel={fondDe(boite, rang)}
          nomDe={nomDe}
          choisir={async (fond) => recevoir(await decorer(rang, fond))}
          partout={async () => recevoir(await decorer(null, fondDe(boite, rang)))}
          fermer={() => setFenetre(null)}
        />
      )}
      {fenetre === "chercher" && (
        <Chercher banque={banque!} nomDe={nomDe} choisir={allerA} fermer={() => setFenetre(null)} />
      )}
      {fenetre === "evenements" && (
        <Evenements
          generation={banque!.parties[0]?.generation ?? 3}
          recuperer={recuperer}
          fermer={() => setFenetre(null)}
        />
      )}
      {fenetre === "bonbons" && partie && (
        <Bonbons partie={partie} donner={ajouterBonbons} fermer={() => setFenetre(null)} />
      )}
      {fenetre === "objets" && partie && !partie.refus && (
        <ObjetsEvenement partie={partie} donner={ajouterObjet} fermer={() => setFenetre(null)} />
      )}
      {fenetre === "envoyer" && pokemon && (
        <Envoyer
          pokemon={pokemon}
          boite={boite}
          parties={banque!.parties}
          nomDe={nomDe}
          envoyer={(run, toute) => {
            setFenetre(null);
            envoyerVers(run, rang, toute ? null : choisie);
          }}
          fermer={() => setFenetre(null)}
        />
      )}
    </section>
  );
}
