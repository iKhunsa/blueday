// Las dos escenas. `frente` es lo que queda detrás de la cámara del editor y
// solo se ve al recorrer el lugar en primera persona.
import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Points, PointsMaterial } from "three";
import type { Zona } from "@/lib/arbol/caminar";
import type { Config } from "@/lib/arbol/estado";
import { curva, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, MATERIAL_VOXEL } from "./malla";
import { alfombra, chimenea, estanteria, HUECO, interruptor, mesita, puerta, sofa, ventana } from "./muebles";
import { bloque, bloques, liso, plano, type Medida } from "./piezas3d";

export type Escenario3D = {
  grupo: Group;
  frente: Group;
  /** Por dónde se puede caminar y con qué se choca. */
  zona: Zona;
  animar: (t: number) => void;
  /** Coloca la tecla del interruptor, si la escena tiene uno. */
  pulsar?: (encendida: boolean) => void;
};

const X = 7, Z0 = -2.7, Z1 = 11;
export const ALTO_SALA = 7.3;
const ALTO_VENTANA = 3.45;
/** Posición de las ventanas: x en la pared del fondo y z en la izquierda. */
const VENTANA_FONDO = -2.85;
const VENTANAS_LADO = [1.2, 6.6];

const en = (objeto: Group, x: number, y: number, z: number, giro = 0) => {
  objeto.position.set(x, y, z);
  objeto.rotation.y = giro;
  return objeto;
};

/** Tablones con junta, tres tonos, cortes a distinta altura y vetas. */
function suelo(): Group {
  const tonos = ["#6b442f", "#744c35", "#60392a", "#7a5238"];
  const porTono = tonos.map(() => [] as [Medida, Medida][]);
  const vetas: [Medida, Medida][] = [];
  for (let i = 0; i < 26; i++) {
    let z = Z0 - ruido(i, 1, 1) * 2;
    for (let n = 0; z < Z1; n++) {
      const largo = 2.4 + ruido(i, n, 2) * 2.6;
      const x = -X - 0.25 + i * 0.56;
      porTono[Math.floor(ruido(i, n, 3) * tonos.length)].push([[0.545, 0.2, largo - 0.015], [x, -0.1, z + largo / 2]]);
      for (let v = 0; v < 3; v++)
        vetas.push([[0.012, 0.002, 0.3 + ruido(v, i, n) * 0.9], [x - 0.2 + ruido(i, v, n) * 0.4, 0.001, z + ruido(n, v, i) * largo]]);
      z += largo;
    }
  }
  return new Group().add(
    bloque([2 * X + 0.6, 0.18, Z1 - Z0 + 1], [0, -0.12, (Z0 + Z1) / 2], liso("#2a1916")),
    ...porTono.map((l, i) => bloques(l, liso(tonos[i], { roughness: 0.55 }))),
    bloques(vetas, liso("#4c2d20", { roughness: 0.6 })),
  );
}

/** Pared con zócalo de cuarterones, molduras y listones; mira a +Z. `huecos`: centros de las ventanas. */
function pared(ancho: number, huecos: number[] = []): Group {
  const listones: [Medida, Medida][] = [], cuarterones: [Medida, Medida][] = [], muro: [Medida, Medida][] = [];
  for (let x = -ancho / 2 + 0.55; x < ancho / 2; x += 1.15) {
    if (huecos.every((h) => Math.abs(x - h) > HUECO.ancho / 2 + 0.3))
      listones.push([[0.09, ALTO_SALA - 2.1, 0.06], [x, 1.75 + (ALTO_SALA - 2.1) / 2, 0.11]]);
    cuarterones.push([[0.82, 0.86, 0.05], [x + 0.57, 0.84, 0.2]]);
  }
  // El muro se arma alrededor de los huecos.
  const [abajo, arriba] = [ALTO_VENTANA - HUECO.alto / 2, ALTO_VENTANA + HUECO.alto / 2];
  let desde = -ancho / 2;
  for (const h of [...huecos].sort((a, b) => a - b)) {
    const hasta = h - HUECO.ancho / 2;
    muro.push([[hasta - desde, ALTO_SALA, 0.16], [(desde + hasta) / 2, ALTO_SALA / 2, 0]]);
    muro.push([[HUECO.ancho, abajo, 0.16], [h, abajo / 2, 0]]);
    muro.push([[HUECO.ancho, ALTO_SALA - arriba, 0.16], [h, (ALTO_SALA + arriba) / 2, 0]]);
    desde = h + HUECO.ancho / 2;
  }
  muro.push([[ancho / 2 - desde, ALTO_SALA, 0.16], [(desde + ancho / 2) / 2, ALTO_SALA / 2, 0]]);
  return new Group().add(
    bloques(muro, liso("#47202a", { roughness: 0.92 })),
    bloque([ancho, 1.45, 0.14], [0, 0.72, 0.12], liso("#43251f")),
    bloques(cuarterones, liso("#4a2a22")),
    bloques(listones, liso("#552731")),
    bloques([
      [[ancho, 0.1, 0.24], [0, 1.5, 0.18]], [[ancho, 0.05, 0.3], [0, 1.57, 0.2]], [[ancho, 0.24, 0.24], [0, 0.12, 0.18]],
      [[ancho, 0.22, 0.26], [0, ALTO_SALA - 0.11, 0.18]], [[ancho, 0.07, 0.36], [0, ALTO_SALA - 0.26, 0.2]],
    ], liso("#946549", { roughness: 0.65 })),
  );
}

let pinoVoxel: BufferGeometry | null = null;

/** Pino nevado sencillo, compartido por el exterior de la sala y la noche nevada. */
function geometriaPino() {
  return (pinoVoxel ??= geometria(voxelizar(0.16, [
    { f: tubo([[0, 0, 0], [0, 0.6, 0]], 0.18), c: "#43251f" },
    ...[0, 1, 2, 3].map((n) => ({
      f: tubo(curva((t): Vec3 => [0, 0.5 + n * 0.85 + t * 1.3, 0], 8), (t) => (1.45 - n * 0.27) * (1 - t) + 0.08),
      c: (x: number, y: number, z: number) => (ruido(Math.round(x * 6), Math.round(y * 6), Math.round(z * 6)) > 0.83 ? "#dfe9f4" : "#1c4a3a"),
    })),
  ])));
}

function bosque(lugares: { x: number; y?: number; z: number; e: number }[]): InstancedMesh {
  const salida = new InstancedMesh(geometriaPino(), MATERIAL_VOXEL, lugares.length);
  lugares.forEach((l, i) => salida.setMatrixAt(i, new Matrix4().makeScale(l.e, l.e, l.e).setPosition(l.x, l.y ?? 0, l.z)));
  salida.computeBoundingSphere();
  return salida;
}

const nube = (cuantos: number, punto: (i: number) => Vec3, tam: number) =>
  new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(Array.from({ length: cuantos }, (_, i) => punto(i)).flat(), 3)),
    new PointsMaterial({ color: "#eaf2fb", size: tam }),
  );

/** Lo que hay al otro lado de las ventanas: cielo, luna, nieve y pinos a distintas distancias. */
function exterior(): { grupo: Group; animar: (t: number) => void } {
  const cielo = plano("#0d1b38");
  const nieve = liso("#8fa6cc", { emissive: "#1c2a44", roughness: 0.8 });
  const pinos = Array.from({ length: 46 }, (_, i) => {
    const hondo = 3.5 + ruido(i, 1, 7) * 9.5, lado = ruido(i, 2, 7), e = 0.32 + ruido(i, 3, 7) * 0.4;
    // La mitad detrás de la pared del fondo, la otra mitad tras la izquierda.
    return i % 2
      ? { x: -12 + lado * 17, z: Z0 - hondo, e }
      : { x: -X - hondo, z: -4 + lado * 15, e };
  });
  const copos = nube(700, (i) => {
    const hondo = 0.5 + ruido(i, 1, 2) * 8, lado = ruido(i, 3, 4), y = ruido(i, 5, 6) * 8;
    return i % 2 ? [-10 + lado * 14, y, Z0 - hondo] : [-X - hondo, y, -3 + lado * 13];
  }, 0.055);
  const copias = [copos, copos.clone()];
  const grupo = new Group().add(
    bloque([60, 30, 0.2], [-8, 8, -19], cielo),
    bloque([0.2, 30, 60], [-22, 8, 4], cielo),
    bloque([30, 0.2, 14], [-6, -0.15, Z0 - 7.2], nieve),
    bloque([14, 0.2, 22], [-X - 7.2, -0.15, 4], nieve),
    bosque(pinos),
    bloques([[[0.7, 0.44, 0.1], [-6.4, 6.4, -17]], [[0.44, 0.7, 0.1], [-6.4, 6.4, -17]], [[0.6, 0.6, 0.09], [-6.4, 6.4, -17]]], plano("#f4ecc8", 1.2)),
    nube(260, (i) => (i % 2 ? [-20 + ruido(i, 8, 1) * 30, 2 + ruido(i, 8, 2) * 12, -18.5] : [-21.5, 2 + ruido(i, 8, 3) * 12, -10 + ruido(i, 8, 4) * 28]), 0.07),
    ...copias,
  );
  return { grupo, animar: (t) => copias.forEach((c, i) => (c.position.y = i * 8 - ((t * 0.45) % 8))) };
}

function sala(): Escenario3D {
  const fuego = chimenea();
  const largo = Z1 - Z0, medio = (Z0 + Z1) / 2;
  const fuera = exterior();
  const tecla = interruptor();
  const grupo = new Group().add(
    fuera.grupo,
    suelo(),
    en(pared(2 * X, [VENTANA_FONDO]), 0, 0, Z0),
    // Girada 90°, la x local de la pared izquierda avanza hacia -Z.
    en(pared(largo, VENTANAS_LADO.map((z) => medio - z)), -X, 0, medio, Math.PI / 2),
    en(pared(largo), X, 0, medio, -Math.PI / 2),
    en(ventana(), VENTANA_FONDO, ALTO_VENTANA, Z0 + 0.1),
    ...VENTANAS_LADO.map((z) => en(ventana(), -X + 0.1, ALTO_VENTANA, z, Math.PI / 2)),
    en(fuego.grupo, 3, 0, Z0 + 0.28),
    en(estanteria(), X - 0.55, 0, 2.2, -Math.PI / 2),
    en(sofa("#285a43", "#1d4231", ["#c6a15b", "#8a171d"]), -5.55, 0, 3.9, Math.PI / 2),
    en(mesita(), -5.4, 0, 0.3, 0.5),
    en(alfombra(4.6, 3.2), -4.1, 0.01, 4.2),
  );
  const frente = new Group().add(
    en(pared(2 * X), 0, 0, Z1, Math.PI),
    en(puerta(), 3.2, 0, Z1 - 0.22, Math.PI),
    en(tecla.grupo, 1.55, 1.95, Z1 - 0.2, Math.PI),
    en(sofa("#2d4658", "#22384a", ["#e4d5b8", "#c6a15b"]), -2.8, 0, 9.6, Math.PI),
    en(mesita(), 0, 0, 9.9, 2.8),
    bloque([2 * X, 0.2, largo], [0, ALTO_SALA + 0.1, medio], liso("#3a241c")),
    bloques([Z0 + 2, medio, Z1 - 2].map((z): [Medida, Medida] => [[2 * X, 0.3, 0.42], [0, ALTO_SALA - 0.15, z]]), liso("#643c2d")),
  );
  return {
    grupo,
    frente,
    zona: {
      x0: -X + 0.2, x1: X - 0.2, z0: Z0 + 0.2, z1: Z1 - 0.2,
      solidos: [
        { x0: 1.6, x1: 4.4, z0: Z0, z1: -1.55 }, // chimenea
        { x0: 6, x1: 7, z0: 0.5, z1: 3.9 }, // estantería
        { x0: -6.35, x1: -4.75, z0: 1.7, z1: 6.1 }, // sofá izquierdo
        { x0: -5, x1: -0.6, z0: 8.8, z1: 10.4 }, // sofá frontal
        { x0: -6, x1: -4.8, z0: -0.3, z1: 0.9 }, // mesita
        { x0: -0.6, x1: 0.6, z0: 9.4, z1: 10.4 }, // mesita frontal
      ],
    },
    animar: (t) => {
      fuego.animar(t);
      fuera.animar(t);
    },
    pulsar: tecla.pulsar,
  };
}

function nevada(): Escenario3D {
  const lugares = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2;
    const r = 11 + ruido(i, 2, 3) * 5;
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, e: 0.8 + ruido(i, 4, 5) * 0.7, claro: Math.cos(a) > 0.75 };
  }).filter((l) => !l.claro);

  const copos = nube(600, (i) => [(ruido(i, 1, 2) - 0.5) * 26, ruido(i, 3, 4) * 8, ruido(i, 5, 6) * 18 - 8], 0.05);
  const copias = [copos, copos.clone()];
  const nieve = liso("#8d9fbd", { roughness: 0.75 });
  const grupo = new Group().add(
    bloque([50, 0.3, 50], [0, -0.15, 0], nieve),
    bloques(Array.from({ length: 70 }, (_, i): [Medida, Medida] => {
      const a = i * 2.4, r = 3.2 + ruido(i, 8, 8) * 9;
      return [[0.5 + ruido(i, 1, 9), 0.1, 0.5 + ruido(i, 2, 9)], [Math.sin(a) * r, 0.03, Math.cos(a) * r]];
    }), nieve),
    bosque(lugares),
    nube(220, (i) => [(ruido(i, 1, 2) - 0.5) * 26, ruido(i, 3, 4) * 14, -15], 0.06),
    ...copias,
    bloques([[[0.8, 0.5, 0.1], [2.6, 5.6, -10]], [[0.5, 0.8, 0.1], [2.6, 5.6, -10]], [[0.68, 0.68, 0.09], [2.6, 5.6, -10]]], plano("#f4ecc8", 1.2)),
  );
  return {
    grupo,
    frente: new Group(),
    zona: { x0: -9, x1: 9, z0: -8, z1: 10, solidos: [] },
    // Dos copias de la nieve, una sobre otra, para que caiga sin cortes.
    animar: (t) => copias.forEach((c, i) => (c.position.y = i * 8 - ((t * 0.45) % 8))),
  };
}

export const escenario = (escena: Config["escena"]): Escenario3D => (escena === "sala" ? sala() : nevada());
