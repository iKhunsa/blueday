// Las 14 esferas en tres tamaños, más gota, finial y campana de vidrio.
import { banda, capsula, cortar, curva, elipsoide, esfera, restar, tubo, unir } from "./formas.ts";
import { ORO, ORO_CLARO, PLATA, colgador, modelo, type Modelo } from "./modelo.ts";
import { ruido, type Material, type Parte, type Vec3 } from "./rejilla.ts";

export type Talla = "p" | "m" | "g";
export const DIAMETRO: Record<Talla, number> = { p: 0.1, m: 0.15, g: 0.2 };
const LADO: Record<Talla, number> = { p: 0.008, m: 0.0095, g: 0.011 };

type Acabado = { c: string; m: Material; patron?: (x: number, y: number, z: number, r: number) => string | null };

const banda2 = (color: string, alto: number): Acabado["patron"] => (_x, y, _z, r) =>
  Math.abs(Math.abs(y / r) - 0.32) < alto ? color : null;

/** Un paso entero del patrón, alterno: para franjas y cuadros. */
const alterna = (v: number) => (Math.floor(v) & 1) === 1;

const ACABADOS: Record<string, Acabado> = {
  fresa: { c: "#e06a86", m: "vidrio", patron: (_x, y, _z, r) => (alterna((y / r) * 4 + 4) ? "#f6e3e6" : null) },
  arlequin: {
    c: "#553366", m: "satinado",
    patron: (x, y, z, r) => {
      const u = (Math.atan2(x, z) * 5) / Math.PI, v = (y / r) * 2.4;
      return alterna(u + v + 8) !== alterna(u - v + 8) ? "#c6a15b" : null;
    },
  },
  ocaso: { c: "#c2571f", m: "vidrio", patron: (_x, y, _z, r) => (y / r > 0.3 ? "#5e3a72" : y / r > -0.15 ? "#a8405a" : null) },
  "escarcha-oro": { c: "#7d2029", m: "satinado", patron: (x, y, z, r) => (y / r > 0.1 + ruido(x * 90, 1, z * 90) * 0.4 ? ORO_CLARO : null) },
  confeti: {
    c: "#eee6dc", m: "nacar",
    patron: (x, y, z) => {
      const n = ruido(Math.round(x * 80), Math.round(y * 80), Math.round(z * 80));
      return n > 0.93 ? "#b11112" : n > 0.86 ? "#285a43" : n > 0.8 ? "#345d69" : null;
    },
  },
  glaciar: { c: "#8fb8d0", m: "vidrio", patron: (x, _y, z) => (alterna((Math.atan2(x, z) * 8) / Math.PI + 16) ? "#e6eef4" : null) },
  menta: { c: "#e9efe8", m: "satinado", patron: (x, y, z, r) => (alterna(((Math.atan2(x, z) + (y / r) * 1.6) * 8) / Math.PI) ? "#3f8f6f" : null) },
  medianoche: {
    c: "#1b2a4a", m: "vidrio",
    patron: (x, y, z) => (ruido(Math.round(x * 95), Math.round(y * 95), Math.round(z * 95)) > 0.9 ? ORO_CLARO : null),
  },
  perla: { c: "#eee6dc", m: "nacar", patron: (_x, y, _z, r) => (Math.abs(y / r) < 0.13 ? ORO : null) },
  escocesa: {
    c: "#8a171d", m: "satinado",
    patron: (x, y, z, r) => {
      const u = alterna((Math.atan2(x, z) * 7) / Math.PI), v = alterna((y / r) * 2.6 + 0.5);
      return u && v ? "#1d4231" : u || v ? "#285a43" : null;
    },
  },
  lunares: {
    c: "#b11112", m: "vidrio",
    patron: (x, y, z, r) => {
      // Lunares repartidos por igual: centros en espiral áurea.
      for (let i = 0; i < 18; i++) {
        const h = 1 - (2 * i + 1) / 18, s = Math.sqrt(1 - h * h), a = i * 2.39996;
        if (Math.hypot(x / r - Math.cos(a) * s, y / r - h, z / r - Math.sin(a) * s) < 0.26) return "#f2ece0";
      }
      return null;
    },
  },
  zigzag: {
    c: "#285a43", m: "satinado",
    patron: (x, y, z, r) => {
      const t = ((Math.atan2(x, z) * 6) / Math.PI + 12) % 2;
      return Math.abs(y / r - (Math.abs(t - 1) - 0.5) * 0.45) < 0.16 ? ORO_CLARO : null;
    },
  },
  roja: { c: "#b11112", m: "vidrio" },
  dorada: { c: ORO, m: "metal" },
  azul: { c: "#345d69", m: "satinado" },
  verde: { c: "#285a43", m: "mate" },
  plateada: { c: PLATA, m: "metal" },
  morada: { c: "#5e3a72", m: "vidrio" },
  rosa: { c: "#d79aa6", m: "nacar" },
  naranja: { c: "#b8622a", m: "satinado" },
  turquesa: { c: "#2f8288", m: "vidrio" },
  cobre: { c: "#a4633f", m: "metal" },
  // Nieve posada arriba, con borde irregular.
  nevada: { c: "#4a6b86", m: "satinado", patron: (x, y, z, r) => (y / r > 0.15 + ruido(x * 90, 0, z * 90) * 0.35 ? "#eef3f8" : null) },
  brillante: {
    c: "#8a171d", m: "vidrio",
    patron: (x, y, z) => (ruido(Math.round(x * 110), Math.round(y * 110), Math.round(z * 110)) > 0.86 ? "#f1d58c" : null),
  },
  rayada: { c: "#b12c35", m: "mate", patron: banda2("#e4d5b8", 0.11) },
  "plata-antigua": {
    c: "#8d8f92", m: "metal",
    patron: (x, y, z, r) => (Math.abs(y / r) < 0.2 && Math.abs(Math.sin(Math.atan2(x, z) * 8) * 0.2) > Math.abs(y / r) ? "#d9d6cc" : null),
  },
};

export function esferaDe(id: string, talla: Talla): Modelo {
  const { c, m, patron } = ACABADOS[id];
  const r = DIAMETRO[talla] / 2;
  const lado = LADO[talla];
  const { partes, anclaje } = colgador(r, r * 2, lado);
  const cuerpo: Parte = { f: esfera([0, 0, 0], r), c: (x, y, z) => patron?.(x, y, z, r) ?? c, m };
  return modelo(lado, [cuerpo, ...partes], anclaje);
}

const LADO_ESPECIAL = 0.01;

function gota(): Modelo {
  const r = 0.066;
  // Perfil continuo: panza redonda que se estrecha en punta hacia arriba.
  const perfil = curva((t): Vec3 => [0, t * 0.16, 0], 16);
  const cuerpo = unir(esfera([0, 0, 0], r), tubo(perfil, (t) => Math.max(0.012, r * (1 - t) ** 0.75)));
  const { partes, anclaje } = colgador(0.165, r * 2, LADO_ESPECIAL);
  return modelo(LADO_ESPECIAL, [{ f: cuerpo, c: "#345d69", m: "vidrio" }, ...partes], anclaje);
}

function finial(): Modelo {
  const perfil = curva((t): Vec3 => [0, -0.19 + t * 0.29, 0], 40);
  // Gota larga abajo, cintura, bulbo, cintura y remate.
  const radio = (t: number) => {
    const bulbo = (c: number, ancho: number, r: number) => r * Math.sqrt(Math.max(0, 1 - ((t - c) / ancho) ** 2));
    return Math.max(0.008 + 0.01 * t, bulbo(0.62, 0.22, 0.068), bulbo(0.9, 0.1, 0.038), bulbo(0.28, 0.14, 0.03));
  };
  const color = (_x: number, y: number) => (Math.abs(y - (-0.19 + 0.62 * 0.29)) < 0.012 ? ORO_CLARO : "#8a171d");
  const { partes, anclaje } = colgador(0.1, 0.13, LADO_ESPECIAL);
  return modelo(LADO_ESPECIAL, [{ f: tubo(perfil, radio), c: color, m: "vidrio" }, ...partes], anclaje);
}

function campanaVidrio(): Modelo {
  const perfil = (escala: number) =>
    tubo(curva((t): Vec3 => [0, 0.07 - t * 0.15, 0], 24), (t) => escala * (0.028 + 0.035 * t ** 0.5 + 0.022 * t ** 6));
  // Hueca y abierta por abajo.
  const hueco = cortar(perfil(0.78), elipsoide([0, -0.06, 0], [0.09, 0.09, 0.09]));
  const casco = cortar(restar(perfil(1), hueco), { d: (_x, y) => -0.078 - y, min: [-1, -1, -1], max: [1, 1, 1] });
  const badajo = unir(capsula([0, 0.03, 0], [0, -0.078, 0], 0.008), esfera([0, -0.082, 0], 0.017));
  const liston = banda(curva((t): Vec3 => [Math.cos(t * 6.29) * 0.042, 0.045, Math.sin(t * 6.29) * 0.042], 28), () => [0, 1, 0], 0.018, 0.012);
  const { partes, anclaje } = colgador(0.092, 0.13, LADO_ESPECIAL);
  return modelo(LADO_ESPECIAL, [
    { f: casco, c: "#285a43", m: "vidrio" },
    { f: liston, c: ORO, m: "metal" },
    { f: badajo, c: ORO, m: "metal" },
    ...partes,
  ], anclaje);
}

export const ESPECIALES: Record<string, () => Modelo> = { gota, finial, "campana-vidrio": campanaVidrio };
export const esEsfera = (id: string) => id in ACABADOS;
