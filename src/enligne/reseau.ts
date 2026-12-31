// Les amis connectés, le salon ouvert et l'échange en cours. Vit tant que Cartouche est ouvert, quelle que
// soit la page affichée.
import { useSyncExternalStore } from "react";
import { agir, type Ami, type EnLigne } from "../pont";
import { creerEchange, type Echange, type EtatEchange } from "./echange";
import { relaisJoignables, relier, type Liaison } from "./liaison";
import { PROTOCOLE, type Message } from "./messages";
import { cleCommune, graine, nouveauCode, salleDeLaCle } from "./secrets";

const SANS_NOUVELLE = 20_000;

export type Salon = {
  code: string;
  cree: boolean;
  souci: "personne" | "internet" | "complet" | "bloque" | "version" | null;
};

type Partenaire = { id: string; pseudo: string };

export type EtatReseau = {
  connectes: string[];
  /** Amis qui proposent un échange, et amis à qui on en propose un. */
  recues: string[];
  envoyees: string[];
  salon: Salon | null;
  partenaire: Partenaire | null;
  echange: EtatEchange | null;
  /** Le dernier échange coupé dont on connaît enfin la fin. */
  denouement: { pseudo: string; conclu: boolean } | null;
};

let etat: EtatReseau = {
  connectes: [],
  recues: [],
  envoyees: [],
  salon: null,
  partenaire: null,
  echange: null,
  denouement: null,
};
const abonnes = new Set<() => void>();
const changer = (changes: Partial<EtatReseau>) => {
  etat = { ...etat, ...changes };
  abonnes.forEach((prevenir) => prevenir());
};
const avec = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
const sans = (liste: string[], id: string) => liste.filter((autre) => autre !== id);

export const useReseau = () =>
  useSyncExternalStore(
    (prevenir) => {
      abonnes.add(prevenir);
      return () => abonnes.delete(prevenir);
    },
    () => etat,
  );

let moi: EnLigne = { pseudo: "", visible: true, amis: [] };

const bonjour = (maGraine: string): Message => ({
  genre: "bonjour",
  protocole: PROTOCOLE,
  pseudo: moi.pseudo,
  graine: maGraine,
});

/* ---- L'échange ---- */

/** « finir » : ce qui reste à fermer quand le joueur s'en va. */
let ouvert: { echange: Echange; liaison: Liaison; finir: () => void } | null = null;

function ouvrirEchange(partenaire: Partenaire, liaison: Liaison, finir = () => {}) {
  const echange = creerEchange({
    ami: partenaire.id,
    pseudo: partenaire.pseudo,
    envoyer: liaison.envoyer,
    agir,
    attend: () => demanderLaFin(partenaire.id),
    change: (vu) => ouvert?.echange === echange && changer({ echange: vu }),
  });
  ouvert = { echange, liaison, finir };
  oublierProposition(partenaire.id);
  changer({ partenaire });
  echange.montrer();
}

const echangeSur = (liaison: Liaison) => (ouvert?.liaison === liaison ? ouvert.echange : null);
export const echangeEnCours = () => ouvert?.echange;

export function quitterEchange() {
  const etape = etat.echange?.etape;
  if (!ouvert || etape === "envoi") return;
  if (etape === "choix" || etape === "fini") ouvert.liaison.envoyer({ genre: "quitter" });
  ouvert.finir();
  ouvert = null;
  changer({ partenaire: null, echange: null });
}

/* ---- Les amis ---- */

const liens = new Map<string, { cle: string; liaison: Liaison }>();

const oublierProposition = (id: string) =>
  changer({ recues: sans(etat.recues, id), envoyees: sans(etat.envoyees, id) });

/* ---- Les échanges coupés ---- */

async function demanderLaFin(id: string) {
  const attendus = await agir("echangesEnAttente", id);
  if (!Array.isArray(attendus)) return;
  for (const echange of attendus) liens.get(id)?.liaison.envoyer({ genre: "question", echange });
}

const annoncerLaFin = (id: string, conclu: boolean) =>
  changer({ denouement: { pseudo: moi.amis.find((ami) => ami.id === id)?.pseudo ?? "?", conclu } });

async function repondre(id: string, echange: string) {
  const attendait = await agir("echangesEnAttente", id);
  const reponse = await agir("repondreEchange", id, echange);
  if (reponse !== "conclu" && reponse !== "refuse") return;
  const conclu = reponse === "conclu";
  liens.get(id)?.liaison.envoyer({ genre: "reponse", echange, conclu });
  if (conclu && Array.isArray(attendait) && attendait.includes(echange)) annoncerLaFin(id, true);
}

async function apprendreLaFin(id: string, echange: string, conclu: boolean) {
  if ((await agir("trancherEchange", id, echange, conclu)) === true) annoncerLaFin(id, conclu);
}

/** L'échange s'ouvre quand les deux l'ont proposé : accepter, c'est proposer à son tour. */
function commencer(ami: Ami, liaison: Liaison) {
  if (ouvert || !etat.recues.includes(ami.id) || !etat.envoyees.includes(ami.id)) return;
  const { pseudo } = moi.amis.find(({ id }) => id === ami.id) ?? ami;
  ouvrirEchange({ id: ami.id, pseudo }, liaison);
}

/** Avec une autre version, l'échange ne pourrait pas se finir : cet ami n'est pas montré connecté. */
function accueillirAmi(id: string, { protocole, pseudo }: Extract<Message, { genre: "bonjour" }>) {
  if (protocole !== PROTOCOLE) return;
  changer({ connectes: avec(etat.connectes, id) });
  void agir("saluerAmi", id, pseudo);
  void demanderLaFin(id);
}

function relierAmi(ami: Ami) {
  const { id, cle } = ami;
  const lire = (message: Message) => {
    if (message.genre === "bonjour") return accueillirAmi(id, message);
    if (message.genre === "question") return void repondre(id, message.echange);
    if (message.genre === "reponse") return void apprendreLaFin(id, message.echange, message.conclu);
    if (message.genre === "inviter") {
      if (!etat.connectes.includes(id)) return;
      changer({ recues: avec(etat.recues, id) });
      return commencer(ami, liaison);
    }
    const echange = echangeSur(liaison);
    if (echange) echange.recevoir(message);
    else if (message.genre === "quitter") oublierProposition(id);
  };
  const liaison = relier(
    { salle: salleDeLaCle(cle), cle, attendu: id },
    {
      arrivee: () => {
        liaison.envoyer(bonjour(graine()));
      },
      depart: () => {
        changer({ connectes: sans(etat.connectes, id) });
        oublierProposition(id);
        echangeSur(liaison)?.couper();
      },
      message: lire,
    },
  );
  liens.set(id, { cle, liaison });
}

export function proposer(ami: Ami) {
  const lien = liens.get(ami.id);
  if (!lien) return;
  changer({ envoyees: avec(etat.envoyees, ami.id) });
  lien.liaison.envoyer({ genre: "inviter" });
  commencer(ami, lien.liaison);
}

/** Refuse une proposition, ou reprend la sienne. */
export function decliner(id: string) {
  liens.get(id)?.liaison.envoyer({ genre: "quitter" });
  oublierProposition(id);
}

function delier(id: string) {
  const liaison = liens.get(id)!.liaison;
  liens.delete(id);
  echangeSur(liaison)?.couper();
  liaison.fermer();
  changer({ connectes: sans(etat.connectes, id) });
  oublierProposition(id);
}

/** Ouvre ou ferme les liaisons d'après la liste d'amis. À rappeler à chaque changement. */
export function suivreAmis(profil: EnLigne) {
  const renomme = profil.pseudo !== moi.pseudo;
  moi = profil;
  const voulus = profil.pseudo && profil.visible ? profil.amis : [];
  for (const [id, { cle }] of liens) if (!voulus.some((ami) => ami.id === id && ami.cle === cle)) delier(id);
  if (renomme) for (const { liaison } of liens.values()) liaison.envoyer(bonjour(graine()));
  for (const ami of voulus) if (!liens.has(ami.id)) relierAmi(ami);
}

/* ---- Le salon ---- */

let salon: Liaison | null = null;
let attente = 0;

const signaler = (souci: Salon["souci"]) => etat.salon && changer({ salon: { ...etat.salon, souci } });

/** Un joueur vient d'entrer : il devient un ami, et l'échange s'ouvre par ce salon. */
async function accueillir(liaison: Liaison, id: string, maGraine: string, sienne: Message) {
  if (sienne.genre !== "bonjour" || salon !== liaison) return;
  if (sienne.protocole !== PROTOCOLE) return void signaler("version");
  const cle = await cleCommune(maGraine, sienne.graine);
  const ami = await agir("noterAmi", { id, pseudo: sienne.pseudo, cle });
  if (!ami || ouvert || salon !== liaison) return;
  salon = null;
  clearTimeout(attente);
  changer({ salon: null });
  // Le dernier message doit avoir le temps de partir.
  ouvrirEchange({ id, pseudo: ami.pseudo }, liaison, () => setTimeout(liaison.fermer, 1000));
}

export function ouvrirSalon(codeRecu?: string) {
  fermerSalon();
  const code = codeRecu ?? nouveauCode();
  const maGraine = graine();
  let present = "";
  /** Un message peut arriver pendant que le joueur est ajouté aux amis : chacun son tour. */
  let file: Promise<unknown> = Promise.resolve();
  const lire = (message: Message) => {
    const echange = echangeSur(liaison);
    return echange ? void echange.recevoir(message) : accueillir(liaison, present, maGraine, message);
  };
  const liaison = relier(
    { salle: `code-${code}`, cle: code },
    {
      arrivee: (id) => {
        present = id;
        liaison.envoyer(bonjour(maGraine));
      },
      depart: () => {
        file = file.then(() => echangeSur(liaison)?.couper());
      },
      message: (message) => {
        file = file.then(() => lire(message));
      },
      erreur: (probleme) => {
        if (probleme === "room-full") signaler("complet");
        if (probleme === "peer-connect-failed") signaler("bloque");
      },
    },
  );
  salon = liaison;
  changer({ salon: { code, cree: !codeRecu, souci: null } });
  attente = window.setTimeout(() => {
    if (!relaisJoignables()) signaler("internet");
    else if (codeRecu) signaler("personne");
  }, SANS_NOUVELLE);
}

export function fermerSalon() {
  clearTimeout(attente);
  salon?.fermer();
  salon = null;
  changer({ salon: null });
}

/** Un jeu démarre : plus rien ne doit s'ouvrir par-dessus. */
export function seRetirer() {
  if (etat.salon) fermerSalon();
  etat.envoyees.forEach(decliner);
}
