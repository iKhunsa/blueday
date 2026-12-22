// Catálogo: cada adorno como modelo de vóxeles, con una paleta común.
import type { Config } from "../estado";
import { afinar, caja, esfera, fundir, sello, type Voxel } from "./voxel";

const ROJO = "#c8243c";
const ROJO_CLARO = "#f0606f";
const ORO = "#eab04a";
const ORO_CLARO = "#ffdd8a";
const VERDE = "#2f8f5b";
const BLANCO = "#f6f3ee";
const AZUL = "#3470c9";
const HIELO = "#cfe9ff";
const MADERA = "#8a5a35";
const MADERA_OSCURA = "#5f3c22";

const gancho = (arriba: number) => [...caja(0, arriba, 0, 1, 1, 1, ORO), ...caja(0, arriba + 1, 0, 1, 1, 1, ORO_CLARO)];

/** Esfera colgante; `pintar` decide el color de cada cubito. El brillo va arriba a la izquierda. */
function bola(base: string, brillo: string, pintar?: (x: number, y: number, z: number) => string | null): Voxel[] {
  // La esfera se genera ya a doble resolución; los patrones se piensan sobre la rejilla simple.
  return fundir(
    esfera(6.8, (x, y, z) => {
      if (Math.hypot(x + 3, y - 3, z - 5) <= 2.3) return brillo;
      return pintar?.(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2)) ?? base;
    }),
    afinar(gancho(4)),
  );
}

const LAZO = ["RR...RR", "RRR.RRR", "RRRORRR", "RR.O.RR", "..R.R..", ".R...R."];
const lazo = (color: string, centro = color) => sello(LAZO, { R: color, O: centro });

const baston = (raya: string) =>
  sello(
    [".WRW.", "R...W", "W...R", "....W", "....R", "....W", "....R", "....W", "....R"].map((f) => f),
    { R: raya, W: BLANCO },
  );

function regalo(papel: string, cinta: string, ancho = 7, alto = 5, rayas?: string): Voxel[] {
  const mitad = Math.floor(ancho / 2);
  const cuerpo = caja(-mitad, 0, -mitad, ancho, alto, ancho, papel);
  if (rayas) for (const v of cuerpo) if (v.x % 2 !== 0) v.c = rayas;
  return fundir(
    cuerpo,
    caja(-mitad, alto - 1, -mitad, ancho, 1, ancho, papel),
    caja(0, 0, -mitad, 1, alto, ancho, cinta),
    caja(-mitad, 0, 0, ancho, alto, 1, cinta),
    sello(["RR.RR", ".RRR."], { R: cinta }, 1).map((v) => ({ ...v, y: v.y + alto })),
  );
}

const estrella = (c: string, luz: string) =>
  sello(
    ["......C......", ".....CCC.....", ".....CLC.....", "CCCCCCLCCCCCC", ".CCCLLLLLCCC.", "..CCCLLLCCC..",
      "...CCCCCCC...", "..CCCC.CCCC..", "..CCC...CCC..", ".CC.......CC."],
    { C: c, L: luz },
    3,
  );

const modelo = (nombre: string, voxeles: Voxel[]) => ({ nombre, voxeles: afinar(voxeles) });
/** Para modelos que ya se generan a resolución fina. */
const fino = (nombre: string, voxeles: Voxel[]) => ({ nombre, voxeles });

export const PIEZAS: Record<string, { nombre: string; voxeles: Voxel[] }> = {
  roja: fino("Roja", bola(ROJO, ROJO_CLARO)),
  dorada: fino("Dorada", bola(ORO, ORO_CLARO)),
  azul: fino("Azul", bola(AZUL, "#7fb0f0")),
  verde: fino("Verde", bola("#1f9d63", "#6fd6a2")),
  plateada: fino("Plateada", bola("#aab6c8", "#eef3fb")),
  morada: fino("Morada", bola("#7d47c2", "#b990ec")),
  rosa: fino("Rosa", bola("#e0578f", "#ff9ec4")),
  naranja: fino("Naranja", bola("#e2731f", "#ffab62")),
  turquesa: fino("Turquesa", bola("#179aa3", "#63d8de")),
  cobre: fino("Cobre", bola("#a85f34", "#e29a6c")),
  nevada: fino("Nevada", bola("#6f9ccf", BLANCO, (x, y, z) => (y + ((x + z) & 1) >= 1 ? BLANCO : null))),
  brillante: fino("Brillante", bola("#b21657", "#ff77ab", (x, y, z) => ((x * 3 + y * 5 + z * 7) % 6 === 0 ? ORO_CLARO : null))),
  rayada: fino("Rayada", bola(ROJO, ROJO_CLARO, (_x, y) => (Math.abs(y) === 1 ? BLANCO : null))),
  "plata-antigua": fino("Plata antigua", bola("#8f959e", "#dfe3ea", (x, y) => (y === 0 && x % 2 === 0 ? "#dfe3ea" : null))),
  gota: modelo(
    "Gota",
    fundir(esfera(2.6, (x, y, z) => (x < 0 && y > 0 && z > 1 ? "#8cbcff" : AZUL)), caja(-1, 2, -1, 3, 2, 3, AZUL),
      caja(0, 4, 0, 1, 2, 1, AZUL), gancho(6)),
  ),
  finial: modelo(
    "Finial",
    fundir(esfera(2.4, () => ROJO), caja(-1, -4, -1, 3, 2, 3, ORO), caja(0, -8, 0, 1, 4, 1, ROJO), gancho(3)),
  ),
  "campana-vidrio": modelo(
    "Campana de vidrio",
    fundir(caja(-1, 2, -1, 3, 2, 3, "#2aa871"), caja(-2, -1, -2, 5, 3, 5, "#1f9d63"),
      caja(-3, -3, -3, 7, 2, 7, "#2aa871"), caja(0, -5, 0, 1, 2, 1, ORO), gancho(4)),
  ),

  baston: modelo("Bastón", baston(ROJO)),
  "baston-menta": modelo("Bastón menta", baston("#1f9d63")),
  campana: modelo(
    "Campana",
    fundir(caja(-1, 2, -1, 3, 2, 3, ORO), caja(-2, -1, -2, 5, 3, 5, ORO), caja(-3, -3, -3, 7, 2, 7, ORO_CLARO),
      caja(0, -4, 0, 1, 1, 1, MADERA_OSCURA), lazo(ROJO).map((v) => ({ ...v, y: v.y + 5 }))),
  ),
  lazo: modelo("Lazo", lazo(ROJO, ORO)),
  copo: modelo(
    "Copo",
    sello(["....W....", "..W.W.W..", "...WWW...", ".W..W..W.", "WWWWHWWWW", ".W..W..W.", "...WWW...",
      "..W.W.W..", "....W...."], { W: HIELO, H: BLANCO }, 1),
  ),
  carambano: modelo(
    "Carámbano",
    sello(["WWWWW", ".WHW.", ".WHW.", ".WHW.", "..H..", "..W..", "..W.."], { W: HIELO, H: BLANCO }),
  ),
  pina: modelo(
    "Piña",
    fundir(esfera(2.6, (x, y, z) => ((x + y + z) & 1 ? MADERA : MADERA_OSCURA)), caja(-1, -4, -1, 3, 2, 3, MADERA),
      caja(-1, 2, -1, 3, 2, 3, MADERA), gancho(4)),
  ),
  corazon: modelo(
    "Corazón",
    sello([".RR...RR.", "RLLR.RRRR", "RLRRRRRRR", "RRRRRRRRR", ".RRRRRRR.", "..RRRRR..", "...RRR...", "....R...."],
      { R: ROJO, L: ROJO_CLARO }, 3),
  ),
  "estrella-fieltro": modelo(
    "Estrella de fieltro",
    sello(["....C....", "...CCC...", "CCCCCCCCC", ".CCCWCCC.", "..CCCCC..", "..CC.CC..", ".CC...CC."], { C: ORO, W: ROJO }),
  ),
  "arbol-fieltro": modelo(
    "Arbolito",
    sello(["...O...", "..VVV..", "..VRV..", ".VVVVV.", ".VOVVV.", "VVVVRVV", "...M..."], { V: VERDE, O: ORO_CLARO, R: ROJO, M: MADERA }),
  ),
  caramelo: modelo(
    "Caramelo",
    sello(["..RWW..", ".RRWWW.", "WRRWWRR", "WWWRRRR", "WWRRWWR", ".RRWWW.", "..RWW.."], { R: ROJO, W: BLANCO }),
  ),
  pepinillo: modelo(
    "Pepinillo",
    fundir(caja(-1, -5, -1, 3, 10, 3, "#5c9a37"), caja(-2, -3, 0, 1, 6, 1, "#4d8530"), caja(2, -3, 0, 1, 6, 1, "#4d8530"),
      caja(0, -2, 2, 1, 1, 1, "#8ac25c"), caja(-1, 2, 2, 1, 1, 1, "#8ac25c"), gancho(5)),
  ),
  corona: modelo(
    "Corona",
    sello(["..VVVVV..", ".VVRVVVV.", "VVV...VRV", "VR.....VV", "VV.....VV", "VVV...RVV", ".VVVOVVV.", "..ROOOR..", "..R...R.."],
      { V: VERDE, R: ROJO, O: ROJO_CLARO }),
  ),

  "regalo-rojo": modelo("Rojo", regalo(ROJO, ORO)),
  "regalo-verde": modelo("Verde", regalo("#1f7a4d", BLANCO, 7, 6)),
  "regalo-azul": modelo("Azul", regalo(AZUL, HIELO, 5, 7)),
  "regalo-dorado": modelo("Dorado", regalo(ORO, ROJO, 7, 4)),
  "regalo-rayas": modelo("Rayas", regalo(BLANCO, VERDE, 7, 5, ROJO)),
  "regalo-morado": modelo("Morado", regalo("#7d47c2", ORO, 5, 5)),
  sombrerera: modelo(
    "Sombrerera",
    fundir(
      esfera(4.4, () => "#e0578f").filter((v) => v.y === 0).flatMap((v) => caja(v.x, 0, v.z, 1, 5, 1, v.c)),
      esfera(5, () => "#f58ab8").filter((v) => v.y === 0).map((v) => ({ ...v, y: 5 })),
      lazo(BLANCO).map((v) => ({ ...v, y: v.y + 9 })),
    ),
  ),
  bolsa: modelo(
    "Bolsa",
    fundir(caja(-3, 0, -2, 7, 7, 4, "#179aa3"), caja(-2, 7, 0, 1, 2, 1, ORO), caja(2, 7, 0, 1, 2, 1, ORO),
      caja(-1, 9, 0, 3, 1, 1, ORO), caja(-1, 2, 2, 3, 3, 1, BLANCO)),
  ),

  "estrella-oro": modelo("Estrella dorada", estrella(ORO, ORO_CLARO)),
  "estrella-norte": modelo(
    "Estrella del norte",
    sello(["......L......", "......L......", "..C...L...C..", "...C.LLL.C...", "....CLLLC....", "..LLLLLLLLL..",
      "LLLLLLLLLLLLL", "..LLLLLLLLL..", "....CLLLC....", "...C.LLL.C...", "..C...L...C..", "......L......", "......L......"],
      { C: ORO_CLARO, L: "#fff6cf" }),
  ),
  "estrella-rubi": modelo("Estrella rubí", estrella(ROJO, ROJO_CLARO)),
  destello: modelo(
    "Destello",
    sello(["C.....C.....C", ".C....C....C.", "..C...C...C..", "...C.LLL.C...", "....LLLLL....", "....LLLLL....",
      "CCCCLLLLLCCCC", "....LLLLL....", "....LLLLL....", "...C.LLL.C...", "..C...C...C..", ".C....C....C.", "C.....C.....C"],
      { C: ORO, L: ORO_CLARO }),
  ),
  "copo-punta": modelo(
    "Copo",
    sello(["......W......", "....W.W.W....", ".....WWW.....", ".W....W....W.", "..W...W...W..", "W..W..W..W..W",
      "WWWWWWHWWWWWW", "W..W..W..W..W", "..W...W...W..", ".W....W....W.", ".....WWW.....", "....W.W.W....", "......W......"],
      { W: HIELO, H: BLANCO }),
  ),
  "lazo-punta": modelo(
    "Lazo",
    lazo(ROJO, ORO).flatMap((v) => caja(v.x * 2, v.y * 2, v.z, 2, 2, 1, v.c)),
  ),
  angel: modelo(
    "Ángel",
    sello(["....OOO....", "...........", "....SSS....", "....SSS....", "W...HHH...W", "WW.HHHHH.WW", "WWWHHHHHWWW",
      ".WWHHHHHWW.", "...HHHHH...", "..HHHHHHH..", "..HHHHHHH.."], { O: ORO, S: "#f0c49c", W: BLANCO, H: HIELO }),
  ),
};

export const ESTILOS_LUZ: Record<string, { nombre: string; colores: string[] }> = {
  multicolor: { nombre: "Multicolor", colores: ["#ff5a5f", "#ffc94d", "#59d68a", "#6aa8ff"] },
  calida: { nombre: "Blanco cálido", colores: ["#ffd98a"] },
  azulada: { nombre: "Blanco azulado", colores: ["#dcebff", "#8ab8ff"] },
  secuencia: { nombre: "En secuencia", colores: ["#ff5a5f", "#59d68a", "#fff4e0"] },
};

export const NOMBRES_FORMA: Record<Config["forma"], string> = {
  clasico: "Pino clásico",
  nevado: "Nevado",
  azul: "Abeto azul",
  alto: "Alto y delgado",
  mesa: "De mesa",
};
export const NOMBRES_TAMANO: Record<Config["tamano"], string> = { grande: "Grande", mediano: "Mediano" };
export const ESTILOS_FALDA: Record<Config["falda"], { nombre: string; tela: string; borde: string }> = {
  roja: { nombre: "Roja y peluche", tela: "#a81c32", borde: BLANCO },
  escocesa: { nombre: "Escocesa", tela: "#8d1f2d", borde: "#1f6b45" },
  blanca: { nombre: "Blanca nieve", tela: "#e8eef8", borde: "#bfd2ec" },
  verde: { nombre: "Terciopelo verde", tela: "#14583a", borde: ORO },
  estrellas: { nombre: "Estrellas", tela: "#16294f", borde: ORO },
  rayas: { nombre: "Caramelo", tela: BLANCO, borde: ROJO },
};
