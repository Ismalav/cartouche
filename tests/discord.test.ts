import net from "net";
import { expect, it } from "vitest";
import { req } from "./aide";

const { creer, decouper, paquet } = req("../electron/lib/discord.cjs");

it("recolle un message arrivé en morceaux", () => {
  const entier = paquet(1, { texte: "été" });
  const { messages, reste } = decouper(Buffer.concat([entier, entier.subarray(0, 11)]));
  expect(messages).toEqual([{ genre: 1, contenu: { texte: "été" } }]);
  expect(reste.length).toBe(11);
});

it("se présente à Discord, montre le statut une fois, puis l'enlève", async () => {
  const prefixe = `\\\\.\\pipe\\cartouche-essai-${process.pid}-`;
  const recus: any[] = [];
  const serveur = net.createServer((prise) =>
    prise.on("data", (morceau) => {
      for (const { genre, contenu } of decouper(morceau).messages) {
        recus.push(contenu);
        if (genre === 0) prise.write(paquet(1, { evt: "READY" }));
      }
    }),
  );
  await new Promise<void>((pret) => serveur.listen(prefixe + "2", pret));
  const attendre = () => new Promise((fini) => setTimeout(fini, 150));
  const discord = creer({ prefixe });
  await discord.montrer({ details: "Émeraude" });
  await attendre();
  await discord.montrer({ details: "Émeraude" });
  await discord.montrer(null);
  await attendre();
  expect(recus.map(({ v, args }) => v ?? args.activity)).toEqual([1, { details: "Émeraude" }, undefined]);
  serveur.close();
});
