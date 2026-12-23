// Renderizador: cámara, luz, calidad y actualización incremental de la escena.
import {
  ACESFilmicToneMapping, Box3, MeshStandardMaterial, PointsMaterial, BufferGeometry, BoxGeometry, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, InstancedMesh, Mesh,
  Euler, Matrix4, MeshBasicMaterial, Object3D, PCFShadowMap, Points, Quaternion, PerspectiveCamera, Plane, PointLight, Ray, Raycaster, Scene,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { andar, mirar, sueloEn, type Paso, type Postura } from "@/lib/arbol/caminar";
import { colocar, cuelga, type Bola, type Colocacion } from "@/lib/arbol/colocacion";
import type { Apoyo, Estado, Pieza, Punto, Trazo } from "@/lib/arbol/estado";
import { REGALOS } from "@/lib/arbol/estado";
import { alLienzo } from "@/lib/arbol/superficie";
import { apoyoDe, lineaDe } from "@/lib/arbol/trayectorias";
import { follaje } from "@/lib/arbol/voxel/follaje";
import { ALTURA_OJOS } from "@/lib/arbol/unidades";
import { arbol } from "./arbol3d";
import { agrupar, type Foco } from "./brillos";
import { entornoCalido, etalonaje, INTENSIDAD_INDIRECTA } from "./ambiente";
import { brazo } from "./brazo";
import { cincel } from "./talla";
import { ANCHO_PAGINA, libro, type Hoja } from "./libro";
import { rango, tomoDe, type Dia } from "@/lib/arbol/libros";
import { cajaRegalo } from "./regalo";
import { BAILE, compania } from "./duendes";
import { ladron, PASOS_LADRON } from "./ladron";
import { DURA_FIESTA } from "./baile";
import { crearFiesta, velo } from "./fiesta";
import { corazon, type Huesos } from "./peluche";
import { despegue, nevada, volar, type Vuelo } from "./trineo";
import { encendedor } from "./tesoros";
import { VIRUTA, VIRUTA_HOLLIN, confeti, gorro, leno, nuez, personaje, ribete, santa } from "./sorpresas";
import { hornearLuz, LUZ_ARBOL } from "./luzArbol";
import { brillo, media } from "@/lib/arbol/animacion";
import { CORRIENTE, colocarModelo, liberar, pieza, punta, tramo, type Objeto } from "./colgantes";
import { escenario, type Escenario3D } from "./decorado";
import { luzDeVentanas } from "./exterior";
import { capaDepuracion, depurando } from "./depurar";
import { MATERIAL_ELEGIDO, MATERIAL_ESTRELLA, MATERIAL_VOXEL } from "./malla";

export type Vista = {
  estado: Estado;
  seleccion: string | null;
  /** Pieza que se está arrastrando y trazo que se está dibujando. */
  arrastrada: Pieza | null;
  borrador: Omit<Trazo, "id"> | null;
};

export type Toque = { punto: Punto; pieza: string | null; trazo: string | null; lado: number; apoyo: Apoyo | null };

/** `cpu`: para equipos sin tarjeta gráfica; sin luces puntuales y a menos resolución. */
export type Calidad = "cpu" | "baja" | "media" | "alta";
const PERFILES: Record<Calidad, { dpr: number; sombra: number; bloom: boolean; reflejos: boolean; fps: number }> = {
  cpu: { dpr: 0.6, sombra: 0, bloom: false, reflejos: false, fps: 20 },
  baja: { dpr: 1, sombra: 0, bloom: false, reflejos: false, fps: 24 },
  media: { dpr: 1.25, sombra: 1024, bloom: true, reflejos: true, fps: 60 },
  alta: { dpr: 1.75, sombra: 2048, bloom: true, reflejos: true, fps: 60 },
};

let porProcesador: boolean | undefined;
/** El navegador dibuja el 3D con el procesador: aceleración apagada o sin controlador. */
export const sinTarjeta = () =>
  (porProcesador ??= !document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }));

export const calidadGuardada = (): Calidad => {
  const v = localStorage.getItem("arbol-calidad");
  if (v === "cpu" || v === "baja" || v === "media" || v === "alta") return v;
  return sinTarjeta() ? "cpu" : "media";
};

const FORMATO = 600 / 720;
/** Vertical, unos 45 mm en formato 36×24: la perspectiva de un objetivo normal. */
const APERTURA = 30;
const APERTURA_ANDANDO = 68;
const MIRA = new Vector3(0, 2.9, 0);
const DISTANCIA = 13.1;

export type Caminante = {
  postura: Postura;
  pasos: Set<Paso>;
  /** Con Shift apretado se corre. */
  corre?: boolean;
  sensibilidad: number;
  invertirY: boolean;
  balanceo: boolean;
  /** Altura y velocidad del salto. */
  salto: { y: number; v: number };
  /** Sentado en un sofá; `volver` es dónde se estaba de pie. */
  asiento: { x: number; z: number; rumbo: number; volver: Postura } | null;
  /** Avisos: pisada, aterrizaje o el secreto de la ventana. */
  alSonar?: (que: "paso" | "aterrizaje" | "aterriza" | "salio" | "entro") => void;
  /** En el trineo, por los aires. */
  vuelo?: Vuelo | null;
  /** En el jardín, tras saltar por una ventana. */
  fuera?: boolean;
  /** Verse desde detrás. */
  tercera: boolean;
  /** Lleva puesto el gorro del perchero. */
  gorro: boolean;
};

export const crearCaminante = (): Caminante => ({
  postura: { x: 0, z: 7.5, rumbo: 0, cabeceo: -0.05 },
  pasos: new Set(),
  sensibilidad: 1,
  invertirY: false,
  balanceo: true,
  salto: { y: 0, v: 0 },
  asiento: null,
  tercera: false,
  gorro: false,
});

export function saltar(c: Caminante): boolean {
  if (c.asiento) {
    levantarse(c);
    return false;
  }
  if (c.vuelo) {
    c.vuelo.impulso = 1;
    return false;
  }
  if (c.salto.v !== 0) return false;
  // Llega a 1,4 u (≈ 75 cm): por encima de un sofá o una mesita.
  c.salto.v = 6.3;
  return true;
}

/** Pide al reno que baje. */
export function bajarDelTrineo(c: Caminante) {
  if (c.vuelo) c.vuelo.aterriza = true;
}

export function levantarse(c: Caminante) {
  if (!c.asiento) return;
  c.postura = c.asiento.volver;
  c.asiento = null;
}

/** Ojos estando sentado, ≈ 1,15 m. */
const ALTURA_SENTADO = 2.1;

export const girarVista = (c: Caminante, dx: number, dy: number) => {
  c.postura = mirar(c.postura, dx, dy, c.sensibilidad, c.invertirY);
};

const buscar = (objeto: Object3D | null, clave: string): string | null =>
  objeto ? (objeto.userData[clave] ?? buscar(objeto.parent, clave)) : null;

function resaltar(objeto: Object3D, activo: boolean) {
  objeto.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    if (o.material === (activo ? MATERIAL_VOXEL : MATERIAL_ELEGIDO)) o.material = activo ? MATERIAL_ELEGIDO : MATERIAL_VOXEL;
  });
}

/** Con `caminante` la cámara es en primera persona; sin él, la fija del editor. */
export function crearMotor(lienzo: HTMLCanvasElement, caminante?: Caminante, calidad: Calidad = calidadGuardada()) {
  const perfil = PERFILES[calidad];
  const depurar = depurando();
  const render = new WebGLRenderer({ canvas: lienzo, antialias: calidad !== "cpu", powerPreference: "high-performance" });
  render.setPixelRatio(Math.min(window.devicePixelRatio, perfil.dpr));
  render.outputColorSpace = SRGBColorSpace;
  render.toneMapping = ACESFilmicToneMapping;
  render.toneMappingExposure = 0.95;
  render.shadowMap.enabled = perfil.sombra > 0;
  render.shadowMap.type = PCFShadowMap;
  // Las sombras solo cambian al cambiar la escena, no en cada fotograma.
  render.shadowMap.autoUpdate = false;

  const escena = new Scene();
  const camara = new PerspectiveCamera(caminante ? APERTURA_ANDANDO : APERTURA, FORMATO, 0.1, 600);

  if (perfil.reflejos) {
    escena.environment = entornoCalido(render);
    escena.environmentIntensity = INTENSIDAD_INDIRECTA;
  }

  const cielo = new HemisphereLight("#ffd2a1", "#6a3f28", 0.9);
  const sol = new DirectionalLight("#ffd9ab", 1.9);
  sol.position.set(-4, 8, 7);
  sol.castShadow = perfil.sombra > 0;
  if (perfil.sombra) sol.shadow.mapSize.set(perfil.sombra, perfil.sombra);
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 9, bottom: -5, near: 1, far: 26 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.radius = 8;
  const relleno = new DirectionalLight("#ffe6cc", 0.25);
  relleno.position.set(3, 3, 9);
  // Luz nocturna de las ventanas: despega la silueta de la pared.
  const contraluz = new DirectionalLight("#8eaec8", 1.1);
  contraluz.position.set(-6, 5, -4);
  const punto = (color: string, x: number, y: number, z: number, alcance = 4) => {
    const luz = new PointLight(color, 0, alcance, 1.6);
    luz.position.set(x, y, z);
    return luz;
  };
  // Luz real de las tiras (se reparte según dónde estén) y de la estrella. El
  // número de luces es fijo: cambiarlo obligaría a recompilar los materiales.
  const focos = Array.from({ length: 8 }, () => punto("#ffb866", 0, 2, 0, 7.5));
  const estrella = punto("#ffbc6a", 0, 5, 0, 9);

  const decorado = new Group();
  const colgado = new Group();
  escena.add(camara, cielo, sol, relleno, contraluz, decorado, colgado);

  // Giran con el árbol.
  colgado.add(...focos, estrella);


  let composicion: EffectComposer | null = null;
  if (perfil.bloom) {
    composicion = new EffectComposer(render, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    composicion.addPass(new RenderPass(escena, camara));
    // Umbral alto: solo recoge llamas y bombillas, no difumina los vóxeles.
    composicion.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.24, 0.18, 1.1));
    composicion.addPass(new OutputPass());
    composicion.addPass(etalonaje());
  }

  let fondo: Escenario3D | null = null;
  let luzApagada = false;
  let brilloArbol = 0;
  let fuerzaEstrella = 0;
  /** Intensidad de cada luz de bombillas con el árbol encendido del todo. */
  const fuerzas: number[] = [];
  /** Las bombillas que representa cada una de esas luces. */
  let zonas: Foco[][] = [];
  let claveArbol = "";
  let arbolActual: Group | null = null;
  let radioTronco = 1.5;
  let vista: Vista | null = null;
  let acercamiento = 1;
  /** Giro del árbol, en radianes. */
  let torno = 0;
  let antes = 0;
  let pendiente = true;
  let balanceo = 0;
  let pisadas = 0;
  let sentado = false;
  /** 0 de pie, 1 sentado: lo usa el personaje en tercera persona. */
  let sentadoCuanto = 0;
  /** Sentarse o levantarse en curso, desde donde se estaba. */
  let cambio: { inicio: number; dura: number; pos: Vector3; rumbo: number; cabeceo: number } | null = null;
  let ultimoAsiento: { x: number; z: number; rumbo: number } | null = null;
  let mirada = { rumbo: 0, cabeceo: -0.05 };
  const ojos = new Vector3(0, ALTURA_OJOS, 7.5);
  const manoJugador = caminante ? brazo(camara) : null;
  /** Un gesto en curso: la cámara se asoma y la mano hace algo. */
  type Escena = {
    inicio: number; dura: number; ojo: Vector3; centro: Vector3; paso: (t: number) => void; fin?: () => void;
    /** Segundo en el que se detiene hasta que se suelte. */
    sostener?: number;
  };
  let escenaActual: Escena | null = null;
  const yo = caminante ? personaje() : null;
  // Quien llama a la puerta, con su gorro y el regalo en las manos.
  const vecino = caminante ? personaje(["#2f6b4a", "#285a43"], ["#8a6a42", "#7a5b36"]) : null;
  const bicho = caminante ? ladron() : null;
  if (bicho) {
    bicho.grupo.visible = false;
    escena.add(bicho.grupo);
  }
  const duendes = caminante ? compania() : null;
  if (duendes) escena.add(duendes.grupo);
  if (vecino) {
    vecino.gorro.visible = true;
    vecino.grupo.visible = false;
    escena.add(vecino.grupo);
  }
  // Borde del gorro, asomando arriba cuando se lleva puesto.
  const visera = caminante ? ribete() : null;
  if (yo) escena.add(yo.grupo);
  if (visera) {
    visera.position.set(0, 0.405, -0.62);
    camara.add(visera);
  }
  const noelNuevo = caminante ? santa() : null;
  if (noelNuevo) {
    noelNuevo.visible = false;
    noelNuevo.userData.accion = "santa";
    escena.add(noelNuevo);
  }
  /** Caída (o salida) de Papá Noel. */
  let noel: { inicio: number; seVa: boolean } | null = null;
  // Zona de toque en la punta del árbol.
  const cima = new Mesh(new BoxGeometry(0.9, 1, 0.9), new MeshBasicMaterial({ visible: false }));
  cima.userData.accion = "estrella";
  escena.add(cima);
  const manoIzquierda = caminante ? brazo(camara, true) : null;
  let estrellaQuitada = false;
  let nueces = 0;
  const estallidos: { fiesta: ReturnType<typeof confeti>; inicio: number }[] = [];
  let puntoTocado = new Vector3();
  let objetoTocado: Object3D | null = null;
  let toqueLibro: { objeto: Object3D | null; instancia?: number } = { objeto: null };
  if (manoJugador) escena.add(manoJugador.sombra);
  // Lo colgado, por identificador: solo se rehace lo que cambia.
  const objetos = new Map<string, { firma: string; objeto: Objeto; colocacion?: Colocacion }>();
  // Marca de la rama en la que caerá lo que se arrastra: verde si cabe, roja si no.
  const marca = new Mesh(new TorusGeometry(0.06, 0.008, 8, 24), new MeshBasicMaterial({ color: "#7dffa8", depthTest: false }));
  marca.renderOrder = 3;
  marca.visible = false;
  colgado.add(marca);
  let depuracion: Group | null = null;
  let ultimoRayo: Ray | null = null;
  /** Posición a la que se desliza lo que se está arrastrando. */
  let destino: { grupo: Object3D; pos: Vector3 } | null = null;

  // Cada luz puntual se calcula en cada píxel: sin tarjeta gráfica es lo que más pesa.
  const apagarFocos = () =>
    escena.traverse((o) => {
      if ("isPointLight" in o || "isSpotLight" in o) o.visible = false;
    });
  const pintar = () => {
    if (calidad === "cpu") apagarFocos();
    if (composicion) composicion.render();
    else render.render(escena, camara);
  };

  // ---- la fiesta de los peluches: otra escena, que se dibuja en lugar de la sala ----
  let fiesta: { mundo: ReturnType<typeof crearFiesta>; inicio: number } | null = null;
  let alCambiarFiesta: (activa: boolean) => void = () => {};
  const fogonazo = caminante ? velo(camara) : null;
  fogonazo?.(0);
  /** Segundo en el que se vuelve: el fogonazo se apaga desde ahí. */
  let regreso = -Infinity;
  /** Cambia qué escena y cámara pinta la composición. */
  const enfocar = (s: Scene, c: PerspectiveCamera) => {
    const paso = composicion?.passes[0] as RenderPass | undefined;
    if (paso) Object.assign(paso, { scene: s, camera: c });
  };
  function empezarFiesta() {
    const mundo = crearFiesta(perfil.sombra);
    if (calidad === "cpu") mundo.escena.traverse((o) => "isPointLight" in o && (o.visible = false));
    mundo.escena.environment = escena.environment;
    mundo.escena.environmentIntensity = 0.24;
    // Con su árbol, tal como lo decoraron.
    mundo.escena.add(colgado);
    if (arbolActual) mundo.escena.add(arbolActual);
    enfocar(mundo.escena, mundo.camara);
    caminante!.pasos.clear();
    fiesta = { mundo, inicio: performance.now() };
  }
  function acabarFiesta() {
    const { mundo } = fiesta!;
    fiesta = null;
    escena.add(colgado);
    if (arbolActual) decorado.add(arbolActual);
    enfocar(escena, camara);
    mundo.liberar();
    render.shadowMap.needsUpdate = true;
    caminante!.pasos.clear();
    regreso = performance.now();
    alCambiarFiesta(false);
  }
  function festejar() {
    const { mundo, inicio } = fiesta!;
    const t = (performance.now() - inicio) / 1000;
    if (t >= DURA_FIESTA) return acabarFiesta();
    mundo.animar(t, lienzo.clientWidth / lienzo.clientHeight);
    // Aquí todo se mueve: las sombras se rehacen en cada fotograma.
    render.shadowMap.needsUpdate = true;
    if (composicion) composicion.render();
    else render.render(mundo.escena, mundo.camara);
  }

  const colocarCamara = () => {
    if (caminante) return;
    const d = DISTANCIA * acercamiento;
    camara.position.set(0, MIRA.y + (1.35 * d) / DISTANCIA, d);
    camara.lookAt(MIRA);
  };
  colocarCamara();

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reloj_ = (t: number) => (quieto.matches ? 0 : t);

  // ---- el secreto: saltar por una ventana abierta, y volver ----
  /** El cuerpo en el aire, cruzando el hueco. */
  let cruce: { inicio: number; de: Vector3; hueco: Vector3; a: Postura; pies: number; fuera: boolean } | null = null;
  function buscarVentana() {
    const c = caminante!;
    if (!fondo?.saltos || c.salto.v === 0 || c.salto.y < 0.35) return;
    const { x, z } = c.postura;
    const fuera = !c.fuera;
    const v = fondo.saltos.find((s) => {
      // Metros pasada la pared (negativo = dentro) y de lado respecto al hueco.
      const pasada = (x - s.x) * s.nx + (z - s.z) * s.nz, lado = Math.abs((x - s.x) * s.nz - (z - s.z) * s.nx);
      return lado < 1.35 && (fuera ? pasada > -1.7 : pasada < 1.7);
    });
    if (!v || !((vista?.estado.config.ventanas ?? 0) & v.bit)) return;
    const paso = fuera ? 1.2 : -1.2;
    const [ax, az] = [v.x + v.nx * paso, v.z + v.nz * paso];
    const hacia = fuera ? 1 : -1;
    const destino = { x: ax, z: az, rumbo: Math.atan2(-v.nx * hacia, -v.nz * hacia), cabeceo: -0.07 };
    cruce = {
      inicio: performance.now(), de: ojos.clone(), hueco: new Vector3(v.x, 3.55, v.z), a: destino,
      pies: fuera ? 0 : sueloEn(ax, az, 1.1, fondo.zona), fuera,
    };
    c.pasos.clear();
  }

  // ---- el trineo ----
  /** La aparición del reno, antes de dar el mando. */
  const CINE = 4.6;
  let subido = 0, humo = false;
  const copos = caminante ? nevada() : null;
  if (copos) escena.add(copos.puntos);
  function despegar() {
    const carro = fondo!.trineo!.grupo;
    subido = 0;
    humo = false;
    const rumbo = carro.rotation.y - Math.PI;
    carro.rotation.order = "YXZ";
    caminante!.vuelo = despegue(carro.position, rumbo);
    caminante!.postura = { ...caminante!.postura, rumbo, cabeceo: 0.06 };
    caminante!.salto = { y: 0, v: 0 };
    caminante!.pasos.clear();
  }
  function volando(dt: number, t: number) {
    const c = caminante!, v = c.vuelo!, carro = fondo!.trineo!;
    subido += dt;
    const enCine = subido < CINE;
    carro.llamar(suavizar((subido - 1.2) / 0.9));
    if (!humo && subido > 1.2) {
      humo = true;
      const magia = confeti(carro.grupo.localToWorld(new Vector3(0, 2.2, 4.4)), 190);
      escena.add(magia.grupo);
      estallidos.push({ fiesta: magia, inicio: performance.now() });
    }
    const tierra = !enCine && volar(v, c.postura, c.pasos, dt);
    carro.animar(t, enCine ? 0 : v.velocidad / 8);
    carro.grupo.position.copy(v.pos);
    carro.grupo.rotation.set(-v.morro * 0.8, v.rumbo + Math.PI, v.alabeo);
    carro.grupo.updateMatrixWorld();

    // Tercera persona: detrás y por encima, mirando hacia donde se apunta.
    const { rumbo, cabeceo } = c.postura;
    const frente = new Vector3(-Math.sin(rumbo), 0, -Math.cos(rumbo));
    const detras = v.pos.clone().addScaledVector(frente, -13);
    detras.y += 6.2 - Math.sin(cabeceo) * 6;
    detras.y = Math.max(detras.y, 1.4);
    const delante = v.pos.clone().addScaledVector(frente, 5);
    delante.y += 2 + Math.sin(cabeceo) * 5;
    if (enCine) {
      // Primero de lado, para ver aparecer al reno; después se coloca detrás.
      const lado = new Vector3(frente.z, 0, -frente.x);
      const palco = v.pos.clone().addScaledVector(lado, 9).addScaledVector(frente, 8.5);
      palco.y += 3.2;
      const reno = v.pos.clone().addScaledVector(frente, 3.4);
      reno.y += 2.2;
      const vuelta = suavizar((subido - 3.2) / 1.4);
      ojos.lerp(palco, Math.min(1, dt * 3.5 * suavizar(subido / 0.6)));
      camara.position.copy(ojos).lerp(detras, vuelta);
      camara.lookAt(reno.lerp(delante, vuelta));
      if (vuelta >= 0.999) ojos.copy(camara.position);
    } else {
      ojos.lerp(detras, Math.min(1, dt * 6));
      camara.position.copy(ojos);
      camara.lookAt(delante);
    }
    mirada = { rumbo, cabeceo };
    if (yo) {
      // Quien conduce, sentado en el trineo.
      yo.grupo.visible = true;
      yo.gorro.visible = c.gorro;
      yo.grupo.position.copy(carro.grupo.localToWorld(new Vector3(0, 0.1, -0.9)));
      yo.grupo.quaternion.copy(carro.grupo.quaternion);
      yo.animar(0, false, 1);
    }
    if (visera) visera.visible = false;
    if (!tierra) return;
    // En tierra: el reno se va y uno queda de pie al lado.
    c.vuelo = null;
    c.fuera = true;
    carro.llamar(0);
    carro.animar(t, 0);
    carro.grupo.rotation.set(0, v.rumbo + Math.PI, 0);
    yo?.grupo.rotation.set(0, v.rumbo + Math.PI, 0);
    c.postura = { x: v.pos.x + Math.cos(v.rumbo) * 1.9, z: v.pos.z - Math.sin(v.rumbo) * 1.9, rumbo: v.rumbo, cabeceo: -0.1 };
    c.alSonar?.("aterriza");
  }
  function cruzar() {
    const c = caminante!, k = Math.min(1, (performance.now() - cruce!.inicio) / (quieto.matches ? 1 : 950));
    const s = k * k * (3 - 2 * k);
    const { de, hueco, a, pies, fuera } = cruce!;
    // Curva que pasa por el hueco.
    const llega = new Vector3(a.x, ALTURA_OJOS + pies, a.z);
    const control = hueco.clone().multiplyScalar(2).addScaledVector(de.clone().add(llega), -0.5);
    ojos.copy(de).multiplyScalar((1 - s) ** 2).addScaledVector(control, 2 * s * (1 - s)).addScaledVector(llega, s * s);
    const giro = Math.atan2(Math.sin(a.rumbo - mirada.rumbo), Math.cos(a.rumbo - mirada.rumbo));
    camara.position.copy(ojos);
    camara.rotation.set(mirada.cabeceo - Math.sin(Math.PI * s) * 0.2, mirada.rumbo + giro * s, 0, "YXZ");
    if (k < 1) return;
    cruce = null;
    c.fuera = fuera;
    c.postura = a;
    c.salto.y = pies;
    c.salto.v = 0;
    c.alSonar?.("aterrizaje");
    c.alSonar?.(fuera ? "salio" : "entro");
  }
  render.setAnimationLoop((ms) => {
    const t = ms / 1000;
    const dt = Math.min(0.05, t - antes);
    // En calidad baja se dibuja menos veces por segundo.
    if (!pendiente && t - antes < 1 / perfil.fps - 0.002) return;
    antes = t;
    pendiente = false;
    if (fiesta) return void festejar();
    fogonazo?.(1 - (performance.now() - regreso) / 900);
    if (caminante && fondo && cruce) cruzar();
    else if (caminante?.vuelo && fondo?.trineo) volando(dt, t);
    else if (caminante && fondo) {
      const { salto, asiento } = caminante;
      const zona = caminante.fuera && fondo.afuera ? fondo.afuera : fondo.zona;
      // Sentado, cualquier paso levanta.
      if (asiento && caminante.pasos.size) levantarse(caminante);
      const previa = caminante.postura;
      if (!caminante.asiento && !escenaActual && !cambio) caminante.postura = andar(previa, caminante.pasos, caminante.corre ? dt * 1.9 : dt, zona, radioTronco, salto.y);
      const andando = previa !== caminante.postura;
      if (andando) {
        if (caminante.balanceo && !quieto.matches) balanceo += dt * (caminante.corre ? 12 : 8);
        pisadas += dt;
        if (pisadas > (caminante.corre ? 0.25 : 0.38) && !salto.y) {
          pisadas = 0;
          caminante.alSonar?.("paso");
        }
      }
      // Se cae hasta lo que haya debajo: el suelo o un mueble.
      const piso = caminante.asiento ? salto.y : sueloEn(caminante.postura.x, caminante.postura.z, salto.y, zona);
      if (salto.y > piso || salto.v > 0) {
        salto.v -= 14 * dt;
        salto.y = Math.max(piso, salto.y + salto.v * dt);
        if (salto.y === piso && salto.v < 0) {
          salto.v = 0;
          caminante.alSonar?.("aterrizaje");
        }
      }
      const p = caminante.postura, s = caminante.asiento;
      const meta = s
        ? new Vector3(s.x, ALTURA_SENTADO, s.z)
        : new Vector3(p.x, ALTURA_OJOS + Math.sin(balanceo) * 0.035 + salto.y, p.z);
      if (sentado !== Boolean(s)) {
        sentado = !sentado;
        if (s) ultimoAsiento = s;
        cambio = {
          inicio: performance.now(), dura: quieto.matches ? 0.01 : sentado ? 1.7 : 1.1,
          pos: ojos.clone(), rumbo: mirada.rumbo, cabeceo: mirada.cabeceo,
        };
      }
      mirada = { rumbo: p.rumbo, cabeceo: p.cabeceo };
      sentadoCuanto = sentado ? 1 : 0;
      if (cambio) transitar(meta, p);
      else ojos.copy(meta);
      camara.position.copy(ojos);
      camara.rotation.set(mirada.cabeceo, mirada.rumbo, 0, "YXZ");
      vestir(andando, dt);
      if (escenaActual) actuarEscena();
      else if (!s) buscarVentana();
    }
    // La vista previa se ajusta a la rama sin saltos.
    if (copos) {
      copos.puntos.visible = Boolean(caminante!.fuera || caminante!.vuelo);
      if (copos.puntos.visible) copos.animar(t, camara.position);
    }
    if (destino) destino.grupo.position.lerp(destino.pos, quieto.matches ? 1 : Math.min(1, dt * 18));
    const reloj = quieto.matches ? 0 : t;
    avanzarGestos();
    animarSorpresas();
    // La luz de las bombillas sube y baja despacio.
    const { luzFuerza } = LUZ_ARBOL;
    // Al encender o apagar, todo sube o baja en un segundo.
    const config = vista?.estado.config;
    CORRIENTE.v += ((config?.encendido ? 1 : 0) - CORRIENTE.v) * Math.min(1, dt * 3);
    const modo = config?.animacion ?? "respiran", fase = reloj_(t) * (config?.ritmo ?? 1);
    luzFuerza.value = brilloArbol * CORRIENTE.v;
    LUZ_ARBOL.luzTurnos.value.set(media(modo, fase, 0), media(modo, fase, 1));
    LUZ_ARBOL.luzOla.value = modo === "ola" ? 1 : 0;
    LUZ_ARBOL.luzFase.value = fase;
    // Cada luz real sigue a las bombillas de su zona.
    focos.forEach((luz, i) => {
      const zona = zonas[i];
      if (!zona) return void (luz.intensity = 0);
      let suma = 0;
      for (const b of zona) suma += brillo(modo, fase, b.i, b.pos.y / 7);
      luz.intensity = fuerzas[i] * CORRIENTE.v * (suma / zona.length / 1.75);
    });
    // La punta se enciende con las demás luces.
    MATERIAL_ESTRELLA.userData.realce.value = 0.05 + 0.6 * CORRIENTE.v;
    const aura = objetos.get("punta")?.objeto.grupo.userData.aura as Points<BufferGeometry, PointsMaterial> | undefined;
    if (aura) aura.material.opacity = 0.5 * CORRIENTE.v;
    estrella.intensity = fuerzaEstrella * (0.12 + 0.88 * CORRIENTE.v);
    fondo?.animar(reloj);
    objetos.forEach(({ objeto }) => objeto.animar?.(reloj));
    pintar();
  });

  const observador = new ResizeObserver(() => {
    const { clientWidth: ancho, clientHeight: alto } = lienzo;
    if (!ancho || !alto) return;
    render.setSize(ancho, alto, false);
    composicion?.setPixelRatio(render.getPixelRatio());
    composicion?.setSize(ancho, alto);
    camara.aspect = ancho / alto;
    // En el editor se encuadra lo mismo en cualquier proporción: si es más alta, se abre en vertical.
    if (!caminante) {
      // En pantallas muy altas se recortan los lados antes que enseñar por encima de la sala.
      const sobra = Math.min(1.22, Math.max(1, FORMATO / camara.aspect));
      camara.fov = (2 * Math.atan(Math.tan((APERTURA * Math.PI) / 360) * sobra) * 180) / Math.PI;
    }
    camara.updateProjectionMatrix();
    pendiente = true;
  });
  observador.observe(lienzo);

  const quitar = (id: string) => {
    const previo = objetos.get(id);
    if (!previo) return;
    colgado.remove(previo.objeto.grupo);
    liberar(previo.objeto.grupo);
    objetos.delete(id);
  };

  function actualizar(nueva: Vista) {
    vista = nueva;
    const { config, items, fotos, trazos } = nueva.estado;
    let sombras = false;

    if (!fondo) {
      fondo = escenario();
      fondo.frente.visible = caminante !== undefined;
      decorado.add(fondo.grupo, fondo.frente);
      escena.background = new Color("#2a1418");
      sombras = true;
    }
    const arbolNuevo = [config.forma, config.tamano, config.falda].join();
    if (arbolNuevo !== claveArbol) {
      claveArbol = arbolNuevo;
      if (arbolActual) decorado.remove(arbolActual);
      arbolActual = arbol(config);
      arbolActual.rotation.y = torno;
      decorado.add(arbolActual);
      const f = follaje(config);
      radioTronco = 0;
      for (let a = 0; a < 6.28; a += 0.4) radioTronco = Math.max(radioTronco, f.radio(f.base + 0.25, a));
      radioTronco *= 0.8;
      sombras = true;
    }

    const noche = config.encendido;
    // La luz la ponen las lámparas: el relleno general es apenas un rebote.
    // El editor mira desde donde no llegan las lámparas: allí se rellena más.
    cielo.intensity = caminante ? (noche ? 0.26 : 0.34) : noche ? 0.42 : 0.6;
    sol.intensity = caminante ? (noche ? 0.35 : 0.55) : noche ? 0.75 : 1.35;
    // Sin focos, la sala se aclara con la luz que no cuesta.
    if (calidad === "cpu") cielo.intensity *= 7;
    // Interruptor de la sala: a oscuras quedan la luna, la chimenea y las luces del árbol.
    const apagada = config.luz === false;
    if (apagada) {
      cielo.intensity *= 0.24;
      sol.intensity *= 0.1;
    }
    relleno.intensity = apagada ? 0.02 : 0.25;
    fondo?.luzDeTecho(!apagada);
    if (perfil.reflejos) escena.environmentIntensity = INTENSIDAD_INDIRECTA * (apagada ? 0.4 : 1);
    fondo?.pulsar?.(!apagada);
    fondo?.lampara?.(config.lampara !== false);
    fondo?.velas?.(config.velas ?? 0);
    fondo?.ventanas?.(config.ventanas ?? 0, apagada);
    fondo?.grupo.traverse((o) => o.userData.cuadro && o.userData.foto(config.cuadros?.[o.userData.cuadro]));
    fondo?.frente.traverse((o) => o.userData.cuadro && o.userData.foto(config.cuadros?.[o.userData.cuadro]));
    if (luzApagada !== apagada) {
      luzApagada = apagada;
      sombras = true;
    }
    // Y al revés: con la sala encendida, su luz cae sobre la nieve.
    luzDeVentanas(!apagada);
    const arbolDe = `${config.forma}${config.tamano}`;
    const vivos = new Set<string>();
    const poner = (id: string, firma: string, crear: () => Objeto, colocacion?: Colocacion) => {
      vivos.add(id);
      if (objetos.get(id)?.firma !== firma) {
        quitar(id);
        const objeto = crear();
        colgado.add(objeto.grupo);
        objetos.set(id, { firma, objeto, colocacion });
        sombras = true;
      }
      resaltar(objetos.get(id)!.objeto.grupo, id === nueva.seleccion);
    };

    const previaDe = nueva.arrastrada ? objetos.get(nueva.arrastrada.id)?.objeto.grupo.position.clone() : undefined;
    marca.visible = false;
    destino = null;
    const ocupadas = (menos: string): Bola[] =>
      [...objetos].filter(([id, o]) => id !== menos && o.colocacion).map(([, o]) => o.colocacion!.volumen);
    // Puntos de las tiras, para esquivarlas. Solo se calculan si algo busca sitio.
    let puntosDeTiras: [number, number, number][] | null = null;
    const guias = () =>
      (puntosDeTiras ??= trazos.flatMap((t) =>
        lineaDe(t, config, 0.05, 0.09)
          .filter((_, i) => i % 10 === 0)
          .map((p): [number, number, number] => [p.x, p.y, p.z]),
      ));
    for (const original of [...items, ...fotos]) {
      const arrastrando = nueva.arrastrada?.id === original.id;
      // Mientras se arrastra se busca rama de nuevo, sin atarse a la anterior.
      const dato = arrastrando ? { ...nueva.arrastrada!, r: undefined } : original;
      const firma = arbolDe + JSON.stringify(dato);
      let colocacion = objetos.get(dato.id)?.colocacion;
      if (objetos.get(dato.id)?.firma !== firma) colocacion = cuelga(dato) ? colocar(dato, config, ocupadas(dato.id), guias()) : undefined;
      poner(dato.id, firma, () => pieza(dato, config, colocacion), colocacion);
      if (arrastrando && colocacion) {
        const grupo = objetos.get(dato.id)!.objeto.grupo;
        destino = { grupo, pos: new Vector3(...colocacion.anclaje.pos) };
        if (previaDe) grupo.position.copy(previaDe);
        marca.position.set(...colocacion.anclaje.pos);
        marca.rotation.set(Math.PI / 2, 0, 0);
        marca.material.color.set(colocacion.valido ? "#7dffa8" : "#ff6b6b");
        marca.visible = true;
      }
    }
    for (const dato of trazos) {
      poner(dato.id, arbolDe + config.animacion + config.ritmo + dato.estilo + dato.a + dato.puntos.length + dato.puntos[0], () => tramo(dato, config));
    }
    if (nueva.borrador) {
      const b = nueva.borrador;
      poner("borrador", String(b.puntos.length), () => tramo(b, config));
    }
    if (config.punta) {
      const tipo = config.punta;
      poner("punta", arbolDe + tipo, () => punta(tipo, config, config.encendido));
    }
    for (const id of [...objetos.keys()]) if (!vivos.has(id)) {
      quitar(id);
      sombras = true;
    }
    const laPunta = objetos.get("punta");
    if (laPunta) laPunta.objeto.grupo.visible = !estrellaQuitada;
    cima.position.set(...follaje(config).copa).y += 0.2;
    iluminar(config, apagada);
    if (depurar) {
      if (depuracion) colgado.remove(depuracion);
      const colocaciones = [...objetos.values()].flatMap((o) => (o.colocacion ? [o.colocacion] : []));
      colgado.add((depuracion = capaDepuracion(config, colocaciones, ultimoRayo)));
    }
    colgado.rotation.y = torno;
    LUZ_ARBOL.luzGiro.value = torno;
    if (sombras) render.shadowMap.needsUpdate = true;
    pendiente = true;
  }

  function iluminar(config: Estado["config"], apagada: boolean) {
    const bombillas = [...objetos.values()].flatMap((o) => (o.objeto.grupo.userData.focos ?? []) as Foco[]);
    hornearLuz(bombillas);
    brilloArbol = bombillas.length ? (apagada ? 2.3 : 1.25) : 0;
    const manchas = agrupar(bombillas, focos.length);
    zonas = manchas.map((z) => z.focos);
    // A oscuras destacan más.
    // Bañan la sala; el detalle entre las ramas lo pone la luz horneada.
    const fuerza = apagada ? 1.7 : 0.9;
    focos.forEach((luz, i) => {
      const mancha = manchas[i];
      fuerzas[i] = mancha ? fuerza * Math.min(1, 0.35 + mancha.cuantos / 14) : 0;
      if (mancha) {
        const radio = Math.hypot(mancha.pos.x, mancha.pos.z) || 1;
        luz.position.set(mancha.pos.x * (1 + 0.7 / radio), mancha.pos.y - 0.3, mancha.pos.z * (1 + 0.7 / radio));
        luz.color.copy(mancha.color);
      }
    });
    const [x, y, z] = follaje(config).copa;
    estrella.position.set(x, y + 0.2, z + 0.9);
    fuerzaEstrella = config.punta && !estrellaQuitada ? (apagada ? 4.5 : 2.4) : 0;
  }

  function girar(radianes: number) {
    torno += radianes;
    colgado.rotation.y = torno;
    LUZ_ARBOL.luzGiro.value = torno;
    if (arbolActual) arbolActual.rotation.y = torno;
    render.shadowMap.needsUpdate = true;
    pendiente = true;
  }

  /** Vuelve al encuadre de frente. */
  function restablecer() {
    girar(-torno);
    acercamiento = 1;
    colocarCamara();
    pendiente = true;
  }

  function acercar(factor: number) {
    acercamiento = Math.max(0.45, Math.min(1.15, acercamiento * factor));
    colocarCamara();
    pendiente = true;
  }

  const rayo = new Raycaster();
  const puntero = new Vector2();
  const suelo = new Plane(new Vector3(0, 1, 0), 0);
  const frontal = new Plane(new Vector3(0, 0, 1), 0);
  const corte = new Vector3();
  /** Cara del árbol que mira a la cámara, en grados. */
  const lado = () => ((Math.round((-torno * 180) / Math.PI) % 360) + 360) % 360;

  /** Qué hay bajo el puntero y a qué punto del lienzo lógico corresponde. */
  function localizar(clientX: number, clientY: number): Toque {
    const caja = lienzo.getBoundingClientRect();
    puntero.set(((clientX - caja.left) / caja.width) * 2 - 1, -((clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    // En el espacio del árbol girado, para dibujarlo en depuración.
    if (depurar) ultimoRayo = rayo.ray.clone().applyMatrix4(colgado.matrixWorld.clone().invert());
    const hoja = arbolActual && rayo.intersectObject(arbolActual.children[0])[0];
    // Lo que esté claramente detrás del follaje no se puede tocar.
    const tocados = rayo.intersectObjects(colgado.children, true).filter((t) => !hoja || t.distance < hoja.distance + 0.25);
    const de = (atributo: string) => tocados.map((t) => buscar(t.object, atributo)).find((id) => id !== null) ?? null;

    let punto: Punto;
    const config = vista!.estado.config;
    if (hoja) punto = alLienzo([hoja.point.x, hoja.point.y, hoja.point.z], config);
    else if (rayo.ray.intersectPlane(frontal, corte) && corte.y >= 0) punto = [300 + corte.x * 100, 650 - corte.y * 100];
    else {
      rayo.ray.intersectPlane(suelo, corte);
      punto = [300 + corte.x * 100, 560 + (corte.z - 1) * 100];
    }
    // Punto exacto de la rama tocada, en el espacio del árbol sin girar.
    let apoyo: Apoyo | null = null;
    if (hoja) {
      const local = hoja.point.clone().applyAxisAngle(new Vector3(0, 1, 0), -torno);
      apoyo = apoyoDe([local.x, local.y, local.z], config);
    }
    return { punto, pieza: de("pieza") ?? piezaCercana(clientX, clientY, hoja ? hoja.distance : Infinity), trazo: de("trazo"), lado: lado(), apoyo };
  }

  /** Margen de toque como el de un botón: los adornos miden pocos píxeles. */
  function piezaCercana(clientX: number, clientY: number, hastaElFollaje: number): string | null {
    const caja = lienzo.getBoundingClientRect();
    const p = new Vector3();
    let mejor: string | null = null;
    let distancia = 24;
    colgado.updateMatrixWorld();
    for (const { objeto } of objetos.values()) {
      const { centro, pieza } = objeto.grupo.userData as { centro?: Vector3; pieza?: string };
      if (!centro || !pieza) continue;
      p.copy(centro).applyMatrix4(objeto.grupo.matrixWorld);
      // Lo que está detrás del árbol no cuenta.
      if (p.distanceTo(camara.position) > hastaElFollaje + 0.9) continue;
      p.project(camara);
      const d = Math.hypot(caja.left + ((p.x + 1) / 2) * caja.width - clientX, caja.top + ((1 - p.y) / 2) * caja.height - clientY);
      if (d < distancia) {
        distancia = d;
        mejor = pieza;
      }
    }
    return mejor;
  }

  /** Qué cosa usable hay bajo el puntero (lo primero que toca el rayo). */
  function tocar(clientX: number, clientY: number): string | null {
    if (!fondo?.frente.visible) return null;
    const caja = lienzo.getBoundingClientRect();
    puntero.set(((clientX - caja.left) / caja.width) * 2 - 1, -((clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    cima.visible = Boolean(vista?.estado.config.punta);
    const tocables = [fondo.grupo, fondo.frente, ...(arbolActual ? [arbolActual] : []), ...(cima.visible ? [cima] : []),
      ...(noelNuevo?.visible ? [noelNuevo] : [])];
    // El cristal y los halos no estorban.
    const primero = rayo.intersectObjects(tocables, true).find((t) => !(t.object instanceof Points));
    if (!primero) return null;
    puntoTocado = primero.point.clone();
    toqueLibro = { objeto: primero.object, instancia: primero.instanceId };
    objetoTocado = primero.object;
    while (objetoTocado && !objetoTocado.userData.accion) objetoTocado = objetoTocado.parent;
    return objetoTocado?.userData.accion ?? null;
  }

  // ---- gestos: objetos que viajan a la mano y vuelven ----
  type Gesto = { objeto: Object3D; desde: Vector3; giro: Quaternion; hasta: Vector3; fin: Quaternion; inicio: number; dura: number; listo: () => void };
  const gestos: Gesto[] = [];
  const mover = (objeto: Object3D, hasta: Vector3, fin: Quaternion, segundos: number) =>
    new Promise<void>((listo) => {
      gestos.push({
        objeto, desde: objeto.position.clone(), giro: objeto.quaternion.clone(), hasta, fin,
        inicio: performance.now(), dura: (quieto.matches ? 0.01 : segundos) * 1000, listo,
      });
    });
  const avanzarGestos = () => {
    for (let i = gestos.length - 1; i >= 0; i--) {
      const g = gestos[i];
      const k = Math.min(1, (performance.now() - g.inicio) / g.dura);
      const s = k * k * (3 - 2 * k);
      g.objeto.position.lerpVectors(g.desde, g.hasta, s);
      g.objeto.quaternion.slerpQuaternions(g.giro, g.fin, s);
      if (k === 1) {
        gestos.splice(i, 1);
        g.listo();
      }
    }
  };
  const esperar = (ms: number) => new Promise((listo) => window.setTimeout(listo, ms));
  const inclinado = (x: number, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
  /** Dónde estaba cada cosa antes de cogerla. */
  const sitios = new Map<Object3D, { padre: Object3D; pos: Vector3; giro: Quaternion }>();
  const coger = (objeto: Object3D) => {
    sitios.set(objeto, { padre: objeto.parent!, pos: objeto.position.clone(), giro: objeto.quaternion.clone() });
    camara.attach(objeto);
  };
  const devolver = async (objeto: Object3D) => {
    const sitio = sitios.get(objeto);
    if (!sitio) return;
    sitios.delete(objeto);
    sitio.padre.attach(objeto);
    await mover(objeto, sitio.pos, sitio.giro, 0.5);
  };

  type Resultado = {
    aviso?: string;
    /** El casete que acaba de entrar en la videocasetera. */
    cinta?: number;
    hecho?: string;
    /** Algo compartido que hay que guardar. */
    cambio?: Partial<Estado["config"]>;
    cuadro?: string;
  };
  let enMano: number | null = null;
  let ocupado = false;

  /**
   * Usa lo que se tocó. `aviso` es la pista para quien juega; `cinta`, el casete
   * que acaba de entrar en la videocasetera.
   */
  async function usar(accion: string): Promise<Resultado> {
    const rincon = fondo?.rincon, mug = fondo?.taza;
    if (ocupado || escenaActual || caminante?.vuelo || !rincon || !mug) return {};
    const lejos = accion !== "santa" && Math.hypot(puntoTocado.x - ojos.x, puntoTocado.z - ojos.z) > 4.8;
    if (lejos) return { aviso: "Acércate un poco más" };
    const config = vista!.estado.config;

    if (accion === "taza") {
      const quedaban = beber(objetoTocado!);
      return { hecho: "taza", aviso: quedaban <= 1 ? "Te acabaste la chocolatada" : "Mmm, chocolatada caliente" };
    }
    if (accion === "gato") {
      // Cualquiera de los dos: el que se tocó, esté donde esté.
      const gato = objetoTocado!;
      acariciarGato(gato);
      gato.userData.acariciar();
      return { hecho: "gato", aviso: "Prrrr…" };
    }
    if (accion === "peluche") {
      mimar(objetoTocado!);
      return { hecho: "peluche", aviso: "¡Qué cosita más linda!" };
    }
    if (accion === "estrella") {
      const poniendo = estrellaQuitada;
      moverEstrella(config.punta!);
      return { hecho: "estrella", aviso: poniendo ? "Poniendo la punta del árbol" : "Toca la copa otra vez para volver a ponerla" };
    }
    if (accion === "fuego") {
      echarLena();
      return { hecho: "fuego", aviso: "Un leño más al fuego" };
    }
    if (accion === "perchero") {
      const poniendo = !caminante!.gorro;
      cambiarGorro(poniendo);
      return { hecho: "perchero", aviso: poniendo ? "Poniéndote el gorro" : "Dejando el gorro en el perchero" };
    }
    if (accion === "puerta") {
      if (!vecino) return {};
      recibirVisita();
      return { hecho: "puerta", aviso: "Toc, toc, toc…" };
    }
    if (accion === "ventana") {
      const bit = 1 << objetoTocado!.userData.ventana;
      const abiertas = config.ventanas ?? 0;
      return { hecho: abiertas & bit ? "cerrar" : "abrir", cambio: { ventanas: abiertas ^ bit } };
    }
    if (accion === "vela") {
      const bit = 1 << objetoTocado!.userData.vela;
      const apagadas = config.velas ?? 0;
      atenderVela(objetoTocado!, Boolean(apagadas & bit));
      // Cambia cuando los dedos, o la llama, llegan a la mecha.
      await esperar(apagadas & bit ? 1900 : 1000);
      return apagadas & bit
        ? { hecho: "prender", aviso: "Una vela encendida", cambio: { velas: apagadas & ~bit } }
        : { hecho: "apagar", aviso: "Vela apagada", cambio: { velas: apagadas | bit } };
    }
    if (accion === "billete") {
      recogerBillete(objetoTocado!);
      return { hecho: "billete", aviso: "¡Cien dólares! Al bolsillo" };
    }
    if (accion === "trineo") {
      if (!caminante?.fuera || !fondo?.trineo) return {};
      despegar();
      return { hecho: "trineo", aviso: "Mira arriba o abajo para subir o bajar · W/S velocidad · A/D virar" };
    }
    if (accion === "muneco") {
      if (!bicho || !fondo?.puerta) return {};
      robo(objetoTocado!);
      return { hecho: "muneco", aviso: "¿Y este muñeco?" };
    }
    if (accion === "planta") {
      if (!duendes || !fondo?.puerta) return {};
      recibirDuendes();
      return { hecho: "duendes", aviso: "¡Llegan los duendes!" };
    }
    if (accion === "lampara") return { hecho: "lampara", cambio: { lampara: config.lampara === false } };
    if (accion === "cuadro") {
      mecidos.push({ objeto: objetoTocado!, inicio: performance.now() });
      return { hecho: "cuadro", cuadro: objetoTocado!.userData.cuadro };
    }
    if (accion === "libro") {
      const orden = toqueLibro.objeto?.userData.orden as number[] | undefined;
      if (!orden || toqueLibro.instancia === undefined) return { aviso: "Toca el lomo de un libro" };
      const numero = orden[toqueLibro.instancia];
      const total = toqueLibro.objeto!.parent!.userData.libros as number;
      leerLibro(numero, total);
      return { hecho: "libro" };
    }
    if (accion === "talla") {
      esculpir();
      return { hecho: "talla", aviso: "Tallando un recuerdo…" };
    }
    if (accion === "cascanueces") {
      const nuez_ = nuez();
      const boca = new Vector3(4.85, 0.85, -2.0);
      escena.add(nuez_);
      nuez_.position.copy(boca).y += 0.75;
      nueces++;
      fondo!.cascanueces?.(nueces % 5 === 0);
      ocupado = true;
      void mover(nuez_, boca, nuez_.quaternion.clone(), 0.55).then(() => {
        escena.remove(nuez_);
        ocupado = false;
      });
      return { hecho: "cascanueces", aviso: nueces % 5 === 0 ? `¡${nueces} nueces! El cascanueces baila` : `¡Crac! Nueces: ${nueces}` };
    }
    if (accion === "media") {
      if (noelNuevo) noelNuevo.userData.aterrizado = false;
      return llegaSanta() ? { hecho: "santa" } : {};
    }
    if (accion === "santa") return { hecho: "santa" };

    ocupado = true;
    try {
      if (accion.startsWith("cinta")) {
        const n = Number(accion.slice(5));
        if (enMano !== null) await devolver(rincon.cintas[enMano]);
        if (enMano === n) {
          enMano = null;
          return { aviso: "Dejaste el casete" };
        }
        enMano = n;
        const cinta = rincon.cintas[n];
        coger(cinta);
        await mover(cinta, new Vector3(0.27, -0.27, -0.8), inclinado(1.15, 0, -0.15), 0.45);
        return { aviso: `Tienes el casete ${n + 1}: toca la videocasetera` };
      }
      if (enMano === null) return { aviso: "Primero coge un casete" };
      const n = enMano, cinta = rincon.cintas[n];
      enMano = null;
      const home = sitios.get(cinta)!;
      sitios.delete(cinta);
      rincon.grupo.attach(cinta);
      // Se alinea frente a la boca y entra.
      const frente = rincon.ranura.clone().add(new Vector3(0, -0.02, 0.3));
      await mover(cinta, frente, inclinado(0), 0.55);
      await mover(cinta, rincon.ranura.clone().add(new Vector3(0, -0.02, -0.17)), inclinado(0), 0.7);
      rincon.encender(true);
      await esperar(600);
      // El casete reaparece en el mueble, listo para otra vez.
      cinta.position.copy(home.pos);
      cinta.quaternion.copy(home.giro);
      return { cinta: n };
    } finally {
      ocupado = false;
    }
  }

  const suavizar = (k: number) => {
    const c = Math.max(0, Math.min(1, k));
    return c * c * (3 - 2 * c);
  };

  /**
   * Sentarse: girarse delante del sofá, bajar mirando el cojín y acomodarse.
   * Levantarse hace el camino contrario.
   */
  function transitar(meta: Vector3, p: Postura) {
    const c = cambio!, sofa = ultimoAsiento!;
    const k = Math.min(1, (performance.now() - c.inicio) / 1000 / c.dura);
    // Donde se está de pie justo delante del asiento.
    const delante = new Vector3(sofa.x - Math.sin(sofa.rumbo) * 0.8, ALTURA_OJOS, sofa.z - Math.cos(sofa.rumbo) * 0.8);
    const acercarse = suavizar(k / 0.4), segundo = suavizar((k - 0.4) / 0.6);
    ojos.copy(c.pos).lerp(delante, acercarse).lerp(meta, segundo);
    // Al tocar el cojín, un pequeño hundimiento.
    if (sentado && k > 0.82) ojos.y -= Math.sin(((k - 0.82) / 0.18) * Math.PI) * 0.07;
    const giro = Math.atan2(Math.sin(p.rumbo - c.rumbo), Math.cos(p.rumbo - c.rumbo));
    mirada = {
      rumbo: c.rumbo + giro * suavizar(k / 0.55),
      // El cuerpo se inclina hacia delante mientras baja o sube.
      cabeceo: c.cabeceo + (p.cabeceo - c.cabeceo) * suavizar(k) - Math.sin(Math.PI * segundo) * (sentado ? 0.4 : 0.28),
    };
    sentadoCuanto = sentado ? segundo : 1 - suavizar(k / 0.6);
    if (k === 1) cambio = null;
  }

  let zancada = 0;
  /** En tercera persona, la cámara se echa atrás y aparece el personaje. */
  function vestir(andando: boolean, dt: number) {
    if (!caminante || !yo || !visera) return;
    const tercera = caminante.tercera && !escenaActual;
    visera.visible = caminante.gorro && !tercera;
    yo.grupo.visible = tercera;
    yo.gorro.visible = caminante.gorro;
    if (fondo?.gorro) fondo.gorro.visible = !caminante.gorro;
    if (!tercera) return;
    const { rumbo, cabeceo } = mirada;
    zancada += andando ? dt * 9 : 0;
    yo.grupo.position.set(ojos.x, caminante.salto.y, ojos.z);
    yo.grupo.rotation.y = (caminante.asiento?.rumbo ?? rumbo) + Math.PI;
    yo.animar(zancada, andando || (cambio !== null && sentadoCuanto < 0.05), sentadoCuanto);
    const atras = new Vector3(Math.sin(rumbo), 0, Math.cos(rumbo)).multiplyScalar(2.8 * Math.cos(cabeceo));
    const lado = new Vector3(Math.cos(rumbo), 0, -Math.sin(rumbo)).multiplyScalar(0.55);
    camara.position.add(atras).add(lado);
    camara.position.y += 0.45 - Math.sin(cabeceo) * 2.8;
    // Sin salirse de la sala.
    camara.position.x = Math.max(-6.6, Math.min(6.6, camara.position.x));
    camara.position.z = Math.max(-2.35, Math.min(10.6, camara.position.z));
    camara.position.y = Math.max(0.5, Math.min(6.9, camara.position.y));
  }

  function terminarEscena() {
    const e = escenaActual;
    escenaActual = null;
    manoJugador?.ocultar();
    manoIzquierda?.ocultar();
    e?.fin?.();
  }

  function actuarEscena() {
    const e = escenaActual!;
    if (e.sostener !== undefined) e.inicio = Math.max(e.inicio, performance.now() - e.sostener * 1000);
    const t = (performance.now() - e.inicio) / 1000;
    if (t >= e.dura || !manoJugador) return terminarEscena();
    const mira = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(e.ojo, e.centro, camara.up));
    const peso = suavizar(t / 0.8) * suavizar((e.dura - t) / 0.8);
    camara.position.lerp(e.ojo, peso);
    camara.quaternion.slerp(mira, peso);
    e.paso(t);
  }

  /** Dónde ponerse para hacer algo en `centro`, mirando desde donde se esté. */
  function asomarse(centro: Vector3, separacion: number, altura: number, frente?: Vector3): Vector3 {
    const hacia = ojos.clone().sub(centro).setY(0).normalize();
    if (frente && hacia.dot(frente) < 0.35) hacia.copy(frente);
    return centro.clone().addScaledVector(hacia, separacion).setY(centro.y + altura);
  }

  const actuar = (escenaNueva: Omit<Escena, "inicio">) => (escenaActual = { ...escenaNueva, inicio: performance.now() });

  /** La cara se acerca al gato y la mano recorre de la cabeza al lomo. */
  function acariciarGato(gato: Object3D) {
    const lomo = gato.userData.lomo as number;
    const centro = gato.localToWorld(new Vector3(0.02, lomo - 0.1, 0));
    // El del sofá tiene la pared detrás: solo se le llega por delante.
    const frente = gato.userData.frente ? new Vector3(0, 0, 1).applyQuaternion(gato.getWorldQuaternion(new Quaternion())) : undefined;
    actuar({
      dura: 5, centro, ojo: asomarse(centro, 0.82, 0.78, frente),
      paso(t) {
        // Tres pasadas: apoyada de la cabeza al lomo y vuelta por el aire.
        const fase = (Math.max(0, t - 0.8) / 1.15) % 1;
        const ida = suavizar(fase / 0.72), vuelta = suavizar((fase - 0.72) / 0.28);
        const x = 0.17 - 0.33 * (ida - vuelta);
        const contacto = gato.localToWorld(new Vector3(x, lomo + Math.max(0, x) * 0.2 + Math.sin(vuelta * Math.PI) * 0.09, gato.userData.frente ? 0.05 : 0));
        manoJugador!.mover(contacto, suavizar((t - 0.15) / 0.75) * suavizar((4.9 - t) / 0.7), true, { agarre: 0.22, ondea: 1 });
      },
    });
  }

  /**
   * Al peluche no se le acaricia como a un gato: dos palmaditas en la cabeza y
   * cosquillas bajo la barbilla. Le brota un corazón y, con él, la fiesta.
   */
  function mimar(mascota: Object3D) {
    const huesos = mascota.userData.huesos as Huesos;
    const amor = corazon();
    const sobre = mascota.localToWorld(new Vector3(0, 1.4, 0.17));
    const talla = mascota.scale.x;
    amor.visible = false;
    escena.add(amor);
    // Cómo estaba sentado, para dejarlo igual al terminar.
    const postura = Object.values(huesos).map((h) => [h, h.rotation.clone()] as const);
    const coronilla = mascota.localToWorld(new Vector3(0, 1.0, 0.13));
    const barbilla = mascota.localToWorld(new Vector3(0, 0.74, 0.27));
    const centro = mascota.localToWorld(new Vector3(0, 0.72, 0.1));
    const frente = new Vector3(0, 0, 1).applyQuaternion(mascota.getWorldQuaternion(new Quaternion()));
    const DESDE = 3.8;
    actuar({
      dura: 7.6, centro, ojo: asomarse(centro, 1.05, 0.45, frente),
      paso(t) {
        // Dos palmaditas: la mano cae, el peluche se hunde un poco y rebota.
        const palmada = t > 1 && t < 2.2 ? Math.max(0, Math.sin(((t - 1) / 0.6) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) : 0;
        const cosquillas = suavizar((t - 2.3) / 0.45) * suavizar((4.5 - t) / 0.45);
        const punto = coronilla.clone().setY(coronilla.y + (1 - palmada) * 0.13 - palmada * 0.02);
        punto.lerp(barbilla.clone().addScaledVector(frente, 0.02 + Math.sin(t * 13) * 0.012), suavizar((t - 2.15) / 0.5));
        manoJugador!.mover(punto, suavizar((t - 0.1) / 0.8) * suavizar((4.9 - t) / 0.6), false, {
          agarre: 0.18 + cosquillas * (0.3 + Math.sin(t * 17) * 0.22), ondea: cosquillas, volteo: cosquillas * 2.3,
        });

        // Se hunde con cada palmada, estira el cuello para las cosquillas y aletea feliz.
        const feliz = suavizar((t - 3.6) / 0.4) * suavizar((6.9 - t) / 0.5);
        huesos.cuelloBajo.rotation.set(palmada * 0.16 - cosquillas * 0.2, 0, Math.sin(t * 6) * 0.08 * cosquillas);
        huesos.cuelloAlto.rotation.set(palmada * 0.08 - cosquillas * 0.06, 0, Math.sin(t * 6) * 0.06 * cosquillas);
        huesos.cabeza.rotation.set(palmada * 0.2 - cosquillas * 0.25, Math.sin(t * 3) * 0.2 * feliz, Math.sin(t * 6 + 1) * 0.16 * (cosquillas + feliz));
        const aleteo = Math.sin(t * 14) * 0.45 * feliz;
        huesos.aletaDI.rotation.z = -aleteo;
        huesos.aletaDD.rotation.z = aleteo;
        huesos.cola.rotation.y = Math.sin(t * 9) * 0.5 * Math.max(cosquillas, feliz);

        const k = suavizar((t - DESDE) / 0.9);
        amor.visible = k > 0;
        // Aparece con un pequeño rebote, sube latiendo y mira a la cámara.
        amor.scale.setScalar(0.34 * (k + Math.sin(k * Math.PI) * 0.35) * (1 + Math.max(0, Math.sin(t * 9)) * 0.1));
        amor.position.copy(sobre).y += suavizar((t - DESDE) / 3.6) * 0.28;
        amor.quaternion.copy(camara.quaternion);
        const brinco = Math.abs(Math.sin(t * 7)) * feliz;
        mascota.scale.set(talla, talla * (1 + brinco * 0.1 - palmada * 0.09), talla);
        fogonazo!(suavizar((t - 6.9) / 0.7));
      },
      fin() {
        escena.remove(amor);
        mascota.scale.setScalar(talla);
        postura.forEach(([h, giro]) => h.rotation.copy(giro));
        empezarFiesta();
      },
    });
    alCambiarFiesta(true);
  }

  /**
   * Para apagarla, los dedos pellizcan la mecha; para prenderla, la mano acerca
   * un encendedor, que da la llama.
   */
  function atenderVela(vela: Object3D, prender: boolean) {
    const mecha = vela.localToWorld(new Vector3(0, (vela.userData.alto as number) + 0.05, 0));
    const chisquero = prender ? encendedor() : null;
    if (chisquero) escena.add(chisquero.grupo);
    actuar({
      dura: chisquero ? 3.8 : 2.3, centro: mecha, ojo: asomarse(mecha, 1.05, 0.4),
      paso(t) {
        camara.updateMatrixWorld();
        const derecha = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion);
        if (!chisquero) {
          const cerca = suavizar((t - 0.15) / 0.75) * suavizar((2.2 - t) / 0.6);
          manoJugador!.mover(mecha.clone().addScaledVector(derecha, 0.07), cerca, false, { agarre: 0.75, volteo: 1.1 });
          return;
        }
        // Sale del bolsillo en la mano, sube hasta la mecha y vuelve a guardarse.
        const llega = suavizar((t - 0.25) / 0.95) * suavizar((3.55 - t) / 0.85);
        const bolsillo = camara.localToWorld(new Vector3(0.42, -0.72, -0.45));
        const junto = mecha.clone().addScaledVector(derecha, 0.05);
        junto.y -= 0.12;
        const sitio = bolsillo.lerp(junto, llega);
        sitio.y += Math.sin(Math.PI * llega) * 0.08;
        chisquero.grupo.position.copy(sitio);
        chisquero.grupo.quaternion.copy(camara.quaternion).multiply(inclinado(0, 0, 0.35 + (1 - llega) * 0.9));
        chisquero.grupo.updateMatrixWorld(true);
        // El pulgar raspa la piedra y entonces sale la llama.
        const raspa = suavizar((t - 1.3) / 0.15) * suavizar((1.65 - t) / 0.15);
        chisquero.llama.visible = t > 1.55 && t < 2.6;
        chisquero.llama.scale.setScalar(1 + Math.sin(t * 40) * 0.1);
        const yema = chisquero.grupo.localToWorld(new Vector3(0.022 - raspa * 0.025, 0.098 - raspa * 0.022, 0.006));
        const cerca = suavizar(t / 0.3) * suavizar((3.75 - t) / 0.3);
        manoJugador!.mover(sitio.clone().addScaledVector(derecha, 0.062).setY(sitio.y - 0.025), cerca, false, { agarre: 0.85, volteo: 1.35, yema });
      },
      fin() {
        if (!chisquero) return;
        escena.remove(chisquero.grupo);
        liberar(chisquero.grupo);
      },
    });
  }

  /** La mano recoge el billete del suelo, lo enseña y se lo guarda. */
  function recogerBillete(billete: Object3D) {
    escena.attach(billete);
    const [desde, giro] = [billete.position.clone(), billete.quaternion.clone()];
    actuar({
      dura: 3.6, centro: desde.clone(), ojo: asomarse(desde, 0.75, 1.35, new Vector3(-1, 0, 0)),
      paso(t) {
        camara.updateMatrixWorld();
        const sube = suavizar((t - 1) / 0.9), guarda = suavizar((t - 2.6) / 0.7);
        const vista_ = camara.localToWorld(new Vector3(0.02, -0.08, -0.55));
        const bolsillo = camara.localToWorld(new Vector3(0.45, -0.75, -0.4));
        billete.position.lerpVectors(desde, vista_, sube).lerp(bolsillo, guarda);
        billete.quaternion.slerpQuaternions(giro, camara.quaternion, sube);
        billete.updateMatrixWorld(true);
        const cerca = suavizar((t - 0.2) / 0.7) * suavizar((3.5 - t) / 0.4);
        manoJugador!.mover(billete.localToWorld(new Vector3(0.14, -0.04, 0)), cerca, false, { agarre: t < 0.9 ? 0.15 : 0.7, volteo: 0.8 });
      },
      fin() {
        // Ya es tuyo: no vuelve hasta que entres otra vez.
        billete.visible = false;
      },
    });
  }

  /** La mano sube a la copa y quita, o vuelve a poner, la punta elegida. */
  function moverEstrella(tipo: string) {
    const sitio = cima.position.clone().setY(cima.position.y - 0.2);
    const enMano = colocarModelo(tipo).grupo;
    const poniendo = estrellaQuitada;
    escena.add(enMano);
    enMano.visible = false;
    actuar({
      dura: 3.4, centro: sitio, ojo: asomarse(sitio, 1.35, -0.1),
      paso(t) {
        // La mano va y vuelve; a mitad de camino cambia de manos la punta.
        const palma = manoJugador!.mover(sitio, suavizar((t - 0.3) / 1.2) * suavizar((3.3 - t) / 1.2), false, { agarre: 0.62 });
        const llego = t > 1.7;
        enMano.visible = poniendo ? t > 0.4 && !llego : llego;
        enMano.position.copy(palma).y += 0.02;
        estrellaQuitada = poniendo ? !llego : llego;
        const punta_ = objetos.get("punta");
        if (punta_) punta_.objeto.grupo.visible = !estrellaQuitada;
        if (llego && vista) iluminar(vista.estado.config, luzApagada);
      },
      fin() {
        escena.remove(enMano);
        liberar(enMano);
      },
    });
  }

  /** Echar un leño: el fuego se aviva. */
  function echarLena() {
    const boca = new Vector3(3, 0.6, -1.95);
    const tronco = leno();
    escena.add(tronco);
    let soltado = false;
    actuar({
      dura: 3.6, centro: boca, ojo: new Vector3(3, 1.85, -0.55),
      paso(t) {
        const palma = manoJugador!.mover(new Vector3(3, 0.85, -1.55), suavizar((t - 0.2) / 1.1) * suavizar((3.4 - t) / 1.1), false, { agarre: t < 1.8 ? 0.85 : 0.2 });
        if (t < 1.7) tronco.position.copy(palma).y += 0.05;
        else {
          const k = Math.min(1, (t - 1.7) / 0.35);
          tronco.position.lerp(new Vector3(3, 0.3, -2), k);
          if (k === 1 && !soltado) {
            soltado = true;
            fondo?.avivar?.();
          }
        }
      },
      fin() {
        escena.remove(tronco);
      },
    });
  }

  /** Sentarse a tallar: la izquierda sujeta el taco y la derecha graba. */
  function esculpir() {
    const taller = fondo!.talla!;
    const base = taller.grupo.getWorldPosition(new Vector3());
    const centro = base.clone().add(new Vector3(0, 1.3, 0));
    const ojo = asomarse(centro, 0.95, 0.45, new Vector3(0, 0, 1));
    const { pieza: taco } = taller;
    const herramienta = cincel();
    escena.add(herramienta);
    escena.attach(taco);
    const desde = taco.position.clone(), giro = taco.quaternion.clone();
    const deFrente = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(ojo, centro, camara.up));
    taller.grabar(0);
    let golpe = -1;
    actuar({
      dura: 11, centro, ojo,
      paso(t) {
        // Se levanta, se graba y vuelve a su sitio.
        const enAlto = suavizar((t - 0.7) / 0.9) * suavizar((10.2 - t) / 0.9);
        taco.position.lerpVectors(desde, centro, enAlto);
        taco.quaternion.slerpQuaternions(giro, deFrente, enAlto);
        const punta_ = taco.localToWorld(new Vector3(...taller.grabar((t - 2) / 7)));
        const tallando = t > 1.9 && t < 9.2;
        const toque = tallando ? Math.abs(Math.sin(t * 9)) : 0;
        if (tallando && Math.floor((t * 9) / Math.PI) !== golpe) {
          golpe = Math.floor((t * 9) / Math.PI);
          alTallar?.();
          if (golpe % 3 === 0) {
            const virutas = confeti(punta_, 6, VIRUTA);
            virutas.grupo.scale.setScalar(0.35);
            escena.add(virutas.grupo);
            estallidos.push({ fiesta: virutas, inicio: performance.now() });
          }
        }
        const salida = new Vector3(0.45, -0.25, 1).normalize().applyQuaternion(deFrente);
        herramienta.visible = enAlto > 0.5;
        herramienta.position.copy(punta_).addScaledVector(salida, 0.015 + toque * 0.02);
        herramienta.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), salida);
        const cerca = suavizar((t - 0.3) / 0.8) * suavizar((10.7 - t) / 0.8);
        manoJugador!.mover(herramienta.position.clone().addScaledVector(salida, 0.29), cerca, false, { agarre: 0.95, volteo: 0.9 });
        manoIzquierda!.mover(taco.localToWorld(new Vector3(-0.2, -0.17, 0)), cerca, false, { agarre: 0.6, volteo: 0.8 });
      },
      fin() {
        escena.remove(herramienta);
        taller.grupo.attach(taco);
        taller.apoyar();
        taller.grabar(1);
      },
    });
  }
  let alTallar: (() => void) | null = null;
  const conTalla = (sonar: () => void) => void (alTallar = sonar);

  /** Las dos manos llevan el gorro del perchero a la cabeza, o al revés. */
  function cambiarGorro(poniendo: boolean) {
    const delPerchero = fondo!.gorro!;
    delPerchero.updateWorldMatrix(true, false);
    const percha = delPerchero.getWorldPosition(new Vector3());
    const enMano = gorro();
    escena.add(enMano);
    enMano.visible = false;
    const frente = new Vector3(0, 0, 1).applyQuaternion(delPerchero.parent!.getWorldQuaternion(new Quaternion()));
    actuar({
      dura: 3.8, centro: percha, ojo: asomarse(percha, 1.05, 0.2, frente),
      paso(t) {
        // 0 = en el perchero, 1 = en la cabeza.
        const viaje = poniendo ? suavizar((t - 1.3) / 1.4) : 1 - suavizar((t - 1.1) / 1.4);
        camara.updateMatrixWorld();
        const cabeza = camara.localToWorld(new Vector3(0, 0.34, -0.48));
        const sitio = percha.clone().lerp(cabeza, viaje);
        sitio.y += Math.sin(viaje * Math.PI) * 0.12;
        const agarrado = poniendo ? t > 1.2 && viaje < 0.98 : t > 0.7 && viaje > 0.02;
        enMano.visible = agarrado;
        enMano.position.copy(sitio);
        enMano.quaternion.copy(camara.quaternion);
        delPerchero.visible = poniendo ? t <= 1.2 : !agarrado && t > 1;
        caminante!.gorro = poniendo ? viaje >= 0.98 : t <= 0.7;
        const cerca = suavizar((t - 0.2) / 0.8) * suavizar((3.7 - t) / 0.7);
        const lado = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion);
        const bajo = sitio.clone().setY(sitio.y - 0.02);
        manoJugador!.mover(bajo.clone().addScaledVector(lado, 0.17), cerca, false, { agarre: 0.7, volteo: 1.1 });
        manoIzquierda!.mover(bajo.addScaledVector(lado, -0.17), cerca, false, { agarre: 0.7, volteo: 1.1 });
      },
      fin() {
        escena.remove(enMano);
        caminante!.gorro = poniendo;
        delPerchero.visible = !poniendo;
      },
    });
  }

  let frases: Dia[] = [];
  const ponerFrases = (dias: Dia[]) => void (frases = dias);
  /** Saca el libro tocado, lo abre entre las manos, pasa una hoja y lo devuelve. */
  /** Lo que se está leyendo: qué libro, por dónde va y la hoja que gira. */
  let lectura: {
    numero: number;
    total: number;
    paginas: Hoja[];
    /** Página a la vista (la izquierda de las dos, o la única en vertical). */
    pagina: number;
    giro: { desde: number; hacia: number; inicio: number } | null;
    tomo: ReturnType<typeof libro>;
  } | null = null;

  /** En una pantalla estrecha no caben dos páginas legibles: se lee de una en una. */
  const deUnaEnUna = () => camara.aspect < 0.85;

  function leerLibro(numero: number, total: number, desdeElFinal = false) {
    // Pasar de un libro a otro: el anterior vuelve a su sitio de inmediato.
    const seguido = lectura !== null;
    if (seguido) terminarEscena();
    // El lomo de ese libro, que desaparece del estante mientras se lee.
    let lomos: InstancedMesh | null = null, n = -1;
    fondo!.grupo.traverse((o) => {
      const orden = o.userData.orden as number[] | undefined;
      if (o instanceof InstancedMesh && orden?.includes(numero)) [lomos, n] = [o, orden.indexOf(numero)];
    });
    if (!lomos) return;
    const estante = lomos as InstancedMesh;
    const original = new Matrix4();
    estante.getMatrixAt(n, original);
    const color = `#${(estante.material as MeshStandardMaterial).color.getHexString()}`;
    estante.setMatrixAt(n, new Matrix4().makeScale(0, 0, 0));
    estante.instanceMatrix.needsUpdate = true;
    estante.updateWorldMatrix(true, false);
    const sitio = new Vector3().setFromMatrixPosition(original).applyMatrix4(estante.matrixWorld);

    const dias = tomoDe(frases, numero, total);
    const paginas: Hoja[] = [
      { titulo: `Libro ${numero + 1} de ${total}`, texto: dias.length ? rango(dias) : "" },
      ...dias.map((d) => ({ titulo: d.fechaLarga, texto: d.texto })),
    ];
    const tomo = libro(color, paginas);
    escena.add(tomo.grupo);
    const ultima = paginas.length - 1;
    const pagina = desdeElFinal ? (deUnaEnUna() ? ultima : ultima - (ultima % 2)) : 0;
    const mia: NonNullable<typeof lectura> = { numero, total, paginas, pagina, giro: null, tomo };
    lectura = mia;
    tomo.hojear(Math.floor(pagina / 2), 0);

    // El mismo punto de lectura para todos: así no salta la vista al cambiar.
    const ojo = new Vector3(4.6, 2.9, 2.2), enAlto = new Vector3(5.3, 2.66, 2.2);
    const deFrente = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(ojo, enAlto, camara.up));
    const enEstante = new Quaternion().setFromEuler(new Euler(0, -Math.PI / 2, 0));
    let corrimiento = 0;
    actuar({
      dura: 7.5, centro: enAlto.clone(), ojo,
      // Abierto, se queda entre las manos hasta que se cierre.
      sostener: 5,
      paso(t) {
        const fuera = suavizar((t - 0.5) / 1) * suavizar((7.2 - t) / 1);
        const abierto = suavizar((t - 1.5) / 0.8) * suavizar((6.2 - t) / 0.7);
        // Grande como para leer: a lo ancho caben dos páginas, o una en vertical.
        const vista_ = 0.98 * camara.aspect * 0.94;
        const talla = Math.min(1.65, vista_ / (ANCHO_PAGINA * (deUnaEnUna() ? 1.08 : 2.1)));
        let hoja = Math.floor(mia.pagina / 2), k = 0;
        if (mia.giro) {
          const avance = suavizar((performance.now() - mia.giro.inicio) / 750);
          const [de, a] = [mia.giro.desde, mia.giro.hacia];
          hoja = Math.min(de, a);
          k = a > de ? avance : 1 - avance;
          if (avance >= 1) {
            hoja = a;
            k = 0;
            mia.giro = null;
          }
        }
        mia.tomo.hojear(hoja, k);
        // En vertical, la vista se desliza a la página que toca.
        const meta = deUnaEnUna() ? (mia.pagina % 2 ? -0.5 : 0.5) * ANCHO_PAGINA * talla : 0;
        corrimiento += (meta - corrimiento) * 0.14;
        tomo.grupo.position.lerpVectors(sitio, enAlto, fuera);
        tomo.grupo.quaternion.slerpQuaternions(enEstante, deFrente, fuera);
        tomo.grupo.translateX(corrimiento * fuera);
        tomo.grupo.rotateX(-0.12 * fuera);
        tomo.grupo.scale.setScalar(1 + (talla - 1) * fuera);
        // Se mueve un poco con la respiración: lo sostienen unas manos.
        tomo.grupo.position.y += Math.sin(t * 1.6) * 0.006 * fuera;
        tomo.abrir(abierto);
        tomo.grupo.updateMatrixWorld();
        const cerca = suavizar((t - 0.2) / 0.7) * suavizar((7.3 - t) / 0.6);
        // Cada mano coge una esquina de abajo: los dedos por detrás de la tapa
        // y el pulgar por delante, sobre el margen. Al pasar la hoja, el pulgar
        // de ese lado la acompaña.
        const pasa = mia.giro ? Math.sin(Math.PI * k) : 0;
        const adelante = mia.giro ? mia.giro.hacia > mia.giro.desde : true;
        for (const [mano, lado] of [[manoJugador!, 1], [manoIzquierda!, -1]] as const) {
          const empuja = lado === (adelante ? 1 : -1) ? pasa : 0;
          const esquina = 0.2 * abierto + 0.02;
          const dorso = tomo.grupo.localToWorld(new Vector3(lado * esquina, -0.208, -0.025));
          const yema = tomo.grupo.localToWorld(new Vector3(lado * (esquina - 0.045 - empuja * 0.09), -0.128 + empuja * 0.03, 0.032 + empuja * 0.07));
          // Dedos hacia arriba y algo hacia dentro, con la palma contra la tapa.
          const giro = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, -1), new Vector3(0, -1, 0)));
          giro.premultiply(inclinado(0, 0, lado * 0.45)).premultiply(tomo.grupo.quaternion);
          mano.mover(dorso, cerca, false, { agarre: 0.04, giro, yema });
        }
      },
      fin() {
        if (lectura === mia) lectura = null;
        escena.remove(tomo.grupo);
        liberar(tomo.grupo);
        tomo.soltar();
        estante.setMatrixAt(n, original);
        estante.instanceMatrix.needsUpdate = true;
      },
    });
    // Viniendo de otro libro, la vista ya estaba asomada.
    if (seguido) escenaActual!.inicio -= 800;
  }

  /** Lo que está a la vista, para los lectores de pantalla. */
  const textoALaVista = () =>
    lectura
      ? lectura.paginas.slice(lectura.pagina, lectura.pagina + (deUnaEnUna() ? 1 : 2)).map((p) => `${p.titulo}. ${p.texto}`).join(" ")
      : "";

  /** Adelante o atrás; al acabarse el libro se deja y se coge el de al lado. */
  function pasarHoja(sentido: 1 | -1): "hoja" | "libro" | null {
    if (!lectura || lectura.giro) return null;
    const salto = deUnaEnUna() ? 1 : 2;
    const destino = lectura.pagina + sentido * salto;
    if (destino < 0 || destino >= lectura.paginas.length) {
      const otro = lectura.numero + sentido;
      if (otro < 0 || otro >= lectura.total) return null;
      leerLibro(otro, lectura.total, sentido < 0);
      return "libro";
    }
    const [desde, hacia] = [Math.floor(lectura.pagina / 2), Math.floor(destino / 2)];
    lectura.pagina = destino;
    if (desde === hacia) return "hoja";
    lectura.giro = { desde, hacia, inicio: performance.now() };
    return "hoja";
  }

  /** Qué hace un toque mientras se lee: la página derecha avanza, la izquierda vuelve, fuera cierra. */
  function tocarLibro(clientX: number, clientY: number): 1 | -1 | 0 {
    if (!lectura) return 0;
    const caja = lienzo.getBoundingClientRect();
    puntero.set(((clientX - caja.left) / caja.width) * 2 - 1, -((clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    const golpe = rayo.intersectObject(lectura.tomo.grupo, true)[0];
    if (!golpe) return 0;
    if (deUnaEnUna()) return puntero.x >= 0 ? 1 : -1;
    return lectura.tomo.grupo.worldToLocal(golpe.point.clone()).x >= 0 ? 1 : -1;
  }

  const leyendo = () => lectura !== null && escenaActual?.sostener !== undefined;

  /** El libro se cierra y vuelve a la estantería. */
  const cerrarLibro = () => {
    if (!leyendo()) return;
    escenaActual!.sostener = undefined;
    escenaActual!.inicio = Math.min(escenaActual!.inicio, performance.now() - 5000);
  };

  /**
   * Alguien llama: se abre la puerta, el vecino se acerca, las manos recogen su
   * regalo, se despide y la puerta se cierra. Nadie sale de la casa.
   */
  function recibirVisita() {
    const visita = vecino!;
    const obsequio = cajaRegalo(Math.random() < 0.5 ? "regalo-rojo" : "regalo-morado");
    escena.add(obsequio.grupo);
    const centro = new Vector3(3.2, 2.3, 10.9);
    let entregado = false;
    actuar({
      dura: 10, centro, ojo: new Vector3(3.2, ALTURA_OJOS, 8.7),
      paso(t) {
        fondo!.puerta!(suavizar((t - 0.9) / 1) * suavizar((9.3 - t) / 1));
        // Llega desde el porche, espera y se vuelve.
        const llega = suavizar((t - 1.4) / 1.8), seVa = suavizar((t - 6.6) / 1.8);
        const z = 14.5 - 3.25 * llega + 3.25 * seVa;
        const andando = (t > 1.4 && t < 3.2) || (t > 6.6 && t < 8.4);
        visita.grupo.visible = t > 1.1 && t < 8.6;
        visita.grupo.position.set(3.2, -0.05, z);
        visita.grupo.rotation.y = Math.PI * (1 - seVa);
        visita.animar(t * 7, andando, 0);
        // Con el regalo, brazos al frente; al despedirse, saluda.
        const entrega = suavizar((t - 4.2) / 1.1);
        const saluda = suavizar((t - 5.6) / 0.3) * suavizar((6.7 - t) / 0.3);
        visita.brazos.forEach((b) => (b.rotation.x = entrega < 1 ? -1.25 * (1 - entrega) : b.rotation.x));
        visita.brazos[1].rotation.z = saluda * (2.4 + Math.sin(t * 11) * 0.35);
        // La caja pasa de sus manos a las tuyas y baja fuera de la vista.
        camara.updateMatrixWorld();
        const suyas = new Vector3(3.2, 1.55, z - 0.55);
        const mias = camara.localToWorld(new Vector3(0, -0.3, -0.95));
        const abajo = camara.localToWorld(new Vector3(0, -1.1, -0.8));
        obsequio.grupo.visible = t > 1.1 && t < 7.4;
        obsequio.grupo.position.lerpVectors(suyas, mias, entrega).lerp(abajo, suavizar((t - 6.4) / 0.9));
        obsequio.grupo.rotation.y = 0.3;
        if (!entregado && t > 5.2) {
          entregado = true;
          alRecibirVisita?.();
        }
        const cerca = suavizar((t - 3.4) / 0.8) * suavizar((7.4 - t) / 0.8);
        const medio = obsequio.grupo.position.clone().setY(obsequio.grupo.position.y + 0.14);
        const lado = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion).multiplyScalar(0.27);
        manoJugador!.mover(medio.clone().add(lado), cerca, false, { agarre: 0.5, volteo: 1.3 });
        manoIzquierda!.mover(medio.sub(lado), cerca, false, { agarre: 0.5, volteo: 1.3 });
      },
      fin() {
        escena.remove(obsequio.grupo);
        obsequio.soltar();
        visita.grupo.visible = false;
        visita.brazos[1].rotation.z = 0;
        fondo!.puerta!(0);
      },
    });
  }
  /**
   * Con el muñeco en las manos, algo se mueve tras el árbol: el de verdad coge
   * un regalo y huye por la puerta. El regalo vuelve solo al rato.
   */
  function robo(muneco: Object3D) {
    const casa = muneco.parent!;
    const [posCasa, giroCasa] = [muneco.position.clone(), muneco.quaternion.clone()];
    escena.attach(muneco);
    const [desde, giro] = [muneco.position.clone(), muneco.quaternion.clone()];
    // El regalo que se lleva: el más a la vista por el lado de la puerta.
    const regalos = (vista?.estado.items ?? [])
      .filter((i) => (REGALOS as readonly string[]).includes(i.tipo))
      .flatMap((i) => {
        const o = objetos.get(i.id)?.objeto.grupo;
        return o ? [{ o, tipo: i.tipo }] : [];
      });
    const sitioDe = (o: Object3D) => new Box3().setFromObject(o).getCenter(new Vector3()).setY(0);
    const presa = regalos.sort((x, y) => sitioDe(y.o).x + sitioDe(y.o).z - sitioDe(x.o).x - sitioDe(x.o).z)[0];
    const botin = presa ? sitioDe(presa.o) : new Vector3(1.4, 0, 1);
    // En brazos lleva una caja igual, algo más grande para que se vea bien.
    const cargado = presa ? cajaRegalo(presa.tipo) : null;
    if (cargado) {
      cargado.grupo.scale.setScalar(2);
      cargado.grupo.position.set(0, 2.25, 1.05);
      cargado.grupo.visible = false;
      bicho!.grupo.add(cargado.grupo);
    }
    const ruta = [
      new Vector3(1.2, 0, -1.9), new Vector3(2.4, 0, -0.7),
      botin.clone().add(new Vector3(0.75, 0, 0.1)),
      new Vector3(3.4, 0, 6.5), new Vector3(3.2, 0, 10.2), new Vector3(3.2, 0, 13.2),
    ];
    // En qué segundo está en cada punto de la ruta.
    const horas = [3.4, 5.2, 7.2, 12.2, 14.8, 17];
    const ojo = new Vector3(-3.3, 3.1, 7.2);
    const centro = desde.clone().setY(desde.y + 0.25);
    const mira = new Vector3();
    let cogido = false;
    actuar({
      dura: 18.6, centro, ojo,
      paso(t) {
        camara.updateMatrixWorld();
        // El muñeco sube a las manos y, al oír ruido, se queda de nuevo en el sofá.
        const sube = suavizar((t - 0.8) / 0.9) * suavizar((3.3 - t) / 0.7);
        const enMano_ = camara.localToWorld(new Vector3(0, -0.26, -0.85));
        muneco.position.lerpVectors(desde, enMano_, sube);
        muneco.quaternion.slerpQuaternions(giro, camara.quaternion, sube);
        muneco.updateMatrixWorld(true);
        const cerca = suavizar((t - 0.2) / 0.6) * suavizar((3.5 - t) / 0.5);
        const derecha = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion);
        const panza = muneco.localToWorld(new Vector3(0, 0.75, 0));
        manoJugador!.mover(panza.clone().addScaledVector(derecha, 0.16), cerca, false, { agarre: 0.55, volteo: 1.3 });
        manoIzquierda!.mover(panza.addScaledVector(derecha, -0.16), cerca, false, { agarre: 0.55, volteo: 1.3 });

        // El ladrón sigue su ruta; a media huida se para a suspirar.
        let i = horas.findIndex((h) => t < h) - 1;
        if (i === -2) i = horas.length - 2;
        const g = bicho!.grupo;
        g.visible = t > 2.7 && t < 17.1;
        if (i < 0) g.position.copy(ruta[0]);
        else {
          // Parado mientras recoge (hasta 8,8) y mientras suspira (hasta 13,4).
          const sale = i === 2 ? 8.8 : i === 3 ? 13.4 : horas[i];
          g.position.lerpVectors(ruta[i], ruta[i + 1], Math.min(1, Math.max(0, t - sale) / (horas[i + 1] - sale)));
        }
        // Asoma desde detrás del árbol.
        g.scale.y = 0.45 + 0.55 * suavizar((t - 2.8) / 0.6);
        const agacha = suavizar((t - 7.1) / 0.6) * suavizar((8.9 - t) / 0.6);
        const suspiro = suavizar((t - 12.2) / 0.5) * suavizar((13.5 - t) / 0.5);
        const quieto_ = t < 3.4 || (t > 7.2 && t < 8.8) || (t > 12.2 && t < 13.4);
        const anda = quieto_ ? 0 : 1;
        const hacia = i < 0 ? ojo : agacha > 0 ? botin : ruta[Math.min(i + 1, ruta.length - 1)];
        g.rotation.y = Math.atan2(hacia.x - g.position.x, hacia.z - g.position.z);
        bicho!.animar(t * PASOS_LADRON, anda, agacha, cogido, suspiro);
        if (!cogido && presa && t > 8) {
          cogido = true;
          presa.o.visible = false;
          cargado!.grupo.visible = true;
        }
        if (cargado) cargado.grupo.position.y = 2.15 - agacha * 0.9;
        // La vista pasa del muñeco a lo que se mueve tras el árbol, y lo sigue.
        mira.copy(g.position).setY(1.7);
        centro.copy(desde).setY(desde.y + 0.25).lerp(mira, suavizar((t - 2.6) / 0.6));
        fondo!.puerta!(suavizar((t - 14) / 0.8) * suavizar((18 - t) / 0.8));
      },
      fin() {
        casa.add(muneco);
        muneco.position.copy(posCasa);
        muneco.quaternion.copy(giroCasa);
        bicho!.grupo.visible = false;
        fondo!.puerta!(0);
        if (!presa) return;
        bicho!.grupo.remove(cargado!.grupo);
        cargado!.soltar();
        // Vuelve a su sitio bajo el árbol: no se pierde nada de lo decorado.
        window.setTimeout(() => {
          presa.o.visible = true;
          const magia = confeti(botin.clone().setY(0.4), 70);
          escena.add(magia.grupo);
          estallidos.push({ fiesta: magia, inicio: performance.now() });
        }, 2500);
      },
    });
  }

  /** La puerta se abre, bailan a la vista y se marchan por donde vinieron. */
  function recibirDuendes() {
    actuar({
      dura: BAILE.dura, centro: new Vector3(3, 0.9, 8.8), ojo: new Vector3(0.3, 2.7, 5.2),
      paso: (t) => fondo!.puerta!(duendes!.animar(t)),
      fin() {
        duendes!.grupo.visible = false;
        fondo!.puerta!(0);
      },
    });
  }
  let alRecibirVisita: (() => void) | null = null;
  const conVisita = (recibir: () => void) => void (alRecibirVisita = recibir);
  /** Avisa al empezar y al acabar el mimo con su fiesta. */
  const conFiesta = (avisar: (activa: boolean) => void) => void (alCambiarFiesta = avisar);

  /**
   * Las manos cogen la taza, se sopla, se bebe echando la cabeza atrás y se
   * deja donde estaba.
   */
  function beber(taza: Object3D) {
    const datos = taza.userData.taza as { llenar: (n: number) => void; sorbos: number; alto: number; radio: number };
    const casa = taza.parent!;
    const [posCasa, giroCasa] = [taza.position.clone(), taza.quaternion.clone()];
    escena.attach(taza);
    const [desde, giro] = [taza.position.clone(), taza.quaternion.clone()];
    const centro = desde.clone().setY(desde.y + datos.alto);
    // En la mesita se mira desde arriba; en la estantería, casi de frente.
    const enAlto = desde.y > 1.6;
    const ojo = asomarse(centro, enAlto ? 1.05 : 0.95, enAlto ? 0.35 : 0.95, enAlto ? new Vector3(-1, 0, 0) : undefined);
    const antes = datos.sorbos;
    actuar({
      dura: 7.4, centro, ojo,
      paso(t) {
        const subir = suavizar((t - 1.5) / 1) * suavizar((6.3 - t) / 1);
        const aLaBoca = suavizar((t - 3.2) / 0.8) * suavizar((5.6 - t) / 0.6);
        // Al beber se echa un poco la cabeza atrás.
        camara.rotateX(0.2 * aLaBoca);
        camara.updateMatrixWorld();
        const soplo = t > 2.5 && t < 3.2 ? Math.sin((t - 2.5) * 9) * 0.008 : 0;
        const enMano_ = camara.localToWorld(new Vector3(0, -0.29 + 0.08 * aLaBoca + soplo, -0.66 + 0.1 * aLaBoca));
        const girada = camara.quaternion.clone().multiply(inclinado(0.12 + 0.85 * aLaBoca, -0.12 * (1 - aLaBoca)));
        taza.position.lerpVectors(desde, enMano_, subir);
        taza.position.y += Math.sin(Math.PI * subir) * 0.07;
        taza.quaternion.slerpQuaternions(giro, girada, subir);
        if (antes > 0) datos.llenar((antes - suavizar((t - 3.9) / 1.3)) / 4);
        taza.updateMatrixWorld(true);
        const cerca = suavizar((t - 0.6) / 0.8) * suavizar((7.3 - t) / 0.8);
        // Las palmas van siempre por fuera: la derecha coge el asa y la
        // izquierda abraza el otro costado cuando la taza ya está en alto.
        const panza = taza.localToWorld(new Vector3(0, datos.alto * 0.35, 0));
        const derecha = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion);
        const abraza = cerca * suavizar((t - 1.7) / 0.6) * suavizar((6.1 - t) / 0.5);
        manoJugador!.mover(panza.clone().addScaledVector(derecha, datos.radio + 0.072), cerca, false, { volteo: 1.4, agarre: 0.72 });
        manoIzquierda!.mover(panza.addScaledVector(derecha, -(datos.radio + 0.024)), abraza, false, { volteo: 1.4, agarre: 0.5 });
      },
      fin() {
        casa.add(taza);
        taza.position.copy(posCasa);
        taza.quaternion.copy(giroCasa);
        datos.sorbos = Math.max(0, antes - 1);
        datos.llenar(datos.sorbos / 4);
        // Vacía: al rato ya hay otra servida.
        if (!datos.sorbos) window.setTimeout(() => datos.llenar((datos.sorbos = 4) / 4), 2500);
      },
    });
    return antes;
  }

  /**
   * Las manos levantan la tapa de un regalo del árbol y de dentro sube su foto
   * (o un detalle, si no tiene).
   */
  function abrirRegalo(id: string): string | undefined {
    const regalo = objetos.get(id);
    if (!regalo || escenaActual || !vista) return;
    const original = regalo.objeto.grupo;
    original.updateWorldMatrix(true, true);
    const limites = new Box3().setFromObject(original);
    const donde = limites.getCenter(new Vector3()).setY(limites.min.y);
    if (Math.hypot(donde.x - ojos.x, donde.z - ojos.z) > 4.8) return "Acércate un poco más";
    const tipo = vista.estado.items.find((i) => i.id === id)?.tipo ?? "regalo-rojo";
    // Sin foto propia, dentro va la misma que trae Papá Noel.
    const caja = cajaRegalo(tipo, vista.estado.config.regalos?.[id] || vista.estado.config.regalo);
    caja.grupo.position.copy(donde);
    escena.add(caja.grupo);
    original.visible = false;
    const centro = donde.clone().setY(donde.y + caja.alto);
    const ojo = asomarse(centro, 1.0, 0.85);
    // Girado igual que el que estaba bajo el árbol.
    original.children[0]?.getWorldQuaternion(caja.grupo.quaternion);
    let abierto = false;
    actuar({
      dura: 5.2, centro: centro.clone().setY(centro.y + 0.18), ojo,
      paso(t) {
        const tapa = suavizar((t - 1.1) / 1);
        const sube = suavizar((t - 1.9) / 1.3);
        caja.abrir(tapa, sube);
        if (!abierto && t > 1.6) {
          abierto = true;
          const fiesta = confeti(centro.clone().setY(centro.y + 0.05));
          fiesta.grupo.scale.setScalar(0.6);
          escena.add(fiesta.grupo);
          estallidos.push({ fiesta, inicio: performance.now() });
          alAbrirRegalo?.();
        }
        caja.grupo.updateMatrixWorld(true);
        const derecha = new Vector3(1, 0, 0).applyQuaternion(camara.quaternion).setY(0).normalize();
        const cerca = suavizar((t - 0.2) / 0.8) * suavizar(((caja.bolsa ? 4.3 : 3.4) - t) / 0.8);
        const costado = caja.ancho * 0.55;
        if (caja.bolsa) {
          // La izquierda sujeta la bolsa; la derecha entra por la boca, agarra
          // lo que hay dentro y lo saca.
          manoIzquierda!.mover(caja.grupo.localToWorld(new Vector3(0, caja.alto * 0.6, 0)).addScaledVector(derecha, -costado), cerca, false, { volteo: 1.3, agarre: 0.65 });
          const mete = suavizar((t - 1) / 0.8);
          const dentro = donde.clone().setY(donde.y + caja.alto + 0.16 - mete * 0.3);
          const agarrado = caja.agarre().addScaledVector(derecha, 0.03);
          manoJugador!.mover(dentro.lerp(agarrado, suavizar((t - 1.8) / 0.3)), cerca, false, { picado: 1.15, volteo: 0.5, agarre: t < 1.65 ? 0.1 : 0.85 });
        } else {
          const borde = caja.tapa.localToWorld(new Vector3(0, 0.03, 0));
          manoJugador!.mover(borde.clone().addScaledVector(derecha, costado), cerca, false, { volteo: 1.25, agarre: 0.68 });
          manoIzquierda!.mover(borde.addScaledVector(derecha, -costado), cerca, false, { volteo: 1.25, agarre: 0.68 });
        }
      },
      fin() {
        escena.remove(caja.grupo);
        caja.soltar();
        original.visible = true;
      },
    });
    return "¡Sorpresa!";
  }
  let alAbrirRegalo: (() => void) | null = null;
  const conRegalo = (sonar: () => void) => void (alAbrirRegalo = sonar);

  function llegaSanta() {
    if (!noelNuevo || (noel && !noel.seVa)) return false;
    noel = { inicio: performance.now(), seVa: false };
    noelNuevo.userData.hollin = false;
    noelNuevo.visible = false;
    return true;
  }
  const despedirSanta = () => {
    if (noel && !noel.seVa) noel = { inicio: performance.now(), seVa: true };
  };

  function animarSorpresas() {
    const ahora = performance.now();
    for (let i = estallidos.length - 1; i >= 0; i--) {
      const { fiesta, inicio } = estallidos[i];
      if (!fiesta.animar((ahora - inicio) / 1000)) {
        escena.remove(fiesta.grupo);
        estallidos.splice(i, 1);
      }
    }
    if (noel && noelNuevo) {
      const t = (ahora - noel.inicio) / 1000;
      // 0 = agachado dentro del hogar; 1 = de pie en la sala.
      const salida = noel.seVa ? 1 - suavizar(t / 1.2) : suavizar((t - 0.45) / 1.8);
      if (!noelNuevo.userData.hollin) {
        noelNuevo.userData.hollin = true;
        const nube = confeti(new Vector3(3, 0.5, -1.9), 70, VIRUTA_HOLLIN);
        escena.add(nube.grupo);
        estallidos.push({ fiesta: nube, inicio: ahora });
      }
      noelNuevo.visible = noel.seVa || t > 0.45;
      const paso = Math.sin(salida * Math.PI * 3);
      noelNuevo.position.set(3, Math.abs(paso) * 0.12, -2.12 + salida * 1.17);
      // Sale encogido por el hueco y se va estirando.
      noelNuevo.scale.set(0.3 + 0.7 * salida, 0.22 + 0.78 * suavizar((salida - 0.35) / 0.65) + 0.12 * salida, 0.3 + 0.7 * salida);
      noelNuevo.scale.y = Math.min(1 + Math.sin(salida * Math.PI) * 0.06, noelNuevo.scale.y);
      noelNuevo.rotation.set(0.45 * (1 - salida), Math.atan2(ojos.x - 3, ojos.z + 0.95) * salida, paso * 0.07);
      if (!noel.seVa && salida === 1 && !noelNuevo.userData.aterrizado) {
        noelNuevo.userData.aterrizado = true;
        const fiesta = confeti(new Vector3(3, 0.3, -0.7), 140);
        escena.add(fiesta.grupo);
        estallidos.push({ fiesta, inicio: ahora });
      }
      if (noel.seVa && t > 1.25) {
        noel = null;
        noelNuevo.visible = false;
      }
    }
    // Los cuadros tocados se balancean y se van quedando quietos.
    for (let i = mecidos.length - 1; i >= 0; i--) {
      const { objeto, inicio } = mecidos[i];
      const t = (ahora - inicio) / 1000;
      objeto.rotation.z = t > 2.5 ? 0 : Math.sin(t * 9) * 0.13 * Math.exp(-t * 1.8);
      if (t > 2.5) mecidos.splice(i, 1);
    }
  }
  const mecidos: { objeto: Object3D; inicio: number }[] = [];

  /** Sentarse en el sofá que se tocó. */
  function sentarse(clientX: number, clientY: number): boolean {
    if (!caminante || !fondo) return false;
    tocar(clientX, clientY);
    let o: Object3D | null = rayo.intersectObjects([fondo.grupo, fondo.frente], true).find((t) => !(t.object instanceof Points))?.object ?? null;
    while (o && !o.userData.asiento) o = o.parent;
    const sofa = o?.userData.asiento as { rumbo: number; sitios: { x: number; z: number }[] } | undefined;
    if (!sofa) return false;
    // El sitio más cercano a donde se tocó.
    const lejos = (p: { x: number; z: number }) => Math.hypot(p.x - puntoTocado.x, p.z - puntoTocado.z);
    const sitio = sofa.sitios.reduce((mejor, p) => (lejos(p) < lejos(mejor) ? p : mejor));
    if (Math.hypot(sitio.x - ojos.x, sitio.z - ojos.z) > 5) return false;
    // Cambiando de sitio, el cuerpo también se desliza en vez de saltar.
    if (caminante.asiento) sentado = false;
    caminante.asiento = { ...sitio, rumbo: sofa.rumbo, volver: caminante.asiento?.volver ?? caminante.postura };
    caminante.postura = { ...caminante.postura, rumbo: sofa.rumbo, cabeceo: -0.18 };
    return true;
  }

  const encenderTele = (si: boolean) => {
    fondo?.rincon?.encender(si);
    pendiente = true;
  };

  function capturar(): Promise<Blob> {
    const actual = vista;
    if (actual) actualizar({ ...actual, seleccion: null });
    pintar();
    // toBlob copia lo dibujado en este instante, antes de volver a resaltar.
    const foto = new Promise<Blob>((resolver, rechazar) => {
      lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error("No se pudo capturar el árbol"))), "image/png");
    });
    if (actual) actualizar(actual);
    return foto;
  }

  function destruir() {
    observador.disconnect();
    render.setAnimationLoop(null);
    [...objetos.keys()].forEach(quitar);
    decorado.traverse((o) => o instanceof InstancedMesh && o.dispose());
    escena.environment?.dispose();
    composicion?.passes.forEach((p) => p.dispose());
    composicion?.dispose();
    render.dispose();
  }

  const ramaDe = (id: string) => objetos.get(id)?.colocacion?.anclaje.id;

  return { actualizar, localizar, tocar, usar, sentarse, abrirRegalo, despedirSanta, ponerFrases, leyendo, pasarHoja, tocarLibro, textoALaVista, cerrarLibro, conVisita, conFiesta, conTalla, conRegalo, encenderTele, capturar, destruir, girar, acercar, restablecer, lado, ramaDe, info: () => render.info };
}

export type Motor = ReturnType<typeof crearMotor>;
