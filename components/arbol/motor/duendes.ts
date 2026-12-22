// Cuatro duendes que entran por la puerta, hacen su baile y se van. Visten
// igual, pero cada uno tiene su estatura, su pelo, su paso y su risa.
import { Group } from "three";
import { caja, capsula, elipsoide, esfera, toro, tubo } from "@/lib/arbol/voxel/formas";
import { voxelizar, type Parte } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

/** La música va a 146 pulsos por minuto: todo cae a su compás. */
export const PULSO = 60 / 146;
/** El segundo en que suena el pulso `n`. */
export const enPulso = (n: number) => 0.04 + n * PULSO;
/** Segundos que dura la visita y cuándo empieza cada número (cada solo, cuatro pulsos). */
export const BAILE = { dura: 23, ola: enPulso(11), ronda: enPulso(16), solo: (i: number) => enPulso(22 + i * 4), final: enPulso(38), salen: enPulso(44) };

const PIEL = "#8fbf6a", ROJO = "#b3232b", VERDE = "#2f7a44", CREMA = "#f2ead8", ORO = "#d8ae4f";
const voxel = (partes: Parte[]) => malla(geometria(voxelizar(0.022, partes)), false);

function duende(pelo: string, talla: number) {
  /** Un miembro que gira desde su articulación. */
  const miembro = (x: number, y: number, partes: Parte[]) => {
    const g = new Group().add(voxel(partes));
    g.position.set(x, y, 0);
    return g;
  };
  const piernas = [-0.11, 0.11].map((x) => miembro(x, 0.56, [
    // Medias a rayas y botines de punta rizada.
    ...[0, 1, 2, 3, 4].map((k): Parte => ({ f: capsula([0, -k * 0.09, 0], [0, -(k + 1) * 0.09, 0], 0.065), c: k % 2 ? CREMA : ROJO, m: "tela" })),
    { f: tubo([[0, -0.5, -0.02], [0, -0.52, 0.14], [0, -0.44, 0.2]], (t) => 0.075 - t * 0.05), c: VERDE, m: "satinado" },
    { f: esfera([0, -0.43, 0.2], 0.03), c: ORO, m: "metal" },
  ]));
  const brazos = [-1, 1].map((s) => miembro(s * 0.24, 1.02, [
    { f: capsula([0, 0, 0], [s * 0.1, -0.34, 0], 0.065, 0.055), c: VERDE, m: "tela" },
    { f: toro([s * 0.1, -0.35, 0], 0.045, 0.024, "y"), c: ROJO, m: "tela" },
    { f: esfera([s * 0.11, -0.43, 0], 0.06), c: PIEL },
  ]));
  const torso = voxel([
    { f: elipsoide([0, 0.8, 0], [0.22, 0.3, 0.17]), c: VERDE, m: "tela" },
    { f: toro([0, 0.62, 0], 0.18, 0.04, "y"), c: "#2a1b14", m: "satinado" },
    { f: caja([0, 0.62, 0.21], [0.05, 0.04, 0.02]), c: ORO, m: "metal" },
    ...Array.from({ length: 10 }, (_, i): Parte => {
      const a = (i / 10) * Math.PI * 2;
      return { f: esfera([Math.cos(a) * 0.17, 1.06 - (i % 2) * 0.04, Math.sin(a) * 0.15], 0.045), c: ROJO, m: "tela" };
    }),
  ]);
  const cabeza = miembro(0, 1.1, [
    { f: esfera([0, 0.2, 0], 0.22), c: PIEL },
    ...[-1, 1].flatMap((s): Parte[] => [
      { f: tubo([[s * 0.19, 0.2, 0], [s * 0.34, 0.3, -0.03]], (t) => 0.055 * (1 - t) + 0.012), c: PIEL },
      { f: esfera([s * 0.08, 0.22, 0.2], 0.035), c: "#24180f", m: "satinado" },
      { f: esfera([s * 0.13, 0.13, 0.17], 0.035), c: "#d98579" },
    ]),
    { f: esfera([0, 0.17, 0.22], 0.035), c: "#7aab57" },
    { f: capsula([-0.05, 0.09, 0.2], [0.05, 0.09, 0.2], 0.018), c: "#7d2b30" },
    { f: elipsoide([0, 0.26, -0.08], [0.23, 0.17, 0.19]), c: pelo, m: "tela" },
    // Gorro puntiagudo con cascabel.
    { f: toro([0, 0.37, 0], 0.17, 0.04, "y"), c: ROJO, m: "tela" },
    { f: tubo([[0, 0.38, 0], [0.02, 0.58, 0], [0.14, 0.68, 0], [0.24, 0.6, 0]], (t) => 0.16 * (1 - t) + 0.02), c: VERDE, m: "tela" },
    { f: esfera([0.26, 0.57, 0], 0.045), c: ORO, m: "metal" },
  ]);
  const cuerpo = new Group().add(torso, cabeza, ...brazos, ...piernas);
  const grupo = new Group().add(cuerpo);
  grupo.scale.setScalar(talla);
  grupo.traverse((o) => (o.raycast = () => {}));
  return { grupo, cuerpo, cabeza, brazos, piernas, talla };
}

const suave = (k: number) => {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
};

export function compania() {
  const tropa = [duende("#8a3d1c", 1.08), duende("#2a1b14", 0.9), duende("#d9a441", 1), duende("#e4ded0", 0.82)];
  const grupo = new Group().add(...tropa.map((d) => d.grupo));
  grupo.visible = false;

  /** Coloca a todos en el segundo `t`; devuelve cuánto está abierta la puerta. */
  function animar(t: number): number {
    grupo.visible = t > 0.6 && t < BAILE.dura - 0.6;
    tropa.forEach(({ grupo: g, cuerpo, cabeza, brazos, piernas }, i) => {
      const llega = suave((t - 0.9 - i * 0.45) / 2), seVa = suave((t - BAILE.salen - (3 - i) * 0.35) / 2.2);
      const andando = (llega > 0 && llega < 1) || (seVa > 0 && seVa < 1);
      const ida = llega * (1 - seVa);
      // Del porche al umbral y del umbral a su sitio en la fila.
      const umbral = Math.min(1, ida * 2), sitio = Math.max(0, ida * 2 - 1);
      g.position.set(3.2 + (1.35 + i * 1.05 - 3.2) * sitio, 0, 13 - 2.4 * umbral - 2.2 * sitio);
      g.visible = t > 0.9 + i * 0.45 && seVa < 1;
      g.rotation.y = seVa > 0 ? 0 : Math.PI;

      // De partida: firmes (y el vaivén al andar).
      // Una pisada por pulso, todos al unísono.
      const paso = ((t - enPulso(0)) / PULSO) * Math.PI;
      const zancada = andando ? Math.sin(paso) * 0.6 : 0;
      cuerpo.position.set(0, andando ? Math.abs(Math.cos(paso)) * 0.06 : 0, 0);
      cuerpo.rotation.set(0, 0, andando ? Math.sin(paso) * 0.07 : 0);
      cabeza.rotation.set(0, 0, 0);
      piernas.forEach((p, k) => p.rotation.set(zancada * (k ? -1 : 1), 0, 0));
      brazos.forEach((b, k) => b.rotation.set(zancada * (k ? 0.8 : -0.8), 0, 0));
      piernas.forEach((p) => (p.rotation.z = 0));
      if (andando || llega < 1 || seVa > 0) return;

      // Un vaivén cada dos pulsos; con `abs` queda un rebote por pulso.
      const compas = ((t - enPulso(0)) / (PULSO * 2)) * Math.PI * 2;
      const signo = i % 2 ? -1 : 1;
      const solo = t >= BAILE.solo(i) && t < BAILE.solo(i) + PULSO * 4;
      /** Cuánto de la ronda: entra y sale suave. */
      const ronda = suave((t - BAILE.ronda) / 0.7) * suave((BAILE.solo(0) - t) / 0.7);
      if (ronda > 0) {
        // La ronda: dan la vuelta saltando, mirando hacia donde van.
        const a = (i / 4) * Math.PI * 2 + (t - BAILE.ronda) * ((Math.PI * 2) / (PULSO * 6));
        g.position.x += (3.1 + Math.cos(a) * 1.25 - g.position.x) * ronda;
        g.position.z += (8 + Math.sin(a) * 1.25 - g.position.z) * ronda;
        g.rotation.y = Math.PI + (-a - Math.PI) * ronda;
        cuerpo.position.y = Math.abs(Math.sin(compas)) * 0.28 * ronda;
        cuerpo.rotation.z = Math.sin(compas) * 0.16 * ronda;
        piernas.forEach((p, k) => (p.rotation.x = Math.sin(compas + k * Math.PI) * 0.9 * ronda));
        brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (1.5 + Math.sin(compas * 2) * 0.35) * ronda));
        cabeza.rotation.z = -Math.sin(compas) * 0.22 * ronda;
      } else if (t >= BAILE.final) {
        // Saltan a la vez, giran en el aire y saludan con una reverencia.
        const s = t - BAILE.final;
        const salto = s < PULSO * 4 ? Math.abs(Math.sin((s / (PULSO * 2)) * Math.PI)) * 0.55 : 0;
        cuerpo.position.y = salto;
        g.rotation.y = Math.PI + suave(s / (PULSO * 4)) * Math.PI * 2;
        cuerpo.rotation.x = suave((s - PULSO * 4) / 0.35) * 0.75;
        brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (salto > 0 ? 2.7 : 0.6)));
        piernas.forEach((p, k) => (p.rotation.z = (k ? 1 : -1) * salto * 0.7));
      } else if (solo) {
        const s = (t - BAILE.solo(i)) / (PULSO * 4);
        // Se adelanta un paso para lucirse.
        g.position.z -= Math.sin(s * Math.PI) * 1;
        if (i === 0) {
          // La peonza.
          g.rotation.y = Math.PI + suave(s) * Math.PI * 6;
          cuerpo.position.y = Math.sin(s * Math.PI) * 0.55;
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * 1.6));
          piernas[0].rotation.z = -Math.sin(s * Math.PI) * 0.8;
        } else if (i === 1) {
          // Patadas de cabaret.
          piernas.forEach((p, k) => (p.rotation.x = -Math.max(0, Math.sin(compas * 2 + k * Math.PI)) * 1.6));
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * 1.1));
          cuerpo.rotation.x = -0.2;
          cuerpo.position.y = Math.abs(Math.sin(compas * 2)) * 0.12;
        } else if (i === 2) {
          // El molino, con la cabeza loca.
          brazos.forEach((b, k) => (b.rotation.x = compas * 1.6 * (k ? 1 : -1)));
          cabeza.rotation.set(0, Math.sin(compas * 2) * 0.7, Math.sin(compas) * 0.5);
          g.position.x += Math.sin(compas * 1.5) * 0.25 * Math.sin(s * Math.PI);
        } else {
          // La voltereta.
          const vuelo = suave((s - 0.2) / 0.6);
          cuerpo.position.y = Math.sin(vuelo * Math.PI) * 1.1;
          cuerpo.rotation.x = -vuelo * Math.PI * 2;
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (2.4 - Math.sin(vuelo * Math.PI))));
        }
      } else if (t >= BAILE.solo(0)) {
        // Mientras uno se luce, los demás dan palmas y pasitos.
        const lado = Math.sin(compas);
        g.position.x += lado * 0.16 * signo;
        cuerpo.position.y = Math.abs(lado) * 0.09;
        piernas.forEach((p, k) => (p.rotation.x = -Math.max(0, lado * (k ? -1 : 1)) * 0.6));
        brazos.forEach((b, k) => b.rotation.set(-1.15, 0, (k ? 1 : -1) * (0.05 + Math.abs(Math.sin(compas * 2)) * 0.75)));
        cabeza.rotation.z = -lado * 0.25;
      } else {
        // La ola: saltan uno detrás de otro mientras los demás se contonean.
        const turno = Math.sin(((t - enPulso(0)) / (PULSO * 4)) * Math.PI * 2 - (i * Math.PI) / 2);
        const salto = Math.max(0, turno);
        cuerpo.position.y = salto * 0.5 + Math.abs(Math.sin(compas * 2)) * 0.05;
        cuerpo.rotation.z = Math.sin(compas) * 0.22 * signo * (1 - salto);
        piernas.forEach((p, k) => p.rotation.set(-salto * 0.5, 0, (k ? 1 : -1) * salto * 0.5));
        brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (0.4 + salto * 2.3)));
        cabeza.rotation.z = -Math.sin(compas) * 0.22 * signo;
      }
    });
    const entran = suave((t - 0.2) / 0.6) * suave((4.6 - t) / 0.6);
    const salen = suave((t - BAILE.salen + 0.6) / 0.6) * suave((BAILE.dura - 0.3 - t) / 0.6);
    return Math.max(entran, salen);
  }

  return { grupo, animar };
}
