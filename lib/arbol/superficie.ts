// Del lienzo 2D en el que se guarda todo (600×720) a la superficie 3D del árbol.
// `x` es la posición sobre la silueta del cono de referencia; con `lado` (grados)
// se envuelve alrededor del tronco. Los datos antiguos (sin lado) van al frente.
import type { Config, Punto } from "./estado.ts";
import { aArbol, aPantalla, escalaDe, medioAncho } from "./geometria.ts";
import { follaje } from "./voxel/follaje.ts";
import type { Vec3 } from "./voxel/rejilla.ts";

export const mundoX = (x: number) => (x - 300) / 100;
export const mundoY = (y: number) => (650 - y) / 100;
export const radianes = (grados: number) => (grados * Math.PI) / 180;

const semiancho = (y: number) => Math.max(0.12, medioAncho(y) / 100);
const limitar = (n: number) => Math.max(-1, Math.min(1, n));

export type SobreArbol = {
  /** Punto en la superficie real del follaje. */
  pos: Vec3;
  /** Dirección radial hacia fuera. */
  normal: Vec3;
  altura: number;
  angulo: number;
};

/** Punto del follaje que corresponde a `(x, y)` del árbol de referencia, visto desde `lado`. */
export function sobreElArbol([x, y]: Punto, lado: number, config: Pick<Config, "forma" | "tamano">): SobreArbol {
  const escala = escalaDe(config);
  const altura = mundoY(aPantalla([x, y], escala)[1]);
  const angulo = Math.asin(limitar(mundoX(x) / semiancho(y))) + radianes(lado);
  const r = Math.max(0.05, follaje(config).radio(altura, angulo));
  const normal: Vec3 = [Math.sin(angulo), 0, Math.cos(angulo)];
  return { pos: [normal[0] * r, altura, normal[2] * r], normal, altura, angulo };
}

/** Inversa: un punto del mundo visto de frente → coordenadas guardables. */
export function alLienzo([x, y, z]: Vec3, config: Pick<Config, "forma" | "tamano">): Punto {
  const escala = escalaDe(config);
  const cy = aArbol([300, 650 - y * 100], escala)[1];
  // Las piezas cuelgan algo por fuera del follaje: con ese radio caen donde se tocó.
  const radio = Math.max(Math.hypot(x, z), follaje(config).radio(y - 0.1, Math.atan2(x, z)) + 0.04, 0.05);
  const angulo = Math.asin(limitar(x / radio));
  return [300 + Math.sin(angulo) * semiancho(cy) * 100, cy];
}
