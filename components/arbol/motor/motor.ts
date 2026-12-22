// Renderizador: cámara, luz, calidad y actualización incremental de la escena.
import {
  ACESFilmicToneMapping, BoxGeometry, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, InstancedMesh, Mesh,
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
import { cincel } from "./talla";
import { VIRUTA, confeti, leno, nuez, personaje, ribete, santa } from "./sorpresas";
import { hornearLuz, LUZ_ARBOL } from "./luzArbol";
import { colocarModelo, liberar, pieza, punta, tramo, type Objeto } from "./colgantes";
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
  /** Un gesto en curso: la cámara se asoma y la mano hace algo. */
  type Escena = { inicio: number; dura: number; ojo: Vector3; centro: Vector3; paso: (t: number) => void; fin?: () => void };
  let escenaActual: Escena | null = null;
  const yo = caminante ? personaje() : null;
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
  const estallidos: { fiesta: ReturnType<typeof confeti>; inicio: number; premio?: Object3D }[] = [];
  let puntoTocado = new Vector3();
  let objetoTocado: Object3D | null = null;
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
      if (!caminante.asiento && !escenaActual) caminante.postura = andar(previa, caminante.pasos, dt, fondo.zona, radioTronco);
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
      vestir(andando, dt);
      if (escenaActual) actuarEscena();
    }
    // La vista previa se ajusta a la rama sin saltos.
    if (destino) destino.grupo.position.lerp(destino.pos, quieto.matches ? 1 : Math.min(1, dt * 18));
    const reloj = quieto.matches ? 0 : t;
    avanzarGestos();
    animarSorpresas();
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
    cielo.intensity = (noche ? 0.3 : 0.55) + (caminante ? 0.35 : 0);
    sol.intensity = noche ? 0.75 : 1.45;
    // Interruptor de la sala: a oscuras quedan la luna, la chimenea y las luces del árbol.
    const apagada = config.luz === false;
    if (apagada) {
      cielo.intensity *= 0.24;
      sol.intensity *= 0.1;
    }
    relleno.intensity = apagada ? 0.02 : 0.25;
    lamparas.forEach((l) => (l.intensity = apagada ? 0 : 16));
    if (perfil.reflejos) escena.environmentIntensity = INTENSIDAD_INDIRECTA * (apagada ? 0.4 : 1);
    fondo?.pulsar?.(!apagada);
    fondo?.lampara?.(config.lampara !== false);
    fondo?.grupo.traverse((o) => o.userData.cuadro && o.userData.foto(config.cuadros?.[o.userData.cuadro]));
    fondo?.frente.traverse((o) => o.userData.cuadro && o.userData.foto(config.cuadros?.[o.userData.cuadro]));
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
    estrella.intensity = config.punta && !estrellaQuitada ? (apagada ? 1.8 : 1) * (config.encendido ? 1.2 : 1) : 0;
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
    cima.visible = Boolean(vista?.estado.config.punta);
    const tocables = [fondo.grupo, fondo.frente, ...(arbolActual ? [arbolActual] : []), ...(cima.visible ? [cima] : []),
      ...(noelNuevo?.visible ? [noelNuevo] : [])];
    // El cristal y los halos no estorban.
    const primero = rayo.intersectObjects(tocables, true).find((t) => !(t.object instanceof Points));
    if (!primero) return null;
    puntoTocado = primero.point.clone();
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
  async function usar(accion: string): Promise<Resultado> {
    const rincon = fondo?.rincon, mug = fondo?.taza;
    if (ocupado || escenaActual || !rincon || !mug) return {};
    const lejos = accion !== "santa" && Math.hypot(puntoTocado.x - ojos.x, puntoTocado.z - ojos.z) > 4.8;
    if (lejos) return { aviso: "Acércate un poco más" };
    const config = vista!.estado.config;

    if (accion === "gato") {
      const gato = fondo!.grupo.getObjectByName("gato");
      if (!gato) return {};
      acariciarGato(gato);
      fondo!.acariciar?.();
      return { hecho: "gato", aviso: "Prrrr…" };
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
      caminante!.gorro = !caminante!.gorro;
      return { hecho: "perchero", aviso: caminante!.gorro ? "Te pusiste el gorro" : "Dejaste el gorro" };
    }
    if (accion === "lampara") return { hecho: "lampara", cambio: { lampara: config.lampara === false } };
    if (accion === "cuadro") {
      mecidos.push({ objeto: objetoTocado!, inicio: performance.now() });
      return { hecho: "cuadro", cuadro: objetoTocado!.userData.cuadro };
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

  const suavizar = (k: number) => {
    const c = Math.max(0, Math.min(1, k));
    return c * c * (3 - 2 * c);
  };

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
    const { rumbo, cabeceo } = caminante.postura, sentadoAhora = Boolean(caminante.asiento);
    zancada += andando ? dt * 9 : 0;
    yo.grupo.position.set(ojos.x, sentadoAhora ? 0 : caminante.salto.y, ojos.z);
    yo.grupo.rotation.y = (caminante.asiento?.rumbo ?? rumbo) + Math.PI;
    yo.animar(zancada, andando, sentadoAhora);
    const atras = new Vector3(Math.sin(rumbo), 0, Math.cos(rumbo)).multiplyScalar(2.8 * Math.cos(cabeceo));
    const lado = new Vector3(Math.cos(rumbo), 0, -Math.sin(rumbo)).multiplyScalar(0.55);
    camara.position.add(atras).add(lado);
    camara.position.y += 0.45 - Math.sin(cabeceo) * 2.8;
    // Sin salirse de la sala.
    camara.position.x = Math.max(-6.6, Math.min(6.6, camara.position.x));
    camara.position.z = Math.max(-2.35, Math.min(10.6, camara.position.z));
    camara.position.y = Math.max(0.5, Math.min(6.9, camara.position.y));
  }

  function actuarEscena() {
    const e = escenaActual!;
    const t = (performance.now() - e.inicio) / 1000;
    if (t >= e.dura || !manoJugador) {
      escenaActual = null;
      manoJugador?.ocultar();
      manoIzquierda?.ocultar();
      e.fin?.();
      return;
    }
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
    const centro = gato.localToWorld(new Vector3(0.02, 0.24, 0.05));
    const frente = new Vector3(0, 0, 1).applyQuaternion(gato.getWorldQuaternion(new Quaternion()));
    actuar({
      dura: 5, centro, ojo: asomarse(centro, 0.82, 0.78, frente),
      paso(t) {
        // Tres pasadas: apoyada de la cabeza al lomo y vuelta por el aire.
        const fase = (Math.max(0, t - 0.8) / 1.15) % 1;
        const ida = suavizar(fase / 0.72), vuelta = suavizar((fase - 0.72) / 0.28);
        const x = 0.17 - 0.33 * (ida - vuelta);
        const contacto = gato.localToWorld(new Vector3(x, 0.335 + Math.max(0, x) * 0.2 + Math.sin(vuelta * Math.PI) * 0.09, 0.05));
        manoJugador!.mover(contacto, suavizar((t - 0.15) / 0.75) * suavizar((4.9 - t) / 0.7));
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
        const palma = manoJugador!.mover(sitio, suavizar((t - 0.3) / 1.2) * suavizar((3.3 - t) / 1.2), false);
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
        const palma = manoJugador!.mover(new Vector3(3, 0.85, -1.55), suavizar((t - 0.2) / 1.1) * suavizar((3.4 - t) / 1.1), false);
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
        manoJugador!.mover(herramienta.position.clone().addScaledVector(salida, 0.29), cerca, false);
        manoIzquierda!.mover(taco.localToWorld(new Vector3(-0.2, -0.17, 0)), cerca, false);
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

  /** Confeti y un detalle que salta de un regalo del árbol. */
  function abrirRegalo(id: string): string | undefined {
    const regalo = objetos.get(id);
    if (!regalo) return;
    const donde = regalo.objeto.grupo.getWorldPosition(new Vector3());
    if (Math.hypot(donde.x - ojos.x, donde.z - ojos.z) > 4.8) return "Acércate un poco más";
    const premios = ["estrella-fieltro", "caramelo", "corazon", "arbol-fieltro", "copo"];
    const premio = colocarModelo(premios[Math.floor(Math.random() * premios.length)]).grupo;
    premio.scale.setScalar(1.6);
    premio.position.copy(donde);
    const fiesta = confeti(donde.clone().setY(donde.y + 0.35));
    escena.add(fiesta.grupo, premio);
    estallidos.push({ fiesta, premio, inicio: performance.now() });
    return "¡Sorpresa!";
  }

  function llegaSanta() {
    if (!noelNuevo || (noel && !noel.seVa)) return false;
    noel = { inicio: performance.now(), seVa: false };
    noelNuevo.visible = true;
    return true;
  }
  const despedirSanta = () => {
    if (noel && !noel.seVa) noel = { inicio: performance.now(), seVa: true };
  };

  function animarSorpresas() {
    const ahora = performance.now();
    for (let i = estallidos.length - 1; i >= 0; i--) {
      const { fiesta, premio, inicio } = estallidos[i];
      const t = (ahora - inicio) / 1000;
      if (premio) {
        premio.position.y += t < 1.2 ? 0.012 : 0;
        premio.rotation.y = t * 4;
      }
      if (!fiesta.animar(t)) {
        escena.remove(fiesta.grupo);
        if (premio) escena.remove(premio);
        estallidos.splice(i, 1);
      }
    }
    if (noel && noelNuevo) {
      const t = (ahora - noel.inicio) / 1000;
      if (noel.seVa) {
        noelNuevo.position.y = 9 * t * t;
        if (t > 1) {
          noel = null;
          noelNuevo.visible = false;
        }
      } else {
        // Cae desde el techo, se aplasta al llegar y se recompone.
        const y = Math.max(0, 7 - 9 * t * t);
        const golpe = t - Math.sqrt(7 / 9);
        const apl = golpe > 0 ? Math.sin(golpe * 16) * Math.exp(-golpe * 6) * 0.22 : 0;
        if (y === 0 && !noelNuevo.userData.aterrizado) {
          noelNuevo.userData.aterrizado = true;
          const fiesta = confeti(new Vector3(3, 0.3, -0.7), 140);
          escena.add(fiesta.grupo);
          estallidos.push({ fiesta, inicio: ahora });
        }
        noelNuevo.position.set(3, y, -0.95);
        noelNuevo.scale.set(1 + apl, 1 - apl, 1 + apl);
        noelNuevo.rotation.y = Math.atan2(ojos.x - 3, ojos.z + 0.95) + Math.sin(t * 2.4) * 0.05;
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
    const sitio = o?.userData.asiento as { x: number; z: number; rumbo: number } | undefined;
    if (!sitio || Math.hypot(sitio.x - ojos.x, sitio.z - ojos.z) > 5) return false;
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

  return { actualizar, localizar, tocar, usar, sentarse, abrirRegalo, despedirSanta, conTalla, encenderTele, capturar, destruir, girar, acercar, lado, ramaDe, info: () => render.info };
}

export type Motor = ReturnType<typeof crearMotor>;
