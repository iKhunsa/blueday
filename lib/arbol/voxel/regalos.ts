// Regalos: cajas de proporciones distintas con cintas en relieve y lazo 3D.
// El anclaje es el centro de la base.
import { banda, caja, capsula, cortar, curva, restar, tubo, unir } from "./formas.ts";
import { lazo } from "./lazos.ts";
import { ORO, ORO_CLARO, modelo, type Modelo } from "./modelo.ts";
import type { Parte, Vec3 } from "./rejilla.ts";

type Caja = {
  ancho: number; alto: number; fondo: number; lado: number;
  papel: string; sombra: string; cinta: string; cintaSombra: string;
  rayas?: string; tapa?: boolean;
};

/** Cinta en relieve: un aro que rodea la caja en el plano perpendicular a `eje`. */
function faja(eje: "x" | "z", ancho: number, alto: number, semi: number, cinta: number, relieve: number): Parte["f"] {
  const exterior = eje === "x"
    ? caja([0, alto / 2, 0], [cinta / 2, alto / 2 + relieve, semi + relieve])
    : caja([0, alto / 2, 0], [semi + relieve, alto / 2 + relieve, cinta / 2]);
  const interior = eje === "x"
    ? caja([0, alto / 2, 0], [ancho, alto / 2, semi])
    : caja([0, alto / 2, 0], [semi, alto / 2, ancho]);
  // La cinta no baja del suelo.
  const suelo = { d: (_x: number, y: number) => -y, min: [-1, -1, -1] as Vec3, max: [1, 1, 1] as Vec3 };
  return cortar(restar(exterior, interior), suelo);
}

function regalo({ ancho, alto, fondo, lado: grueso, papel, sombra, cinta, cintaSombra, rayas, tapa = true }: Caja): Modelo {
  // Rejilla más fina que la de partida: los lazos necesitan hueco visible.
  const lado = grueso * 0.7;
  const a = ancho / 2, f = fondo / 2;
  const altoTapa = alto * 0.2;
  const vuelo = lado * 1.2;
  const anchoCinta = ancho * 0.11;
  const relieve = lado * 0.9;
  const color = (x: number, y: number, z: number) => {
    // Pliegues del papel en los costados y franjas, si las hay.
    const pliegue = Math.abs(Math.abs(x) - a) < lado && Math.abs(Math.abs(z) - f * (1 - y / alto)) < lado * 0.8;
    if (pliegue) return sombra;
    return rayas && Math.floor((x + z + 4) / (ancho * 0.16)) % 2 ? rayas : papel;
  };
  const partes: Parte[] = [{ f: caja([0, alto / 2, 0], [a, alto / 2, f], lado), c: color, m: "satinado" }];
  if (tapa) {
    partes.push({ f: caja([0, alto - altoTapa / 2, 0], [a + vuelo, altoTapa / 2, f + vuelo], lado), c: color, m: "satinado" });
    partes.push({ f: restar(caja([0, alto - altoTapa, 0], [a + vuelo, lado * 0.6, f + vuelo]), caja([0, alto - altoTapa, 0], [a - lado, ancho, f - lado])), c: sombra });
  }
  const extra = tapa ? vuelo : 0;
  partes.push(
    { f: faja("x", ancho, alto, f + extra, anchoCinta, relieve), c: cinta, m: "tela" },
    { f: faja("z", fondo, alto, a + extra, anchoCinta, relieve), c: cinta, m: "tela" },
    ...lazo({
      centro: [0, alto + relieve + alto * 0.05, 0], ancho: ancho * 0.58, cinta: ancho * 0.1,
      color: cinta, sombra: cintaSombra, grosor: lado * 1.15, alzado: Math.min(0.6, (alto / ancho) * 0.45), cabos: 0.3,
    }),
  );
  return modelo(lado, partes, [0, -lado / 2, 0], "suelo");
}

function sombrerera(): Modelo {
  const r = 0.24, alto = 0.34, lado = 0.011;
  const cilindro = (y: number, radio: number, semi: number) =>
    cortar(capsula([0, y - 1, 0], [0, y + 1, 0], radio), caja([0, y, 0], [1, semi, 1]));
  const costura = (x: number, _y: number, z: number) => (Math.floor((Math.atan2(x, z) * 14) / Math.PI) % 2 ? "#b12c35" : "#8a171d");
  return modelo(lado, [
    { f: cilindro(alto / 2, r, alto / 2), c: costura, m: "satinado" },
    { f: cilindro(alto - 0.03, r + 0.02, 0.04), c: "#e4d5b8", m: "satinado" },
    { f: cilindro(0.015, r + 0.008, 0.015), c: ORO, m: "metal" },
    ...lazo({ centro: [0, alto + 0.028, 0], ancho: 0.29, cinta: 0.045, color: ORO, sombra: "#96753a", grosor: lado * 1.15, alzado: 0.45, cabos: 0.15, m: "satinado" }),
  ], [0, -lado / 2, 0], "suelo");
}

function bolsa(): Modelo {
  const a = 0.19, alto = 0.4, f = 0.11, lado = 0.013;
  // Se ensancha un poco hacia arriba y está abierta.
  const cuerpo = caja([0, alto / 2, 0], [a, alto / 2, f], lado);
  const hueco = caja([0, alto / 2 + lado * 3, 0], [a - lado * 1.6, alto / 2, f - lado * 1.6]);
  const color = (x: number, y: number, z: number) => {
    if (Math.abs(x) < a - lado * 1.2 && Math.abs(z) < f - lado * 1.2 && y > lado * 2) return "#1f4a52";
    // Fuelles: el pliegue lateral característico.
    if (Math.abs(Math.abs(x) - a) < lado && Math.abs(z) < lado * 0.8) return "#1f4a52";
    return y > alto - 0.035 ? "#2f8288" : "#345d69";
  };
  const asa = (z: number): Parte => ({
    f: tubo(curva((t): Vec3 => [-a * 0.5 + a * t, alto - 0.02 + Math.sin(t * Math.PI) * 0.13, z], 20), lado * 0.9),
    c: ORO, m: "metal",
  });
  const etiqueta = caja([0, alto * 0.46, f + lado * 0.6], [a * 0.42, alto * 0.14, lado * 0.7]);
  const adorno = banda(curva((t): Vec3 => [-a * 0.3 + a * 0.6 * t, alto * 0.46, f + lado * 1.7], 4), () => [0, 1, 0], 0.022, lado);
  return modelo(lado, [
    { f: restar(cuerpo, hueco), c: color, m: "satinado" },
    asa(f - lado), asa(-f + lado),
    { f: etiqueta, c: "#e4d5b8", m: "mate" },
    { f: unir(adorno), c: ORO_CLARO, m: "metal" },
  ], [0, -lado / 2, 0], "suelo");
}

/** Bombonera en forma de corazón, con su lazo. */
function cajaCorazon(): Modelo {
  const R = 0.3, alto = 0.2, lado = 0.012;
  const corazon = (y0: number, y1: number, k: number) => ({
    d: (x: number, y: number, z: number) => {
      const X = (x / (R * k)) * 1.16, Y = (-z / (R * k)) * 1.14 + 0.12;
      const v = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3;
      return Math.max(Math.sign(v) * Math.min(Math.abs(v) ** (1 / 3), 0.4) * R * 0.5, y0 - y, y - y1);
    },
    min: [-R * 1.2, y0, -R * 1.2] as Vec3, max: [R * 1.2, y1, R * 1.2] as Vec3,
  });
  return modelo(lado, [
    { f: corazon(0, alto, 1), c: "#b11112", m: "satinado" },
    { f: corazon(alto * 0.68, alto + lado, 1.06), c: "#8a171d", m: "satinado" },
    ...lazo({ centro: [0, alto + 0.025, 0], ancho: 0.3, cinta: 0.05, color: "#f2ece0", sombra: "#d8cfbd", grosor: lado * 1.15, alzado: 0.45, cabos: 0.25 }),
  ], [0, -lado / 2, 0], "suelo");
}

export const REGALOS_MODELOS: Record<string, () => Modelo> = {
  "regalo-lila": () => regalo({ ancho: 0.4, alto: 0.34, fondo: 0.4, lado: 0.018, papel: "#9a7ab8", sombra: "#7b5c99", cinta: "#e4d5b8", cintaSombra: "#bfae8c" }),
  "regalo-largo": () => regalo({ ancho: 0.82, alto: 0.2, fondo: 0.26, lado: 0.016, papel: "#285a43", sombra: "#1d4231", rayas: "#e4d5b8", cinta: "#b11112", cintaSombra: "#8a171d" }),
  "caja-corazon": cajaCorazon,
  "regalo-rojo": () => regalo({ ancho: 0.54, alto: 0.46, fondo: 0.54, lado: 0.02, papel: "#b11112", sombra: "#8a171d", cinta: "#e4d5b8", cintaSombra: "#bfae8c" }),
  "regalo-verde": () => regalo({ ancho: 0.78, alto: 0.38, fondo: 0.54, lado: 0.023, papel: "#285a43", sombra: "#1d4231", cinta: "#c6a15b", cintaSombra: "#96753a" }),
  "regalo-azul": () => regalo({ ancho: 0.36, alto: 0.62, fondo: 0.32, lado: 0.018, papel: "#345d69", sombra: "#27464f", cinta: "#e4d5b8", cintaSombra: "#bfae8c" }),
  "regalo-dorado": () => regalo({ ancho: 0.6, alto: 0.24, fondo: 0.46, lado: 0.018, papel: "#c6a15b", sombra: "#96753a", cinta: "#8a171d", cintaSombra: "#64101a" }),
  "regalo-rayas": () => regalo({ ancho: 0.29, alto: 0.28, fondo: 0.29, lado: 0.016, papel: "#e4d5b8", sombra: "#bfae8c", rayas: "#b12c35", cinta: "#285a43", cintaSombra: "#1d4231" }),
  "regalo-morado": () => regalo({ ancho: 0.46, alto: 0.3, fondo: 0.34, lado: 0.017, papel: "#553366", sombra: "#3e254c", cinta: "#c6a15b", cintaSombra: "#96753a", tapa: false }),
  sombrerera,
  bolsa,
  "regalo-rosa": () => regalo({ ancho: 0.42, alto: 0.4, fondo: 0.42, lado: 0.019, papel: "#d79aa6", sombra: "#b87886", cinta: "#f2ece0", cintaSombra: "#d8cfbd" }),
  "regalo-celeste": () => regalo({ ancho: 0.32, alto: 0.5, fondo: 0.3, lado: 0.017, papel: "#8fb8d0", sombra: "#6f97b0", rayas: "#e6eef4", cinta: "#2d4658", cintaSombra: "#1f303d" }),
  "regalo-kraft": () => regalo({ ancho: 0.62, alto: 0.3, fondo: 0.5, lado: 0.02, papel: "#b58a5c", sombra: "#94704a", cinta: "#8a171d", cintaSombra: "#64101a", tapa: false }),
  "regalo-noche": () => regalo({ ancho: 0.5, alto: 0.54, fondo: 0.44, lado: 0.022, papel: "#1b2a4a", sombra: "#111c33", cinta: "#c6a15b", cintaSombra: "#96753a" }),
};
