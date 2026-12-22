// Puntas del árbol. El anclaje es la base de un casquillo cónico que abraza la
// guía de la copa: (0, 0, 0), con el modelo creciendo hacia arriba.
import { banda, capsula, cortar, curva, elipsoide, esfera, estrellaPuntos, prisma, restar, toro, tubo, unir } from "./formas.ts";
import { lazo } from "./lazos.ts";
import { ORO, ORO_CLARO, ORO_OSCURO, modelo, type Modelo } from "./modelo.ts";
import type { Parte, Vec3 } from "./rejilla.ts";

const LADO = 0.012;
const SOPORTE = 0.11;

/** Casquillo hueco que se inserta en la copa y sostiene la figura. */
function soporte(): Parte {
  const cono = tubo(curva((t): Vec3 => [0, t * SOPORTE, 0], 8), (t) => 0.05 - 0.03 * t);
  const hueco = tubo(curva((t): Vec3 => [0, -0.02 + t * 0.07, 0], 6), 0.02);
  // La boca queda plana en y = 0, que es el plano de montaje.
  const base = { d: (_x: number, y: number) => -y, min: [-1, -1, -1] as Vec3, max: [1, 1, 1] as Vec3 };
  return { f: cortar(restar(cono, hueco), base), c: ORO_OSCURO, m: "metal" };
}

const punta = (partes: Parte[]): Modelo => modelo(LADO, [soporte(), ...partes], [0, 0, 0], "punta");

function estrella(puntas: number, R: number, r: number, color: string, luz: string): Modelo {
  const cy = SOPORTE + R * (puntas === 5 ? 0.78 : 0.95);
  const cuerpo = prisma(estrellaPuntos(puntas, R, r, cy), 0.11, 0.045);
  const corazon = elipsoide([0, cy, 0], [r * 0.6, r * 0.6, 0.075]);
  return punta([
    { f: capsula([0, SOPORTE * 0.6, 0], [0, cy - r * 0.5, 0], 0.022), c: ORO_OSCURO, m: "metal" },
    // Aristas claras sobre el relieve: cada punta se lee como facetada.
    { f: cuerpo, c: (x, y) => (Math.abs(Math.sin((Math.atan2(y - cy, x) - Math.PI / 2) * (puntas / 2))) < 0.16 ? luz : color), m: "metal" },
    { f: corazon, c: luz, m: "luz" },
  ]);
}

function copoPunta(): Modelo {
  const R = 0.27, cy = SOPORTE + R * 0.95;
  const partes: Parte[] = [
    { f: capsula([0, SOPORTE * 0.6, 0], [0, cy, 0], 0.02), c: ORO_OSCURO, m: "metal" },
    { f: elipsoide([0, cy, 0], [0.07, 0.07, 0.055]), c: "#f4f8fc", m: "luz" },
  ];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    const p = (d: number): Vec3 => [Math.cos(a) * d, cy + Math.sin(a) * d, 0];
    const lateral = (nace: number, largo: number, s: number) => {
      const o = p(nace);
      return capsula(o, [o[0] + Math.cos(a + s) * largo, o[1] + Math.sin(a + s) * largo, 0], 0.017);
    };
    partes.push({
      f: unir(capsula(p(0), p(R), 0.024), lateral(R * 0.5, R * 0.32, 0.9), lateral(R * 0.5, R * 0.32, -0.9), esfera(p(R), 0.032)),
      c: "#d3e2f0", m: "nacar",
    });
  }
  return punta(partes);
}

function lazoPunta(): Modelo {
  return punta([
    { f: capsula([0, SOPORTE * 0.6, 0], [0, SOPORTE + 0.08, 0], 0.022), c: ORO_OSCURO, m: "metal" },
    ...lazo({ centro: [0, SOPORTE + 0.08, 0], ancho: 0.56, cinta: 0.11, color: "#b11112", sombra: "#8a171d", grosor: LADO * 1.3, alzado: 0.7, cabos: 0.55 }),
  ]);
}

function angel(): Modelo {
  // La falda termina plana, apoyada sobre el casquillo.
  const falda = cortar(tubo(curva((t): Vec3 => [0, SOPORTE + t * 0.24, 0], 14), (t) => 0.135 - 0.095 * t ** 0.8),
    { d: (_x, y) => SOPORTE - 0.015 - y, min: [-1, -1, -1], max: [1, 1, 1] });
  const ala = (s: 1 | -1): Parte => ({
    f: unir(
      ...[0, 1, 2].map((i) =>
        banda(curva((t): Vec3 => [s * (0.035 + t * (0.25 - i * 0.055)), 0.37 - i * 0.055 + Math.sin(t * Math.PI) * 0.06 + t * (0.06 - i * 0.05), -0.05 - t * 0.04], 12),
          () => [0, 1, 0], 0.075 - i * 0.012, 0.02),
      ),
    ),
    c: "#f4f1ea", m: "nacar",
  });
  const brazo = (s: 1 | -1): Parte => ({ f: capsula([s * 0.055, 0.34, 0], [s * 0.015, 0.29, 0.1], 0.022), c: "#e4d5b8", m: "tela" });
  return punta([
    { f: falda, c: (_x, y) => (y < SOPORTE + 0.035 ? ORO : "#e4d5b8"), m: "tela" },
    ala(1), ala(-1), brazo(1), brazo(-1),
    { f: esfera([0, 0.43, 0], 0.062), c: "#e8bd96" },
    { f: cortar(esfera([0, 0.445, -0.012], 0.07), { d: (_x, y, z) => Math.min(0.45 - y, z), min: [-1, -1, -1], max: [1, 1, 1] }), c: ORO_OSCURO },
    { f: capsula([0, 0.45, -0.05], [0, 0.555, -0.052], 0.012), c: ORO, m: "metal" },
    { f: toro([0, 0.555, 0], 0.052, 0.011, "y"), c: ORO_CLARO, m: "luz" },
  ]);
}

/** Media luna con los cuernos hacia arriba y un lucero en medio. */
function luna(): Modelo {
  const R = 0.25, cy = SOPORTE + R * 0.92;
  const tapa = { d: (_x: number, _y: number, z: number) => Math.abs(z) - 0.055, min: [-1, -1, -0.06] as Vec3, max: [1, 1, 0.06] as Vec3 };
  const cuerno = restar(cortar(esfera([0, cy, 0], R), tapa), esfera([0, cy + R * 0.55, 0], R * 0.9));
  return punta([
    { f: capsula([0, SOPORTE * 0.6, 0], [0, cy - R * 0.7, 0], 0.026), c: ORO_OSCURO, m: "metal" },
    { f: cuerno, c: ORO_CLARO, m: "metal" },
    { f: capsula([0, cy - R * 0.7, 0], [0, cy + 0.02, 0], 0.014), c: ORO_OSCURO, m: "metal" },
    { f: prisma(estrellaPuntos(5, 0.09, 0.042, cy + 0.06), 0.06, 0.02), c: "#fff0c2", m: "luz" },
  ]);
}

function corazonPunta(): Modelo {
  const R = 0.23, cy = SOPORTE + R * 0.95;
  const forma = {
    d: (x: number, y: number, z: number) => {
      const X = (x / R) * 1.16, Y = ((y - cy) / R) * 1.14 + 0.12, Z = (z / R) * 2;
      const v = (X * X + Z * Z + Y * Y - 1) ** 3 - X * X * Y ** 3 - 0.12 * Z * Z * Y ** 3;
      return Math.sign(v) * Math.min(Math.abs(v) ** (1 / 3), 0.4) * R * 0.5;
    },
    min: [-R, cy - R, -R * 0.6] as Vec3, max: [R, cy + R, R * 0.6] as Vec3,
  };
  return punta([
    { f: capsula([0, SOPORTE * 0.6, 0], [0, cy - R * 0.5, 0], 0.024), c: ORO_OSCURO, m: "metal" },
    { f: forma, c: "#b11112", m: "vidrio" },
    { f: elipsoide([0, cy, 0], [0.05, 0.05, 0.11]), c: "#ff9a9a", m: "luz" },
  ]);
}

/** Gorro de Papá Noel puesto en la copa. */
function gorroPunta(): Modelo {
  // La boca del gorro queda plana, apoyada en el casquillo.
  const cono = cortar(tubo(curva((t): Vec3 => [0, SOPORTE + t * 0.36, 0], 18), (t) => 0.15 * (1 - t) ** 1.1 + 0.03),
    { d: (_x, y) => SOPORTE - 0.02 - y, min: [-1, -1, -1], max: [1, 1, 1] });
  return punta([
    { f: capsula([0, SOPORTE * 0.6, 0], [0, SOPORTE + 0.05, 0], 0.03), c: ORO_OSCURO, m: "metal" },
    { f: cono, c: "#b3232b", m: "tela" },
    { f: toro([0, SOPORTE + 0.035, 0], 0.15, 0.045, "y"), c: "#f7f3ea", m: "tela" },
    { f: esfera([0, SOPORTE + 0.4, 0], 0.062), c: "#f7f3ea", m: "tela" },
  ]);
}

export const PUNTAS_MODELOS: Record<string, () => Modelo> = {
  "estrella-cristal": () => estrella(6, 0.29, 0.11, "#a9cfe8", "#eef8ff"),
  luna,
  "corazon-punta": corazonPunta,
  "gorro-punta": gorroPunta,
  "estrella-oro": () => estrella(5, 0.29, 0.125, ORO, ORO_CLARO),
  "estrella-norte": () => {
    const largas = estrella(8, 0.3, 0.085, "#ead08f", "#fff0c2");
    return largas;
  },
  "estrella-rubi": () => estrella(5, 0.29, 0.125, "#8a171d", "#d2434c"),
  destello: () => estrella(12, 0.29, 0.13, ORO, ORO_CLARO),
  "copo-punta": copoPunta,
  "lazo-punta": lazoPunta,
  angel,
};
