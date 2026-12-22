// Lo que la gente cuelga: piezas ancladas a las ramas, guirnaldas, luces,
// Polaroids, regalos y la punta. Cada función devuelve un grupo autónomo.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3,
} from "three";
import { esFoto, type Config, type Foto, type Pieza, type Trazo } from "@/lib/arbol/estado";
import { enSuelo } from "@/lib/arbol/geometria";
import { urlFoto } from "@/lib/arbol/imagen";
import type { Colocacion } from "@/lib/arbol/colocacion";
import { mundoX, radianes } from "@/lib/arbol/superficie";
import { lineaDe, repartirEnLinea, type Puesto } from "@/lib/arbol/trayectorias";
import { follaje } from "@/lib/arbol/voxel/follaje";
import { GUIRNALDA_MODELOS } from "@/lib/arbol/voxel/guirnaldas";
import { ESTILOS_LUZ, modeloDe, tallaDe } from "@/lib/arbol/voxel/modelos";
import { ruido } from "@/lib/arbol/voxel/rejilla";
import { ocupado } from "@/lib/arbol/anclajes";
import { brillo } from "@/lib/arbol/animacion";
import { halos } from "./brillos";
import { geometriaDe, malla, MATERIAL_ESTRELLA, MATERIAL_VOXEL } from "./malla";

export type Objeto = { grupo: Group; animar?: (t: number) => void };

// ---- piezas ----

const AGARRE = new BoxGeometry(1, 1, 1);
const AGARRE_MATERIAL = new MeshBasicMaterial({ visible: false });
const CUBITO = new BoxGeometry(1, 1, 1);
const HILO = new MeshStandardMaterial({ color: "#d8c79c", roughness: 0.5 });

/** Segmento recto entre dos puntos. */
function segmento(a: Vector3, b: Vector3, grosor: number, material: MeshStandardMaterial) {
  const m = new Mesh(CUBITO, material);
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(a.distanceTo(b), grosor, grosor);
  m.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), new Vector3().subVectors(b, a).normalize());
  return m;
}

/** Modelo con su anclaje en el origen y un volumen invisible para agarrarlo. */
export function colocarModelo(tipo: string, talla: "p" | "m" | "g" = "m") {
  const { rejilla, anclaje } = modeloDe(tipo, talla);
  const geo = geometriaDe(rejilla);
  const cuerpo = malla(geo);
  cuerpo.position.set(-anclaje[0], -anclaje[1], -anclaje[2]);
  const caja = geo.boundingBox!;
  const tamano = caja.getSize(new Vector3());
  const agarre = new Mesh(AGARRE, AGARRE_MATERIAL);
  agarre.scale.copy(tamano).max(new Vector3(0.14, 0.14, 0.08));
  caja.getCenter(agarre.position).add(cuerpo.position);
  return { grupo: new Group().add(cuerpo, agarre), tamano, anclaje };
}

/**
 * Monta un objeto en su rama. El origen del grupo es el anclaje: el hilo baja en
 * vertical desde él y el objeto cuelga del extremo, así no puede quedar suelto.
 */
function montar(figura: Group, colocacion: Colocacion, giro: number): Group {
  const { anclaje, enganche, angulo, sujecion, hilo } = colocacion;
  const grupo = new Group();
  grupo.position.set(...anclaje.pos);
  figura.position.set(enganche[0] - anclaje.pos[0], enganche[1] - anclaje.pos[1], enganche[2] - anclaje.pos[2]);
  figura.rotation.set(0, angulo, -radianes(giro), "YXZ");
  grupo.add(figura);
  if (sujecion === "colgante") {
    // Entra un poco en la rama y llega hasta dentro de la anilla.
    grupo.add(segmento(new Vector3(0, 0.02, 0), new Vector3(0, -hilo - 0.012, 0), 0.005, HILO));
  }
  grupo.userData.centro = new Vector3(...colocacion.volumen.centro).sub(grupo.position);
  grupo.userData.valido = colocacion.valido;
  return grupo;
}

/** Lo más que un regalo se separa del tronco: la pared del fondo empieza poco después. */
const RADIO_REGALOS = 2.22;

export function pieza(dato: Pieza, config: Config, colocacion?: Colocacion): Objeto {
  let grupo: Group;
  if (!esFoto(dato) && enSuelo(dato.tipo)) {
    // En el suelo, fuera de las ramas bajas y repartido alrededor según su lado.
    const { grupo: regalo, tamano } = colocarModelo(dato.tipo);
    const { base, radio } = follaje(config);
    const x = mundoX(dato.x);
    let borde = 0;
    for (let a = 0; a < 6.28; a += 0.4) borde = Math.max(borde, radio(base + 0.15, a));
    const libre = borde * 0.82 + Math.max(tamano.x, tamano.z) / 2;
    const fondo = Math.abs(x) < libre ? Math.sqrt(libre * libre - x * x) : 0;
    regalo.position.set(x, base > 1 && Math.hypot(x, fondo) < 1.2 ? 0.8 : 0.008, Math.max(fondo, 1 + (dato.y - 560) / 100));
    // Al girar el árbol pasan por detrás: no pueden llegar a la pared del fondo.
    const lejos = Math.hypot(regalo.position.x, regalo.position.z);
    const tope = RADIO_REGALOS - Math.hypot(tamano.x, tamano.z) / 2;
    if (lejos > tope) regalo.position.multiply(new Vector3(tope / lejos, 1, tope / lejos));
    regalo.rotation.y = radianes(dato.giro ?? 0);
    grupo = new Group().add(regalo);
    grupo.rotation.y = radianes(dato.a ?? 0);
    grupo.userData.centro = regalo.position.clone().setY(regalo.position.y + tamano.y / 2);
  } else {
    const figura = esFoto(dato) ? polaroid(dato) : colocarModelo(dato.tipo, tallaDe(dato.id, dato.y)).grupo;
    grupo = montar(figura, colocacion!, dato.giro ?? 0);
  }
  grupo.userData.pieza = dato.id;
  return { grupo };
}

/** La punta se monta en la cima de la guía: anclaje contra anclaje, sin desvíos. */
export function punta(tipo: string, config: Config, encendido: boolean): Objeto {
  const { grupo: figura } = colocarModelo(tipo);
  const [x, y, z] = follaje(config).copa;
  // El casquillo se inserta en la copa.
  figura.position.set(x, y - 0.06, z);
  // La estrella brilla siempre; con las luces encendidas, más.
  const aura = halos([new Vector3(x, y + 0.28, z - 0.08)], [new Color("#ffc35c")], 0.9, 0);
  figura.traverse((o) => o instanceof Mesh && o.material === MATERIAL_VOXEL && (o.material = MATERIAL_ESTRELLA));
  const grupo = new Group().add(figura, aura);
  grupo.userData.aura = aura;
  return { grupo };
}

// ---- Polaroids ----

const retratos = new Map<string, CanvasTexture>();

function retrato({ fotoId, texto }: Foto): CanvasTexture {
  const id = `${fotoId}:${texto}`;
  const guardado = retratos.get(id);
  if (guardado) return guardado;
  const lienzo = document.createElement("canvas");
  lienzo.width = 512;
  lienzo.height = 608;
  const ctx = lienzo.getContext("2d")!;
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  ctx.fillStyle = "#f6f1e6";
  ctx.fillRect(0, 0, 512, 608);
  ctx.fillStyle = "#3a2a20";
  ctx.font = "italic 48px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(texto.slice(0, 20), 256, 560, 472);
  const imagen = new Image();
  imagen.onload = () => {
    const l = Math.min(imagen.width, imagen.height);
    ctx.drawImage(imagen, (imagen.width - l) / 2, (imagen.height - l) / 2, l, l, 36, 36, 440, 440);
    textura.needsUpdate = true;
  };
  imagen.src = urlFoto(fotoId);
  retratos.set(id, textura);
  return textura;
}

const CARTON = new BoxGeometry(0.34, 0.4, 0.018);
const CARTON_MATERIAL = new MeshStandardMaterial({ color: "#efe8da", roughness: 0.85 });
const CARA = new PlaneGeometry(0.325, 0.386);
const PINZA = new BoxGeometry(0.045, 0.085, 0.04);
const PINZA_MATERIAL = new MeshStandardMaterial({ color: "#c6a15b", roughness: 0.35, metalness: 0.8 });

/** Sujeta con su pinza: el origen es el punto de la rama. */
function polaroid(foto: Foto): Group {
  const carton = new Mesh(CARTON, CARTON_MATERIAL);
  carton.castShadow = true;
  // Sin iluminación: la foto conserva sus colores aunque se oscurezca la sala.
  const cara = new Mesh(CARA, new MeshBasicMaterial({ map: retrato(foto), toneMapped: false }));
  cara.position.z = 0.01;
  // La pinza muerde la rama (origen) y el borde superior de la foto.
  carton.position.y = cara.position.y = -0.255;
  const pinza = new Mesh(PINZA, PINZA_MATERIAL);
  pinza.position.set(0, -0.025, 0.014);
  return new Group().add(carton, cara, pinza);
}

// ---- guirnaldas y luces ----

/** Repite una geometría en varios sitios con una sola llamada de dibujo. */
function sarta(geo: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, matrices: Matrix4[], sombra = true) {
  const salida = new InstancedMesh(geo, material, matrices.length);
  matrices.forEach((m, i) => salida.setMatrixAt(i, m));
  salida.castShadow = sombra;
  salida.receiveShadow = true;
  salida.computeBoundingSphere();
  return salida;
}

const CILINDRO = new CylinderGeometry(1, 1, 1, 5, 1, true).rotateZ(Math.PI / 2);
const cordeles = new Map<string, MeshStandardMaterial>();

function cordel(color: string, radio: number, linea: Vector3[]): InstancedMesh {
  let material = cordeles.get(color);
  if (!material) cordeles.set(color, (material = new MeshStandardMaterial({ color, roughness: 0.7 })));
  const guia = linea.filter((_, i) => i % 3 === 0 || i === linea.length - 1);
  const matrices = guia.slice(1).map((b, i) => {
    const a = guia[i];
    const t = new Object3D();
    t.position.addVectors(a, b).multiplyScalar(0.5);
    t.scale.set(a.distanceTo(b) * 1.05, radio, radio);
    t.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), new Vector3().subVectors(b, a).normalize());
    t.updateMatrix();
    return t.matrix;
  });
  return sarta(CILINDRO, material, matrices, false);
}

/** Orienta un eslabón: X a lo largo del hilo, Z hacia fuera del árbol, y el giro pedido. */
function matriz({ pos, tangente, fuera }: Puesto, giro: number): Matrix4 {
  const arriba = new Vector3().crossVectors(fuera, tangente).normalize();
  const m = new Matrix4().makeBasis(tangente, arriba, new Vector3().crossVectors(tangente, arriba));
  m.multiply(new Matrix4().makeRotationX(giro));
  return m.setPosition(pos);
}

function guirnalda(trazo: Omit<Trazo, "id">, config: Config): Objeto {
  const { estilo } = trazo;
  const modelo = GUIRNALDA_MODELOS[estilo];
  const n = modelo.eslabones.length;
  const grosor = modelo.eslabones[0].largo;
  // A mano va pegada a las ramas donde se dibujó; al envolver, algo más separada.
  const separar = trazo.q ? Math.min(0.035, grosor) : Math.min(0.06, grosor) + 0.02;
  const linea = lineaDe(trazo, config, separar, modelo.caida);
  const puestos = repartirEnLinea(linea, (i) =>
    (modelo.eslabones[i % n].largo + modelo.eslabones[(i + 1) % n].largo) / 2 + modelo.hueco);
  const grupo = new Group();
  if (modelo.hilo) grupo.add(cordel(modelo.hilo.color, modelo.hilo.radio, linea));
  modelo.eslabones.forEach((eslabon, v) => {
    const propios = puestos.filter((p) => p.i % n === v);
    if (propios.length) grupo.add(sarta(geometriaDe(eslabon.rejilla()), MATERIAL_VOXEL, propios.map((p) => matriz(p, modelo.vuelta(p.i)))));
  });
  return { grupo };
}

const BOMBILLA = new SphereGeometry(0.5, 8, 6).scale(0.03, 0.045, 0.03);
const CASQUILLO = new CylinderGeometry(0.008, 0.008, 0.018, 6);
const CASQUILLO_MATERIAL = new MeshStandardMaterial({ color: "#193522", roughness: 0.6 });

/** Separación entre bombillas a lo largo del cable. */
const ENTRE_LUCES = 0.125;
/** 0 apagadas, 1 encendidas. El motor lo lleva suavemente de un valor a otro. */
export const CORRIENTE = { v: 0 };

function luces(trazo: Omit<Trazo, "id">, config: Config): Objeto {
  const { estilo } = trazo;
  const { colores } = ESTILOS_LUZ[estilo];
  // El cable va metido entre las hojas; las bombillas asoman.
  const linea = lineaDe(trazo, config, 0.012, 0.05);
  const puestos = repartirEnLinea(linea, () => ENTRE_LUCES);
  const grupo = new Group().add(cordel("#193522", 0.0017, linea));
  const abajo = (p: Puesto, d: number) =>
    new Matrix4().makeTranslation(p.pos.x + p.fuera.x * 0.004, p.pos.y - d, p.pos.z + p.fuera.z * 0.004);
  // Una de cada tres se cuela entre las ramas si hay hueco: da profundidad.
  const f = follaje(config);
  const sitios = puestos.map((p, i) => {
    const fuera = p.pos.clone().addScaledVector(p.fuera, 0.026).setY(p.pos.y - 0.03);
    if (i % 3) return fuera;
    const dentro = fuera.clone().addScaledVector(p.fuera, -0.13).setY(fuera.y - 0.02);
    if (ocupado(f, dentro.x, dentro.y, dentro.z)) return fuera;
    grupo.add(cordel("#193522", 0.0012, [p.pos, dentro.clone().setY(dentro.y + 0.03)]));
    return dentro;
  });
  const en = (p: Vector3, dy: number) => new Matrix4().makeTranslation(p.x, p.y + dy, p.z);
  grupo.add(sarta(CASQUILLO, CASQUILLO_MATERIAL, sitios.map((p) => en(p, 0.026)), false));
  const material = new MeshBasicMaterial({ toneMapped: false });
  const focos = sarta(BOMBILLA, material, sitios.map((p) => en(p, 0)), false);
  grupo.add(focos);

  const base = sitios.map((_, i) => new Color(colores[i % colores.length]));
  // La motor hornea su luz sobre lo que tienen cerca.
  grupo.userData.focos = sitios.map((pos, i) => ({ pos, color: base[i], i }));
  // Resplandor óptico mínimo: la bombilla tiene que seguir viéndose como tal.
  const aura = halos(sitios, base, 0.085, 0.3);
  grupo.add(aura);
  const tintes = aura.geometry.getAttribute("color");

  const tono = new Color();
  const animar = (t: number) => {
    const modo = config.animacion ?? "respiran", ritmo = config.ritmo ?? 1;
    base.forEach((c, i) => {
      const altura = sitios[i].y / 7;
      // El estilo "en secuencia" siempre hace su propia ola de tres tiempos.
      const fuerza = estilo === "secuencia"
        ? 0.9 + 1.2 * (0.5 + 0.5 * Math.sin(t * ritmo * 2.2 - ((i % 3) * Math.PI * 2) / 3))
        : brillo(modo, t * ritmo, i, altura);
      const luz = CORRIENTE.v * fuerza;
      focos.setColorAt(i, tono.copy(c).multiplyScalar(0.22 * (1 - CORRIENTE.v) + luz));
      tono.copy(c).multiplyScalar(luz / 1.75);
      tintes.setXYZ(i, tono.r, tono.g, tono.b);
    });
    tintes.needsUpdate = true;
    if (focos.instanceColor) focos.instanceColor.needsUpdate = true;
  };
  animar(0);
  return { grupo, animar };
}

export function tramo(dato: Omit<Trazo, "id"> & { id?: string }, config: Config): Objeto {
  const objeto = dato.clase === "luz" ? luces(dato, config) : guirnalda(dato, config);
  objeto.grupo.userData.trazo = dato.id ?? null;
  return objeto;
}

/** Libera lo que no es compartido. */
export function liberar(grupo: Group) {
  grupo.traverse((o) => {
    if (o instanceof InstancedMesh) {
      o.dispose();
      if (o.material instanceof MeshBasicMaterial) o.material.dispose();
    } else if (o instanceof Mesh && o.material instanceof MeshBasicMaterial && o.material.visible) o.material.dispose();
  });
}
