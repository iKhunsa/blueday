// El gruñón: un bicho peludo y malhumorado que roba regalos. El mismo modelo,
// en pequeño, es el muñeco del sofá. Mira a +Z y se apoya en y = 0.
import { Group } from "three";
import { capsula, elipsoide, esfera, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const pelo = (x: number, y: number, z: number) => {
  const n = ruido(Math.round(x * 16), Math.round(y * 16), Math.round(z * 16));
  return n > 0.7 ? "#4f7f9a" : n > 0.35 ? "#3c6782" : "#2f546d";
};
const PANZA = "#a8c4cf", CUERNO = "#d9c7a0", OJO = "#ffd23f";
const voxel = (partes: Parte[], sombra = false) => malla(geometria(voxelizar(0.045, partes)), sombra);

export function ladron() {
  const miembro = (x: number, y: number, partes: Parte[]) => {
    const g = new Group().add(voxel(partes));
    g.position.set(x, y, 0);
    return g;
  };
  const piernas = [-0.3, 0.3].map((x) => miembro(x, 1.1, [
    { f: capsula([0, 0, 0], [0, -0.85, 0], 0.2, 0.14), c: pelo },
    { f: elipsoide([0, -0.98, 0.14], [0.2, 0.12, 0.32]), c: pelo },
  ]));
  const brazos = [-1, 1].map((s) => miembro(s * 0.55, 2.15, [
    { f: capsula([0, 0, 0], [s * 0.3, -0.95, 0.05], 0.17, 0.12), c: pelo },
    ...[-0.09, 0, 0.09].map((d): Parte => ({ f: capsula([s * 0.31 + d, -1.02, 0.08], [s * 0.33 + d * 1.5, -1.24, 0.16], 0.045), c: "#2f546d" })),
  ]));
  const cuerpo = voxel([
    { f: elipsoide([0, 1.6, 0], [0.62, 0.78, 0.5]), c: pelo },
    { f: elipsoide([0, 1.48, 0.28], [0.38, 0.5, 0.28]), c: PANZA },
    // Bufanda a rayas.
    ...Array.from({ length: 14 }, (_, i): Parte => {
      const a = (i / 14) * Math.PI * 2;
      return { f: esfera([Math.cos(a) * 0.42, 2.22, Math.sin(a) * 0.36], 0.11), c: i % 2 ? "#f2ead8" : "#b3232b", m: "tela" };
    }),
    { f: capsula([0.28, 2.18, 0.34], [0.4, 1.6, 0.5], 0.1), c: "#b3232b", m: "tela" },
    { f: elipsoide([0, 2.68, 0.05], [0.46, 0.42, 0.42]), c: pelo },
    // Narizota, sonrisa torcida y cejas enfadadas.
    { f: tubo([[0, 2.66, 0.4], [0, 2.56, 0.72]], (t) => 0.1 + t * 0.05), c: "#6a9ab0" },
    { f: tubo([[-0.24, 2.44, 0.38], [0, 2.36, 0.44], [0.26, 2.5, 0.36]], 0.035), c: "#1c2a33" },
    ...[-1, 1].flatMap((s): Parte[] => [
      { f: esfera([s * 0.17, 2.8, 0.38], 0.09), c: OJO, m: "luz" },
      { f: esfera([s * 0.16, 2.79, 0.46], 0.04), c: "#24180f" },
      { f: capsula([s * 0.05, 2.89, 0.46], [s * 0.31, 3.0, 0.38], 0.04), c: "#1c3240" },
      { f: tubo([[s * 0.26, 3.0, 0], [s * 0.42, 3.28, -0.02], [s * 0.36, 3.5, 0.05]] as Vec3[], (t) => 0.1 * (1 - t) + 0.02), c: CUERNO },
      { f: elipsoide([s * 0.5, 2.7, -0.02], [0.14, 0.09, 0.06]), c: pelo },
    ]),
    { f: toro([0, 0.98, 0], 0.28, 0.14, "y"), c: pelo },
  ]);
  const alto = new Group().add(cuerpo, ...brazos);
  const grupo = new Group().add(alto, ...piernas);
  return {
    grupo,
    brazos,
    /** `paso` avanza la zancada; `corre` y `agacha` 0..1; `carga`: lleva algo en brazos. */
    animar(paso: number, corre: number, agacha: number, carga = false) {
      const zancada = Math.sin(paso) * corre;
      piernas.forEach((p, i) => (p.rotation.x = zancada * 0.85 * (i ? -1 : 1)));
      brazos.forEach((b, i) => (b.rotation.x = carga ? -1.35 : -zancada * 0.9 * (i ? -1 : 1) - agacha * 1.3));
      alto.rotation.x = corre * 0.22 + agacha * 0.55;
      alto.position.y = Math.abs(Math.cos(paso)) * 0.12 * corre - agacha * 0.25;
    },
  };
}
