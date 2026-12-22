// Cuatro duendes que entran por la puerta, hacen su baile y se van. Visten
// igual, pero cada uno tiene su estatura, su pelo, su paso y su risa.
import { Group } from "three";
import { caja, capsula, elipsoide, esfera, toro, tubo } from "@/lib/arbol/voxel/formas";
import { voxelizar, type Parte } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

/** Segundos que dura la visita, y cuándo le toca lucirse a cada uno. */
export const BAILE = { dura: 20, solo: (i: number) => 7 + i * 1.6, final: 13.4, salen: 15 };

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
      const paso = t * 11 + i;
      const zancada = andando ? Math.sin(paso) * 0.6 : 0;
      cuerpo.position.set(0, andando ? Math.abs(Math.cos(paso)) * 0.06 : 0, 0);
      cuerpo.rotation.set(0, 0, andando ? Math.sin(paso) * 0.07 : 0);
      cabeza.rotation.set(0, 0, 0);
      piernas.forEach((p, k) => p.rotation.set(zancada * (k ? -1 : 1), 0, 0));
      brazos.forEach((b, k) => b.rotation.set(zancada * (k ? 0.8 : -0.8), 0, 0));
      if (andando || llega < 1 || seVa > 0) return;

      const compas = t * Math.PI * 2;
      const solo = t >= BAILE.solo(i) && t < BAILE.solo(i) + 1.6;
      if (t >= BAILE.final) {
        // Saltan a la vez y saludan con una reverencia.
        const salto = Math.abs(Math.sin((t - BAILE.final) * Math.PI * 2)) * (t < BAILE.final + 1 ? 0.45 : 0);
        cuerpo.position.y = salto;
        cuerpo.rotation.x = suave((t - BAILE.final - 1) / 0.35) * 0.7;
        brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (salto > 0 ? 2.6 : 0.5)));
      } else if (solo) {
        const s = (t - BAILE.solo(i)) / 1.6;
        // Se adelanta un paso para lucirse.
        g.position.z -= Math.sin(s * Math.PI) * 0.9;
        if (i === 0) {
          // La peonza.
          g.rotation.y = Math.PI + s * Math.PI * 4;
          cuerpo.position.y = Math.sin(s * Math.PI) * 0.4;
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * 1.5));
        } else if (i === 1) {
          // Patadas de cabaret.
          piernas.forEach((p, k) => (p.rotation.x = -Math.max(0, Math.sin(compas * 1.5 + k * Math.PI)) * 1.5));
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * 0.9));
          cuerpo.rotation.x = -0.18;
        } else if (i === 2) {
          // El molino, con la cabeza loca.
          brazos.forEach((b, k) => (b.rotation.x = compas * 1.4 * (k ? 1 : -1)));
          cabeza.rotation.set(0, Math.sin(compas * 2) * 0.6, Math.sin(compas) * 0.45);
        } else {
          // El sapo: se agacha abierto de piernas y rebota.
          const bote = Math.abs(Math.sin(compas));
          cuerpo.position.y = bote * 0.3 - 0.16;
          piernas.forEach((p, k) => (p.rotation.z = (k ? 1 : -1) * (0.9 - bote * 0.6)));
          brazos.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * (1 + bote)));
        }
      } else {
        // Todos a una: vaivén, rodillas y palmas.
        const lado = Math.sin(compas);
        cuerpo.rotation.z = lado * 0.2 * (i % 2 ? -1 : 1);
        cuerpo.position.y = Math.abs(Math.sin(compas * 2)) * 0.1;
        piernas.forEach((p, k) => (p.rotation.x = -Math.max(0, lado * (k ? -1 : 1)) * 0.8));
        brazos.forEach((b, k) => b.rotation.set(-1.1, 0, (k ? 1 : -1) * (0.15 + Math.abs(Math.sin(compas * 2)) * 0.7)));
        cabeza.rotation.z = -lado * 0.25;
      }
    });
    const entran = suave((t - 0.2) / 0.6) * suave((4.6 - t) / 0.6);
    const salen = suave((t - BAILE.salen + 0.6) / 0.6) * suave((BAILE.dura - 0.3 - t) / 0.6);
    return Math.max(entran, salen);
  }

  return { grupo, animar };
}
