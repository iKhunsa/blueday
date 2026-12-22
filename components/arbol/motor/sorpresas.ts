// Las sorpresas de la sala: Papá Noel, el personaje (para la tercera persona), el
// gorro, el leño, el confeti y la nuez. Mismo voxel y misma escala (1 u ≈ 55 cm).
// Todos miran a +Z y se apoyan en y = 0.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { caja, capsula, elipsoide, esfera, restar, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

// Se mueven, y el mapa de sombras solo se rehace al cambiar la escena: sin sombra propia.
const voxel = (lado: number, partes: Parte[]) => malla(geometria(voxelizar(lado, partes)), false);
const bloque = (c: Vec3, s: Vec3, color: Parte["c"], m: Parte["m"] = "mate"): Parte => ({ f: caja(c, s), c: color, m });
const bola = (c: Vec3, r: number, color: Parte["c"], m: Parte["m"] = "tela"): Parte => ({ f: esfera(c, r), c: color, m });
const grano = (base: string, otro: string, escala = 24, umbral = 0.65) => (x: number, y: number, z: number) =>
  ruido(Math.round(x * escala), Math.round(y * escala), Math.round(z * escala)) > umbral ? otro : base;

const PIEL = "#f0c3a0";

/** Gorro navideño; el origen está en el borde de piel. */
export function gorro(): Group {
  // Un cono de tela: hueco y con la boca plana, para que quepa una cabeza.
  const tela = tubo([[0, 0.02, 0], [0.02, 0.23, 0], [0.13, 0.33, 0], [0.25, 0.26, 0]], (t) => 0.175 * (1 - t) ** 1.15 + 0.03);
  const interior = tubo([[0, -0.05, 0], [0.015, 0.2, 0]], (t) => 0.152 * (1 - t) + 0.035);
  const debajo = caja([0, -0.3, 0], [0.5, 0.31, 0.5]);
  return new Group().add(voxel(0.012, [
    { f: toro([0, 0.035, 0], 0.172, 0.036, "y"), c: grano("#f7f3ea", "#dfd8ca"), m: "tela" },
    { f: restar(restar(tela, interior), debajo), c: (x, y, z) => (Math.hypot(x, z) < 0.158 && y < 0.2 ? "#6d141a" : "#b3232b"), m: "tela" },
    bola([0.28, 0.22, 0], 0.062, grano("#f7f3ea", "#dfd8ca")),
  ]));
}

/** Lo único que se ve del gorro puesto: el ribete de piel asomando arriba. */
export function ribete(): Group {
  return new Group().add(voxel(0.012, [
    { f: tubo([[-0.34, -0.035, 0], [-0.17, -0.006, 0], [0, 0, 0], [0.17, -0.006, 0], [0.34, -0.035, 0]], 0.028), c: grano("#f7f3ea", "#dfd8ca", 60, 0.6), m: "tela" },
  ]));
}

/** Papá Noel de 1,75 m con su saco al hombro. */
export function santa(): Group {
  const rojo = grano("#a9161f", "#bb1e27", 18, 0.6), piel = grano("#f7f3ea", "#e3ddd0", 20, 0.6);
  const cuero = "#2b1d18";
  return new Group().add(voxel(0.028, [
    // Botas y piernas.
    ...[-0.2, 0.2].flatMap((x): Parte[] => [
      { f: capsula([x, 0.14, 0], [x, 0.14, 0.17], 0.14), c: cuero, m: "satinado" },
      { f: tubo([[x, 0.2, 0], [x, 0.5, 0]], 0.14), c: cuero, m: "satinado" },
      { f: toro([x, 0.52, 0], 0.13, 0.05, "y"), c: piel, m: "tela" },
      { f: capsula([x, 0.55, 0], [x * 0.8, 1.0, 0], 0.16), c: rojo, m: "tela" },
    ]),
    // Barriga, pecho y ribetes.
    { f: elipsoide([0, 1.42, 0.02], [0.55, 0.52, 0.46]), c: rojo, m: "tela" },
    { f: elipsoide([0, 1.85, -0.02], [0.45, 0.36, 0.34]), c: rojo, m: "tela" },
    { f: toro([0, 1.02, 0.02], 0.43, 0.075, "y"), c: piel, m: "tela" },
    { f: toro([0, 1.3, 0.02], 0.51, 0.055, "y"), c: cuero, m: "satinado" },
    bloque([0, 1.3, 0.53], [0.13, 0.1, 0.035], "#d9b152", "metal"),
    bloque([0, 1.3, 0.56], [0.065, 0.045, 0.02], cuero),
    { f: capsula([0, 1.42, 0.47], [0, 2.0, 0.3], 0.05), c: piel, m: "tela" },
    // Brazos: uno saluda, el otro sujeta el saco.
    { f: capsula([-0.42, 1.95, 0], [-0.7, 1.75, 0.12], 0.15, 0.12), c: rojo, m: "tela" },
    { f: capsula([-0.7, 1.75, 0.12], [-0.82, 2.2, 0.2], 0.12, 0.11), c: rojo, m: "tela" },
    { f: toro([-0.82, 2.2, 0.2], 0.095, 0.045, "y"), c: piel, m: "tela" },
    bola([-0.84, 2.34, 0.21], 0.115, "#285a43"),
    { f: capsula([-0.79, 2.31, 0.24], [-0.7, 2.4, 0.27], 0.04), c: "#285a43", m: "tela" },
    { f: capsula([0.42, 1.95, 0], [0.66, 1.55, 0.12], 0.15, 0.12), c: rojo, m: "tela" },
    { f: capsula([0.66, 1.55, 0.12], [0.5, 1.85, 0.3], 0.12, 0.1), c: rojo, m: "tela" },
    bola([0.48, 1.92, 0.32], 0.11, "#285a43"),
    // Cabeza, barba y bigote.
    bola([0, 2.35, 0.02], 0.27, PIEL, "mate"),
    ...[-1, 1].flatMap((s): Parte[] => [
      bola([s * 0.095, 2.42, 0.27], 0.035, "#1b2430", "satinado"),
      { f: capsula([s * 0.05, 2.49, 0.27], [s * 0.17, 2.48, 0.22], 0.03), c: piel, m: "tela" },
      bola([s * 0.16, 2.31, 0.22], 0.062, "#eb9a8b", "mate"),
      { f: capsula([s * 0.03, 2.22, 0.29], [s * 0.2, 2.24, 0.2], 0.055, 0.03), c: piel, m: "tela" },
      bola([s * 0.24, 2.3, 0], 0.12, piel),
    ]),
    bola([0, 2.33, 0.31], 0.062, "#e08d7a", "mate"),
    bola([0, 2.14, 0.27], 0.035, "#8a3a3a", "mate"),
    { f: elipsoide([0, 1.98, 0.22], [0.27, 0.24, 0.13]), c: piel, m: "tela" },
    { f: elipsoide([0, 1.8, 0.29], [0.16, 0.18, 0.08]), c: piel, m: "tela" },
    // Gorro.
    { f: toro([0, 2.56, 0], 0.23, 0.07, "y"), c: piel, m: "tela" },
    { f: tubo([[0, 2.6, 0], [0.03, 2.9, -0.02], [0.2, 3.02, -0.04], [0.38, 2.9, -0.04]], (t) => 0.23 * (1 - t) + 0.04), c: rojo, m: "tela" },
    bola([0.42, 2.85, -0.04], 0.09, piel),
    // Saco a la espalda, atado y con regalos asomando.
    { f: elipsoide([0.55, 1.3, -0.45], [0.45, 0.55, 0.42]), c: grano("#8a6a42", "#7a5b36", 14, 0.5), m: "tela" },
    { f: capsula([0.55, 1.8, -0.4], [0.5, 2.02, -0.22], 0.16, 0.09), c: "#7a5b36", m: "tela" },
    { f: toro([0.53, 1.82, -0.38], 0.15, 0.035, "y"), c: "#c6a15b", m: "metal" },
    bloque([0.78, 1.93, -0.55], [0.14, 0.14, 0.14], "#285a43"),
    bloque([0.78, 1.93, -0.55], [0.035, 0.148, 0.148], "#e4d5b8"),
    bloque([0.36, 1.98, -0.56], [0.1, 0.13, 0.1], "#b11112"),
    bloque([0.36, 1.98, -0.56], [0.106, 0.028, 0.106], "#c6a15b"),
  ]));
}

export type Personaje = {
  grupo: Group;
  brazos: Group[];
  gorro: Group;
  /** `paso` es la fase de la zancada; `sentado` (0..1) dobla las piernas. */
  animar: (paso: number, andando: boolean, sentado: number) => void;
};

/** Quien juega, de 1,70 m, para verse en tercera persona. */
export function personaje(ropa: [string, string] = ["#46728f", "#3c6682"], cabello: [string, string] = ["#4a2a1c", "#5b3524"]): Personaje {
  const jersey = grano(ropa[0], ropa[1], 22, 0.55), vaquero = grano("#35476a", "#3d5178", 26, 0.6);
  const pelo = grano(cabello[0], cabello[1], 20, 0.55);
  /** Un miembro que gira desde su articulación (arriba). */
  const miembro = (x: number, y: number, partes: Parte[]) => {
    const g = new Group().add(voxel(0.028, partes));
    g.position.set(x, y, 0);
    return g;
  };
  const piernas = [-0.15, 0.15].map((x) => miembro(x, 1.42, [
    { f: capsula([0, 0, 0], [0, -1.22, 0], 0.13, 0.1), c: vaquero, m: "tela" },
    { f: capsula([0, -1.32, -0.02], [0, -1.32, 0.15], 0.11), c: "#6b3a2a", m: "satinado" },
  ]));
  const brazos = [-0.38, 0.38].map((x) => miembro(x, 2.38, [
    { f: capsula([0, 0, 0], [x * 0.2, -0.82, 0], 0.11, 0.085), c: jersey, m: "tela" },
    { f: toro([x * 0.2, -0.84, 0], 0.07, 0.035, "y"), c: "#e4d5b8", m: "tela" },
    bola([x * 0.21, -0.96, 0.01], 0.085, PIEL, "mate"),
  ]));
  const cuerpo = voxel(0.028, [
    { f: elipsoide([0, 1.95, 0], [0.33, 0.55, 0.23]), c: jersey, m: "tela" },
    { f: toro([0, 1.46, 0], 0.22, 0.06, "y"), c: "#35476a", m: "tela" },
    { f: toro([0, 2.44, 0], 0.11, 0.045, "y"), c: "#e4d5b8", m: "tela" },
    // Cabeza, cara y melena.
    bola([0, 2.79, 0], 0.29, PIEL, "mate"),
    ...[-1, 1].flatMap((s): Parte[] => [
      bola([s * 0.1, 2.8, 0.27], 0.035, "#2a1b14", "satinado"),
      bola([s * 0.17, 2.7, 0.23], 0.045, "#eb9a8b", "mate"),
    ]),
    { f: capsula([-0.045, 2.66, 0.28], [0.045, 2.66, 0.28], 0.016), c: "#b0524c" },
    { f: restar(elipsoide([0, 2.85, -0.04], [0.35, 0.34, 0.35]), caja([0, 2.7, 0.33], [0.27, 0.25, 0.2], 0.08)), c: pelo, m: "tela" },
    { f: elipsoide([0, 2.45, -0.2], [0.3, 0.42, 0.14]), c: pelo, m: "tela" },
  ]);
  const sombrero = gorro();
  sombrero.position.set(0, 3.02, 0);
  sombrero.scale.setScalar(1.55);
  sombrero.visible = false;
  const alto = new Group().add(cuerpo, sombrero, ...brazos);
  const grupo = new Group().add(alto, ...piernas);
  grupo.traverse((o) => (o.raycast = () => {}));
  return {
    grupo,
    brazos,
    gorro: sombrero,
    animar(paso, andando, sentado) {
      const zancada = andando ? Math.sin(paso) * 0.55 * (1 - sentado) : 0;
      piernas.forEach((p, i) => (p.rotation.x = (-Math.PI / 2) * sentado + zancada * (i ? -1 : 1)));
      brazos.forEach((b, i) => (b.rotation.x = -0.35 * sentado + zancada * (i ? 0.7 : -0.7)));
      // Sentado, la cadera baja hasta el cojín.
      const bajada = -0.4 * sentado + (andando ? Math.abs(Math.cos(paso)) * 0.03 : 0);
      alto.position.y = bajada;
      piernas.forEach((p) => (p.position.y = 1.42 + bajada));
    },
  };
}

/** Un leño de 40 cm, tumbado. El origen está en su centro. */
export function leno(): Group {
  return new Group().add(voxel(0.018, [
    { f: tubo([[-0.33, 0, 0], [0.33, 0, 0]], 0.09), c: grano("#5b3a26", "#3a241a", 30, 0.55) },
    ...[-0.34, 0.34].map((x) => bola([x, 0, 0], 0.08, grano("#b58a5c", "#9c7248", 40, 0.5), "mate")),
  ]));
}

export function nuez(): Group {
  return new Group().add(voxel(0.01, [bola([0, 0, 0], 0.055, grano("#a9794f", "#7d5637", 60, 0.5), "satinado")]));
}

const TROZO = new BoxGeometry(0.035, 0.035, 0.008);
const PAPELES = ["#d9443a", "#e8c15a", "#35a66e", "#4274c9", "#f2ead8"].map((color) => new MeshStandardMaterial({ color, roughness: 0.6 }));

export const VIRUTA = new MeshStandardMaterial({ color: "#d9ad7a", roughness: 0.8 });
export const VIRUTA_HOLLIN = new MeshStandardMaterial({ color: "#2b2420", roughness: 1 });

/** Estallido de confeti. `animar` devuelve false cuando ya ha caído todo. */
export function confeti(origen: Vector3, n = 90, material?: MeshStandardMaterial): { grupo: Group; animar: (t: number) => boolean } {
  const grupo = new Group();
  const vuelos = Array.from({ length: n }, (_, i) => {
    const m = new Mesh(TROZO, material ?? PAPELES[i % PAPELES.length]);
    m.raycast = () => {};
    grupo.add(m);
    const a = ruido(i, 1, 9) * Math.PI * 2, r = 0.3 + ruido(i, 2, 9) * 1.1;
    return { m, v: new Vector3(Math.cos(a) * r, 1.6 + ruido(i, 3, 9) * 2.2, Math.sin(a) * r), giro: 3 + ruido(i, 4, 9) * 9 };
  });
  grupo.position.copy(origen);
  return {
    grupo,
    animar(t) {
      for (const { m, v, giro } of vuelos) {
        // Sube frenado por el aire y cae despacio.
        const freno = (1 - Math.exp(-2.2 * t)) / 2.2;
        m.position.set(v.x * freno, v.y * freno - 0.8 * t * t * 0.45, v.z * freno);
        m.rotation.set(t * giro, t * giro * 0.7, 0);
      }
      return t < 3;
    },
  };
}
