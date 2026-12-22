// El brazo del jugador en primera persona. Cuelga de la cámara: el hombro queda
// fuera de la pantalla y dos tramos con cinemática inversa llevan la mano hasta
// el punto que se le pida. La mano mira hacia -Z, con la palma hacia -Y.
import { CircleGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { capsula, elipsoide, esfera, toro, tubo, unir } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const PIEL = "#f0c3a0", NUDILLO = "#e2a98c", UNA = "#fadccd";
const punto = (x: number, y: number, z: number) =>
  ruido(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) > 0.45 ? "#3c6682" : "#46728f";

const voxel = (lado: number, partes: Parte[]) => {
  const m = malla(geometria(voxelizar(lado, partes)), false);
  m.receiveShadow = false;
  return m;
};

const BRAZO = 0.66, ANTEBRAZO = 0.62;
const HOMBRO = new Vector3(0.46, -0.6, 0.12);
/** Del origen de la muñeca al centro de la palma, ya escalada. */
const PALMA = new Vector3(0, -0.03, -0.11);

function mano() {
  const dedo = (x: number, largo: number): Parte[] => {
    const a: Vec3 = [x, 0.002, -0.115];
    const b: Vec3 = [x * 1.04, 0, -0.115 - 0.048 * largo];
    const c: Vec3 = [x * 1.07, -0.016, -0.115 - 0.08 * largo];
    const d: Vec3 = [x * 1.08, -0.04, -0.115 - 0.096 * largo];
    return [
      { f: unir(capsula(a, b, 0.0138, 0.0125), capsula(b, c, 0.0125, 0.0112), capsula(c, d, 0.0112, 0.01)), c: PIEL },
      { f: esfera([x, 0.012, -0.115], 0.012), c: NUDILLO },
      { f: elipsoide([x * 1.075, -0.028, -0.115 - 0.096 * largo], [0.007, 0.006, 0.008]), c: UNA, m: "satinado" },
    ];
  };
  return new Group().add(voxel(0.0065, [
    { f: elipsoide([0, 0, -0.065], [0.058, 0.023, 0.068]), c: PIEL },
    { f: capsula([0, -0.002, 0.01], [0, 0, -0.045], 0.036, 0.042), c: PIEL },
    { f: elipsoide([-0.032, -0.01, -0.045], [0.026, 0.02, 0.04]), c: PIEL },
    ...dedo(-0.039, 0.93), ...dedo(-0.013, 1.02), ...dedo(0.014, 0.95), ...dedo(0.039, 0.76),
    // Pulgar, por el lado de dentro.
    { f: unir(capsula([-0.042, -0.006, -0.038], [-0.078, -0.016, -0.078], 0.019, 0.015), capsula([-0.078, -0.016, -0.078], [-0.084, -0.034, -0.112], 0.015, 0.0115)), c: PIEL },
    { f: elipsoide([-0.092, -0.028, -0.106], [0.007, 0.006, 0.009]), c: UNA, m: "satinado" },
  ]));
}

/** Un tramo de manga a lo largo de -Z. `puno`: con puño de lana y muñeca al final. */
function tramo(largo: number, grueso: number, fino: number, puno: boolean) {
  const fin = puno ? largo - 0.11 : largo;
  return voxel(0.012, [
    { f: tubo([[0, 0, 0.02], [0, 0, -fin]], (t) => grueso + (fino - grueso) * t), c: punto, m: "tela" },
    { f: esfera([0, 0, 0], grueso), c: punto, m: "tela" },
    ...(puno
      ? [
          { f: tubo([[0, 0, -fin + 0.02], [0, 0, -fin - 0.045]], fino + 0.01), c: "#e4d5b8", m: "tela" } as Parte,
          { f: toro([0, 0, -fin - 0.045], fino, 0.012), c: "#cdbb98", m: "tela" } as Parte,
          { f: tubo([[0, 0, -fin - 0.03], [0, 0, -largo - 0.012]], (t) => 0.047 - t * 0.012), c: PIEL } as Parte,
        ]
      : []),
  ]);
}

export function brazo(camara: PerspectiveCamera, zurdo = false) {
  /** El brazo izquierdo es el mismo, reflejado. */
  const signo = zurdo ? -1 : 1;
  const origen = new Vector3(HOMBRO.x * signo, HOMBRO.y, HOMBRO.z);
  const superior = tramo(BRAZO, 0.085, 0.07, false);
  const inferior = tramo(ANTEBRAZO, 0.07, 0.046, true);
  const palma = mano();
  palma.scale.set(1.3 * signo, 1.3, 1.3);
  const grupo = new Group().add(superior, inferior, palma);
  grupo.visible = false;
  camara.add(grupo);

  // Sombra de contacto bajo la palma, en el mundo.
  const sombra = new Mesh(new CircleGeometry(0.11, 20), new MeshBasicMaterial({ color: "#000000", transparent: true, depthWrite: false, opacity: 0 }));
  sombra.raycast = () => {};

  const hombro = new Vector3(), codo = new Vector3(), muneca = new Vector3(), dir = new Vector3(), polo = new Vector3();
  const delante = new Vector3(), arriba = new Vector3(), x = new Vector3(), z = new Vector3();
  const base = new Matrix4(), q = new Quaternion();
  const MENOS_Z = new Vector3(0, 0, -1);
  const apoyar = (m: Group | Mesh, desde: Vector3, hasta: Vector3) => {
    m.position.copy(desde);
    m.quaternion.setFromUnitVectors(MENOS_Z, dir.subVectors(hasta, desde).normalize());
  };

  /**
   * `contacto`: punto del pelaje (mundo) donde va la palma. `cerca` 0..1 la trae
   * desde abajo de la pantalla hasta él.
   */
  function mover(contacto: Vector3, cerca: number, conSombra = true): Vector3 {
    grupo.visible = cerca > 0.001;
    camara.updateMatrixWorld();
    q.copy(camara.quaternion).invert();
    const destino = camara.worldToLocal(contacto.clone());
    arriba.set(0, 1, 0).applyQuaternion(q);
    // Dedos hacia delante desde el hombro, algo caídos; palma hacia el pelaje.
    delante.subVectors(destino, origen).projectOnPlane(arriba).normalize().addScaledVector(arriba, -0.2).normalize();
    z.copy(delante).negate();
    x.crossVectors(arriba, z).normalize();
    base.makeBasis(x, new Vector3().crossVectors(z, x), z);
    palma.quaternion.setFromRotationMatrix(base);
    muneca.copy(PALMA).applyQuaternion(palma.quaternion).negate().add(destino);
    // En reposo, fuera de cuadro abajo a la derecha.
    muneca.lerpVectors(new Vector3(0.5 * signo, -0.75, -0.45), muneca, cerca);
    palma.position.copy(muneca);

    // IK de dos tramos; si no llega, avanza el hombro en vez de estirar el brazo.
    hombro.copy(origen);
    const alcance = (BRAZO + ANTEBRAZO) * 0.985;
    dir.subVectors(muneca, hombro);
    if (dir.length() > alcance) hombro.copy(muneca).addScaledVector(dir.normalize(), -alcance);
    const d = Math.max(Math.abs(BRAZO - ANTEBRAZO) + 0.01, hombro.distanceTo(muneca));
    dir.subVectors(muneca, hombro).normalize();
    const a = (BRAZO * BRAZO - ANTEBRAZO * ANTEBRAZO + d * d) / (2 * d);
    // El codo apunta abajo y a la derecha, como el de una persona.
    polo.set(0.7 * signo, -1, 0.1).projectOnPlane(dir).normalize();
    codo.copy(hombro).addScaledVector(dir, a).addScaledVector(polo, Math.sqrt(Math.max(0, BRAZO * BRAZO - a * a)));
    apoyar(superior, hombro, codo);
    apoyar(inferior, codo, muneca);

    sombra.position.copy(contacto).y -= 0.008;
    sombra.rotation.x = -Math.PI / 2;
    sombra.material.opacity = conSombra ? 0.32 * cerca ** 4 : 0;
    // Dónde quedó la palma, para que lo que lleve la acompañe.
    return camara.localToWorld(PALMA.clone().applyQuaternion(palma.quaternion).add(muneca));
  }

  const ocultar = () => {
    grupo.visible = false;
    sombra.material.opacity = 0;
  };
  return { mover, ocultar, sombra };
}
