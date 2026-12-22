// Voxelizador: cada modelo se describe como volúmenes continuos (en unidades
// del mundo) y se muestrea en una rejilla. Así las medidas finales son las
// pedidas sea cual sea la resolución, sin reescalar ni "afinar".

export type Material = "mate" | "satinado" | "metal" | "vidrio" | "nacar" | "tela" | "nieve" | "luz";
export type Vec3 = [number, number, number];
export type Voxel = { x: number; y: number; z: number; c: string; m: Material };

/** Distancia con signo (negativa dentro) y la caja que la contiene. */
export type Forma = { d: (x: number, y: number, z: number) => number; min: Vec3; max: Vec3 };
export type Parte = { f: Forma; c: string | ((x: number, y: number, z: number) => string); m?: Material };

export type Rejilla = { lado: number; celdas: Map<number, Voxel> };

const BASE = 512;
export const clave = (x: number, y: number, z: number) => x + BASE + (y + BASE) * 1024 + (z + BASE) * 1048576;

/** Ruido repetible 0..1. */
export function ruido(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Muestrea las partes en orden: las posteriores pintan sobre las anteriores. */
export function voxelizar(lado: number, partes: Parte[], rejilla: Rejilla = { lado, celdas: new Map() }): Rejilla {
  const margen = lado * 0.2;
  for (const { f, c, m = "mate" } of partes) {
    const [x0, y0, z0] = f.min.map((v) => Math.floor(v / lado) - 1);
    const [x1, y1, z1] = f.max.map((v) => Math.ceil(v / lado) + 1);
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++)
        for (let k = z0; k <= z1; k++) {
          const x = i * lado, y = j * lado, z = k * lado;
          if (f.d(x, y, z) > margen) continue;
          rejilla.celdas.set(clave(i, j, k), { x: i, y: j, z: k, c: typeof c === "string" ? c : c(x, y, z), m });
        }
  }
  return rejilla;
}

/** Grupos de vóxeles conectados (26-vecindad: un contacto en diagonal une), de mayor a menor. */
export function componentes({ celdas }: Rejilla): number[] {
  const libres = new Set(celdas.keys());
  const tamanos: number[] = [];
  for (const inicio of celdas.keys()) {
    if (!libres.delete(inicio)) continue;
    const pila = [celdas.get(inicio)!];
    let cuenta = 0;
    while (pila.length) {
      const v = pila.pop()!;
      cuenta++;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const k = clave(v.x + dx, v.y + dy, v.z + dz);
            if (libres.delete(k)) pila.push(celdas.get(k)!);
          }
    }
    tamanos.push(cuenta);
  }
  return tamanos.sort((a, b) => b - a);
}

/** Bounding box efectivo en unidades del mundo. */
export function medidas({ celdas, lado }: Rejilla) {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const v of celdas.values()) {
    [v.x, v.y, v.z].forEach((n, i) => {
      min[i] = Math.min(min[i], (n - 0.5) * lado);
      max[i] = Math.max(max[i], (n + 0.5) * lado);
    });
  }
  return {
    min, max,
    tamano: max.map((v, i) => v - min[i]) as Vec3,
    centro: max.map((v, i) => (v + min[i]) / 2) as Vec3,
  };
}
