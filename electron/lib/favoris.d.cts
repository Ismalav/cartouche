export const MAX: number;
export const ORIGINE: Record<string, number[]>;
export function combien(famille: string): number;
export function refus(
  famille: string,
  niveau: string,
  rang: number,
  e: { total: number; legendaire: boolean },
): string | null;
