import { useEffect, useState } from "react";

/** Un nom qui se change sur place. « vide » : nom affiché tant que rien n'est écrit. */
export function Nom({
  de: origine,
  nom,
  vide,
  titre,
  petit,
  garder,
}: {
  de: string;
  nom: string;
  vide?: string;
  titre: string;
  petit?: boolean;
  garder: (v: string) => void;
}) {
  const [saisi, setV] = useState(nom);
  useEffect(() => setV(nom), [origine, nom]);
  return (
    <input
      type="text"
      className={petit ? "nom petit" : "nom"}
      aria-label={titre}
      title={titre}
      placeholder={vide}
      value={saisi}
      maxLength={40}
      spellCheck={false}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => saisi !== nom && garder(saisi)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
