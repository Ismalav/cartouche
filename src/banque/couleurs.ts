/** La couleur de la cartouche de chaque jeu. */
const COULEURS: Record<string, string> = {
  rubis: "#c22f3a",
  saphir: "#2f5fc4",
  emeraude: "#17985a",
  "rouge-feu": "#e2482f",
  "vert-feuille": "#4f9a2e",
  diamant: "#5d8fc9",
  perle: "#cf7fa4",
  platine: "#7f8aa3",
  heartgold: "#c9952a",
  soulsilver: "#8c9bb0",
  noir: "#3a3d49",
  blanc: "#a9adb8",
  noir2: "#2f4a78",
  blanc2: "#b0574f",
  x: "#3c6fb5",
  y: "#b8324a",
  "rubis-omega": "#bd2130",
  "saphir-alpha": "#1f55b8",
  soleil: "#e0801a",
  lune: "#5a4bb5",
  "ultra-soleil": "#e2582a",
  "ultra-lune": "#7a3fb8",
};

export const couleurDe = (jeu: string) => COULEURS[jeu] ?? "#6a6f80";
