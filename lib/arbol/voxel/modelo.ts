// Contrato común de todos los modelos.
import { capsula, toro } from "./formas.ts";
import type { Parte, Rejilla, Vec3 } from "./rejilla.ts";
import { voxelizar } from "./rejilla.ts";

export type Montaje = "colgante" | "punta" | "suelo";

export type Modelo = {
  rejilla: Rejilla;
  /** Punto que se fija al árbol (o al suelo), en unidades respecto a la rejilla. */
  anclaje: Vec3;
  montaje: Montaje;
};

export const ORO = "#c6a15b";
export const ORO_CLARO = "#ead08f";
export const ORO_OSCURO = "#96753a";
export const PLATA = "#b9c2cc";

export const modelo = (lado: number, partes: Parte[], anclaje: Vec3, montaje: Montaje = "colgante"): Modelo => ({
  rejilla: voxelizar(lado, partes),
  anclaje,
  montaje,
});

/**
 * Sistema de sujeción unido al cuerpo: cuello, casquillo y anilla. `cima` es el
 * punto más alto del cuerpo y `diametro` su ancho. El anclaje queda dentro de la anilla.
 */
export function colgador(cima: number, diametro: number, lado: number, color = ORO) {
  const ancho = Math.max(diametro * 0.16, lado * 2.2);
  const alto = Math.max(diametro * 0.09, lado * 2);
  const casquillo = cima + alto * 0.6;
  const radioAnilla = Math.max(diametro * 0.075, lado * 1.8);
  const anilla = casquillo + radioAnilla * 0.9;
  return {
    partes: [
      { f: capsula([0, cima - alto, 0], [0, casquillo, 0], ancho / 2), c: color, m: "metal" },
      { f: toro([0, anilla, 0], radioAnilla, Math.max(lado * 0.75, diametro * 0.018)), c: ORO_CLARO, m: "metal" },
    ] satisfies Parte[],
    anclaje: [0, anilla + radioAnilla, 0] as Vec3,
  };
}
