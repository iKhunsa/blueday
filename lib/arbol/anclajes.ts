// Puntos de sujeción sacados del follaje real: la cara inferior de un vóxel que
// existe, con aire debajo y cerca del exterior. De ahí se cuelga en vertical.
import type { Config } from "./estado.ts";
import { follaje, LADO_HOJA, type Follaje } from "./voxel/follaje.ts";
import { clave, type Vec3 } from "./voxel/rejilla.ts";

export type Anclaje = {
  /** Celda de la rama ("i_j_k"): estable para una misma forma y tamaño. */
  id: string;
  /** Centro de la cara inferior de esa celda. */
  pos: Vec3;
  /** Dirección de la rama: hacia fuera desde el tronco. */
  normal: Vec3;
  angulo: number;
  /** Cuánto queda hasta el exterior del follaje. */
  fondo: number;
  /** Aire libre en vertical justo debajo. */
  libre: number;
  /** Grosor aproximado de la rama (semiancho macizo alrededor). */
  radio: number;
};

export type Arbol = Pick<Config, "forma" | "tamano">;

const PASO = 0.085;
const FONDO_MAXIMO = 0.42;
const CUBO = 0.25;

export const ocupado = ({ rejilla }: Follaje, x: number, y: number, z: number) =>
  rejilla.celdas.has(clave(Math.round(x / LADO_HOJA), Math.round(y / LADO_HOJA), Math.round(z / LADO_HOJA)));

type Indice = { lista: Anclaje[]; porId: Map<string, Anclaje>; cubos: Map<string, Anclaje[]> };
const cache = new WeakMap<Follaje, Indice>();

const cubo = (x: number, y: number, z: number) => `${Math.floor(x / CUBO)},${Math.floor(y / CUBO)},${Math.floor(z / CUBO)}`;

function construir(f: Follaje): Indice {
  const mejores = new Map<string, Anclaje>();
  const { celdas } = f.rejilla;
  const hay = (i: number, j: number, k: number) => celdas.has(clave(i, j, k));
  for (const v of celdas.values()) {
    if (hay(v.x, v.y - 1, v.z) || hay(v.x, v.y - 2, v.z)) continue;
    const x = v.x * LADO_HOJA, y = v.y * LADO_HOJA, z = v.z * LADO_HOJA;
    if (y < f.base - 0.05 || y > f.cima - 0.12) continue;
    const distancia = Math.hypot(x, z);
    const angulo = Math.atan2(x, z);
    const fondo = f.radio(y, angulo) - distancia;
    if (fondo > FONDO_MAXIMO) continue;
    // Uno por casilla: el más exterior.
    const casilla = `${Math.round(x / PASO)},${Math.round(y / PASO)},${Math.round(z / PASO)}`;
    const previo = mejores.get(casilla);
    if (previo && previo.fondo <= fondo) continue;
    let libre = 2;
    while (libre < 16 && !hay(v.x, v.y - 1 - libre, v.z)) libre++;
    let grueso = 0;
    while (grueso < 4 && hay(v.x + grueso + 1, v.y, v.z) && hay(v.x - grueso - 1, v.y, v.z)) grueso++;
    mejores.set(casilla, {
      id: `${v.x}_${v.y}_${v.z}`,
      pos: [x, y - LADO_HOJA / 2, z],
      normal: [Math.sin(angulo), 0, Math.cos(angulo)],
      angulo,
      fondo,
      libre: libre * LADO_HOJA,
      radio: (grueso + 0.5) * LADO_HOJA,
    });
  }
  const lista = [...mejores.values()];
  const indice: Indice = { lista, porId: new Map(lista.map((a) => [a.id, a])), cubos: new Map() };
  for (const a of lista) {
    const k = cubo(...a.pos);
    const grupo = indice.cubos.get(k);
    if (grupo) grupo.push(a);
    else indice.cubos.set(k, [a]);
  }
  return indice;
}

export function anclajesDe(arbol: Arbol): Indice {
  const f = follaje(arbol);
  let indice = cache.get(f);
  if (!indice) cache.set(f, (indice = construir(f)));
  return indice;
}

/** Anclajes a menos de `alcance` de un punto, sin recorrer toda la lista. */
export function cercanos(arbol: Arbol, [x, y, z]: Vec3, alcance: number): Anclaje[] {
  const { cubos } = anclajesDe(arbol);
  const n = Math.ceil(alcance / CUBO);
  const salida: Anclaje[] = [];
  const [ci, cj, ck] = [x, y, z].map((v) => Math.floor(v / CUBO));
  for (let i = ci - n; i <= ci + n; i++)
    for (let j = cj - n; j <= cj + n; j++)
      for (let k = ck - n; k <= ck + n; k++)
        for (const a of cubos.get(`${i},${j},${k}`) ?? [])
          if (Math.hypot(a.pos[0] - x, a.pos[1] - y, a.pos[2] - z) <= alcance) salida.push(a);
  return salida;
}
