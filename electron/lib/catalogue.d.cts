export type Valeur = string | number | boolean;
export type Options = Record<string, Valeur>;
export type Option = {
  id: string;
  nom: string;
  aide?: string;
  type: "choix" | "oui" | "nombre" | "espece";
  choix?: [string, string][];
  defaut?: Valeur;
  min?: number;
  max?: number;
  pas?: number;
  unite?: string;
  si?: string;
};
export type Categorie = { id: string; nom: string; aide: string; options: Option[] };
export const TOUTES: Option[];
export const DEFAUTS: Options;
export const PREREGLAGES: Record<string, Options>;
export function defaut(o: Option): Valeur;
export function pourJeu(famille: string): Categorie[];
export function active(o: Option, valeurs: Options, famille: string): boolean;
export function conflits(valeurs: Options, famille: string): string[];
export function reglesIronmon(
  famille: string,
): { id: string; niveau: string; nom: string; options: Options }[];
export const IRONMON: Record<string, string>;
