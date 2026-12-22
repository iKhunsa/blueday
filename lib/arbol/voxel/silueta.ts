// El árbol en pequeño, para su miniatura: el mismo follaje, con vóxel grueso,
// más el tronco (y la mesita, si es de mesa).
import type { Config } from "../estado.ts";
import { follaje } from "./follaje.ts";
import { clave, type Rejilla, type Voxel } from "./rejilla.ts";

const GRUESO = 3;

export function siluetaDe(forma: Config["forma"]): Rejilla {
  const { rejilla, base } = follaje({ forma, tamano: "grande" });
  const salida: Rejilla = { lado: rejilla.lado * GRUESO, celdas: new Map() };
  const poner = (v: Voxel) => salida.celdas.set(clave(v.x, v.y, v.z), v);
  for (const v of rejilla.celdas.values())
    poner({ ...v, x: Math.round(v.x / GRUESO), y: Math.round(v.y / GRUESO), z: Math.round(v.z / GRUESO) });
  const fila = (altura: number) => Math.round(altura / salida.lado);
  const bloque = (desde: number, hasta: number, semi: number, c: string) => {
    for (let y = fila(desde); y <= fila(hasta); y++)
      for (let x = -semi; x <= semi; x++)
        for (let z = -semi; z <= semi; z++) if (!salida.celdas.has(clave(x, y, z))) poner({ x, y, z, c, m: "mate" });
  };
  const mesa = forma === "mesa" ? 0.8 : 0;
  bloque(mesa, base + 0.3, 1, "#4a3022");
  if (mesa) {
    bloque(mesa - 0.14, mesa - 0.02, 7, "#6e4432");
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]])
      for (let y = 0; y < fila(mesa - 0.14); y++) poner({ x, y, z, c: "#43251f", m: "mate" });
  }
  return salida;
}
