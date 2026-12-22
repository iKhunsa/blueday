// Primitivas de vóxeles. Un modelo es una lista de cubitos de color en una
// rejilla entera; no depende de Three.js, así también sirve para los iconos.

export type Voxel = { x: number; y: number; z: number; c: string };

/** Ruido repetible a partir de tres enteros (0..1). */
export function ruido(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function caja(x: number, y: number, z: number, ancho: number, alto: number, fondo: number, c: string): Voxel[] {
  const salida: Voxel[] = [];
  for (let i = 0; i < ancho; i++)
    for (let j = 0; j < alto; j++)
      for (let k = 0; k < fondo; k++) salida.push({ x: x + i, y: y + j, z: z + k, c });
  return salida;
}

export function esfera(radio: number, color: (x: number, y: number, z: number) => string): Voxel[] {
  const salida: Voxel[] = [];
  const r = Math.ceil(radio);
  for (let x = -r; x <= r; x++)
    for (let y = -r; y <= r; y++)
      for (let z = -r; z <= r; z++)
        if (x * x + y * y + z * z <= radio * radio) salida.push({ x, y, z, c: color(x, y, z) });
  return salida;
}

/** Dibujo de píxeles extruido: cada letra es un color, "." es vacío. Queda centrado. */
export function sello(filas: string[], colores: Record<string, string>, fondo = 2): Voxel[] {
  const ancho = Math.max(...filas.map((f) => f.length));
  return filas.flatMap((fila, j) =>
    [...fila].flatMap((letra, i) =>
      colores[letra]
        ? caja(i - Math.floor(ancho / 2), Math.floor(filas.length / 2) - j, 0, 1, 1, fondo, colores[letra])
        : [],
    ),
  );
}

/** Los cubitos posteriores pisan a los anteriores en la misma celda. */
export function fundir(...capas: Voxel[][]): Voxel[] {
  const celdas = new Map<string, Voxel>();
  for (const v of capas.flat()) celdas.set(`${v.x},${v.y},${v.z}`, v);
  return [...celdas.values()];
}

/** El doble de resolución (cada cubito en ocho), limando las esquinas salientes. */
export function afinar(voxeles: Voxel[]): Voxel[] {
  const hay = new Set(voxeles.map((v) => `${v.x},${v.y},${v.z}`));
  return voxeles.flatMap(({ x, y, z, c }) =>
    [0, 1].flatMap((i) =>
      [0, 1].flatMap((j) =>
        [0, 1].flatMap((k) => {
          const esquina =
            !hay.has(`${x + (i ? 1 : -1)},${y},${z}`) &&
            !hay.has(`${x},${y + (j ? 1 : -1)},${z}`) &&
            !hay.has(`${x},${y},${z + (k ? 1 : -1)}`);
          return esquina ? [] : [{ x: x * 2 + i, y: y * 2 + j, z: z * 2 + k, c }];
        }),
      ),
    ),
  );
}
