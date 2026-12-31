import type { Partie } from "./modele";

export type PartiesDunJeu = { jeu: string; parties: Partie[] };

/** Les parties rangées par jeu, sans changer leur ordre : la dernière jouée d'abord. */
export function parJeu(parties: Partie[]): PartiesDunJeu[] {
  const jeux = new Map<string, Partie[]>();
  for (const partie of parties) jeux.set(partie.jeu, [...(jeux.get(partie.jeu) ?? []), partie]);
  return [...jeux].map(([jeu, siennes]) => ({ jeu, parties: siennes }));
}
