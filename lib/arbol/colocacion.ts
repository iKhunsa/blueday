// Dónde queda cada cosa colgada: se elige una rama real cercana a donde se tocó,
// la gravedad pone el cuerpo en vertical debajo y se comprueba que quepa.
import { anclajesDe, cercanos, ocupado, type Anclaje, type Arbol } from "./anclajes.ts";
import { esFoto, type Pieza } from "./estado.ts";
import { enSuelo } from "./geometria.ts";
import { sobreElArbol } from "./superficie.ts";
import { follaje, LADO_HOJA } from "./voxel/follaje.ts";
import { modeloDe, tallaDe } from "./voxel/modelos.ts";
import { medidas, type Vec3 } from "./voxel/rejilla.ts";

/** Cómo se sujeta: colgando de un hilo, con pinza o fijado sobre la rama. */
export type Sujecion = "colgante" | "pinza" | "fijado";

export type Ficha = {
  sujecion: Sujecion;
  /** Medidas del cuerpo por debajo del punto de sujeción. */
  alto: number;
  semiancho: number;
  semifondo: number;
  /** Largos de hilo admitidos, del preferido al máximo. */
  hilos: number[];
  /** Fracción del cuerpo que pueden tapar las agujas. */
  tapado: number;
};

export type Bola = { centro: Vec3; radio: number };

export type Colocacion = {
  anclaje: Anclaje;
  sujecion: Sujecion;
  hilo: number;
  /** Punto de sujeción del objeto: justo debajo de la rama (o sobre ella). */
  enganche: Vec3;
  angulo: number;
  volumen: Bola;
  valido: boolean;
  tapado: number;
};

export const FOTO = { alto: 0.46, ancho: 0.34, fondo: 0.03 };
/** Adornos que se fijan directamente a la rama en vez de colgar. */
const FIJADOS = new Set(["lazo"]);

export function fichaDe(pieza: Pieza): Ficha {
  if (esFoto(pieza))
    return { sujecion: "pinza", alto: FOTO.alto, semiancho: FOTO.ancho / 2, semifondo: FOTO.fondo, hilos: [0], tapado: 0.2 };
  const { rejilla, anclaje } = modeloDe(pieza.tipo, tallaDe(pieza.id, pieza.y));
  const { min, tamano } = medidas(rejilla);
  const fijado = FIJADOS.has(pieza.tipo);
  return {
    sujecion: fijado ? "fijado" : "colgante",
    alto: anclaje[1] - min[1],
    semiancho: tamano[0] / 2,
    semifondo: tamano[2] / 2,
    hilos: fijado ? [0] : [0.015, 0.045, 0.085, 0.14],
    tapado: fijado ? 0.55 : 0.22,
  };
}

/** Fracción del cuerpo (una caja orientada hacia fuera) que coincide con follaje. */
function solape(arbol: Arbol, arriba: Vec3, ficha: Ficha, [nx, , nz]: Vec3): number {
  const f = follaje(arbol);
  const paso = LADO_HOJA;
  const nu = Math.max(1, Math.round(ficha.semiancho / paso));
  const nv = Math.max(1, Math.round(ficha.semifondo / paso));
  const nh = Math.max(2, Math.round(ficha.alto / paso));
  let dentro = 0, total = 0;
  for (let h = 0; h < nh; h++)
    for (let u = -nu; u <= nu; u++)
      for (let v = -nv; v <= nv; v++) {
        const a = (u / (nu + 0.5)) * ficha.semiancho;
        const b = (v / (nv + 0.5)) * ficha.semifondo;
        const y = arriba[1] - ((h + 0.5) / nh) * ficha.alto;
        total++;
        if (ocupado(f, arriba[0] + nz * a + nx * b, y, arriba[2] - nx * a + nz * b)) dentro++;
      }
  return dentro / total;
}

const choca = (a: Bola, b: Bola) => Math.hypot(...a.centro.map((v, i) => v - b.centro[i])) < a.radio + b.radio;

function probar(arbol: Arbol, anclaje: Anclaje, ficha: Ficha, hilo: number, otros: Bola[]): Colocacion {
  const { pos, normal, angulo } = anclaje;
  let enganche: Vec3 = [pos[0], pos[1] - hilo, pos[2]];
  if (ficha.sujecion === "fijado") {
    // Sentado sobre la punta de la rama, medio hundido en las agujas.
    const fuera = ficha.semifondo * 0.5 + anclaje.fondo;
    enganche = [pos[0] + normal[0] * fuera, pos[1] + ficha.alto / 2, pos[2] + normal[2] * fuera];
  }
  const volumen: Bola = {
    centro: [enganche[0], enganche[1] - ficha.alto / 2, enganche[2]],
    radio: Math.max(ficha.semiancho, ficha.alto / 2) * 0.82,
  };
  const tapado = solape(arbol, enganche, ficha, normal);
  const valido = tapado <= ficha.tapado && !otros.some((o) => choca(volumen, o));
  return { anclaje, sujecion: ficha.sujecion, hilo, enganche, angulo, volumen, valido, tapado };
}

/** El punto del follaje donde se quiere que quede el cuerpo. */
function deseado(pieza: Pieza, arbol: Arbol): Vec3 {
  return sobreElArbol([pieza.x, pieza.y], pieza.a ?? 0, arbol).pos;
}

/**
 * Coloca una pieza. `guias` son puntos de guirnaldas y luces, que conviene
 * esquivar pero no lo impiden.
 */
export function colocar(pieza: Pieza, arbol: Arbol, otros: Bola[] = [], guias: Vec3[] = []): Colocacion {
  const ficha = fichaDe(pieza);
  const objetivo = deseado(pieza, arbol);
  const nota = (c: Colocacion) => {
    const [x, y, z] = c.volumen.centro;
    const cruces = guias.reduce((n, g) => n + Number(Math.hypot(g[0] - x, g[1] - y, g[2] - z) < c.volumen.radio), 0);
    return Math.hypot(x - objetivo[0], y - objetivo[1], z - objetivo[2]) + c.tapado * 0.7 + Math.max(0, c.anclaje.fondo) * 0.35 + Math.min(cruces, 3) * 0.03;
  };
  const elegir = (anclajes: Anclaje[]) => {
    let mejor: Colocacion | null = null;
    let puntuacion = Infinity;
    for (const anclaje of anclajes) {
      if (ficha.sujecion === "pinza" && anclaje.fondo > 0.09) continue;
      for (const hilo of ficha.hilos) {
        const c = probar(arbol, anclaje, ficha, hilo, otros);
        if (!c.valido) continue;
        const n = nota(c) + hilo * 0.4;
        if (n < puntuacion) [mejor, puntuacion] = [c, n];
        break;
      }
    }
    return mejor;
  };

  // La rama guardada manda mientras siga sirviendo: nada salta al editar otra cosa.
  const guardada = pieza.r ? anclajesDe(arbol).porId.get(pieza.r) : undefined;
  if (guardada) {
    const c = elegir([guardada]);
    if (c) return c;
  }
  const sobre: Vec3 = [objetivo[0], objetivo[1] + ficha.alto / 2, objetivo[2]];
  for (const alcance of [0.22, 0.45, 0.9]) {
    const c = elegir(cercanos(arbol, sobre, alcance));
    if (c) return c;
  }
  // Sin hueco limpio (árbol lleno): la rama exterior más cercana, marcada como no válida.
  let cerca = cercanos(arbol, sobre, 0.45);
  if (!cerca.length) cerca = anclajesDe(arbol).lista;
  const lejania = (a: Anclaje) => Math.hypot(...a.pos.map((v, i) => v - sobre[i])) + Math.max(0, a.fondo);
  const anclaje = cerca.reduce((m, a) => (lejania(a) < lejania(m) ? a : m));
  return probar(arbol, anclaje, ficha, ficha.hilos[0], otros);
}

export const cuelga = (pieza: Pieza) => esFoto(pieza) || !enSuelo(pieza.tipo);

/** Todas, en orden: cada una esquiva a las anteriores. */
export function colocarTodas(piezas: Pieza[], arbol: Arbol, guias: Vec3[] = []): Map<string, Colocacion> {
  const salida = new Map<string, Colocacion>();
  const otros: Bola[] = [];
  for (const pieza of piezas.filter(cuelga)) {
    const c = colocar(pieza, arbol, otros, guias);
    salida.set(pieza.id, c);
    otros.push(c.volumen);
  }
  return salida;
}
