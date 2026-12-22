// Un gato siamés que duerme en el sofá: respira, menea la cola, mueve las
// orejas y, si se le acaricia, levanta la cabeza, abre un poco los ojos y
// ronronea. Vóxeles de 7 mm. Mira a +Z y se apoya en y = 0.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { capsula, elipsoide, esfera, tubo, unir } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const LADO = 0.0125;
const voxel = (partes: Parte[], lado = LADO) => malla(geometria(voxelizar(lado, partes)));

const CLARO = "#f4ead8";
/** Las "puntas" del siamés: máscara, orejas, patas y cola. */
const OSCURO = "#4a342b";
const grano = (x: number, y: number, z: number) => ruido(Math.round(x * 80), Math.round(y * 80), Math.round(z * 80));
/** Pelaje crema, algo más tostado en el lomo. */
const pelaje = (x: number, y: number, z: number) => {
  const n = grano(x, y, z);
  if (y > 0.24 && n > 0.25) return n > 0.65 ? "#cdb491" : "#d8c3a2";
  return n > 0.75 ? "#f0e3cb" : n > 0.3 ? "#e8d8bb" : "#dfcdae";
};
const sepia = (x: number, y: number, z: number) => (grano(x, y, z) > 0.6 ? "#5b4136" : OSCURO);

const parte = (f: Parte["f"], c: Parte["c"] = pelaje): Parte => ({ f, c, m: "tela" });

function cuerpo() {
  return voxel([
    parte(unir(elipsoide([-0.03, 0.15, 0], [0.3, 0.16, 0.2]), elipsoide([-0.19, 0.13, 0.02], [0.17, 0.15, 0.19]))),
    // Muslo trasero doblado y pecho.
    parte(elipsoide([-0.18, 0.12, 0.13], [0.14, 0.12, 0.09])),
    parte(elipsoide([0.17, 0.11, 0.05], [0.12, 0.1, 0.13]), (x, y, z) => (y < 0.1 && z > 0.05 ? CLARO : pelaje(x, y, z))),
    parte(capsula([-0.2, 0.035, 0.2], [-0.05, 0.035, 0.22], 0.038), (x, y, z) => (x > -0.14 ? sepia(x, y, z) : pelaje(x, y, z))),
    // Patas delanteras recogidas bajo la barbilla.
    ...[0.11, 0.19].map((z) => parte(capsula([0.12, 0.035, z], [0.34, 0.035, z + 0.01], 0.037), (x, y, zz) => (x > 0.22 ? sepia(x, y, zz) : pelaje(x, y, zz)))),
    ...[0.11, 0.19].flatMap((z) => [-0.02, 0, 0.02].map((d): Parte => ({ f: esfera([0.375, 0.04, z + 0.01 + d], 0.008), c: "#2b1c17" }))),
  ]);
}

/** Cabeza con el origen en la nuca, para girarla sobre el cuello. */
function cabeza() {
  // Máscara oscura alrededor de ojos y hocico, difuminada en el borde.
  const hocico = (x: number, y: number, z: number) =>
    z > 0.05 && Math.hypot(x * 0.9, y + 0.012) < 0.072 + grano(x, y, z) * 0.022 ? sepia(x, y, z) : pelaje(x, y, z);
  const grupo = new Group().add(voxel([
    parte(elipsoide([0, 0.01, 0.02], [0.125, 0.105, 0.105]), hocico),
    ...[-1, 1].map((s) => parte(elipsoide([s * 0.028, -0.038, 0.115], [0.038, 0.028, 0.026]), sepia)),
    { f: elipsoide([0, -0.012, 0.133], [0.019, 0.012, 0.012]), c: "#1f1411", m: "satinado" },
    { f: capsula([0, -0.028, 0.137], [0, -0.045, 0.135], 0.004), c: "#241511" },
    { f: capsula([0, -0.048, 0.134], [0.022, -0.058, 0.126], 0.004), c: "#241511" },
    { f: capsula([0, -0.048, 0.134], [-0.022, -0.058, 0.126], 0.004), c: "#241511" },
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
          { f: elipsoide([s * 0.052, 0.022, 0.117], [0.025, 0.018, 0.012]), c: "#4fb0e8", m: "vidrio" },
          { f: elipsoide([s * 0.052, 0.022, 0.129], [0.006, 0.016, 0.006]), c: "#161b14" },
        ]
      : [{ f: tubo([[s * 0.028, 0.026, 0.122], [s * 0.052, 0.014, 0.127], [s * 0.078, 0.028, 0.114]], 0.005), c: "#cbb190" }],
  ), 0.006);
}

function oreja(lado: number) {
  const g = new Group().add(voxel([
    parte(tubo([[0, 0, 0], [lado * 0.022, 0.085, -0.005]], (t) => 0.042 * (1 - t) + 0.006), sepia),
    { f: tubo([[0, 0.012, 0.028], [lado * 0.016, 0.058, 0.012]], (t) => 0.02 * (1 - t) + 0.004), c: "#9a6a60" },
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
    const tramo = voxel([parte(esfera([0, 0, 0], r), (x, y, z) => sepia(x + t, y, z))]);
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

  const grupo = new Group().add(tronco, testa, ...cola, corazones, agarre);
  grupo.userData.accion = grupo.name = "gato";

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
    corazones.visible = gusto > 0.1;
    corazones.position.set(0.1, 0.42 + ((pasado * 0.16) % 0.35), 0.1);
  };
  animar(0);
  return { grupo, animar, acariciar: () => void (desde = performance.now() / 1000) };
}
