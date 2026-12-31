export type Combinaisons = { clavier: Record<string, string | null>; manette: Record<string, number | null> };
export const ACTIONS: [string, string, string, number | null][];
export const DEPART: Combinaisons;
export const SELECT: number;
export const FONCTIONS: string[];
export function enJeu(k: string, touches: Record<string, number>): boolean;
export function lireAppui(e: {
  key: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}): string | null;
export function morceaux(k: string): string[];
export function completer(r: unknown, touches: Record<string, number>): Combinaisons;
