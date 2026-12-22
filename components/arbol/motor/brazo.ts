// El brazo del jugador en primera persona. Cuelga de la cámara: el hombro queda
// fuera de la pantalla y dos tramos con cinemática inversa llevan la mano hasta
// el punto que se le pida. La mano mira hacia -Z, con la palma hacia -Y, y sus
// dedos tienen articulaciones: se abren al acercarse y se cierran al llegar.
import {
  CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PerspectiveCamera, Quaternion, SphereGeometry, TorusGeometry, Vector3, Color, type BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ruido } from "@/lib/arbol/voxel/rejilla";

const BRAZO = 0.66, ANTEBRAZO = 0.62;
const HOMBRO = new Vector3(0.46, -0.6, 0.12);
const ESCALA = 1.2;
/** Del origen de la muñeca al centro de la palma, ya escalada. */
const PALMA = new Vector3(0, -0.026, -0.085);

const liso = (color: string, aspereza: number) => new MeshStandardMaterial({ color, roughness: aspereza, emissive: color, emissiveIntensity: 0.05 });
const PIEL = liso("#e9b694", 0.62);
const UNA = liso("#f2cfc0", 0.3);
const PUNO = liso("#e4d5b8", 0.95);
const LANA = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const ESFERA = new SphereGeometry(1, 18, 12);

function pieza(geometria: BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometria, material);
  m.position.set(x, y, z);
  m.raycast = () => {};
  return m;
}
const bola = (material: MeshStandardMaterial, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => {
  const m = pieza(ESFERA, material, x, y, z);
  m.scale.set(rx, ry, rz);
  return m;
};
/** Tronco de cono a lo largo de -Z, desde el origen. */
const tronco = (base: number, punta: number, largo: number) =>
  new CylinderGeometry(punta, base, largo, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -largo / 2);

/** Un dedo como cadena de falanges; devuelve sus articulaciones de la base a la yema. */
function dedo(largos: number[], grueso: number, fino: number) {
  const raiz = new Group();
  const juntas: Group[] = [];
  let padre = raiz;
  largos.forEach((largo, i) => {
    const radio = (k: number) => grueso + (fino - grueso) * (k / largos.length);
    const junta = i ? new Group() : raiz;
    if (i) {
      junta.position.z = -largos[i - 1];
      padre.add(junta);
    }
    junta.rotation.order = "YXZ";
    junta.add(pieza(tronco(radio(i), radio(i + 1), largo), PIEL), bola(PIEL, 0, 0, 0, radio(i) * 1.04));
    juntas.push(junta);
    padre = junta;
  });
  const yema = largos[largos.length - 1];
  padre.add(bola(PIEL, 0, 0, -yema, fino), bola(UNA, 0, fino * 0.82, -yema * 0.72, fino * 0.68, fino * 0.34, fino * 0.95));
  return { raiz, juntas };
}

const suave = (k: number) => {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
};

function mano() {
  const grupo = new Group();
  grupo.add(
    pieza(new RoundedBoxGeometry(0.09, 0.034, 0.098, 4, 0.016), PIEL, 0, 0, -0.06),
    // La muñeca y las dos almohadillas de la palma.
    bola(PIEL, 0, -0.001, -0.012, 0.037, 0.025, 0.042),
    bola(PIEL, -0.028, -0.008, -0.046, 0.022, 0.018, 0.038),
    bola(PIEL, 0.029, -0.005, -0.05, 0.016, 0.016, 0.042),
  );
  const DEDOS = [
    { x: -0.033, largos: [0.04, 0.027, 0.022] },
    { x: -0.011, largos: [0.044, 0.03, 0.023] },
    { x: 0.012, largos: [0.042, 0.028, 0.022] },
    { x: 0.033, largos: [0.033, 0.022, 0.02] },
  ].map(({ x, largos }) => {
    const d = dedo(largos, 0.0128, 0.0088);
    d.raiz.position.set(x, 0.001, -0.104);
    grupo.add(d.raiz);
    return d;
  });
  const pulgar = dedo([0.044, 0.033, 0.026], 0.0185, 0.0105);
  pulgar.raiz.position.set(-0.03, -0.008, -0.032);
  grupo.add(pulgar.raiz);

  /**
   * `agarre` 0 = abierta, 1 = puño. Mientras llega (`cerca` < 1) va abierta y
   * se cierra al final, primero el meñique. `ondea` mueve los dedos al acariciar.
   */
  function posar(agarre: number, ondea: number, cerca: number, t: number) {
    DEDOS.forEach((d, i) => {
      const cierra = suave((cerca - 0.45 - (3 - i) * 0.05) / 0.4);
      const c = 0.08 + (agarre * (0.9 + i * 0.07) - 0.08) * cierra
        + Math.sin(t * 1.7 + i * 0.9) * 0.035 + ondea * Math.sin(t * 6.5 - i * 0.9) * 0.16;
      d.juntas[0].rotation.set(-c * 0.85, (1.5 - i) * 0.075 * (1 - agarre * cierra), 0);
      d.juntas[1].rotation.x = -c * 1.2;
      d.juntas[2].rotation.x = -c * 0.8;
    });
    const c = agarre * suave((cerca - 0.55) / 0.4) + Math.sin(t * 1.3) * 0.03;
    pulgar.juntas[0].rotation.set(-0.18 - c * 0.3, 0.8 - c * 0.45, 0);
    pulgar.juntas[1].rotation.set(-c * 0.45, -c * 0.25, 0);
    pulgar.juntas[2].rotation.x = -c * 0.6;
  }
  return { grupo, posar, pulgar };
}

/** Manga de punto: un tubo suave con el color moteado de la lana. */
function lana(largo: number, grueso: number, fino: number) {
  const fina = new CylinderGeometry(fino, grueso, largo, 40, 48, true).rotateX(-Math.PI / 2).translate(0, 0, -largo / 2);
  const posicion = fina.getAttribute("position");
  const tonos = [new Color("#3c6682"), new Color("#46728f")];
  const colores: number[] = [];
  for (let i = 0; i < posicion.count; i++) {
    const n = ruido(Math.round(posicion.getX(i) * 90), Math.round(posicion.getY(i) * 90), Math.round(posicion.getZ(i) * 90));
    tonos[n > 0.45 ? 0 : 1].toArray(colores, colores.length);
  }
  fina.setAttribute("color", new Float32BufferAttribute(colores, 3));
  return fina;
}

/** Un tramo de manga a lo largo de -Z. `puno`: con puño de lana y muñeca al final. */
function tramo(largo: number, grueso: number, fino: number, puno: boolean) {
  const fin = puno ? largo - 0.11 : largo;
  const grupo = new Group().add(pieza(lana(fin, grueso, fino), LANA), bola(liso("#41698a", 0.95), 0, 0, 0, grueso));
  if (puno) {
    grupo.add(pieza(tronco(fino + 0.008, fino + 0.004, 0.06), PUNO, 0, 0, -fin + 0.015));
    for (let i = 0; i < 4; i++) grupo.add(pieza(new TorusGeometry(fino + 0.007, 0.0022, 8, 32), PUNO, 0, 0, -fin + 0.01 - i * 0.015));
    const muneca = pieza(tronco(0.042, 0.033, largo - fin + 0.04), PIEL, 0, 0, -fin + 0.035);
    muneca.scale.y = 0.78;
    grupo.add(muneca);
  }
  return grupo;
}

type Postura = {
  /** Gira la muñeca para que la palma mire hacia dentro y agarre de lado. */
  volteo?: number;
  /** Baja los dedos para meter la mano. */
  picado?: number;
  /** 0 = abierta, 1 = puño. */
  agarre?: number;
  /** Mueve los dedos al acariciar. */
  ondea?: number;
  /** Orientación de la mano en el mundo, cuando la de siempre no sirve. */
  giro?: Quaternion;
  /** Punto del mundo donde apoya la yema del pulgar. */
  yema?: Vector3;
};

export function brazo(camara: PerspectiveCamera, zurdo = false) {
  /** El brazo izquierdo es el mismo, reflejado. */
  const signo = zurdo ? -1 : 1;
  const origen = new Vector3(HOMBRO.x * signo, HOMBRO.y, HOMBRO.z);
  const superior = tramo(BRAZO, 0.085, 0.07, false);
  const inferior = tramo(ANTEBRAZO, 0.07, 0.046, true);
  const { grupo: palma, posar, pulgar } = mano();
  palma.scale.set(ESCALA * signo, ESCALA, ESCALA);
  const grupo = new Group().add(superior, inferior, palma);
  grupo.visible = false;
  camara.add(grupo);

  // Sombra de contacto bajo la palma, en el mundo.
  const sombra = new Mesh(new CircleGeometry(0.11, 20), new MeshBasicMaterial({ color: "#000000", transparent: true, depthWrite: false, opacity: 0 }));
  sombra.raycast = () => {};

  const hombro = new Vector3(), codo = new Vector3(), muneca = new Vector3(), dir = new Vector3(), polo = new Vector3();
  const delante = new Vector3(), arriba = new Vector3(), x = new Vector3(), z = new Vector3();
  const base = new Matrix4(), q = new Quaternion();
  const MENOS_Z = new Vector3(0, 0, -1), MAS_X = new Vector3(1, 0, 0);
  const apoyar = (m: Group | Mesh, desde: Vector3, hasta: Vector3) => {
    m.position.copy(desde);
    m.quaternion.setFromUnitVectors(MENOS_Z, dir.subVectors(hasta, desde).normalize());
  };

  /**
   * `contacto`: punto (mundo) donde va la palma. `cerca` 0..1 la trae desde
   * abajo de la pantalla hasta él.
   */
  function mover(contacto: Vector3, cerca: number, conSombra = true, { volteo = 0, picado = 0, agarre = 0.35, ondea = 0, giro, yema }: Postura = {}): Vector3 {
    const t = performance.now() / 1000 + (zurdo ? 1.7 : 0);
    posar(agarre, ondea, cerca, t);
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
    palma.quaternion.setFromRotationMatrix(base)
      // La muñeca nunca está del todo quieta.
      .multiply(q.setFromAxisAngle(MENOS_Z, volteo * signo + Math.sin(t * 1.4) * 0.045))
      .multiply(q.setFromAxisAngle(MAS_X, -picado));
    if (giro) palma.quaternion.copy(camara.quaternion).invert().multiply(giro);
    muneca.copy(PALMA).applyQuaternion(palma.quaternion).negate().add(destino);
    // En reposo, fuera de cuadro abajo a la derecha.
    muneca.lerpVectors(new Vector3(0.5 * signo, -0.75, -0.45), muneca, cerca);
    // Llega describiendo un arco, y al quedarse respira.
    muneca.y += Math.sin(Math.PI * cerca) * 0.07 + Math.sin(t * 1.9) * 0.004 * cerca;
    palma.position.copy(muneca);
    if (yema) {
      // El pulgar va a buscar su sitio: con él se sujeta de verdad.
      palma.updateWorldMatrix(true, false);
      const hacia = palma.worldToLocal(yema.clone()).sub(pulgar.raiz.position).normalize();
      pulgar.raiz.quaternion.slerp(q.setFromUnitVectors(MENOS_Z, hacia), suave((cerca - 0.5) / 0.45));
      pulgar.juntas[1].rotation.set(-0.12, 0, 0);
      pulgar.juntas[2].rotation.x = -0.18;
    }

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
