// De vóxeles a malla: solo las caras visibles, con oclusión ambiental por
// vértice. Una pieza = una geometría = una llamada de dibujo.
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial } from "three";
import type { Voxel } from "@/lib/arbol/voxel/voxel";

type Vec = [number, number, number];

// Por cada cara: normal y los dos ejes del plano (u × v = normal).
const CARAS: [Vec, Vec, Vec][] = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];
const ESQUINAS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const SOMBRA_ESQUINA = [0.55, 0.7, 0.85, 1];

export const MATERIAL_VOXEL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
export const MATERIAL_METAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 });
/** Resalta lo elegido sin recuadros alrededor. */
export const MATERIAL_ELEGIDO = new MeshStandardMaterial({
  vertexColors: true, roughness: 0.5, emissive: "#ffffff", emissiveIntensity: 0.25,
});

/** `macizo` marca celdas ocupadas que no se dibujan, para no generar caras ocultas. */
export function geometria(voxeles: Voxel[], lado: number, macizo?: ReadonlySet<string>): BufferGeometry {
  const ocupadas = new Set(voxeles.map((v) => `${v.x},${v.y},${v.z}`));
  const hay = (x: number, y: number, z: number) => {
    const celda = `${x},${y},${z}`;
    return ocupadas.has(celda) || macizo?.has(celda) ? 1 : 0;
  };
  const posiciones: number[] = [];
  const normales: number[] = [];
  const colores: number[] = [];
  const indices: number[] = [];
  const color = new Color();

  for (const v of voxeles) {
    color.set(v.c);
    for (const [n, u, w] of CARAS) {
      const fx = v.x + n[0], fy = v.y + n[1], fz = v.z + n[2];
      if (hay(fx, fy, fz)) continue;
      const inicio = posiciones.length / 3;
      const sombras = ESQUINAS.map(([a, b]) => {
        const lado1 = hay(fx + a * u[0], fy + a * u[1], fz + a * u[2]);
        const lado2 = hay(fx + b * w[0], fy + b * w[1], fz + b * w[2]);
        const punta = hay(fx + a * u[0] + b * w[0], fy + a * u[1] + b * w[1], fz + a * u[2] + b * w[2]);
        return SOMBRA_ESQUINA[lado1 && lado2 ? 0 : 3 - lado1 - lado2 - punta];
      });
      ESQUINAS.forEach(([a, b], i) => {
        for (let eje = 0; eje < 3; eje++) {
          const centro = [v.x, v.y, v.z][eje];
          posiciones.push((centro + (n[eje] + a * u[eje] + b * w[eje]) / 2) * lado);
        }
        normales.push(...n);
        colores.push(color.r * sombras[i], color.g * sombras[i], color.b * sombras[i]);
      });
      // La diagonal se gira según la sombra para que no se vea "doblada".
      const orden = sombras[0] + sombras[2] > sombras[1] + sombras[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
      for (const i of orden) indices.push(inicio + i);
    }
  }

  const salida = new BufferGeometry();
  salida.setAttribute("position", new BufferAttribute(new Float32Array(posiciones), 3));
  salida.setAttribute("normal", new BufferAttribute(new Float32Array(normales), 3));
  salida.setAttribute("color", new BufferAttribute(new Float32Array(colores), 3));
  salida.setIndex(indices);
  return salida;
}

export function malla(geo: BufferGeometry, material = MATERIAL_VOXEL): Mesh {
  const salida = new Mesh(geo, material);
  salida.castShadow = true;
  salida.receiveShadow = true;
  return salida;
}
