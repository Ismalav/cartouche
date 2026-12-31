// Une Ball de l'animation d'échange. Sa place à l'écran vient de scene.css, ses mouvements d'ici.
import { useEffect, useRef } from "react";
import { creerBall, type PoseDeBall } from "./ball3d";
import type { Moment } from "./effets";

const GRANDE_OUVERTURE = 1.95;

/** De 0 à 1 entre deux instants, en douceur. */
function entre(debut: number, fin: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - debut) / (fin - debut)));
  return x * x * (3 - 2 * x);
}
/** Quelques balancements qui s'éteignent. */
const secousses = (t: number, duree: number, tours: number) =>
  t > 0 && t < duree ? Math.sin((t / duree) * Math.PI * 2 * tours) * (1 - t / duree) * 0.5 : 0;

/** La pose de la Ball, « t » secondes après le début du moment. */
const POSES: Partial<Record<Moment, (t: number) => PoseDeBall>> = {
  rentre: (t) => {
    const ferme = entre(0.72, 0.92, t);
    return {
      ouverture: GRANDE_OUVERTURE * (1 - ferme),
      lueur: 1 - ferme * 0.6,
      tour: [0, 0, secousses(t - 0.95, 0.5, 1)],
    };
  },
  envol: (t) => ({
    ouverture: 0,
    lueur: 0.4 + 0.6 * entre(0.1, 0.5, t),
    tour: [0, 0, secousses(t, 0.5, 2)],
  }),
  croise: (t) => ({ ouverture: 0, lueur: 0.8, tour: [t * 5, t * 1.3, 0.4] }),
  // Les tours s'arrêtent au dernier rebond, le bouton devant.
  chute: (t) => ({ ouverture: 0, lueur: 0.5, tour: [-Math.PI * 4 * (1 - entre(0, 1.4, t)) ** 1.6, 0, 0] }),
  ouvre: (t) => ({
    ouverture: GRANDE_OUVERTURE * entre(0.55, 0.95, t),
    lueur: 0.5 + 0.5 * entre(0.35, 0.6, t),
    tour: [0, 0, secousses(t, 0.5, 2)],
  }),
  arrive: () => ({ ouverture: GRANDE_OUVERTURE, lueur: 1, tour: [0, 0, 0] }),
};

export function Ball({ moment, pixel, visible }: { moment: Moment; pixel: boolean; visible: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const ball = useRef<ReturnType<typeof creerBall>>(null);
  useEffect(() => {
    ball.current = creerBall(toile.current!, pixel);
    return () => ball.current?.fermer();
  }, []);
  useEffect(() => {
    const pose = POSES[moment];
    if (!visible || !pose) return;
    const debut = performance.now();
    let image = requestAnimationFrame(function dessiner(maintenant) {
      image = requestAnimationFrame(dessiner);
      ball.current?.dessiner(pose(Math.max(0, maintenant - debut) / 1000));
    });
    return () => cancelAnimationFrame(image);
  }, [moment, visible]);
  return (
    <span className="ball">
      <span className="lueur" />
      <span className="faisceau" />
      <canvas ref={toile} aria-hidden />
    </span>
  );
}
