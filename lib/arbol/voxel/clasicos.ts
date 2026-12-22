// Adornos clásicos, con volumen desde cualquier lado. Medidas en centímetros.
import { cm } from "../unidades.ts";
import { banda, caja, capsula, cortar, curva, elipsoide, esfera, estrellaPuntos, prisma, restar, toro, tubo, unir } from "./formas.ts";
import { lazo } from "./lazos.ts";
import { ORO, ORO_CLARO, ORO_OSCURO, colgador, modelo, type Modelo } from "./modelo.ts";
import { ruido, type Parte, type Vec3 } from "./rejilla.ts";

const LADO = 0.0095;
const ROJO = "#b11112";
const ROJO_HONDO = "#8a171d";
const MARFIL = "#e4d5b8";
const VERDE = "#285a43";

const conColgador = (partes: Parte[], cima: number, ancho: number, lado = LADO): Modelo => {
  const c = colgador(cima, ancho, lado);
  return modelo(lado, [...partes, ...c.partes], c.anclaje);
};

function baston(raya: string): Modelo {
  const alto = cm(11), r = cm(1.05), giro = cm(2.4);
  const eje: Vec3[] = [
    [giro, -alto / 2, 0],
    ...curva((t): Vec3 => [giro * Math.cos(t * Math.PI), alto / 2 - giro + giro * Math.sin(t * Math.PI), 0], 16),
    [-giro, alto / 2 - giro * 1.9, 0],
  ];
  // Franjas en diagonal que rodean el tubo.
  const color = (x: number, y: number, z: number) => (Math.floor((y + x * 0.8 + z * 1.4) / cm(1.5)) & 1 ? raya : "#f2ece0");
  const cima = alto / 2 + r;
  const c = colgador(cima, cm(6), 0.008);
  return modelo(0.008, [{ f: tubo(eje, r), c: color, m: "satinado" }, ...c.partes], c.anclaje);
}

function campana(): Modelo {
  const alto = cm(9), boca = cm(4.6);
  const perfil = (k: number) =>
    tubo(curva((t): Vec3 => [0, alto / 2 - t * alto, 0], 24), (t) => k * boca * (0.42 + 0.3 * t ** 0.6 + 0.28 * t ** 5));
  const base = { d: (_x: number, y: number) => -alto / 2 - y, min: [-1, -1, -1] as Vec3, max: [1, 1, 1] as Vec3 };
  const casco = cortar(restar(perfil(1), cortar(perfil(0.76), elipsoide([0, -alto / 2, 0], [boca, alto * 0.8, boca]))), base);
  return conColgador([
    { f: casco, c: (_x, y) => (y < -alto / 2 + cm(0.9) ? ORO_CLARO : ORO), m: "metal" },
    { f: unir(capsula([0, alto / 4, 0], [0, -alto / 2, 0], cm(0.45)), esfera([0, -alto / 2 - cm(0.2), 0], cm(1.1))), c: ORO_OSCURO, m: "metal" },
    ...lazo({ centro: [0, alto / 2 + cm(0.6), cm(1.6)], ancho: cm(7.5), cinta: cm(1.6), color: ROJO, sombra: ROJO_HONDO, grosor: LADO * 1.1, alzado: 0.35 }),
  ], alto / 2 + cm(1), cm(8));
}

function lazoSuelto(): Modelo {
  const partes = lazo({ centro: [0, 0, 0], ancho: cm(13.5), cinta: cm(3), color: ROJO, sombra: ROJO_HONDO, grosor: LADO * 1.2, cabos: 0.8 });
  return conColgador(partes, cm(1), cm(8));
}

function copo(): Modelo {
  const R = cm(5.6), g = cm(0.55), rama = cm(0.42);
  const partes: Parte[] = [{ f: elipsoide([0, 0, 0], [cm(1.4), cm(1.4), cm(1)]), c: "#f4f8fc", m: "nacar" }];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    const p = (d: number, desvio = 0): Vec3 => [Math.cos(a + desvio) * d, Math.sin(a + desvio) * d, 0];
    const lateral = (nace: number, largo: number, lado: number) => {
      const o = p(nace);
      const fin: Vec3 = [o[0] + Math.cos(a + lado) * largo, o[1] + Math.sin(a + lado) * largo, 0];
      return capsula(o, fin, rama);
    };
    partes.push({
      f: unir(capsula([0, 0, 0], p(R), g), lateral(R * 0.48, R * 0.34, 0.85), lateral(R * 0.48, R * 0.34, -0.85),
        lateral(R * 0.72, R * 0.22, 0.85), lateral(R * 0.72, R * 0.22, -0.85), esfera(p(R), g * 1.3)),
      c: "#d3e2f0", m: "nacar",
    });
  }
  const c = colgador(R + g, cm(6), 0.007);
  return modelo(0.007, [...partes, ...c.partes], c.anclaje);
}

function carambano(): Modelo {
  const alto = cm(12);
  const eje = curva((t): Vec3 => [Math.sin(t * 9) * cm(0.18), alto / 2 - t * alto, Math.cos(t * 9) * cm(0.18)], 26);
  const radio = (t: number) => Math.max(0.006, cm(1.5) * (1 - t) ** 0.8 * (1 + 0.16 * Math.sin(t * 24)));
  return conColgador([{ f: tubo(eje, radio), c: (x, y, z) => (ruido(x * 80, y * 40, z * 80) > 0.7 ? "#f0f7ff" : "#a9c8dd"), m: "vidrio" }], alto / 2 + cm(1.2), cm(5), 0.008);
}

function pina(): Modelo {
  const a = cm(4.5), r = cm(3);
  const partes: Parte[] = [{ f: elipsoide([0, 0, 0], [r * 0.72, a * 0.92, r * 0.72]), c: "#43251f" }];
  // Escamas en espiral áurea, inclinadas hacia abajo.
  for (let i = 0; i < 46; i++) {
    const t = (i + 0.5) / 46;
    const y = a * (0.85 - 1.7 * t);
    const radio = r * Math.sqrt(Math.max(0.08, 1 - (y / a) ** 2)) * 0.88;
    const g = i * 2.39996;
    const fuera: Vec3 = [Math.cos(g) * radio, y, Math.sin(g) * radio];
    partes.push({ f: elipsoide(fuera, [cm(0.85), cm(0.55), cm(0.85)]), c: i % 3 === 0 ? "#946549" : "#643c2d" });
  }
  return conColgador(partes, a, cm(5.5), 0.0085);
}

function corazon(): Modelo {
  const R = cm(4.8);
  // Superficie implícita del corazón, achatada en profundidad.
  const f = {
    d: (x: number, y: number, z: number) => {
      const X = (x / R) * 1.16, Y = (y / R) * 1.14 + 0.12, Z = (z / R) * 1.75;
      const v = (X * X + Z * Z + Y * Y - 1) ** 3 - X * X * Y ** 3 - 0.12 * Z * Z * Y ** 3;
      return Math.sign(v) * Math.min(Math.abs(v) ** (1 / 3), 0.4) * R * 0.5;
    },
    min: [-R, -R, -R * 0.7] as Vec3, max: [R, R, R * 0.7] as Vec3,
  };
  const costura = (x: number, y: number, z: number) => (Math.abs(z) < LADO * 0.8 && ruido(Math.round(x * 90), Math.round(y * 90), 1) > 0.45 ? MARFIL : "#b12c35");
  return conColgador([{ f, c: costura, m: "tela" }], R * 0.72, cm(9));
}

function estrellaFieltro(): Modelo {
  const R = cm(5.2);
  const forma = prisma(estrellaPuntos(5, R, R * 0.46), cm(2.4), cm(0.8));
  const color = (x: number, y: number, z: number) => {
    const borde = Math.abs(Math.hypot(x, y) - R * 0.36) < LADO * 0.8;
    return borde && Math.abs(z) > cm(0.6) && Math.floor(Math.atan2(y, x) * 6) % 2 === 0 ? MARFIL : "#c6a15b";
  };
  return conColgador([{ f: forma, c: color, m: "tela" }, { f: elipsoide([0, 0, 0], [cm(0.8), cm(0.8), cm(1.45)]), c: ROJO, m: "tela" }], R, cm(8));
}

function arbolFieltro(): Modelo {
  const piso = (y: number, r: number, alto: number) =>
    tubo(curva((t): Vec3 => [0, y + t * alto, 0], 10), (t) => Math.max(LADO, r * (1 - t) ** 0.85));
  const copa = cortar(unir(piso(cm(-3), cm(4.2), cm(4.5)), piso(cm(-0.6), cm(3.4), cm(4.2)), piso(cm(1.6), cm(2.6), cm(3.8))),
    caja([0, 0, 0], [cm(6), cm(7), cm(2)]));
  const bolita = (x: number, y: number, c: string): Parte => ({ f: esfera([cm(x), cm(y), cm(1.9)], cm(0.62)), c, m: "satinado" });
  return conColgador([
    { f: copa, c: (x, y) => (ruido(x * 60, y * 60, 2) > 0.8 ? "#477d50" : "#326344"), m: "tela" },
    { f: capsula([0, cm(-3), 0], [0, cm(-4.6), 0], cm(0.85)), c: "#643c2d", m: "tela" },
    bolita(-1.5, -1.6, ROJO), bolita(1.7, -0.4, ORO_CLARO), bolita(-0.5, 1.2, ORO_CLARO), bolita(0.4, 3.2, ROJO),
  ], cm(5.4), cm(6));
}

function caramelo(): Modelo {
  const R = cm(4);
  const disco = elipsoide([0, 0, 0], [R, R, cm(1.5)]);
  const remolino = (x: number, y: number) => (Math.floor(((Math.atan2(y, x) + (Math.hypot(x, y) / R) * 2.4) * 8) / (Math.PI * 2) + 8) % 2 ? ROJO : "#f2ece0");
  return conColgador([
    { f: disco, c: remolino, m: "vidrio" },
    { f: toro([0, 0, 0], R * 0.98, cm(0.5)), c: "#f2ece0", m: "vidrio" },
  ], R + cm(0.3), cm(6), 0.0085);
}

function pepinillo(): Modelo {
  const a = cm(8.6);
  const eje = curva((t): Vec3 => [Math.sin(t * Math.PI) * cm(0.9), a / 2 - t * a, 0], 18);
  const cuerpo = tubo(eje, (t) => cm(1.7) * (0.55 + 0.45 * Math.sin(Math.PI * (0.12 + t * 0.76))));
  const verrugas: Parte[] = Array.from({ length: 22 }, (_, i) => {
    const t = 0.08 + (i / 22) * 0.84;
    const g = i * 2.39996;
    const c: Vec3 = [Math.sin(t * Math.PI) * cm(0.9) + Math.cos(g) * cm(1.6), a / 2 - t * a, Math.sin(g) * cm(1.6)];
    return { f: esfera(c, cm(0.45)), c: "#6c9463", m: "satinado" };
  });
  return conColgador([{ f: cuerpo, c: (x, y, z) => (ruido(x * 70, y * 30, z * 70) > 0.72 ? "#477d50" : "#3b6b37"), m: "satinado" }, ...verrugas], a / 2 + cm(0.6), cm(5), 0.008);
}

function corona(): Modelo {
  const R = cm(4.8), g = cm(1.35);
  const hojas: Parte[] = [{ f: toro([0, 0, 0], R, g * 0.8), c: "#204c35" }];
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2, b = i * 2.39996;
    const c: Vec3 = [Math.cos(a) * (R + Math.cos(b) * g * 0.75), Math.sin(a) * (R + Math.cos(b) * g * 0.75), Math.sin(b) * g * 0.8];
    hojas.push({ f: esfera(c, cm(0.55)), c: ["#326344", "#477d50", "#285a43"][i % 3] });
  }
  for (let i = 0; i < 9; i++) {
    const a = 0.3 + (i / 9) * Math.PI * 2;
    hojas.push({ f: esfera([Math.cos(a) * R, Math.sin(a) * R, g], cm(0.6)), c: ROJO, m: "satinado" });
  }
  return conColgador([
    ...hojas,
    ...lazo({ centro: [0, -R, g], ancho: cm(6), cinta: cm(1.4), color: ROJO, sombra: ROJO_HONDO, grosor: LADO * 1.1, alzado: 0.25 }),
  ], R + g * 0.8, cm(7));
}

/** Galleta de jengibre: plana, con su glaseado. */
function galleta(): Modelo {
  const g = cm(1.1), masa = "#a9713f";
  const trozo = (a: Vec3, b: Vec3, r: number): Parte => ({ f: cortar(capsula(a, b, r), caja([0, 0, 0], [cm(9), cm(9), g])), c: masa });
  return conColgador([
    trozo([0, cm(2.9), 0], [0, cm(2.9), 0], cm(2.2)),
    trozo([0, cm(0.8), 0], [0, cm(-1.4), 0], cm(1.9)),
    trozo([cm(-3.3), cm(0.3), 0], [cm(3.3), cm(0.3), 0], cm(0.95)),
    trozo([cm(-0.6), cm(-1.4), 0], [cm(-2.3), cm(-4.2), 0], cm(1.1)),
    trozo([cm(0.6), cm(-1.4), 0], [cm(2.3), cm(-4.2), 0], cm(1.1)),
    ...[-0.8, 0.8].map((x): Parte => ({ f: esfera([cm(x), cm(3.3), g], cm(0.42)), c: "#2a1b14" })),
    { f: capsula([cm(-0.8), cm(2.1), g], [cm(0.8), cm(2.1), g], cm(0.28)), c: "#f4f1ea" },
    ...[0.2, -1.2].map((y): Parte => ({ f: esfera([0, cm(y), g], cm(0.55)), c: ROJO, m: "satinado" })),
    ...[-3.1, 3.1].map((x): Parte => ({ f: capsula([cm(x), cm(-0.5), g], [cm(x), cm(1), g], cm(0.28)), c: "#f4f1ea" })),
  ], cm(5.1), cm(6));
}

function muneco(): Modelo {
  const nieve = "#eef3f8";
  const bola = (y: number, r: number): Parte => ({ f: esfera([0, cm(y), 0], cm(r)), c: nieve, m: "nacar" });
  return conColgador([
    bola(-2.6, 2.9), bola(1, 2.2), bola(3.7, 1.6),
    { f: toro([0, cm(2.55), 0], cm(1.55), cm(0.55), "y"), c: ROJO, m: "tela" },
    { f: capsula([cm(0.9), cm(2.4), cm(1.5)], [cm(1.2), cm(0.6), cm(2)], cm(0.45)), c: ROJO_HONDO, m: "tela" },
    { f: capsula([0, cm(3.6), cm(1.4)], [0, cm(3.5), cm(2.7)], cm(0.3)), c: "#d8722c" },
    ...[-0.6, 0.6].map((x): Parte => ({ f: esfera([cm(x), cm(4.2), cm(1.4)], cm(0.3)), c: "#1c1f26" })),
    ...[1.2, 0.1].map((y): Parte => ({ f: esfera([0, cm(y), cm(2.15)], cm(0.36)), c: "#1c1f26" })),
    { f: capsula([0, cm(4.9), 0], [0, cm(5.2), 0], cm(1.3)), c: "#1c1f26", m: "satinado" },
    { f: capsula([0, cm(5.3), 0], [0, cm(6), 0], cm(0.85)), c: "#1c1f26", m: "satinado" },
  ], cm(6.8), cm(6));
}

/** Media de Navidad. */
function bota(): Modelo {
  return conColgador([
    { f: capsula([cm(-0.9), cm(2.6), 0], [cm(-0.9), cm(-2), 0], cm(1.9)), c: ROJO, m: "tela" },
    { f: capsula([cm(-0.9), cm(-2.4), 0], [cm(2), cm(-3.2), 0], cm(1.75)), c: ROJO, m: "tela" },
    { f: esfera([cm(2.6), cm(-3.3), 0], cm(1.6)), c: VERDE, m: "tela" },
    { f: capsula([cm(-1.7), cm(3.5), 0], [cm(-0.1), cm(3.5), 0], cm(1.45)), c: "#f2ece0", m: "tela" },
    ...[0.9, -0.8].map((y): Parte => ({ f: esfera([cm(-0.9), cm(y), cm(1.85)], cm(0.5)), c: ORO_CLARO, m: "metal" })),
  ], cm(4.9), cm(5));
}

function cascabel(): Modelo {
  const r = cm(3.6);
  const ranura = caja([0, -r * 0.62, 0], [r, cm(0.45), cm(0.45)]);
  return conColgador([
    { f: restar(esfera([0, 0, 0], r), ranura), c: (_x, y) => (y > r * 0.35 ? ORO_CLARO : ORO), m: "metal" },
    { f: toro([0, 0, 0], r * 0.97, cm(0.45), "y"), c: ORO_OSCURO, m: "metal" },
    ...lazo({ centro: [0, r, cm(1)], ancho: cm(5.5), cinta: cm(1.3), color: VERDE, sombra: "#1d4231", grosor: LADO * 1.1, alzado: 0.35 }),
  ], r + cm(0.9), cm(6));
}

/** Casita de jengibre con el tejado nevado. */
function casita(): Modelo {
  const techo = prisma([[cm(-4.4), cm(0.6)], [cm(4.4), cm(0.6)], [0, cm(4.6)]], cm(6.4), cm(0.4));
  return conColgador([
    { f: caja([0, cm(-1.8), 0], [cm(3.3), cm(2.7), cm(2.6)], cm(0.3)), c: "#a9713f" },
    { f: techo, c: (x, y) => (y > cm(1.4) || Math.abs(x) > cm(3.3) ? "#eef3f8" : ROJO_HONDO), m: "satinado" },
    { f: caja([0, cm(-3), cm(2.7)], [cm(0.9), cm(1.5), cm(0.3)]), c: "#643c2d" },
    ...[-2.1, 2.1].map((x): Parte => ({ f: caja([cm(x), cm(-1), cm(2.7)], [cm(0.6), cm(0.6), cm(0.3)]), c: "#ffd489", m: "luz" })),
  ], cm(4.6), cm(6), 0.009);
}

/** Farolillo encendido. */
function farolillo(): Modelo {
  const poste = (x: number, z: number): Parte => ({ f: capsula([cm(x), cm(-3), cm(z)], [cm(x), cm(2.6), cm(z)], cm(0.45)), c: ORO_OSCURO, m: "metal" });
  return conColgador([
    { f: caja([0, cm(-3.4), 0], [cm(2.7), cm(0.6), cm(2.7)], cm(0.3)), c: ORO, m: "metal" },
    { f: caja([0, cm(2.9), 0], [cm(2.7), cm(0.6), cm(2.7)], cm(0.3)), c: ORO, m: "metal" },
    { f: caja([0, cm(3.8), 0], [cm(1.5), cm(0.6), cm(1.5)], cm(0.4)), c: ORO, m: "metal" },
    ...[-2.1, 2.1].flatMap((x) => [-2.1, 2.1].map((z) => poste(x, z))),
    { f: elipsoide([0, cm(-0.8), 0], [cm(1.1), cm(1.9), cm(1.1)]), c: "#ffc46a", m: "luz" },
    { f: capsula([0, cm(-3.2), 0], [0, cm(-2.2), 0], cm(0.8)), c: MARFIL },
  ], cm(4.4), cm(6), 0.0085);
}

function muerdago(): Modelo {
  const hoja = (x: number, y: number, giro: number): Parte => {
    const [dx, dy] = [Math.sin(giro) * cm(2.2), -Math.cos(giro) * cm(2.2)];
    return {
      f: unir(capsula([cm(x), cm(y), 0], [cm(x) + dx, cm(y) + dy, 0], cm(0.6)), elipsoide([cm(x) + dx, cm(y) + dy, 0], [cm(1.35), cm(1.35), cm(0.7)])),
      c: Math.abs(giro) > 0.5 ? "#326344" : "#477d50",
    };
  };
  return conColgador([
    { f: capsula([0, cm(3.2), 0], [0, cm(0.6), 0], cm(0.5)), c: "#43251f" },
    hoja(0, 1.6, -1.3), hoja(0, 1.6, 1.3), hoja(0, 1, -0.55), hoja(0, 1, 0.55), hoja(0, 0.6, 0),
    ...[[-0.8, 1], [0.8, 0.9], [0, 0]].map(([x, y]): Parte => ({ f: esfera([cm(x), cm(y), cm(0.8)], cm(0.75)), c: "#f4f1ea", m: "nacar" })),
    ...lazo({ centro: [0, cm(2.6), cm(0.6)], ancho: cm(6), cinta: cm(1.4), color: ROJO, sombra: ROJO_HONDO, grosor: LADO * 1.1, alzado: 0.3 }),
  ], cm(3.6), cm(5), 0.0085);
}

const NEGRO = "#1c1f26";
/** Dos ojitos en la cara delantera. */
const ojos = (x: number, y: number, z: number, c = NEGRO): Parte[] => [-x, x].map((v): Parte => ({ f: esfera([cm(v), cm(y), cm(z)], cm(0.42)), c }));

function reno(): Modelo {
  const cuerno = (s: number): Parte => ({
    f: unir(capsula([cm(s * 1.3), cm(2.2), 0], [cm(s * 3), cm(4.4), 0], cm(0.5)), capsula([cm(s * 2.2), cm(3.4), 0], [cm(s * 1.5), cm(4.6), 0], cm(0.45))),
    c: "#d9bf98",
  });
  return conColgador([
    { f: elipsoide([0, 0, 0], [cm(2.9), cm(3), cm(2.4)]), c: "#8a5a36" },
    { f: elipsoide([0, cm(-1.8), cm(1.4)], [cm(1.9), cm(1.5), cm(1.7)]), c: "#d9bf98" },
    { f: esfera([0, cm(-1.5), cm(3.1)], cm(0.85)), c: "#d9312b", m: "vidrio" },
    cuerno(-1), cuerno(1),
    ...[-1, 1].map((s): Parte => ({ f: capsula([cm(s * 2.2), cm(1.4), 0], [cm(s * 3.6), cm(1.9), 0], cm(0.75)), c: "#7a4d2d" })),
    ...ojos(1.1, 0.5, 2.3),
  ], cm(4.8), cm(7));
}

function pinguino(): Modelo {
  return conColgador([
    { f: elipsoide([0, cm(-0.6), 0], [cm(3), cm(4.1), cm(2.6)]), c: NEGRO, m: "satinado" },
    { f: elipsoide([0, cm(-1.2), cm(1.3)], [cm(2.1), cm(3.1), cm(1.6)]), c: "#f2ece0" },
    { f: capsula([0, cm(0.9), cm(2.4)], [0, cm(0.6), cm(3.5)], cm(0.5)), c: "#e8912c" },
    { f: toro([0, cm(-0.3), 0], cm(2.7), cm(0.55), "y"), c: ROJO, m: "tela" },
    ...[-1, 1].map((s): Parte => ({ f: capsula([cm(s * 2.7), cm(-0.8), 0], [cm(s * 3.7), cm(-2.6), 0], cm(0.7)), c: NEGRO })),
    ...[-1.2, 1.2].map((x): Parte => ({ f: elipsoide([cm(x), cm(-4.6), cm(0.9)], [cm(1), cm(0.6), cm(1.3)]), c: "#e8912c" })),
    ...ojos(0.9, 1.7, 2.3),
  ], cm(3.5), cm(6));
}

function gatito(): Modelo {
  return conColgador([
    { f: elipsoide([0, cm(1.3), 0], [cm(2.7), cm(2.4), cm(2.2)]), c: "#23222a" },
    { f: elipsoide([0, cm(-2), 0], [cm(2.3), cm(2.6), cm(1.9)]), c: "#23222a" },
    ...[-1, 1].map((s): Parte => ({ f: capsula([cm(s * 1.7), cm(2.8), 0], [cm(s * 2.3), cm(4.6), 0], cm(0.7)), c: "#23222a" })),
    { f: toro([0, cm(-0.6), 0], cm(1.8), cm(0.45), "y"), c: ROJO, m: "satinado" },
    { f: esfera([0, cm(-1.1), cm(2)], cm(0.55)), c: ORO_CLARO, m: "metal" },
    { f: capsula([cm(1.6), cm(-3.4), 0], [cm(3.6), cm(-2.4), 0], cm(0.55)), c: "#23222a" },
    ...ojos(1, 1.6, 2.1, "#ffd23f"),
    { f: esfera([0, cm(0.7), cm(2.2)], cm(0.35)), c: "#d79aa6" },
  ], cm(5), cm(6));
}

function tambor(): Modelo {
  const r = cm(3.6), alto = cm(2.4);
  const cuerpo = cortar(capsula([0, -r * 2, 0], [0, r * 2, 0], r), caja([0, 0, 0], [r, alto, r]));
  const franja = (x: number, y: number, z: number) => {
    if (Math.abs(y) > alto - cm(0.8)) return ORO;
    const t = ((Math.atan2(x, z) * 5) / Math.PI + 10) % 2;
    return Math.abs(y / alto - (Math.abs(t - 1) * 1.2 - 0.6)) < 0.2 ? MARFIL : ROJO;
  };
  return conColgador([
    { f: cuerpo, c: franja, m: "satinado" },
    ...[-1, 1].map((s): Parte => ({ f: capsula([cm(-s * 2.4), cm(2.4), 0], [cm(s * 2.6), cm(4), cm(0.4)], cm(0.42)), c: "#946549" })),
  ], cm(4.2), cm(7));
}

/** Manopla de punto. */
function miton(): Modelo {
  return conColgador([
    { f: capsula([0, cm(1), 0], [0, cm(-2.4), 0], cm(2.3)), c: VERDE, m: "tela" },
    { f: capsula([cm(1.4), cm(-0.6), 0], [cm(3.1), cm(0.8), 0], cm(1.05)), c: VERDE, m: "tela" },
    { f: capsula([cm(-1), cm(2.9), 0], [cm(1), cm(2.9), 0], cm(1.45)), c: "#f2ece0", m: "tela" },
    ...[[0, -1.2], [-1, -2.4], [1, -2.4], [0, -3.4]].map(([x, y]): Parte => ({ f: esfera([cm(x), cm(y), cm(2.1)], cm(0.45)), c: "#f2ece0", m: "tela" })),
  ], cm(4.3), cm(5));
}

/** Velita de árbol con su pinza y la llama encendida. */
function vela(): Modelo {
  return conColgador([
    { f: capsula([0, cm(-2.6), 0], [0, cm(1.6), 0], cm(1.15)), c: (_x, y, z) => (Math.floor((y + z) / cm(1.2)) & 1 ? ROJO : ROJO_HONDO), m: "satinado" },
    { f: elipsoide([0, cm(3.6), 0], [cm(0.75), cm(1.35), cm(0.75)]), c: "#ffcf6a", m: "luz" },
    { f: capsula([0, cm(2.4), 0], [0, cm(3), 0], cm(0.3)), c: NEGRO },
    { f: elipsoide([0, cm(-3.6), 0], [cm(2.6), cm(0.75), cm(2.6)]), c: ORO, m: "metal" },
    { f: toro([0, cm(-3.2), 0], cm(2.3), cm(0.4), "y"), c: ORO_CLARO, m: "metal" },
  ], cm(4.9), cm(4));
}

/** Una carta cerrada con un corazón por sello. */
function carta(): Modelo {
  const borde = (a: Vec3, b: Vec3): Parte => ({ f: capsula(a, b, cm(0.32)), c: "#cdbb98" });
  const z = cm(0.7);
  return conColgador([
    { f: caja([0, 0, 0], [cm(4.6), cm(3), cm(0.65)], cm(0.3)), c: "#f4ecd8" },
    borde([cm(-4.2), cm(2.6), z], [0, cm(-0.2), z]), borde([cm(4.2), cm(2.6), z], [0, cm(-0.2), z]),
    ...[-0.6, 0.6].map((x): Parte => ({ f: esfera([cm(x), cm(0.2), z], cm(0.85)), c: ROJO, m: "vidrio" })),
    { f: capsula([0, cm(-0.8), z], [0, 0, z], cm(0.65)), c: ROJO, m: "vidrio" },
  ], cm(3), cm(7));
}

function hongo(): Modelo {
  const sombrero = cortar(elipsoide([0, cm(0.4), 0], [cm(4), cm(3.4), cm(4)]), caja([0, cm(2.6), 0], [cm(5), cm(2.2), cm(5)]));
  return conColgador([
    { f: sombrero, c: (x, y, z) => (ruido(Math.round(x * 45), Math.round(y * 45), Math.round(z * 45)) > 0.82 ? "#f4f1ea" : "#b91f24"), m: "satinado" },
    { f: capsula([0, cm(0.4), 0], [0, cm(-3), 0], cm(1.5)), c: "#e4d5b8" },
    { f: elipsoide([0, cm(-3.6), 0], [cm(2.1), cm(1), cm(2.1)]), c: "#e4d5b8" },
  ], cm(3.8), cm(7));
}

export const CLASICOS_MODELOS: Record<string, () => Modelo> = {
  reno,
  pinguino,
  gatito,
  tambor,
  miton,
  vela,
  carta,
  hongo,
  galleta,
  muneco,
  bota,
  cascabel,
  casita,
  farolillo,
  muerdago,
  baston: () => baston(ROJO),
  "baston-menta": () => baston(VERDE),
  campana,
  lazo: lazoSuelto,
  copo,
  carambano,
  pina,
  corazon,
  "estrella-fieltro": estrellaFieltro,
  "arbol-fieltro": arbolFieltro,
  caramelo,
  pepinillo,
  corona,
};

// Reutilizado por las puntas.
export { banda };
