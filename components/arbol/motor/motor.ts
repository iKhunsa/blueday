// Renderizador: cámara, luz, calidad y actualización incremental de la escena.
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, InstancedMesh, Mesh,
  Euler, Matrix4, MeshBasicMaterial, Object3D, PCFShadowMap, Points, Quaternion, PerspectiveCamera, Plane, PointLight, Ray, Raycaster, Scene,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { andar, mirar, type Paso, type Postura } from "@/lib/arbol/caminar";
import { colocar, cuelga, type Bola, type Colocacion } from "@/lib/arbol/colocacion";
import type { Apoyo, Estado, Pieza, Punto, Trazo } from "@/lib/arbol/estado";
import { alLienzo } from "@/lib/arbol/superficie";
import { apoyoDe, lineaDe } from "@/lib/arbol/trayectorias";
import { follaje } from "@/lib/arbol/voxel/follaje";
import { ALTURA_OJOS } from "@/lib/arbol/unidades";
import { arbol } from "./arbol3d";
import { agrupar, type Foco } from "./brillos";
import { entornoCalido, etalonaje, INTENSIDAD_INDIRECTA } from "./ambiente";
import { brazo } from "./brazo";
import { hornearLuz, LUZ_ARBOL } from "./luzArbol";
import { liberar, pieza, punta, tramo, type Objeto } from "./colgantes";
import { escenario, type Escenario3D } from "./decorado";
import { capaDepuracion, depurando } from "./depurar";
import { MATERIAL_ELEGIDO, MATERIAL_VOXEL } from "./malla";

export type Vista = {
  estado: Estado;
  seleccion: string | null;
  /** Pieza que se está arrastrando y trazo que se está dibujando. */
  arrastrada: Pieza | null;
  borrador: Omit<Trazo, "id"> | null;
};

export type Toque = { punto: Punto; pieza: string | null; trazo: string | null; lado: number; apoyo: Apoyo | null };

export type Calidad = "baja" | "media" | "alta";
const PERFILES: Record<Calidad, { dpr: number; sombra: number; bloom: boolean; reflejos: boolean; fps: number }> = {
  baja: { dpr: 1, sombra: 0, bloom: false, reflejos: false, fps: 24 },
  media: { dpr: 1.25, sombra: 1024, bloom: true, reflejos: true, fps: 60 },
  alta: { dpr: 1.75, sombra: 2048, bloom: true, reflejos: true, fps: 60 },
};

export const calidadGuardada = (): Calidad => {
  const v = localStorage.getItem("arbol-calidad");
  return v === "baja" || v === "alta" ? v : "media";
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
  sensibilidad: number;
  invertirY: boolean;
  balanceo: boolean;
  /** Altura y velocidad del salto. */
  salto: { y: number; v: number };
  /** Sentado en un sofá; `volver` es dónde se estaba de pie. */
  asiento: { x: number; z: number; rumbo: number; volver: Postura } | null;
  /** Aviso de sonidos: pisada o aterrizaje. */
  alSonar?: (que: "paso" | "aterrizaje") => void;
};

export const crearCaminante = (): Caminante => ({
  postura: { x: 0, z: 7.5, rumbo: 0, cabeceo: -0.05 },
  pasos: new Set(),
  sensibilidad: 1,
  invertirY: false,
  balanceo: true,
  salto: { y: 0, v: 0 },
  asiento: null,
});

export function saltar(c: Caminante): boolean {
  if (c.asiento) {
    levantarse(c);
    return false;
  }
  if (c.salto.y > 0) return false;
  c.salto.v = 4.6;
  return true;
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
  const render = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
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
  const lamparas = caminante ? [punto("#f1b56b", -4.5, 4.5, 7, 12), punto("#f1b56b", 4.5, 4.5, 6, 12), punto("#f1b56b", 4.5, 4.5, 0, 11)] : [];
  lamparas.forEach((l) => (l.intensity = 16));

  const decorado = new Group();
  const colgado = new Group();
  escena.add(camara, cielo, sol, relleno, contraluz, ...lamparas, decorado, colgado);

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
  let claveFondo = "";
  let luzApagada = false;
  let brilloArbol = 0;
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
  /** Segundos de transición suave al sentarse o levantarse. */
  let suave = 0;
  let sentado = false;
  const ojos = new Vector3(0, ALTURA_OJOS, 7.5);
  const manoJugador = caminante ? brazo(camara) : null;
  let caricia: { inicio: number; gato: Object3D } | null = null;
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

  const pintar = () => (composicion ? composicion.render() : render.render(escena, camara));

  const colocarCamara = () => {
    if (caminante) return;
    const d = DISTANCIA * acercamiento;
    camara.position.set(0, MIRA.y + (1.35 * d) / DISTANCIA, d);
    camara.lookAt(MIRA);
  };
  colocarCamara();

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
  render.setAnimationLoop((ms) => {
    const t = ms / 1000;
    const dt = Math.min(0.05, t - antes);
    // En calidad baja se dibuja menos veces por segundo.
    if (!pendiente && t - antes < 1 / perfil.fps - 0.002) return;
    antes = t;
    pendiente = false;
    if (caminante && fondo) {
      const { salto, asiento } = caminante;
      // Sentado, cualquier paso levanta.
      if (asiento && caminante.pasos.size) levantarse(caminante);
      const previa = caminante.postura;
      if (!caminante.asiento && !caricia) caminante.postura = andar(previa, caminante.pasos, dt, fondo.zona, radioTronco);
      const andando = previa !== caminante.postura;
      if (andando) {
        if (caminante.balanceo && !quieto.matches) balanceo += dt * 8;
        pisadas += dt;
        if (pisadas > 0.38 && !salto.y) {
          pisadas = 0;
          caminante.alSonar?.("paso");
        }
      }
      if (salto.y > 0 || salto.v > 0) {
        salto.v -= 14 * dt;
        salto.y = Math.max(0, salto.y + salto.v * dt);
        if (!salto.y) {
          salto.v = 0;
          caminante.alSonar?.("aterrizaje");
        }
      }
      if (sentado !== Boolean(caminante.asiento)) {
        sentado = !sentado;
        suave = quieto.matches ? 0 : 0.7;
      }
      const p = caminante.postura, s = caminante.asiento;
      const meta = s
        ? new Vector3(s.x, ALTURA_SENTADO, s.z)
        : new Vector3(p.x, ALTURA_OJOS + Math.sin(balanceo) * 0.035 + salto.y, p.z);
      suave = Math.max(0, suave - dt);
      ojos.lerp(meta, suave ? Math.min(1, dt * 7) : 1);
      camara.position.copy(ojos);
      camara.rotation.set(p.cabeceo, p.rumbo, 0, "YXZ");
      if (caricia) acariciando((performance.now() - caricia.inicio) / 1000);
    }
    // La vista previa se ajusta a la rama sin saltos.
    if (destino) destino.grupo.position.lerp(destino.pos, quieto.matches ? 1 : Math.min(1, dt * 18));
    const reloj = quieto.matches ? 0 : t;
    avanzarGestos();
    // La luz de las bombillas sube y baja despacio.
    const { luzFuerza } = LUZ_ARBOL;
    luzFuerza.value += (brilloArbol * (1 + (quieto.matches ? 0 : 0.07 * Math.sin(t * 0.9))) - luzFuerza.value) * Math.min(1, dt * 3);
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
      const sobra = Math.max(1, FORMATO / camara.aspect);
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

    const fondoNuevo = config.escena;
    if (fondoNuevo !== claveFondo) {
      claveFondo = fondoNuevo;
      if (fondo) decorado.remove(fondo.grupo, fondo.frente);
      fondo = escenario(config.escena);
      fondo.frente.visible = caminante !== undefined;
      decorado.add(fondo.grupo, fondo.frente);
      escena.background = new Color(config.escena === "sala" ? "#2a1418" : "#0b1c3a");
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
    // Al aire libre la luz es de luna: fría y más baja, o la nieve se quema.
    const fuera = config.escena === "noche";
    cielo.color.set(fuera ? "#d3e2f0" : "#ffe2a6");
    sol.color.set(fuera ? "#bcd2ee" : "#ffd9ab");
    cielo.intensity = ((noche ? 0.3 : 0.55) + (caminante ? 0.35 : 0)) * (fuera ? 0.8 : 1);
    sol.intensity = (noche ? 0.75 : 1.45) * (fuera ? 0.6 : 1);
    // Interruptor de la sala: a oscuras quedan la luna, la chimenea y las luces del árbol.
    const apagada = !fuera && config.luz === false;
    if (apagada) {
      cielo.intensity *= 0.24;
      sol.intensity *= 0.1;
    }
    relleno.intensity = apagada ? 0.02 : 0.25;
    lamparas.forEach((l) => (l.intensity = apagada ? 0 : 16));
    if (perfil.reflejos) escena.environmentIntensity = INTENSIDAD_INDIRECTA * (apagada ? 0.4 : 1);
    fondo?.pulsar?.(!apagada);
    if (luzApagada !== apagada) {
      luzApagada = apagada;
      sombras = true;
    }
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
      poner(dato.id, arbolDe + config.encendido + dato.estilo + dato.a + dato.puntos.length + dato.puntos[0], () => tramo(dato, config, config.encendido));
    }
    if (nueva.borrador) {
      const b = nueva.borrador;
      poner("borrador", String(b.puntos.length), () => tramo(b, config, config.encendido));
    }
    if (config.punta) {
      const tipo = config.punta;
      poner("punta", arbolDe + tipo + config.encendido, () => punta(tipo, config, config.encendido));
    }
    for (const id of [...objetos.keys()]) if (!vivos.has(id)) {
      quitar(id);
      sombras = true;
    }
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
    // A oscuras destacan más.
    // Bañan la sala; el detalle entre las ramas lo pone la luz horneada.
    const fuerza = apagada ? 1.7 : 0.9;
    focos.forEach((luz, i) => {
      const mancha = manchas[i];
      luz.intensity = mancha ? fuerza * Math.min(1, 0.35 + mancha.cuantos / 14) : 0;
      if (mancha) {
        const radio = Math.hypot(mancha.pos.x, mancha.pos.z) || 1;
        luz.position.set(mancha.pos.x * (1 + 0.7 / radio), mancha.pos.y - 0.3, mancha.pos.z * (1 + 0.7 / radio));
        luz.color.copy(mancha.color);
      }
    });
    const [x, y, z] = follaje(config).copa;
    estrella.position.set(x, y + 0.2, z + 0.9);
    estrella.intensity = config.punta ? (apagada ? 1.8 : 1) * (config.encendido ? 1.2 : 1) : 0;
  }

  function girar(radianes: number) {
    torno += radianes;
    colgado.rotation.y = torno;
    LUZ_ARBOL.luzGiro.value = torno;
    if (arbolActual) arbolActual.rotation.y = torno;
    render.shadowMap.needsUpdate = true;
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
    const tocados = rayo.intersectObjects([fondo.grupo, fondo.frente, ...(arbolActual ? [arbolActual] : [])], true);
    // El cristal y los halos no estorban.
    const primero = tocados.find((t) => !(t.object instanceof Points));
    return primero ? buscar(primero.object, "accion") : null;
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

  let enMano: number | null = null;
  let ocupado = false;
  let sorbos = 4;

  async function beber() {
    const { grupo, llenar } = fondo!.taza!;
    coger(grupo);
    await mover(grupo, new Vector3(0.03, -0.24, -0.55), inclinado(0.15, -0.3), 0.55);
    await esperar(350);
    await mover(grupo, new Vector3(0, -0.17, -0.44), inclinado(0.95), 0.5);
    sorbos--;
    llenar(sorbos / 4);
    await esperar(900);
    await mover(grupo, new Vector3(0.03, -0.24, -0.55), inclinado(0.15, -0.3), 0.45);
    await devolver(grupo);
    // La siguiente vez que se vacíe, ya estará servida otra.
    if (!sorbos) {
      await esperar(1500);
      llenar((sorbos = 4) / 4);
    }
  }

  /**
   * Usa lo que se tocó. `aviso` es la pista para quien juega; `cinta`, el casete
   * que acaba de entrar en la videocasetera.
   */
  async function usar(accion: string): Promise<{ aviso?: string; cinta?: number; hecho?: "gato" | "taza" }> {
    const rincon = fondo?.rincon, mug = fondo?.taza;
    if (ocupado || !rincon || !mug) return {};
    const objetivo = accion === "gato" ? fondo!.grupo.getObjectByName("gato") : undefined;
    const sitio = accion === "taza" ? mug.grupo : accion === "gato" ? objetivo : rincon.grupo;
    const donde = new Vector3(accion === "gato" ? -5.45 : 0, 0, accion === "gato" ? 3.5 : 0);
    if (accion !== "gato" && sitio) sitio.getWorldPosition(donde);
    if (Math.hypot(donde.x - camara.position.x, donde.z - camara.position.z) > 4.8) return { aviso: "Acércate un poco más" };

    if (accion === "gato") {
      if (caricia || !objetivo) return {};
      caricia = { inicio: performance.now(), gato: objetivo };
      fondo!.acariciar?.();
      return { hecho: "gato", aviso: "Prrrr…" };
    }
    ocupado = true;
    try {
      if (accion === "taza") {
        void beber().finally(() => (ocupado = false));
        return { hecho: "taza", aviso: sorbos === 1 ? "Te acabaste la chocolatada" : "Mmm, chocolatada caliente" };
      }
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
      if (accion !== "taza") ocupado = false;
    }
  }

  /** La cara se acerca al gato y la mano recorre de la cabeza al lomo. */
  function acariciando(t: number) {
    const DURA = 5;
    if (t >= DURA || !manoJugador) {
      caricia = null;
      manoJugador?.ocultar();
      return;
    }
    const gato = caricia!.gato;
    const centro = gato.localToWorld(new Vector3(0.02, 0.24, 0.05));
    // Se asoma desde donde esté, siempre por delante del sofá.
    const hacia = ojos.clone().sub(centro).setY(0).normalize();
    const frente = new Vector3(0, 0, 1).applyQuaternion(gato.getWorldQuaternion(new Quaternion()));
    if (hacia.dot(frente) < 0.35) hacia.copy(frente);
    const posicion = centro.clone().addScaledVector(hacia, 0.82).setY(centro.y + 0.78);
    const mira = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(posicion, centro, camara.up));
    const suavizar = (k: number) => {
      const c = Math.max(0, Math.min(1, k));
      return c * c * (3 - 2 * c);
    };
    const peso = suavizar(t / 0.8) * suavizar((DURA - t) / 0.8);
    camara.position.lerp(posicion, peso);
    camara.quaternion.slerp(mira, peso);
    // Tres pasadas: apoyada de la cabeza al lomo y vuelta por el aire.
    const fase = (Math.max(0, t - 0.8) / 1.15) % 1;
    const ida = suavizar(fase / 0.72), vuelta = suavizar((fase - 0.72) / 0.28);
    const x = 0.17 - 0.33 * (ida - vuelta);
    const contacto = gato.localToWorld(new Vector3(x, 0.335 + Math.max(0, x) * 0.2 + Math.sin(vuelta * Math.PI) * 0.09, 0.05));
    manoJugador.mover(contacto, suavizar((t - 0.15) / 0.75) * suavizar((DURA - 0.1 - t) / 0.7));
  }

  /** Sentarse en el sofá que se tocó. */
  function sentarse(clientX: number, clientY: number): boolean {
    if (!caminante || !fondo) return false;
    tocar(clientX, clientY);
    let o: Object3D | null = rayo.intersectObjects([fondo.grupo, fondo.frente], true).find((t) => !(t.object instanceof Points))?.object ?? null;
    while (o && !o.userData.asiento) o = o.parent;
    const sitio = o?.userData.asiento as { x: number; z: number; rumbo: number } | undefined;
    if (!sitio || Math.hypot(sitio.x - camara.position.x, sitio.z - camara.position.z) > 5) return false;
    caminante.asiento = { ...sitio, volver: caminante.asiento?.volver ?? caminante.postura };
    caminante.postura = { ...caminante.postura, rumbo: sitio.rumbo, cabeceo: -0.18 };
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

  return { actualizar, localizar, tocar, usar, sentarse, encenderTele, capturar, destruir, girar, acercar, lado, ramaDe, info: () => render.info };
}

export type Motor = ReturnType<typeof crearMotor>;
