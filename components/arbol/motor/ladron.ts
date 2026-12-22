// El bribón de los regalos: un bicho verde, peludo y enfurruñado, pero tierno.
// En versión chiquita es el muñeco del sofá; en grande, el que se asoma tras el
// árbol. Mira a +Z y se apoya en y = 0.
import { Group } from "three";
import { caja, capsula, elipsoide, esfera, toro, unir } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const VERDES = ["#8f9f46", "#a3b356", "#7d8d3c"];
const CREMA = "#f1dfb6", OLIVA = "#4f5f2c", BUFANDA = "#34492f", SHORT = "#7a4a2b", ORO = "#d8ae4f";
const pelaje = (x: number, y: number, z: number) => VERDES[Math.floor(ruido(Math.round(x * 12), Math.round(y * 12), Math.round(z * 12)) * 2.99)];
const punto = (x: number, y: number, z: number) => (ruido(Math.round(x * 22), Math.round(y * 22), Math.round(z * 22)) > 0.55 ? "#41593a" : BUFANDA);

/** Mechones que caen sobre un elipsoide, dejando libre lo que `salvo` diga. */
function mechones(c: Vec3, r: Vec3, n: number, grueso: number, salvo: (x: number, y: number, z: number) => boolean = () => false): Parte[] {
  return Array.from({ length: n }, (_, i): Parte[] => {
    // Reparto en espiral: sin claros ni grumos.
    const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, s = Math.sqrt(1 - h * h);
    const [x, y, z] = [Math.cos(a) * s, h, Math.sin(a) * s];
    if (salvo(x, y, z)) return [];
    const desde: Vec3 = [c[0] + x * r[0] * 0.92, c[1] + y * r[1] * 0.92, c[2] + z * r[2] * 0.92];
    const punta: Vec3 = [desde[0] + x * grueso * 1.4, desde[1] + y * grueso - grueso * 1.5, desde[2] + z * grueso * 1.4];
    return [{ f: capsula(desde, punta, grueso, grueso * 0.45), c: VERDES[i % 3], m: "tela" }];
  }).flat();
}

/** Ritmo de la zancada (radianes por segundo): una pisada cada π / PASOS_LADRON s. */
export const PASOS_LADRON = 4.6;

/** `alto`: el de verdad, de piernas largas; si no, el muñeco cabezón. */
export function ladron(alto = true) {
  const pierna = alto ? 1.5 : 0.42, torso = alto ? 0.95 : 0.52, cabeza = alto ? 0.5 : 0.56;
  const brazo = alto ? 1.15 : 0.42, ancho = alto ? 0.34 : 0.36;
  const hombro = pierna + torso * 0.82, centro = pierna + torso * 0.5;
  const cy = pierna + torso + cabeza * 0.78;
  const lado = alto ? 0.042 : 0.032;
  const voxel = (partes: Parte[]) => malla(geometria(voxelizar(lado, partes)), false);
  const miembro = (x: number, y: number, partes: Parte[]) => {
    const g = new Group().add(voxel(partes));
    g.position.set(x, y, 0);
    return g;
  };
  const grueso = alto ? 0.07 : 0.055;

  const piernas = [-1, 1].map((s) => miembro(s * 0.19, pierna, [
    { f: capsula([0, 0, 0], [0, -pierna + 0.14, 0], 0.13, alto ? 0.15 : 0.13), c: pelaje, m: "tela" },
    ...mechones([0, -pierna * 0.62, 0], [0.14, pierna * 0.36, 0.14], alto ? 46 : 14, grueso * 0.8),
    { f: elipsoide([0, -pierna + 0.08, 0.07], [0.17, 0.09, 0.2]), c: pelaje, m: "tela" },
    ...[-0.085, 0, 0.085].map((d): Parte => ({ f: caja([d, -pierna + 0.055, 0.26], [0.036, 0.055, 0.05], 0.015), c: CREMA })),
  ]));
  const brazos = [-1, 1].map((s) => miembro(s * (ancho + 0.04), hombro, [
    { f: capsula([0, 0, 0], [s * 0.14, -brazo, 0.02], 0.12, 0.13), c: pelaje, m: "tela" },
    ...mechones([s * 0.07, -brazo * 0.5, 0], [0.14, brazo * 0.55, 0.14], alto ? 40 : 16, grueso * 0.8),
    { f: esfera([s * 0.15, -brazo - 0.11, 0.03], 0.1), c: CREMA },
  ]));

  const cuerpo = voxel([
    { f: elipsoide([0, centro, 0], [ancho, torso * 0.58, ancho * 0.75]), c: pelaje, m: "tela" },
    ...mechones([0, centro, 0], [ancho, torso * 0.55, ancho * 0.75], alto ? 70 : 50, grueso, (x, _y, z) => z > 0.55 && Math.abs(x) < 0.55),
    { f: elipsoide([0, centro + torso * 0.1, ancho * 0.6], [ancho * 0.45, torso * 0.36, ancho * 0.28]), c: CREMA },
    // Shorts con su cinturón.
    { f: caja([0, pierna + 0.06, 0], [ancho * 0.92, alto ? 0.22 : 0.13, ancho * 0.78], 0.08), c: SHORT, m: "tela" },
    { f: caja([0, pierna + (alto ? 0.27 : 0.18), 0], [ancho * 0.94, 0.035, ancho * 0.8], 0.02), c: "#4f2f1b" },
    { f: caja([0, pierna + (alto ? 0.27 : 0.18), ancho * 0.8], [0.055, 0.045, 0.03]), c: ORO, m: "metal" },
    ...[-1, 1].map((s): Parte => ({ f: caja([s * ancho * 0.86, pierna + 0.04, ancho * 0.45], [0.08, alto ? 0.1 : 0.06, 0.08], 0.02), c: "#8b5833", m: "tela" })),
    // Bufanda tejida, con su caída.
    { f: unir(toro([0, pierna + torso * 0.98, 0.02], ancho * 0.78, 0.11, "y"), toro([0, pierna + torso * 0.86, 0.04], ancho * 0.74, 0.09, "y")), c: punto, m: "tela" },
    { f: caja([ancho * 0.45, pierna + torso * 0.55, ancho * 0.86], [0.11, torso * 0.32, 0.055], 0.03), c: punto, m: "tela" },
    ...[-0.07, 0, 0.07].map((d): Parte => ({ f: caja([ancho * 0.45 + d, pierna + torso * 0.18, ancho * 0.86], [0.02, 0.06, 0.035]), c: BUFANDA, m: "tela" })),
  ]);

  const r = cabeza;
  const rostro = voxel([
    { f: elipsoide([0, cy, 0], [r, r * 0.86, r * 0.82]), c: pelaje, m: "tela" },
    // La melena deja la cara despejada.
    ...mechones([0, cy + r * 0.05, 0], [r, r * 0.86, r * 0.82], alto ? 130 : 150, grueso, (x, y, z) => z > 0.45 && y < 0.42 && Math.abs(x) < 0.78),
    // Flequillo alborotado.
    ...[-0.55, -0.2, 0.15, 0.5].map((x, i): Parte => ({
      f: capsula([x * r, cy + r * 0.72, r * 0.5], [(x + 0.22) * r, cy + r * (0.4 - (i % 2) * 0.08), r * 0.86], grueso * 1.2, grueso * 0.4),
      c: VERDES[(i + 1) % 3], m: "tela",
    })),
    { f: capsula([0, cy + r * 0.8, 0], [r * 0.25, cy + r * 1.22, r * 0.12], grueso * 1.3, grueso * 0.3), c: VERDES[1], m: "tela" },
    // Carita.
    { f: elipsoide([0, cy - r * 0.2, r * 0.6], [r * 0.64, r * 0.48, r * 0.27]), c: CREMA },
    ...[-1, 1].flatMap((s): Parte[] => [
      // Orejitas.
      { f: capsula([s * r * 0.82, cy + r * 0.38, 0], [s * r * 1.16, cy + r * 0.74, -0.02], r * 0.19, r * 0.05), c: pelaje, m: "tela" },
      { f: capsula([s * r * 0.86, cy + r * 0.4, r * 0.12], [s * r * 1.08, cy + r * 0.66, r * 0.1], r * 0.1, r * 0.03), c: CREMA },
      // Ojos grandes color ámbar, con su brillito.
      { f: elipsoide([s * r * 0.3, cy - r * 0.08, r * 0.85], [r * 0.15, r * 0.17, r * 0.06]), c: "#5a3410" },
      { f: elipsoide([s * r * 0.3, cy - r * 0.11, r * 0.89], [r * 0.11, r * 0.12, r * 0.05]), c: "#e2a21f", m: "satinado" },
      { f: esfera([s * r * 0.3 + r * 0.05, cy - r * 0.04, r * 0.93], r * 0.045), c: "#fff8e8", m: "luz" },
      // Cejas apenas fruncidas y coloretes.
      { f: capsula([s * r * 0.14, cy + r * 0.11, r * 0.89], [s * r * 0.48, cy + r * 0.17, r * 0.83], r * 0.05), c: OLIVA },
      { f: elipsoide([s * r * 0.52, cy - r * 0.32, r * 0.79], [r * 0.11, r * 0.07, r * 0.05]), c: "#e8a08a" },
    ]),
    { f: caja([0, cy - r * 0.24, r * 0.89], [r * 0.06, r * 0.045, r * 0.04]), c: "#7a4a35" },
    // Sonrisita.
    { f: unir(capsula([-r * 0.13, cy - r * 0.36, r * 0.86], [0, cy - r * 0.41, r * 0.87], r * 0.03), capsula([0, cy - r * 0.41, r * 0.87], [r * 0.13, cy - r * 0.36, r * 0.86], r * 0.03)), c: "#6b3f2c" },
  ]);

  // El torso se dobla por la cadera: así nunca se separa de las piernas.
  // La cabeza gira por el cuello, para poder dejarla caer.
  const cuello = pierna + torso * 0.95;
  const testa = new Group().add(rostro);
  testa.position.y = cuello;
  rostro.position.y = -cuello;
  const tronco = new Group().add(cuerpo, testa, ...brazos);
  tronco.position.y = -pierna;
  const arriba = new Group().add(tronco);
  arriba.position.y = pierna;
  const grupo = new Group().add(arriba, ...piernas);
  return {
    grupo,
    /** Altura de la cadera: por ahí apoya al sentarse. */
    cadera: pierna,
    /** Recostado donde se le deje, con las patitas por delante. */
    sentar() {
      piernas.forEach((p, i) => p.rotation.set(-1.45, (i ? 1 : -1) * 0.25, 0));
      brazos.forEach((b, i) => b.rotation.set(-0.45, 0, (i ? 1 : -1) * 0.2));
      testa.rotation.z = 0.08;
    },
    /**
     * Andar sin ninguna gana: arrastra los pies, se bambolea y los brazos y la
     * cabeza van con retraso. `anda` y `agacha` 0..1; `suspiro` lo desinfla;
     * `carga`: lleva algo en brazos.
     */
    animar(paso: number, anda: number, agacha: number, carga = false, suspiro = 0) {
      const vaiven = Math.sin(paso) * anda;
      piernas.forEach((p, i) => {
        const lado = i ? -1 : 1;
        p.rotation.set(vaiven * 0.48 * lado, 0, -lado * 0.04 * anda);
        // El pie apenas se despega del suelo.
        p.position.y = pierna + Math.max(0, Math.cos(paso) * lado) * 0.07 * anda;
      });
      // Encorvado siempre; el peso cae de un pie al otro.
      const curva = 0.2 + agacha * 0.45 + suspiro * 0.22;
      arriba.rotation.set(curva, -vaiven * 0.12, vaiven * 0.1);
      arriba.position.y = pierna + (Math.abs(Math.cos(paso)) - 0.5) * 0.06 * anda - agacha * 0.14 - suspiro * 0.05;
      const tarde = Math.sin(paso - 0.9) * anda;
      brazos.forEach((b, i) => {
        const lado = i ? 1 : -1;
        // Cuelgan a plomo, pese a la joroba, y se mecen con pereza.
        b.rotation.set(carga ? -1.4 - curva * 0.3 : -curva + tarde * 0.4 * lado - agacha * 1.1, 0, lado * (0.06 + suspiro * 0.08));
      });
      testa.rotation.set(0.04 + suspiro * 0.4 + Math.abs(tarde) * 0.07, tarde * 0.12, -tarde * 0.11);
    },
  };
}
