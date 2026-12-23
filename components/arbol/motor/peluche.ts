// El peluche: un plesiosaurio bebé rechoncho, de cuello largo, en vóxeles muy
// finos, y el corazón que suelta cuando se le mima. Mide 1 u de alto, mira a +Z y
// se apoya en y = 0. Va por piezas (cuello en dos tramos, cabeza, aletas y cola)
// para que se mueva como un animal y no como un bloque.
import { Group, type BufferGeometry, type Mesh } from "three";
import { caja, capsula, elipsoide, esfera } from "@/lib/arbol/voxel/formas";
import { clave, ruido, voxelizar, type Parte, type Rejilla, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const LADO = 1 / 56;

/** Cada vóxel toma uno de dos tonos: así se ve cada cubito. */
const tono = (base: string) => (x: number, y: number, z: number) =>
  base + (ruido(Math.round(x / LADO), Math.round(y / LADO), Math.round(z / LADO)) > 0.5 ? "0" : "1");
const PIEL = tono("p"), VIENTRE = tono("v");

type Pieza = "cuerpo" | "cola" | "cuelloBajo" | "cuelloAlto" | "cabeza" | "aletaDI" | "aletaDD" | "aletaTI" | "aletaTD";

/** Dónde gira cada pieza. */
const EJES: Record<Pieza, Vec3> = {
  cuerpo: [0, 0, 0], cola: [0, 0.16, -0.3],
  cuelloBajo: [0, 0.24, 0.09], cuelloAlto: [0, 0.5, 0.1], cabeza: [0, 0.77, 0.12],
  aletaDI: [-0.13, 0.08, 0.1], aletaDD: [0.13, 0.08, 0.1], aletaTI: [-0.13, 0.08, -0.18], aletaTD: [0.13, 0.08, -0.18],
};

const conPlanta = (x: number, y: number, z: number) => (y < 0.03 ? VIENTRE(x, y, z) : PIEL(x, y, z));
const aleta = (s: number, delantera: boolean): Parte[] => [
  delantera
    ? { f: capsula([s * 0.13, 0.08, 0.1], [s * 0.31, 0.045, 0.27], 0.066, 0.07), c: conPlanta }
    : { f: capsula([s * 0.13, 0.08, -0.18], [s * 0.32, 0.045, -0.3], 0.064, 0.064), c: conPlanta },
];
const gargantaClara = (desde: number) => (x: number, y: number, z: number) =>
  z > desde && Math.abs(x) < 0.075 ? VIENTRE(x, y, z) : PIEL(x, y, z);

const PIEZAS: Partial<Record<Pieza, Parte[]>> = {
  cuerpo: [{
    f: elipsoide([0, 0.205, -0.06], [0.218, 0.175, 0.295]),
    c: (x, y, z) => ((z > 0.1 && Math.abs(x) < 0.095) || y < 0.07 ? VIENTRE(x, y, z) : PIEL(x, y, z)),
  }],
  cola: [{ f: capsula([0, 0.16, -0.3], [0, 0.04, -0.55], 0.09, 0.022), c: PIEL }],
  cuelloBajo: [{ f: capsula([0, 0.24, 0.09], [0, 0.5, 0.1], 0.108, 0.096), c: gargantaClara(0.135) }],
  cuelloAlto: [{ f: capsula([0, 0.5, 0.1], [0, 0.76, 0.11], 0.096, 0.086), c: gargantaClara(0.13) }],
  cabeza: [
    { f: elipsoide([0, 0.83, 0.14], [0.165, 0.15, 0.19]), c: (x, y, z) => (y < 0.805 && z > 0.13 ? VIENTRE(x, y, z) : PIEL(x, y, z)) },
    ...[-1, 1].flatMap((s): Parte[] => [
      { f: caja([s * 0.152, 0.862, 0.222], [0.022, 0.036, 0.032], 0.012), c: "k", m: "satinado" },
      { f: esfera([s * 0.172, 0.878, 0.236], 0.013), c: "g", m: "luz" },
    ]),
  ],
};

const moldes = new Map<Pieza, Rejilla>();
/** La forma se hace una vez; los colores se cambian después. */
function molde(pieza: Pieza): Rejilla {
  let r = moldes.get(pieza);
  if (!r) {
    const partes = pieza.startsWith("aleta")
      ? aleta(pieza.endsWith("I") ? -1 : 1, pieza[5] === "D")
      : PIEZAS[pieza]!;
    moldes.set(pieza, (r = voxelizar(LADO, partes)));
  }
  return r;
}

export type Pelaje = [claro: string, oscuro: string, ojo?: string];
export const AZUL: Pelaje = ["#1f9bea", "#1486d8"];
export const ARCOIRIS: Pelaje[] = [
  AZUL, ["#ef4550", "#d83642"], ["#ff8a2a", "#ec7616"], ["#ffc928", "#efb514"], ["#9bd13c", "#86bb2c"],
  ["#2fae5c", "#249a4e"], ["#19c2b4", "#10aca0"], ["#5bd0ff", "#47bdf0"], ["#4d63e6", "#3f52d0"],
  ["#8b55e0", "#7944cc"], ["#c94fd0", "#b43fbc"], ["#ff77b0", "#f0639e"], ["#ff9e8a", "#f08a76"],
  ["#a9a7ff", "#9491ee"], ["#7ee0a4", "#6bcd91"], ["#b07a52", "#9b6943"],
];

const geometrias = new Map<string, BufferGeometry>();

function pintado(pieza: Pieza, [claro, oscuro, ojo = "#101014"]: Pelaje): BufferGeometry {
  const id = pieza + claro;
  let g = geometrias.get(id);
  if (g) return g;
  const colores: Record<string, string> = { p0: claro, p1: oscuro, v0: "#fbfcff", v1: "#e8edf6", k: ojo, g: "#ffffff" };
  const celdas = new Map([...molde(pieza).celdas].map(([k, v]) => [k, { ...v, c: colores[v.c] }]));
  g = geometria({ lado: LADO, celdas });
  // Cada pieza gira sobre su articulación.
  const [x, y, z] = EJES[pieza];
  geometrias.set(id, g.translate(-x, -y, -z));
  return g;
}

export type Huesos = Record<Exclude<Pieza, "cuerpo">, Group>;

/** Un peluche articulado: `huesos` son sus piezas móviles. */
export function peluche(pelaje: Pelaje = AZUL): { grupo: Group; huesos: Huesos } {
  const grupo = new Group();
  const piezas = {} as Record<Pieza, Group>;
  const poner = (pieza: Pieza, padre: Pieza | null) => {
    const g = new Group().add(malla(pintado(pieza, pelaje)));
    const [x, y, z] = EJES[pieza], [px, py, pz] = padre ? EJES[padre] : [0, 0, 0];
    g.position.set(x - px, y - py, z - pz);
    (padre ? piezas[padre] : grupo).add(g);
    piezas[pieza] = g;
  };
  poner("cuerpo", null);
  for (const pieza of ["cola", "cuelloBajo", "aletaDI", "aletaDD", "aletaTI", "aletaTD"] as const) poner(pieza, null);
  poner("cuelloAlto", "cuelloBajo");
  poner("cabeza", "cuelloAlto");
  return { grupo, huesos: piezas };
}

let latido: BufferGeometry | null = null;

/** Corazón abombado de 1 u de ancho, centrado, con luz propia. */
export function corazon(): Mesh {
  if (!latido) {
    const lado = 1 / 30, celdas: Rejilla["celdas"] = new Map();
    for (let i = -18; i <= 18; i++)
      for (let j = -18; j <= 18; j++) {
        const x = (i * lado) / 0.43, y = (j * lado) / 0.43;
        const borde = (x * x + y * y - 1) ** 3 - x * x * y ** 3;
        if (borde > 0) continue;
        const hondo = Math.round(Math.min(1, Math.cbrt(-borde)) * 5);
        for (let k = -hondo; k <= hondo; k++) {
          const c = ["#ff5fa8", "#e94fc0", "#ff7fc0"][Math.floor(ruido(i, j, k) * 3)];
          celdas.set(clave(i, j, k), { x: i, y: j, z: k, c, m: "luz" });
        }
      }
    latido = geometria({ lado, celdas });
  }
  return malla(latido, false);
}
