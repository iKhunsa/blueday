// Renderizador: cámara, luces y reconstrucción de la escena al cambiar el estado.
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial,
  Object3D, PCFSoftShadowMap, PerspectiveCamera, Plane, PointLight, Raycaster, Scene, SRGBColorSpace, Sprite,
  Vector2, Vector3, WebGLRenderer,
} from "three";
import type { Estado, Pieza, Punto, Trazo } from "@/lib/arbol/estado";
import { PUNTA, aPantalla, escalaDe } from "@/lib/arbol/geometria";
import { arbol } from "./arbol3d";
import { APERTURA_CAMINANDO, type Caminante } from "./caminar";
import { mallaPieza, pieza, tramo, type Tramo } from "./colgantes";
import { escenario, type Escenario3D } from "./decorado";
import { MATERIAL_ELEGIDO, MATERIAL_METAL, MATERIAL_VOXEL } from "./malla";
import { CAMARA, lienzoDeFrente, lienzoDeSuelo, mundoX, mundoY, radioArbol } from "./mundo";

export type Vista = {
  estado: Estado;
  seleccion: string | null;
  /** Pieza que se está arrastrando y trazo que se está dibujando. */
  arrastrada: Pieza | null;
  borrador: Omit<Trazo, "id"> | null;
};

export type Toque = { punto: Punto; pieza: string | null; trazo: string | null };

const FORMATO = 600 / 720;
const APERTURA = 30;

/** Libera lo creado en cada reconstrucción (las geometrías de catálogo se reutilizan). */
function vaciar(grupo: Group) {
  grupo.traverse((objeto) => {
    if (objeto instanceof Sprite) objeto.material.dispose();
    if (objeto instanceof Mesh && objeto.material instanceof MeshBasicMaterial && objeto.material.visible) {
      objeto.material.dispose();
    }
    if (objeto instanceof InstancedMesh) objeto.dispose();
  });
  grupo.clear();
}

function resaltar(objeto: Object3D) {
  objeto.traverse((o) => {
    if (o instanceof Mesh && (o.material === MATERIAL_VOXEL || o.material === MATERIAL_METAL)) {
      o.material = MATERIAL_ELEGIDO;
    }
  });
}

const buscar = (objeto: Object3D | null, clave: string): string | null =>
  objeto ? (objeto.userData[clave] ?? buscar(objeto.parent, clave)) : null;

/** Con `caminante` la cámara es en primera persona; sin él, la fija del editor. */
export function crearMotor(lienzo: HTMLCanvasElement, caminante?: Caminante) {
  const renderizador = new WebGLRenderer({ canvas: lienzo, antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderizador.outputColorSpace = SRGBColorSpace;
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.1;
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = PCFSoftShadowMap;

  const escena = new Scene();
  const camara = new PerspectiveCamera(caminante ? APERTURA_CAMINANDO : APERTURA, FORMATO, 0.1, 80);
  camara.position.set(...CAMARA);
  camara.lookAt(0, 2.85, 0);

  // Cálida desde arriba, principal con sombras, relleno de frente y contraluz frío
  // que despega el árbol de la pared.
  const cielo = new HemisphereLight("#fff1df", "#4a3020", 1);
  const sol = new DirectionalLight("#ffd9a8", 2);
  sol.position.set(-4, 8, 7);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 8, bottom: -4 });
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.03;
  sol.shadow.radius = 3;
  const relleno = new DirectionalLight("#ffe6cc", 0.45);
  relleno.position.set(3, 3, 9);
  const contraluz = new DirectionalLight("#8fb8ff", 1);
  contraluz.position.set(5, 6, -5);
  // Resplandor cálido de las luces del árbol sobre las ramas, por todos lados.
  // Lámparas de rincón, solo al recorrer: en el editor el fondo no debe competir con el árbol.
  const lamparas = caminante
    ? [[-5, 4, 6], [5, 4, 6], [5, 4, 0]].map(([x, y, z]) => {
        const luz = new PointLight("#ffcf8a", 14, 11, 1.6);
        luz.position.set(x, y, z);
        return luz;
      })
    : [];
  const resplandor = [[0, 1.4, 2.4], [0, 3, 2], [0, 4.4, 1.6], [0, 2, -2.4]].map(([x, y, z]) => {
    const luz = new PointLight("#ffc073", 0, 4, 1.5);
    luz.position.set(x, y, z);
    return luz;
  });

  const decorado = new Group();
  const colgado = new Group();
  escena.add(cielo, sol, relleno, contraluz, ...resplandor, ...lamparas, decorado, colgado);

  let fondo: Escenario3D | null = null;
  let tramos: Tramo[] = [];
  let claveDecorado = "";
  let vista: Vista | null = null;
  let radioTronco = 2.5;
  let antes = 0;

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
  renderizador.setAnimationLoop((ms) => {
    const t = ms / 1000;
    const dt = Math.min(0.05, t - antes);
    antes = t;
    if (caminante && fondo) caminante.avanzar(camara, dt, fondo.limites, radioTronco, quieto.matches);
    fondo?.animar(quieto.matches ? 0 : t);
    tramos.forEach((tr) => tr.animar(quieto.matches ? 0 : t));
    renderizador.render(escena, camara);
  });

  const observador = new ResizeObserver(() => {
    const { clientWidth: ancho, clientHeight: alto } = lienzo;
    if (!ancho || !alto) return;
    renderizador.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    // En el editor se encuadra lo mismo en cualquier proporción: si es más alta, se abre en vertical.
    if (!caminante) {
      const sobra = Math.max(1, FORMATO / camara.aspect);
      camara.fov = (2 * Math.atan(Math.tan((APERTURA * Math.PI) / 360) * sobra) * 180) / Math.PI;
    }
    camara.updateProjectionMatrix();
  });
  observador.observe(lienzo);

  function actualizar(nueva: Vista) {
    vista = nueva;
    const { config } = nueva.estado;
    const escala = escalaDe(config);

    // El árbol y la sala solo se rehacen si cambian; lo colgado, siempre.
    const clave = [config.forma, config.tamano, config.falda, config.escena].join();
    if (clave !== claveDecorado) {
      claveDecorado = clave;
      decorado.traverse((o) => o instanceof Mesh && o.geometry.dispose());
      vaciar(decorado);
      fondo = escenario(config.escena);
      fondo.frente.visible = caminante !== undefined;
      decorado.add(fondo.grupo, fondo.frente, arbol(config, escala));
      escena.background = new Color(config.escena === "sala" ? "#2a1018" : "#0b1c3a");
      radioTronco = radioArbol(escala.base - 30 * escala.sy, 0, escala) + 0.45;
    }

    const noche = config.encendido;
    // Dentro del lugar se miran también las paredes: más luz ambiente.
    cielo.intensity = (noche ? 0.62 : 1) + (caminante ? 0.75 : 0);
    sol.intensity = noche ? 0.85 : 2;
    const hayLuces = nueva.estado.trazos.some((t) => t.clase === "luz");
    resplandor.forEach((luz) => (luz.intensity = noche && hayLuces ? 2 : 0));

    vaciar(colgado);
    for (const original of [...nueva.estado.items, ...nueva.estado.fotos]) {
      const dato = nueva.arrastrada?.id === original.id ? nueva.arrastrada : original;
      const objeto = pieza(dato, escala);
      if (dato.id === nueva.seleccion) resaltar(objeto);
      colgado.add(objeto);
    }

    const trazos = [...nueva.estado.trazos, ...(nueva.borrador ? [{ ...nueva.borrador, id: "" }] : [])];
    tramos = trazos.map((dato) => {
      const tr = tramo(dato, escala, config.encendido);
      tr.grupo.userData.trazo = dato.id || null;
      if (dato.id && dato.id === nueva.seleccion) resaltar(tr.grupo);
      colgado.add(tr.grupo);
      return tr;
    });

    if (config.punta) {
      const [x, y] = aPantalla(PUNTA, escala);
      const punta = mallaPieza(config.punta);
      punta.position.set(mundoX(x), mundoY(y) + 0.12, 0.05);
      colgado.add(punta);
      if (config.encendido) {
        const luz = new PointLight("#ffe3a3", 4, 3, 1.5);
        luz.position.set(mundoX(x), mundoY(y) + 0.1, 0.6);
        colgado.add(luz);
      }
    }
  }

  const rayo = new Raycaster();
  const puntero = new Vector2();
  const suelo = new Plane(new Vector3(0, 1, 0), 0);
  const frontal = new Plane(new Vector3(0, 0, 1), 0);
  const corte = new Vector3();

  /** Qué hay bajo el puntero y a qué punto del lienzo lógico corresponde. */
  function localizar(clientX: number, clientY: number): Toque {
    const caja = lienzo.getBoundingClientRect();
    puntero.set(((clientX - caja.left) / caja.width) * 2 - 1, -((clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);

    const tocados = rayo.intersectObjects(colgado.children, true);
    const de = (atributo: string) =>
      tocados.map((t) => buscar(t.object, atributo)).find((id) => id !== null) ?? null;

    const hoja = rayo.intersectObjects(decorado.children, true).find((t) => t.object.name === "arbol");
    let punto: Punto;
    if (hoja) punto = lienzoDeFrente(hoja.point.x, hoja.point.y);
    else if (rayo.ray.intersectPlane(frontal, corte) && corte.y >= 0) punto = lienzoDeFrente(corte.x, corte.y);
    else {
      rayo.ray.intersectPlane(suelo, corte);
      punto = lienzoDeSuelo(corte.x, corte.z);
    }
    return { punto, pieza: de("pieza"), trazo: de("trazo") };
  }

  function capturar(): Promise<Blob> {
    const actual = vista;
    if (actual) actualizar({ ...actual, seleccion: null });
    renderizador.render(escena, camara);
    // toBlob copia lo dibujado en este instante, antes de volver a resaltar.
    const foto = new Promise<Blob>((resolver, rechazar) => {
      lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error("No se pudo capturar el árbol"))), "image/png");
    });
    if (actual) actualizar(actual);
    return foto;
  }

  function destruir() {
    observador.disconnect();
    renderizador.setAnimationLoop(null);
    decorado.traverse((o) => o instanceof Mesh && o.geometry.dispose());
    vaciar(decorado);
    vaciar(colgado);
    renderizador.dispose();
  }

  return { actualizar, localizar, capturar, destruir };
}

export type Motor = ReturnType<typeof crearMotor>;
