// Cada guirnalda es una sarta de eslabones modelados con su eje en +X.
// Medidas en unidades del mundo.
import { banda, caja, capsula, cortar, curva, esfera, estrellaPuntos, prisma, restar, unir } from "./formas.ts";
import { ORO } from "./modelo.ts";
import { ruido, voxelizar, type Material, type Parte, type Rejilla, type Vec3 } from "./rejilla.ts";

export type Eslabon = { rejilla: () => Rejilla; /** Largo que ocupa a lo largo del hilo. */ largo: number };

export type Guirnalda = {
  nombre: string;
  eslabones: Eslabon[];
  /** Hueco entre eslabones; negativo en las estructuras continuas, que deben solaparse. */
  hueco: number;
  /** Giro de cada eslabón alrededor del hilo (radianes). */
  vuelta: (i: number) => number;
  hilo?: { color: string; radio: number };
  /** Cuánto cuelgan los festones. */
  caida: number;
};

const perezoso = (lado: number, partes: () => Parte[]) => {
  let r: Rejilla | null = null;
  return () => (r ??= voxelizar(lado, partes()));
};

const bolita = (d: number, c: string, m: Material, facetada = false): Eslabon => ({
  largo: d,
  // Ocho vóxeles de diámetro: redonda, no en cruz.
  rejilla: perezoso(d / 8, () => {
    const bola = esfera([0, 0, 0], d / 2 - d / 22);
    return [{ f: facetada ? cortar(bola, caja([0, 0, 0], [d * 0.4, d * 0.4, d * 0.4], d * 0.1)) : bola, c, m }];
  }),
});

/** Palomita: varios bultos pequeños pegados. */
const palomita = (semilla: number): Eslabon => ({
  largo: 0.046,
  rejilla: perezoso(0.0072, () =>
    Array.from({ length: 5 }, (_, i): Parte => {
      const c = [0, 1, 2].map((k) => (ruido(semilla, i, k) - 0.5) * 0.022) as Vec3;
      return { f: esfera(c, 0.0105 + ruido(i, semilla, 4) * 0.004), c: ruido(i, semilla, 7) > 0.7 ? "#e7c98f" : "#f3ead6", m: "mate" };
    }),
  ),
});

/** Tramo de oropel: alma flexible y fibras cortas en abanico. */
const mechon = (semilla: number, tonos: [string, string]): Eslabon => ({
  // Vóxel algo mayor y paso más largo: es la guirnalda con más piezas.
  largo: 0.044,
  rejilla: perezoso(0.0125, () => {
    const fibras = Array.from({ length: 10 }, (_, i): Parte => {
      const a = i * 2.39996 + semilla;
      const x = (ruido(i, semilla, 1) - 0.5) * 0.042;
      const l = 0.034 + ruido(i, semilla, 2) * 0.012;
      return {
        f: capsula([x, 0, 0], [x + (ruido(i, semilla, 3) - 0.5) * 0.02, Math.cos(a) * l, Math.sin(a) * l], 0.006),
        c: tonos[i % 2], m: "satinado",
      };
    });
    return [...fibras, { f: capsula([-0.026, 0, 0], [0.026, 0, 0], 0.018), c: tonos[0], m: "satinado" }];
  }),
});

/** Una piña pequeña, de escamas. */
const racimoPinas = (semilla: number): Eslabon => ({
  largo: 0.05,
  rejilla: perezoso(0.0072, () => [
    { f: esfera([0, 0, 0], 0.017), c: "#43251f", m: "mate" },
    ...Array.from({ length: 12 }, (_, i): Parte => {
      const h = 1 - (2 * i + 1) / 12, s = Math.sqrt(1 - h * h), a = i * 2.39996 + semilla;
      return { f: esfera([h * 0.022, Math.cos(a) * s * 0.018, Math.sin(a) * s * 0.018], 0.008), c: i % 3 ? "#7d5637" : "#a9794f", m: "mate" };
    }),
  ]),
});

const oropel = (nombre: string, tonos: [string, string]): Guirnalda => ({
  nombre,
  eslabones: [1, 2, 3, 4].map((s) => mechon(s, tonos)),
  hueco: -0.008,
  vuelta: (i) => i * 2.39996,
  caida: 0.11,
});

/** Tramo de cinta: cara, revés más oscuro y ribetes dorados. */
const tramoCinta = (cara: string, reves: string): Eslabon => ({
  largo: 0.036,
  rejilla: perezoso(0.006, () => [
    { f: caja([0, 0, 0.003], [0.024, 0.048, 0.003]), c: cara, m: "tela" },
    { f: caja([0, 0, -0.003], [0.024, 0.048, 0.003]), c: reves, m: "tela" },
    { f: unir(caja([0, 0.048, 0], [0.024, 0.005, 0.006]), caja([0, -0.048, 0], [0.024, 0.005, 0.006])), c: ORO, m: "metal" },
  ]),
});

/** Cascabel: bola de latón con su ranura. */
const cascabelito = (c: string): Eslabon => ({
  largo: 0.046,
  rejilla: perezoso(0.0058, () => [{ f: restar(esfera([0, 0, 0], 0.021), caja([0, -0.013, 0], [0.03, 0.004, 0.004])), c, m: "metal" }]),
});

/** Caramelo envuelto: cuerpo a franjas y las dos puntas retorcidas. */
const dulce = (color: string): Eslabon => ({
  largo: 0.064,
  rejilla: perezoso(0.0062, () => [
    { f: esfera([0, 0, 0], 0.019), c: (x) => (Math.floor((x + 1) / 0.0075) % 2 ? color : "#f2ece0"), m: "satinado" },
    ...[-1, 1].map((s): Parte => ({ f: capsula([s * 0.016, 0, 0], [s * 0.03, 0.009, 0], 0.0062), c: color, m: "satinado" })),
  ]),
});

/** Racimo de arándanos con una hojita. */
const racimo = (semilla: number): Eslabon => ({
  largo: 0.05,
  rejilla: perezoso(0.0068, () => [
    ...Array.from({ length: 4 }, (_, i): Parte => {
      const c = [0, 1, 2].map((k) => (ruido(semilla, i, k) - 0.5) * 0.024) as Vec3;
      return { f: esfera(c, 0.0115), c: ruido(i, semilla, 5) > 0.5 ? "#a4161c" : "#7d0f16", m: "satinado" };
    }),
    { f: capsula([0, 0, 0], [0.02, 0.022, 0.004], 0.0075), c: "#326344", m: "mate" },
  ]),
});

const LARGO_ARGOLLA = 0.124;
const PAPEL = 0.006;

/** Argolla de papel hueca: una tira cerrada en forma de estadio. */
const argolla = (color: string): Eslabon => ({
  largo: LARGO_ARGOLLA,
  rejilla: perezoso(PAPEL, () => {
    const radio = 0.034, recto = LARGO_ARGOLLA / 2 - radio;
    const puntos = curva((t): Vec3 => {
      const a = t * Math.PI * 2;
      return [Math.cos(a) * radio + Math.sign(Math.round(Math.cos(a) * 1e6)) * recto, Math.sin(a) * radio, 0];
    }, 40);
    return [{ f: banda(puntos, () => [0, 0, 1], 0.022, PAPEL), c: color, m: "mate" }];
  }),
});

/** Estrellita plana de cinco puntas. */
const estrellita = (c: string): Eslabon => ({
  largo: 0.058,
  rejilla: perezoso(0.0064, () => [{ f: prisma(estrellaPuntos(5, 0.031, 0.015), 0.016, 0.005), c, m: "metal" }]),
});

/** Lacito: dos lazadas, nudo y dos cabos. */
const lacito: Eslabon = {
  largo: 0.072,
  rejilla: perezoso(0.0072, () => [
    ...[-1, 1].flatMap((s): Parte[] => [
      { f: capsula([0, 0, 0], [s * 0.028, 0.012, 0], 0.011), c: "#b11112", m: "tela" },
      { f: capsula([0, 0, 0], [s * 0.014, -0.028, 0], 0.0065), c: "#8a171d", m: "tela" },
    ]),
    { f: esfera([0, 0, 0.004], 0.011), c: "#8a171d", m: "tela" },
  ]),
};

export const GUIRNALDA_MODELOS: Record<string, Guirnalda> = {
  estrellitas: {
    nombre: "Estrellitas",
    eslabones: [estrellita("#d9b15f"), estrellita("#e6edf5")],
    hueco: 0.01,
    vuelta: (i) => Math.sin(i * 1.3) * 0.5,
    hilo: { color: "#96753a", radio: 0.0022 },
    caida: 0.09,
  },
  lacitos: {
    nombre: "Lacitos",
    eslabones: [lacito],
    hueco: 0.03,
    vuelta: () => 0,
    hilo: { color: "#8a171d", radio: 0.003 },
    caida: 0.1,
  },
  bolitas: {
    nombre: "Bolitas de colores",
    eslabones: ["#b11112", "#c6a15b", "#285a43", "#345d69"].map((c) => bolita(0.036, c, "vidrio")),
    hueco: 0.004,
    vuelta: () => 0,
    hilo: { color: "#643c2d", radio: 0.0025 },
    caida: 0.1,
  },
  pinas: {
    nombre: "Piñas y hojas",
    eslabones: [racimoPinas(3), mechon(8, ["#2f7a44", "#4f9a5e"])],
    hueco: -0.004,
    vuelta: (i) => i * 2.1,
    hilo: { color: "#43251f", radio: 0.003 },
    caida: 0.11,
  },
  "oropel-oro": oropel("Oropel dorado", ["#d9b15f", "#f3dc9a"]),
  "oropel-plata": oropel("Oropel plateado", ["#8d9cb0", "#e6edf5"]),
  "oropel-rojo": oropel("Oropel rojo", ["#b11a20", "#d8444b"]),
  palomitas: {
    nombre: "Palomitas y arándanos",
    eslabones: [palomita(1), palomita(5), bolita(0.03, "#8a171d", "satinado"), palomita(9)],
    hueco: 0.006,
    vuelta: (i) => i * 1.7,
    hilo: { color: "#946549", radio: 0.0028 },
    caida: 0.1,
  },
  "cuentas-oro": {
    nombre: "Cuentas doradas",
    eslabones: [bolita(0.043, "#c6a15b", "metal", true), bolita(0.028, "#96753a", "metal")],
    hueco: 0.006,
    vuelta: () => 0,
    hilo: { color: "#96753a", radio: 0.0025 },
    caida: 0.09,
  },
  perlas: {
    nombre: "Perlas",
    eslabones: [bolita(0.034, "#efe8dd", "nacar"), bolita(0.024, "#ddd3da", "nacar")],
    hueco: 0.003,
    vuelta: () => 0,
    hilo: { color: "#bfae8c", radio: 0.0018 },
    caida: 0.09,
  },
  "cinta-roja": {
    nombre: "Cinta roja",
    eslabones: [tramoCinta("#b11112", "#6d0f14")],
    hueco: -0.006,
    vuelta: (i) => Math.sin(i * 0.2) * 0.55,
    caida: 0.12,
  },
  "oropel-verde": oropel("Oropel verde", ["#2f7a44", "#7fc08a"]),
  "oropel-rosa": oropel("Oropel rosa", ["#d76f8d", "#f6c3d0"]),
  cascabeles: {
    nombre: "Cascabeles",
    eslabones: [cascabelito("#c6a15b"), cascabelito("#b9c2cc")],
    hueco: 0.012,
    vuelta: (i) => Math.sin(i) * 0.4,
    hilo: { color: "#8a171d", radio: 0.003 },
    caida: 0.1,
  },
  caramelos: {
    nombre: "Caramelos",
    eslabones: [dulce("#b11112"), dulce("#285a43")],
    hueco: 0.008,
    vuelta: (i) => i * 0.9,
    hilo: { color: "#bfae8c", radio: 0.0022 },
    caida: 0.1,
  },
  arandanos: {
    nombre: "Arándanos",
    eslabones: [racimo(2), racimo(6), racimo(11)],
    hueco: -0.006,
    vuelta: (i) => i * 2.1,
    hilo: { color: "#643c2d", radio: 0.0028 },
    caida: 0.1,
  },
  "cinta-verde": {
    nombre: "Cinta verde",
    eslabones: [tramoCinta("#2f7a44", "#1d4d2b")],
    hueco: -0.006,
    vuelta: (i) => Math.sin(i * 0.2) * 0.55,
    caida: 0.12,
  },
  "cadena-papel": {
    nombre: "Cadena de papel",
    eslabones: [argolla("#b11112"), argolla("#285a43")],
    // Cada argolla entra en la anterior: comparten el grosor del papel.
    hueco: -(PAPEL * 3 + 0.004),
    vuelta: (i) => (i % 2 ? Math.PI / 2 : 0),
    caida: 0.1,
  },
};

/** Unos pocos eslabones en fila, para el icono de la caja. */
export function muestraDe(estilo: string): Rejilla {
  const { eslabones } = GUIRNALDA_MODELOS[estilo];
  const salida: Rejilla = { lado: eslabones[0].rejilla().lado, celdas: new Map() };
  let x = 0;
  for (let i = 0; i < 3; i++) {
    const e = eslabones[i % eslabones.length];
    const r = e.rejilla();
    for (const v of r.celdas.values()) {
      const nx = v.x + Math.round(x / salida.lado);
      salida.celdas.set(salida.celdas.size, { ...v, x: nx });
    }
    x += Math.max(e.largo, 0.03) * 1.05;
  }
  return salida;
}
