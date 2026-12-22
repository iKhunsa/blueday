// Un gato negro que se pasea por la sala: camina despacio de un sitio a otro, se
// sienta un rato y sigue. Se deja acariciar donde le pille. Mide como un gato de
// verdad (unos 25 cm de alto). Mira hacia +X y se apoya en y = 0.
import { BoxGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial } from "three";
import { capsula, elipsoide, esfera, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const LADO = 0.012;
const voxel = (partes: Parte[], lado = LADO) => malla(geometria(voxelizar(lado, partes)), false);
const pelo = (x: number, y: number, z: number) =>
  ["#17161c", "#201e27", "#2a2732"][Math.floor(ruido(Math.round(x * 70), Math.round(y * 70), Math.round(z * 70)) * 2.99)];
const parte = (f: Parte["f"], c: Parte["c"] = pelo): Parte => ({ f, c, m: "tela" });

/** Los sitios del paseo, en la sala; se recorren de ida y vuelta. */
const RUTA: [number, number][] = [[-3.6, 1.2], [-3, 5.4], [0.2, 6.8], [3.4, 5.4], [4.3, 2.2], [3.7, -0.5]];
const PASO = 0.62;

/** Una pata; las traseras llevan el muslo, que al sentarse hace de anca. */
function pata(x: number, z: number, trasera: boolean) {
  const g = new Group().add(voxel([
    ...(trasera ? [parte(elipsoide([0.01, 0.005, 0], [0.085, 0.075, 0.048]))] : []),
    parte(capsula([0, 0, 0], [trasera ? -0.018 : 0, -0.19, 0], trasera ? 0.046 : 0.04, 0.028)),
    parte(elipsoide([0.012, -0.21, 0], [0.048, 0.025, 0.037])),
  ]));
  g.position.set(x, 0.23, z);
  return g;
}

function cabeza() {
  return new Group().add(
    voxel([
      parte(elipsoide([0, 0, 0], [0.1, 0.095, 0.105])),
      parte(elipsoide([0.082, -0.032, 0], [0.038, 0.03, 0.055])),
      { f: elipsoide([0.12, -0.016, 0], [0.012, 0.011, 0.018]), c: "#5a3a42", m: "satinado" },
      ...[-1, 1].flatMap((s): Parte[] => [
        { f: elipsoide([0.088, 0.02, s * 0.047], [0.014, 0.022, 0.024]), c: "#d8e04a", m: "luz" },
        { f: elipsoide([0.102, 0.02, s * 0.047], [0.006, 0.02, 0.006]), c: "#0c0b10" },
        parte(tubo([[0, 0.07, s * 0.056], [-0.008, 0.155, s * 0.08]], (t) => 0.04 * (1 - t) + 0.006)),
        { f: tubo([[0.022, 0.082, s * 0.058], [0.006, 0.128, s * 0.072]], (t) => 0.018 * (1 - t) + 0.003), c: "#7a4a56" },
        ...[-1, 0, 1].map((n): Parte => ({ f: capsula([0.105, -0.035 + n * 0.008, s * 0.035], [0.11, -0.04 + n * 0.022, s * 0.14], 0.0028), c: "#cfccd6" })),
      ]),
    ], 0.008),
  );
}

export function gatoNegro() {
  // Una sola silueta del anca al cuello: lomo largo, pecho hondo y talle fino.
  const tronco = voxel([
    parte(capsula([-0.19, 0.285, 0], [0.02, 0.275, 0], 0.092, 0.088)),
    parte(capsula([0.02, 0.275, 0], [0.15, 0.29, 0], 0.088, 0.108)),
    parte(elipsoide([0.14, 0.265, 0], [0.095, 0.105, 0.09])),
    parte(capsula([0.15, 0.32, 0], [0.29, 0.43, 0], 0.085, 0.066)),
    // Collar rojo con cascabel.
    { f: tubo([[0.262, 0.36, 0.066], [0.222, 0.425, 0.05], [0.212, 0.445, 0], [0.222, 0.425, -0.05], [0.262, 0.36, -0.066], [0.29, 0.34, 0], [0.262, 0.36, 0.066]], 0.013), c: "#b3232b", m: "tela" },
    { f: esfera([0.305, 0.325, 0], 0.022), c: "#d9b152", m: "metal" },
  ]);
  // Al sentarse gira por los hombros: así la cabeza no se despega.
  const PIVOTE: Vec3 = [0.17, 0.31, 0];
  tronco.position.set(-PIVOTE[0], -PIVOTE[1], 0);
  const cuerpo = new Group().add(tronco);
  cuerpo.position.set(PIVOTE[0], PIVOTE[1], 0);
  const testa = cabeza();
  testa.position.set(0.3, 0.44, 0);
  const patas = [pata(0.15, 0.062, false), pata(0.15, -0.062, false), pata(-0.16, 0.066, true), pata(-0.16, -0.066, true)];
  // La cola, en alto, con la punta curvada.
  const cola = Array.from({ length: 14 }, (_, i) => voxel([parte(esfera([0, 0, 0], 0.038 - i * 0.0011))]));
  const sombra = new Mesh(new CircleGeometry(0.24, 20), new MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.28, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.022;
  sombra.scale.set(1.5, 0.8, 1);
  const agarre = new Mesh(new BoxGeometry(0.85, 0.75, 0.5), new MeshBasicMaterial({ visible: false }));
  agarre.position.set(0.02, 0.32, 0);
  const grupo = new Group().add(cuerpo, testa, ...patas, ...cola, sombra, agarre);
  grupo.position.set(RUTA[0][0], 0, RUTA[0][1]);

  let destino = 1, sentido = 1, espera = 4, antes = 0, zancada = 0, sentado = 1, mimado = -100;

  function animar(t: number) {
    const dt = Math.min(0.05, Math.max(0, t - antes));
    antes = t;
    const gusto = Math.max(0, Math.min(1, (performance.now() / 1000 - mimado) * 3, (mimado + 5.2 - performance.now() / 1000) * 1.2));
    let andando = false;
    if (gusto === 0) {
      if (espera > 0) espera -= dt;
      else {
        const [x, z] = RUTA[destino];
        const dx = x - grupo.position.x, dz = z - grupo.position.z, d = Math.hypot(dx, dz);
        // Se gira hacia donde va antes de echar a andar.
        const rumbo = Math.atan2(-dz, dx);
        const giro = Math.atan2(Math.sin(rumbo - grupo.rotation.y), Math.cos(rumbo - grupo.rotation.y));
        grupo.rotation.y += giro * Math.min(1, dt * 3);
        if (Math.abs(giro) < 0.7) {
          andando = true;
          const avance = Math.min(d, PASO * dt);
          grupo.position.x += (dx / d) * avance;
          grupo.position.z += (dz / d) * avance;
        }
        if (d < 0.05) {
          if (destino + sentido < 0 || destino + sentido >= RUTA.length) sentido = -sentido;
          destino += sentido;
          espera = 7 + ruido(destino, Math.round(t), 1) * 9;
        }
      }
    }
    // Parado, se sienta; las patas traseras se recogen.
    sentado += ((andando ? 0 : 1) - sentado) * Math.min(1, dt * 4);
    zancada += andando ? dt * 7.5 : 0;
    patas.forEach((p, i) => {
      const fase = i === 0 || i === 3 ? 0 : Math.PI;
      p.rotation.z = andando ? Math.sin(zancada + fase) * 0.45 : i > 1 ? sentado * 1.35 : 0;
      p.position.y = 0.23 - (i > 1 ? sentado * 0.15 : 0);
      p.position.x = i > 1 ? -0.16 + sentado * 0.07 : 0.15;
    });
    // Sentado, la grupa baja hasta el suelo.
    cuerpo.rotation.z = sentado * 0.48;
    cuerpo.position.y = PIVOTE[1] + (andando ? Math.abs(Math.sin(zancada)) * 0.01 : 0) + Math.sin(t * 1.8) * 0.004;
    testa.position.y = 0.44 + sentado * 0.015 + gusto * 0.035;
    testa.rotation.set(gusto * Math.sin(t * 3) * 0.18, andando ? 0 : Math.sin(t * 0.45) * 0.5 * (1 - gusto), gusto * 0.22);
    cola.forEach((tramo, i) => {
      const k = i / 13, vaiven = Math.sin(t * (1.6 + gusto * 3) - k * 2.5) * 0.06 * k;
      tramo.position.set(
        -0.23 - Math.sin(k * 2.4) * 0.1 + sentado * k * 0.12,
        0.29 + k * 0.34 * (1 - sentado) - sentado * (0.14 + 0.12 * Math.min(1, k * 2)),
        vaiven + sentado * Math.sin(k * 2.6) * 0.19,
      );
    });
  }
  animar(0);
  Object.assign(grupo.userData, {
    accion: "gato",
    /** Altura del lomo, para que la mano apoye donde toca. */
    lomo: 0.4,
    acariciar: () => void (mimado = performance.now() / 1000),
  });
  return { grupo, animar };
}
