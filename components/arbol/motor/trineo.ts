// El trineo del jardín y su reno gigante: el modelo y cómo vuela. El frente es
// +Z y el origen queda en el suelo, bajo el asiento.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Points, PointsMaterial, Vector3 } from "three";
import { caja, capsula, elipsoide, esfera, restar, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import type { Paso, Postura } from "@/lib/arbol/caminar";
import { halos } from "./brillos";
import { geometria, malla } from "./malla";

const ROJO = "#a3232b", ORO = "#d8ae4f", VERDE = "#285a43", CUERO = "#3a241a", PIEL = "#8a5a36", CLARO = "#d9bf98";
const voxel = (lado: number, partes: Parte[]) => malla(geometria(voxelizar(lado, partes)), false);
const pelaje = (x: number, y: number, z: number) => (ruido(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9)) > 0.62 ? "#7a4d2d" : PIEL);
/** Las dos mitades de algo simétrico. */
const lados = (partes: (s: number) => Parte[]) => [-1, 1].flatMap(partes);

function trineo(): Group {
  const casco = restar(caja([0, 0.95, -0.35], [0.9, 0.5, 1.15], 0.3), caja([0, 1.35, -0.2], [0.72, 0.55, 0.92], 0.15));
  return new Group().add(voxel(0.06, [
    { f: casco, c: ROJO, m: "satinado" },
    // Respaldo alto y rizado, asiento y saco de regalos.
    { f: caja([0, 1.55, -1.38], [0.9, 0.55, 0.12], 0.1), c: ROJO, m: "satinado" },
    { f: tubo([[-0.9, 2.12, -1.38], [0, 2.3, -1.45], [0.9, 2.12, -1.38]], 0.09), c: ORO, m: "metal" },
    { f: caja([0, 0.98, -0.85], [0.7, 0.1, 0.35], 0.06), c: VERDE, m: "tela" },
    { f: elipsoide([0, 1.45, -1.68], [0.62, 0.6, 0.36]), c: "#7b6a4a", m: "tela" },
    { f: caja([-0.35, 2.05, -1.66], [0.17, 0.17, 0.17]), c: VERDE, m: "satinado" },
    { f: caja([0.3, 2.1, -1.7], [0.14, 0.2, 0.14]), c: "#2d4658", m: "satinado" },
    // Proa enroscada.
    { f: tubo([[0, 0.55, 0.75], [0, 0.85, 1.08], [0, 1.4, 1.12], [0, 1.55, 0.92], [0, 1.4, 0.82]], 0.13), c: ROJO, m: "satinado" },
    ...lados((s): Parte[] => [
      { f: tubo([[s * 0.93, 1.44, -1.3], [s * 0.93, 1.42, 0.55], [s * 0.93, 1.18, 0.82]], 0.07), c: ORO, m: "metal" },
      { f: toro([s * 0.94, 0.95, -0.4], 0.24, 0.045, "x"), c: ORO, m: "metal" },
      // Patín de latón, curvado hacia arriba por delante.
      { f: tubo([[s * 0.78, 0.12, -1.55], [s * 0.78, 0.09, 0.85], [s * 0.78, 0.3, 1.35], [s * 0.78, 0.72, 1.42], [s * 0.78, 0.82, 1.14]], 0.085), c: ORO, m: "metal" },
      ...[-1.05, 0.5].map((z): Parte => ({ f: capsula([s * 0.78, 0.14, z], [s * 0.66, 0.55, z], 0.06), c: CUERO })),
      // Faroles.
      { f: caja([s * 0.98, 1.68, 0.5], [0.09, 0.13, 0.09]), c: "#ffd489", m: "luz" },
      { f: caja([s * 0.98, 1.86, 0.5], [0.12, 0.04, 0.12]), c: CUERO },
    ]),
  ]));
}

function reno() {
  const cuerpo = voxel(0.085, [
    { f: elipsoide([0, 2, 0], [0.62, 0.68, 1.2]), c: pelaje },
    { f: elipsoide([0, 1.72, 0.15], [0.45, 0.45, 0.95]), c: CLARO },
    { f: elipsoide([0, 2.35, -1.2], [0.22, 0.26, 0.2]), c: CLARO },
    // Cuello, cabeza, hocico y la nariz roja.
    { f: tubo([[0, 2.2, 0.8], [0, 3.05, 1.35]], (t) => 0.4 - t * 0.12), c: pelaje },
    { f: elipsoide([0, 3.25, 1.55], [0.38, 0.38, 0.45]), c: pelaje },
    { f: tubo([[0, 3.15, 1.8], [0, 3.02, 2.25]], (t) => 0.27 - t * 0.08), c: CLARO },
    { f: esfera([0, 3.08, 2.42], 0.14), c: "#ff3a30", m: "luz" },
    { f: toro([0, 2.55, 1.02], 0.4, 0.075, "y"), c: ROJO, m: "satinado" },
    { f: toro([0, 2, 0.45], 0.65, 0.07, "z"), c: ROJO, m: "satinado" },
    { f: esfera([0, 2.2, 1.45], 0.13), c: ORO, m: "metal" },
    ...lados((s): Parte[] => [
      { f: esfera([s * 0.2, 3.38, 1.93], 0.075), c: "#1a100a", m: "satinado" },
      { f: tubo([[s * 0.28, 3.45, 1.4], [s * 0.66, 3.62, 1.25]], (t) => 0.13 * (1 - t) + 0.03), c: pelaje },
      // Cornamenta con sus puntas.
      { f: tubo([[s * 0.17, 3.55, 1.45], [s * 0.45, 4.15, 1.2], [s * 0.85, 4.55, 1.3], [s * 0.95, 4.95, 1.55]], 0.085), c: CLARO },
      { f: tubo([[s * 0.45, 4.15, 1.2], [s * 0.35, 4.6, 1.45]], 0.065), c: CLARO },
      { f: tubo([[s * 0.85, 4.55, 1.3], [s * 1.3, 4.75, 1.1]], 0.065), c: CLARO },
      ...[-0.6, 0, 0.6].map((z): Parte => ({ f: esfera([s * 0.63, 1.9 - Math.abs(z) * 0.1, 0.45 + z * 0.2], 0.085), c: ORO, m: "metal" })),
    ]),
  ]);
  const patas = [[-0.36, 0.75], [0.36, 0.75], [-0.36, -0.75], [0.36, -0.75]].map(([x, z]) => {
    const g = new Group().add(voxel(0.085, [
      { f: capsula([0, 0, 0], [0, -0.75, 0.05], 0.23, 0.13), c: pelaje },
      { f: capsula([0, -0.75, 0.05], [0, -1.38, 0], 0.13, 0.1), c: CLARO },
      { f: caja([0, -1.48, 0.04], [0.13, 0.1, 0.16], 0.05), c: CUERO },
    ]));
    g.position.set(x, 1.6, z);
    return g;
  });
  return { grupo: new Group().add(cuerpo, ...patas), patas };
}

export function trineoMagico() {
  const carro = trineo();
  const animal = reno();
  animal.grupo.position.z = 4.4;
  // Las riendas, del trineo al collar.
  const cuero = new MeshStandardMaterial({ color: ROJO, roughness: 0.6, emissive: "#3a0c10" });
  const desde = new Vector3(), hasta = new Vector3();
  const riendas = [-1, 1].map((s) => {
    desde.set(s * 0.5, 1.65, 0.6);
    hasta.set(s * 0.38, 2.55, 5.3);
    const m = new Mesh(new BoxGeometry(0.05, 0.05, desde.distanceTo(hasta)), cuero);
    m.position.copy(desde).lerp(hasta, 0.5);
    m.lookAt(hasta);
    return m;
  });
  // Luz propia: de noche, lejos de la casa, si no no se vería nada.
  const farol = new PointLight("#ffc98a", 7, 11, 1.4);
  farol.position.set(0, 3.2, 1.1);
  const nariz = new PointLight("#ff4a3a", 3, 6, 1.8);
  nariz.position.set(0, 3.1, 2.7);
  animal.grupo.add(nariz, halos([new Vector3(0, 3.08, 2.45)], [new Color("#ff4a3a")], 0.9, 0.7));
  const tiro = new Group().add(animal.grupo, ...riendas);
  tiro.visible = false;
  const toque = new Mesh(new BoxGeometry(2.3, 2.6, 3.2), new MeshBasicMaterial({ visible: false }));
  toque.position.set(0, 1.2, -0.3);
  const grupo = new Group().add(carro, tiro, farol, toque,
    halos([new Vector3(-0.98, 1.68, 0.5), new Vector3(0.98, 1.68, 0.5)], [new Color("#ff9a40"), new Color("#ff9a40")], 0.7, 0.6));
  grupo.userData.accion = "trineo";

  return {
    grupo,
    /** 0 = sin reno; entre 0 y 1 crece de la nada. */
    llamar(cuanto: number) {
      tiro.visible = cuanto > 0.01;
      animal.grupo.scale.setScalar(Math.max(0.01, cuanto));
      farol.intensity = 2 + cuanto * 5;
      nariz.intensity = cuanto * 3;
    },
    /** `galope` 0 = quieto; más, patas más deprisa. */
    animar(t: number, galope: number) {
      animal.patas.forEach((p, i) => (p.rotation.x = galope ? Math.sin(t * (5 + galope * 4) + (i < 2 ? 0 : Math.PI) + i * 0.35) * 0.55 : 0));
      animal.grupo.position.y = galope ? Math.sin(t * (5 + galope * 4) * 0.5) * 0.12 : 0;
    },
  };
}

export type Vuelo = {
  pos: Vector3;
  /** Hacia dónde apunta el trineo (mismo sentido que el rumbo de la mirada). */
  rumbo: number;
  velocidad: number;
  /** Velocidad que se quiere llevar. */
  gas: number;
  /** Inclinaciones, para que se note cómo vira y cómo sube. */
  morro: number;
  alabeo: number;
  /** Empujón hacia arriba al saltar; se va gastando. */
  impulso: number;
  /** Segundos volando (sin contar la llegada del reno). */
  t: number;
  aterriza: boolean;
};

export const despegue = (pos: Vector3, rumbo: number): Vuelo =>
  ({ pos: pos.clone(), rumbo, velocidad: 0, gas: 12, morro: 0, alabeo: 0, impulso: 0, t: 0, aterriza: false });

const LEJOS = 215, TECHO = 80, SUELO = -0.12;
const [LENTO, RAPIDO] = [4, 34];
const sobreLaCasa = (x: number, z: number) => Math.abs(x) < 10 && z > -6 && z < 14.5;

/**
 * Se maneja como una avioneta: mirar arriba sube, mirar abajo baja, adelante y
 * atrás dan o quitan velocidad, los lados viran. Devuelve true al tocar tierra.
 */
export function volar(v: Vuelo, mirada: Postura, pasos: ReadonlySet<Paso>, dt: number): boolean {
  v.t += dt;
  const giro = Number(pasos.has("izquierda")) - Number(pasos.has("derecha"));
  mirada.rumbo += giro * dt * 1.5;
  const falta = Math.atan2(Math.sin(mirada.rumbo - v.rumbo), Math.cos(mirada.rumbo - v.rumbo));
  const vira = falta * Math.min(1, dt * 2.4);
  v.rumbo += vira;
  // La velocidad elegida se mantiene al soltar.
  v.gas = Math.min(RAPIDO, Math.max(LENTO, v.gas + (Number(pasos.has("adelante")) - Number(pasos.has("atras"))) * dt * 14));
  v.velocidad += ((v.aterriza ? LENTO : v.gas) - v.velocidad) * Math.min(1, dt * 1.6);
  v.impulso *= Math.exp(-dt * 1.8);
  const despega = v.t < 2.5;
  const morro = v.aterriza ? -0.45 : despega ? 0.35 : mirada.cabeceo;
  v.morro += (morro - v.morro) * Math.min(1, dt * 3);
  v.alabeo += (Math.max(-0.5, Math.min(0.5, (vira / Math.max(dt, 0.001)) * 0.35)) - v.alabeo) * Math.min(1, dt * 4);
  const avance = v.velocidad * dt * Math.cos(v.morro) * Math.min(1, v.t / 1.5);
  v.pos.x -= Math.sin(v.rumbo) * avance;
  v.pos.z -= Math.cos(v.rumbo) * avance;
  const subida = v.aterriza ? -7 : despega ? 4 : Math.sin(v.morro) * Math.max(v.velocidad, 9) + v.impulso * 8;
  v.pos.y = Math.min(TECHO, Math.max(SUELO, v.pos.y + subida * dt));
  const lejos = Math.hypot(v.pos.x, v.pos.z);
  if (lejos > LEJOS) v.pos.multiply(new Vector3(LEJOS / lejos, 1, LEJOS / lejos));
  // No se atraviesa el tejado; al aterrizar sobre la casa, se aparta.
  if (sobreLaCasa(v.pos.x, v.pos.z)) {
    if (v.aterriza) v.pos.x -= dt * 9;
    v.pos.y = Math.max(v.pos.y, 12.5);
  }
  // Tocar la nieve es aterrizar.
  return !despega && v.pos.y <= SUELO && subida < 0;
}

/** Copos por todo el mundo: una caja que acompaña a quien mira. */
export function nevada() {
  const N = 2600, ANCHO = 46, ALTO = 26;
  const geo = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(N * 3), 3));
  const puntos = new Points(geo, new PointsMaterial({ color: "#eef4ff", size: 0.065, transparent: true, opacity: 0.8, depthWrite: false }));
  puntos.frustumCulled = false;
  puntos.raycast = () => {};
  puntos.visible = false;
  const vuelta = (v: number, lado: number) => ((((v % lado) + lado) % lado) - lado / 2);
  return {
    puntos,
    animar(t: number, centro: Vector3) {
      const p = geo.getAttribute("position") as BufferAttribute;
      for (let i = 0; i < N; i++) {
        const x = ruido(i, 1, 3) * ANCHO + Math.sin(t * 0.7 + i) * 0.4;
        const y = ruido(i, 2, 3) * ALTO - t * (0.9 + ruido(i, 4, 3));
        const z = ruido(i, 3, 3) * ANCHO;
        // Cada copo está fijo en el mundo; solo se recoloca al salirse de la caja.
        p.setXYZ(i, centro.x + vuelta(x - centro.x, ANCHO), centro.y + vuelta(y - centro.y, ALTO), centro.z + vuelta(z - centro.z, ANCHO));
      }
      p.needsUpdate = true;
    },
  };
}
