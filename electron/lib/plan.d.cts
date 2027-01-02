type Zone = { x: number; y: number; l: number; h: number };
export function plan(
  l: number,
  h: number,
  disposition: string,
  fiche: boolean,
): { jeu: Zone; fiche: Zone | null; trou?: boolean };
export function planDs(
  l: number,
  h: number,
  disposition: string,
  fiche: boolean,
  inverse?: boolean,
): { ecrans: [Zone | null, Zone | null]; fiche: Zone | null };
export function unSeulEcran(console: string): boolean;
export function placer(
  l: number,
  h: number,
  s: { console: string; disposition: string; fiche: boolean; inverse?: boolean },
): { jeu?: Zone; ecrans?: [Zone | null, Zone | null]; fiche: Zone | null; trou?: boolean };
