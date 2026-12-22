// Un gato atigrado que duerme en el sofá: respira, menea la cola, mueve las
// orejas y, si se le acaricia, levanta la cabeza, abre un poco los ojos y
// ronronea. Vóxeles de 7 mm. Mira a +Z y se apoya en y = 0.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { capsula, elipsoide, esfera, tubo, unir } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const LADO = 0.0125;
const voxel = (partes: Parte[], lado = LADO) => malla(geometria(voxelizar(lado, partes)));

const CLARO = "#f5e6cf";
/** Pelaje atigrado: rayas que ondulan y un moteado fino. */
const pelaje = (x: number, y: number, z: number) => {
  const grano = ruido(Math.round(x * 80), Math.round(y * 80), Math.round(z * 80));
  if (Math.sin(x * 42 + Math.sin(z * 17) * 1.8 + y * 9) > 0.62) return grano > 0.5 ? "#9c5a24" : "#a96530";
  return grano > 0.75 ? "#eaa55c" : grano > 0.3 ? "#dc9048" : "#d2853f";
};

const parte = (f: Parte["f"], c: Parte["c"] = pelaje): Parte => ({ f, c, m: "tela" });

function cuerpo() {
  return voxel([
    parte(unir(elipsoide([-0.03, 0.15, 0], [0.3, 0.16, 0.2]), elipsoide([-0.19, 0.13, 0.02], [0.17, 0.15, 0.19]))),
    // Muslo trasero doblado y pecho.
    parte(elipsoide([-0.18, 0.12, 0.13], [0.14, 0.12, 0.09])),
    parte(elipsoide([0.17, 0.11, 0.05], [0.12, 0.1, 0.13]), (x, y, z) => (y < 0.1 && z > 0.05 ? CLARO : pelaje(x, y, z))),
    parte(capsula([-0.2, 0.035, 0.2], [-0.05, 0.035, 0.22], 0.038), (x, y, z) => (x > -0.08 ? CLARO : pelaje(x, y, z))),
    // Patas delanteras recogidas bajo la barbilla.
    ...[0.11, 0.19].map((z) => parte(capsula([0.12, 0.035, z], [0.34, 0.035, z + 0.01], 0.037), (x, y, zz) => (x > 0.27 ? CLARO : pelaje(x, y, zz)))),
    ...[0.11, 0.19].flatMap((z) => [-0.02, 0, 0.02].map((d): Parte => ({ f: esfera([0.375, 0.04, z + 0.01 + d], 0.008), c: "#e3b8a8" }))),
  ]);
}

/** Cabeza con el origen en la nuca, para girarla sobre el cuello. */
function cabeza() {
  const hocico = (x: number, y: number, z: number) =>
    Math.hypot(x, (y + 0.035) * 1.3) < 0.065 && z > 0.07 ? CLARO : Math.abs(x) < 0.012 && y > 0.04 ? "#9c5a24" : pelaje(x, y, z);
  const grupo = new Group().add(voxel([
    parte(elipsoide([0, 0.01, 0.02], [0.125, 0.105, 0.105]), hocico),
    ...[-1, 1].map((s) => parte(elipsoide([s * 0.028, -0.038, 0.115], [0.038, 0.028, 0.026]), CLARO)),
    { f: elipsoide([0, -0.012, 0.133], [0.019, 0.012, 0.012]), c: "#c9696e", m: "satinado" },
    { f: capsula([0, -0.028, 0.137], [0, -0.045, 0.135], 0.004), c: "#6e3a34" },
    { f: capsula([0, -0.048, 0.134], [0.022, -0.058, 0.126], 0.004), c: "#6e3a34" },
    { f: capsula([0, -0.048, 0.134], [-0.022, -0.058, 0.126], 0.004), c: "#6e3a34" },
  ], 0.008));
  // Bigotes finos.
  const pelo = new MeshBasicMaterial({ color: "#f4efe6" });
  for (const s of [-1, 1])
    for (const n of [-1, 0, 1]) {
      const bigote = new Mesh(new BoxGeometry(0.13, 0.0035, 0.0035), pelo);
      bigote.position.set(s * 0.11, -0.035 + n * 0.012, 0.115);
      bigote.rotation.set(0, s * 0.35, s * n * 0.16);
      grupo.add(bigote);
    }
  return grupo;
}

/** Ojos cerrados (una curva feliz) o entreabiertos. */
function ojos(abiertos: boolean) {
  return voxel([-1, 1].flatMap((s): Parte[] =>
    abiertos
      ? [
          { f: elipsoide([s * 0.052, 0.022, 0.117], [0.025, 0.018, 0.012]), c: "#b9d13c", m: "vidrio" },
          { f: elipsoide([s * 0.052, 0.022, 0.129], [0.006, 0.016, 0.006]), c: "#161b14" },
        ]
      : [{ f: tubo([[s * 0.028, 0.026, 0.122], [s * 0.052, 0.014, 0.127], [s * 0.078, 0.028, 0.114]], 0.005), c: "#4a2a16" }],
  ), 0.006);
}

/** Mano con manga, palma abajo; el brazo baja en diagonal, sin tapar al gato. */
function mano() {
  const piel = "#e2a982";
  const g = new Group().add(voxel([
    { f: elipsoide([0, 0, 0], [0.06, 0.024, 0.065]), c: piel },
    ...[-0.042, -0.014, 0.014, 0.042].map((x): Parte => ({ f: capsula([x, 0, -0.045], [x, -0.022, -0.125], 0.0135), c: piel })),
    { f: capsula([-0.05, -0.004, 0.01], [-0.095, -0.028, -0.045], 0.016), c: piel },
    { f: capsula([0, 0.006, 0.05], [0.06, 0.07, 0.11], 0.038), c: piel },
    { f: capsula([0.075, 0.085, 0.12], [0.3, 0.3, 0.22], 0.048), c: "#2d4658" },
    { f: capsula([0.07, 0.08, 0.118], [0.09, 0.1, 0.128], 0.055), c: "#e4d5b8" },
  ], 0.01));
  g.visible = false;
  return g;
}

function oreja(lado: number) {
  const g = new Group().add(voxel([
    parte(tubo([[0, 0, 0], [lado * 0.022, 0.085, -0.005]], (t) => 0.042 * (1 - t) + 0.006)),
    { f: tubo([[0, 0.012, 0.028], [lado * 0.016, 0.058, 0.012]], (t) => 0.02 * (1 - t) + 0.004), c: "#e6a7a0" },
  ], 0.008));
  g.position.set(lado * 0.072, 0.082, 0.01);
  return g;
}

export function gato(): { grupo: Group; animar: (t: number) => void; acariciar: () => void } {
  const tronco = cuerpo();
  const testa = new Group().add(cabeza());
  const [cerrados, abiertos] = [ojos(false), ojos(true)];
  abiertos.visible = false;
  const orejas = [oreja(-1), oreja(1)];
  testa.add(cerrados, abiertos, ...orejas);
  testa.position.set(0.25, 0.165, 0.075);

  // La cola envuelve el cuerpo por delante, en tramos que se mecen.
  const cola = Array.from({ length: 16 }, (_, i) => {
    const t = i / 15, r = 0.052 - t * 0.022;
    const tramo = voxel([parte(esfera([0, 0, 0], r), t > 0.82 ? () => CLARO : (x, y, z) => pelaje(x + t, y, z))]);
    tramo.userData.base = new Vector3(-0.33 + t * 0.5, 0.05 + Math.sin(t * Math.PI) * 0.015, 0.02 + Math.sin(t * Math.PI * 0.75) * 0.27);
    return tramo;
  });

  const corazon = voxel([-1, 1].flatMap((s): Parte[] => [
    { f: capsula([0, -0.028, 0], [s * 0.018, 0.008, 0], 0.006, 0.02), c: "#ff5c7d", m: "luz" },
  ]), 0.007);
  const corazones = new Group().add(...[0, 1, 2, 3].map((i) => {
    const c = corazon.clone();
    c.position.set((i - 1.5) * 0.11, ruido(i, 1, 1) * 0.12, 0);
    c.scale.setScalar(0.7 + ruido(i, 2, 2) * 0.5);
    c.castShadow = false;
    return c;
  }));
  corazones.visible = false;

  // Zona de toque generosa: acertarle a un gato no debe ser difícil.
  const agarre = new Mesh(new BoxGeometry(0.85, 0.45, 0.6), new MeshBasicMaterial({ visible: false }));
  agarre.position.set(0, 0.2, 0.08);

  const caricia = mano();
  const grupo = new Group().add(tronco, testa, ...cola, corazones, caricia, agarre);
  grupo.userData.accion = "gato";

  let desde = -10;
  const animar = (t: number) => {
    const pasado = performance.now() / 1000 - desde;
    // 0..1: entra rápido, se mantiene y vuelve a dormirse.
    const gusto = Math.max(0, Math.min(1, pasado * 3, (4.5 - pasado) * 1.2));
    const respiro = Math.sin(t * (1.7 + gusto * 1.6));
    const ronroneo = gusto * Math.sin(t * 55) * 0.004;
    tronco.scale.set(1 + respiro * 0.008, 1 + respiro * 0.035, 1 + respiro * 0.018);
    testa.position.set(0.25 + ronroneo, 0.165 + respiro * 0.004 + gusto * 0.055, 0.075);
    testa.rotation.set(-gusto * 0.28, gusto * 0.22, gusto * Math.sin(t * 3) * 0.16);
    abiertos.visible = gusto > 0.35 && Math.sin(t * 1.3) > -0.2;
    cerrados.visible = !abiertos.visible;
    orejas.forEach((o, i) => {
      // Un tic de vez en cuando.
      const tic = Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.96) * 10;
      o.rotation.z = (i ? -1 : 1) * (tic + gusto * 0.22);
    });
    cola.forEach((tramo, i) => {
      const base = tramo.userData.base as Vector3, libre = (i / 15) ** 2;
      const vaiven = Math.sin(t * (0.8 + gusto * 3.2) - i * 0.28) * (0.012 + gusto * 0.045) * libre;
      tramo.position.set(base.x, base.y + Math.max(0, vaiven) * gusto * 1.6, base.z + vaiven);
    });
    // La mano recorre de la cabeza al lomo y se retira.
    caricia.visible = pasado < 3.8;
    const pasada = (pasado * 0.85) % 1;
    caricia.position.set(0.2 - pasada * 0.42, 0.325 + Math.sin(pasada * Math.PI) * 0.025 + (pasada > 0.85 ? (pasada - 0.85) * 0.5 : 0), 0.07);
    caricia.rotation.set(0, 0, (pasada - 0.5) * 0.35);
    corazones.visible = gusto > 0.1;
    corazones.position.set(0.1, 0.42 + ((pasado * 0.16) % 0.35), 0.1);
  };
  animar(0);
  return { grupo, animar, acariciar: () => void (desde = performance.now() / 1000) };
}
