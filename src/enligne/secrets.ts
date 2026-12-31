// Les codes de salon et les secrets partagés entre deux amis.

/** Sans les lettres et les chiffres qui se confondent. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const LONGUEUR_CODE = 8;

const hexadecimal = (octets: Uint8Array) =>
  [...octets].map((octet) => octet.toString(16).padStart(2, "0")).join("");

export const graine = () => hexadecimal(crypto.getRandomValues(new Uint8Array(32)));

export function nouveauCode() {
  let code = "";
  while (code.length < LONGUEUR_CODE) {
    const [tire] = crypto.getRandomValues(new Uint8Array(1));
    // Les plus grands sont écartés : chaque caractère garde la même chance.
    if (tire < 256 - (256 % ALPHABET.length)) code += ALPHABET[tire % ALPHABET.length];
  }
  return code;
}

/** « abcd efgh » ou « ABCD-EFGH » : le même code. Null s'il ne peut pas exister. */
export function lireCode(saisi: string) {
  const code = saisi.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === LONGUEUR_CODE && [...code].every((lettre) => ALPHABET.includes(lettre))
    ? code
    : null;
}

export const montrerCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Le même secret des deux côtés, quel que soit celui qui parle en premier. */
export async function cleCommune(mienne: string, sienne: string) {
  const ensemble = new TextEncoder().encode([mienne, sienne].sort().join(""));
  return hexadecimal(new Uint8Array(await crypto.subtle.digest("SHA-256", ensemble)));
}

/** La clé sert de mot de passe : le nom de la salle n'en montre que la moitié. */
export const salleDeLaCle = (cle: string) => `amis-${cle.slice(0, 32)}`;
