// Las dos escenas. `frente` es lo que queda detrás de la cámara del editor y
// solo se ve al recorrer el lugar en primera persona.
import { BufferGeometry, Float32BufferAttribute, Group, PointLight, Points, PointsMaterial } from "three";
import type { Config } from "@/lib/arbol/estado";
import { caja, ruido, type Voxel } from "@/lib/arbol/voxel/voxel";
import { geometria, malla } from "./malla";
import { bloque, liso, plano } from "./piezas3d";

export type Escenario3D = {
  grupo: Group;
  frente: Group;
  /** Zona por la que se puede caminar. */
  limites: { x: number; zMin: number; zMax: number };
  animar: (t: number) => void;
};

const MADERA = liso("#8a5a35");
const MADERA_OSCURA = liso("#3d2417");
const PARED = liso("#4a1c2a");
const RAYA = liso("#54212f");

/** Pared con zócalo y rayas; se construye mirando a +z y luego se gira. */
function pared(ancho: number): Group {
  const grupo = new Group().add(
    bloque([ancho, 9, 0.2], [0, 4.4, 0], PARED),
    bloque([ancho, 1.3, 0.16], [0, 0.65, 0.18], MADERA_OSCURA),
    bloque([ancho, 0.14, 0.26], [0, 1.36, 0.22], MADERA),
  );
  for (let x = -ancho / 2 + 0.5; x < ancho / 2; x += 0.95) grupo.add(bloque([0.18, 7, 0.05], [x, 4.9, 0.13], RAYA));
  return grupo;
}

function ventana(): Group {
  const marco = liso("#d9c4a0");
  const grupo = new Group().add(bloque([1.7, 2.2, 0.1], [0, 0, 0], liso("#102446", { emissive: "#0b1a36" })));
  for (const [ancho, alto, x, y] of [[1.9, 0.14, 0, 1.15], [1.9, 0.2, 0, -1.15], [0.14, 2.3, -0.9, 0],
    [0.14, 2.3, 0.9, 0], [1.7, 0.08, 0, 0], [0.08, 2.2, 0, 0]])
    grupo.add(bloque([ancho, alto, 0.22], [x, y, 0.1], marco));
  grupo.add(bloque([0.32, 0.32, 0.05], [0.4, 0.65, 0.08], plano("#f4eccc")));
  for (const x of [-1.2, 1.2]) grupo.add(bloque([0.42, 2.9, 0.25], [x, -0.1, 0.2], liso("#8f1f33")));
  return grupo;
}

function chimenea() {
  const ladrillos: Voxel[] = [];
  for (let x = 0; x < 24; x++)
    for (let y = 0; y < 28; y++) {
      if (x >= 6 && x <= 17 && y < 16) continue;
      const fila = Math.floor(y / 3);
      const junta = y % 3 === 0 || (x + (fila % 2) * 3) % 6 === 0;
      const tono = ruido(Math.floor((x + (fila % 2) * 3) / 6), fila, 3) > 0.5 ? "#8e4a36" : "#a25c44";
      ladrillos.push(...caja(x, y, 0, 1, 1, junta ? 1 : 2, junta ? "#5e3428" : tono));
    }
  const muro = malla(geometria(ladrillos, 0.09));
  muro.position.set(1.75, 0.05, -2.45);

  const grupo = new Group().add(
    muro,
    bloque([2.4, 0.18, 0.62], [2.8, 2.65, -2.25], liso("#c9b08a")),
    bloque([1.15, 1.45, 0.05], [2.79, 0.72, -2.47], liso("#140a07")),
    bloque([0.95, 0.12, 0.22], [2.79, 0.12, -2.25], MADERA_OSCURA),
  );
  for (const [x, color] of [[2.1, "#a81c32"], [3.5, "#1f6b45"]] as const)
    grupo.add(bloque([0.22, 0.45, 0.1], [x, 2.28, -1.95], liso(color)), bloque([0.26, 0.1, 0.12], [x, 2.52, -1.95], liso("#f6f3ee")));

  const colores = [plano("#ffd166"), plano("#ff8a2a"), plano("#f4521e")];
  const llamas = Array.from({ length: 16 }, (_, i) =>
    bloque([0.07, 0.24, 0.07], [2.4 + (i % 8) * 0.11, 0.3, -2.3 + Math.floor(i / 8) * 0.12], colores[i % 3]),
  );
  const lumbre = new PointLight("#ff8a3c", 8, 8, 1.6);
  lumbre.position.set(2.8, 0.8, -1.6);
  grupo.add(...llamas, lumbre);

  const animar = (t: number) => {
    llamas.forEach((llama, i) => {
      const centro = 1 - Math.abs((i % 8) - 3.5) / 5;
      llama.scale.y = centro * (0.7 + 0.8 * Math.abs(Math.sin(t * 6 + i * 2.3)));
    });
    lumbre.intensity = 8 + Math.sin(t * 11) * 1.1 + Math.sin(t * 23) * 0.6;
  };
  return { grupo, animar };
}

function sofa(): Group {
  const tela = liso("#2f5d4a");
  const cojin = liso("#c99b4d");
  return new Group().add(
    bloque([3.6, 0.7, 1.4], [0, 0.55, 0], tela),
    bloque([3.6, 1.4, 0.4], [0, 1.2, -0.6], tela),
    bloque([0.4, 1.1, 1.4], [-1.9, 0.75, 0], tela),
    bloque([0.4, 1.1, 1.4], [1.9, 0.75, 0], tela),
    bloque([0.8, 0.7, 0.25], [-1, 1.25, -0.3], cojin),
    bloque([0.8, 0.7, 0.25], [1, 1.25, -0.3], liso("#a81c32")),
  );
}

function estanteria(): Group {
  const grupo = new Group().add(bloque([3, 4.2, 0.15], [0, 2.1, -0.35], MADERA_OSCURA));
  const lomos = ["#a81c32", "#1f6b45", "#c99b4d", "#2f5a8f", "#7d47c2", "#d9c4a0"].map((c) => liso(c));
  for (let balda = 0; balda < 4; balda++) {
    grupo.add(bloque([3, 0.1, 0.7], [0, 0.35 + balda * 1.05, 0], MADERA));
    for (let i = 0; i < 12; i++) {
      const alto = 0.55 + ruido(balda, i, 1) * 0.35;
      grupo.add(bloque([0.18, alto, 0.45], [-1.3 + i * 0.23, 0.4 + balda * 1.05 + alto / 2, 0], lomos[(i + balda * 2) % 6]));
    }
  }
  return grupo;
}

function puerta(): Group {
  const corona = malla(geometria(
    Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return caja(Math.round(Math.cos(a) * 5), Math.round(Math.sin(a) * 5), 0, 2, 2, 2, i % 6 === 0 ? "#c8243c" : "#2f8f5b");
    }).flat(),
    0.07,
  ));
  corona.position.set(0, 3.1, 0.3);
  return new Group().add(
    bloque([2.2, 4.4, 0.2], [0, 2.2, 0.15], liso("#6a432a")),
    bloque([0.16, 0.16, 0.16], [0.8, 2, 0.33], liso("#eab04a", { roughness: 0.3 })),
    corona,
  );
}

const en = (objeto: Group, x: number, y: number, z: number, giro = 0) => {
  objeto.position.set(x, y, z);
  objeto.rotation.y = giro;
  return objeto;
};

function sala(): Escenario3D {
  const grupo = new Group();
  const frente = new Group();
  const tablas = ["#6a432a", "#74492e", "#5e3b25"].map((c) => liso(c, { roughness: 0.6 }));
  for (let i = -12; i <= 12; i++) grupo.add(bloque([0.56, 0.2, 14], [i * 0.58, -0.1, 4], tablas[Math.abs(i * 7) % 3]));

  const fuego = chimenea();
  grupo.add(
    en(pared(14), 0, 0, -2.7),
    en(pared(14), -7, 0, 4.2, Math.PI / 2),
    en(pared(14), 7, 0, 4.2, -Math.PI / 2),
    en(ventana(), -2.55, 3.7, -2.52),
    en(ventana(), -6.85, 3.7, 1.5, Math.PI / 2),
    en(ventana(), -6.85, 3.7, 6.5, Math.PI / 2),
    en(estanteria(), 6.45, 0, 1.6, -Math.PI / 2),
    en(sofa(), -5.6, 0, 4.2, Math.PI / 2),
    fuego.grupo,
  );
  frente.add(
    en(pared(14), 0, 0, 11, Math.PI),
    en(puerta(), 3, 0, 10.75, Math.PI),
    en(sofa(), -2.6, 0, 9.8, Math.PI),
    bloque([14, 0.2, 14], [0, 8.9, 4.2], liso("#2a1810")),
    ...[0, 3.5, 7].map((z) => bloque([14, 0.35, 0.4], [0, 8.6, z], MADERA_OSCURA)),
  );
  return { grupo, frente, limites: { x: 6, zMin: -1.5, zMax: 9 }, animar: fuego.animar };
}

function pinoLejano(semilla: number) {
  const voxeles: Voxel[] = caja(-1, 0, -1, 2, 3, 2, "#4f3420");
  for (let y = 0; y < 16; y++) {
    const radio = Math.max(1, Math.round((16 - y) * 0.42 - (y % 4)));
    for (let x = -radio; x <= radio; x++)
      for (let z = -radio; z <= radio; z++)
        if (x * x + z * z <= radio * radio)
          voxeles.push({ x, y: y + 3, z, c: ruido(x + semilla, y, z) > 0.82 ? "#e9f1fb" : "#1c4a3a" });
  }
  return geometria(voxeles, 0.28);
}

function nevada(): Escenario3D {
  const grupo = new Group();
  grupo.add(bloque([50, 0.3, 50], [0, -0.15, 0], liso("#dfe8f6")));
  const pinos = [1, 2].map(pinoLejano);
  for (let i = 0; i < 26; i++) {
    const angulo = (i / 26) * Math.PI * 2;
    const radio = 11 + ruido(i, 2, 3) * 5;
    // El claro frente a la cámara del editor se deja libre.
    if (Math.cos(angulo) > 0.7) continue;
    const pino = malla(pinos[i % 2]);
    pino.position.set(Math.sin(angulo) * radio, 0, Math.cos(angulo) * radio);
    pino.scale.setScalar(0.8 + ruido(i, 4, 5) * 0.7);
    grupo.add(pino);
  }

  const puntos = (cuantos: number, alto: number, hondo: (i: number) => number, tam: number) => {
    const posiciones = Array.from({ length: cuantos }, (_, i) => [
      (ruido(i, 1, 2) - 0.5) * 26, ruido(i, 3, 4) * alto, hondo(i),
    ]).flat();
    const geo = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(posiciones, 3));
    return new Points(geo, new PointsMaterial({ color: "#ffffff", size: tam }));
  };
  const estrellas = puntos(220, 14, () => -14, 0.06);
  const copos = puntos(600, 8, (i) => ruido(i, 5, 6) * 18 - 8, 0.06);
  const copias = [copos, copos.clone()];
  grupo.add(estrellas, ...copias, bloque([0.7, 0.7, 0.1], [2.4, 5.6, -9], plano("#f4eccc")));

  return {
    grupo,
    frente: new Group(),
    limites: { x: 9, zMin: -8, zMax: 10 },
    // Dos copias de la nieve, una sobre otra, para que caiga sin cortes.
    animar: (t) => copias.forEach((c, i) => (c.position.y = i * 8 - ((t * 0.45) % 8))),
  };
}

export const escenario = (escena: Config["escena"]): Escenario3D => (escena === "sala" ? sala() : nevada());
