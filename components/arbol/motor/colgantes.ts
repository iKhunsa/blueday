// Lo que la gente cuelga: piezas ancladas a las ramas, guirnaldas, luces,
// Polaroids, regalos y la punta. Cada función devuelve un grupo autónomo.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3,
} from "three";
import { esFoto, type Config, type Foto, type Pieza, type Trazo } from "@/lib/arbol/estado";
import { enSuelo } from "@/lib/arbol/geometria";
import { urlFoto } from "@/lib/arbol/imagen";
import { mundoX, radianes, sobreElArbol } from "@/lib/arbol/superficie";
import { repartirEnLinea, trayectoria, type Puesto } from "@/lib/arbol/trayectorias";
import { follaje } from "@/lib/arbol/voxel/follaje";
import { GUIRNALDA_MODELOS } from "@/lib/arbol/voxel/guirnaldas";
import { ESTILOS_LUZ, modeloDe, tallaDe } from "@/lib/arbol/voxel/modelos";
import { geometriaDe, malla, MATERIAL_VOXEL } from "./malla";

export type Objeto = { grupo: Group; animar?: (t: number) => void };

// ---- piezas ----

const AGARRE = new BoxGeometry(1, 1, 1);
const AGARRE_MATERIAL = new MeshBasicMaterial({ visible: false });
const CUBITO = new BoxGeometry(1, 1, 1);
const RAMITA = new MeshStandardMaterial({ color: "#3a271c", roughness: 0.9 });
const HILO = new MeshStandardMaterial({ color: "#d8c79c", roughness: 0.5 });

/** Segmento recto entre dos puntos (hilos, ramitas). */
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
 * Cuelga un grupo (anclaje en su origen) de la rama que hay en (x, y): queda por
 * fuera del follaje que taparía el cuerpo y unido a la rama por una ramita y un hilo.
 */
function colgar(grupo: Group, dato: Pieza, alto: number, ancho: number, config: Config) {
  const { pos, angulo, altura: centro } = sobreElArbol([dato.x, dato.y], dato.a ?? 0, config);
  // (x, y) es donde se tocó: ahí queda el centro del adorno, y el gancho arriba.
  const altura = centro + alto / 2;
  const { radio } = follaje(config);
  let maximo = 0;
  for (let h = 0; h <= alto; h += 0.07) maximo = Math.max(maximo, radio(altura - h, angulo));
  const enRama = Math.hypot(pos[0], pos[2]);
  // El cuerpo se hunde un poco: las agujas lo tapan apenas, como en un árbol real.
  const fuera = Math.max(enRama, maximo + ancho * 0.28);
  const dir = new Vector3(Math.sin(angulo), 0, Math.cos(angulo));
  const gancho = dir.clone().multiplyScalar(fuera).setY(altura);
  const rama = dir.clone().multiplyScalar(enRama - 0.04).setY(altura + 0.035);

  grupo.position.copy(gancho);
  grupo.rotation.set(0, angulo, -radianes(dato.giro ?? 0), "YXZ");
  const soporte = new Group().add(grupo);
  soporte.userData.centro = gancho.clone().setY(centro);
  if (fuera - enRama > 0.02) soporte.add(segmento(rama, gancho.clone().setY(altura + 0.012), 0.012, RAMITA));
  soporte.add(segmento(gancho.clone().setY(altura + 0.012), gancho.clone().setY(altura - 0.008), 0.004, HILO));
  return soporte;
}

export function pieza(dato: Pieza, config: Config): Objeto {
  let grupo: Group;
  if (esFoto(dato)) {
    const foto = polaroid(dato);
    grupo = colgar(foto, dato, 0.46, 0.34, config);
  } else if (enSuelo(dato.tipo)) {
    // En el suelo, fuera de las ramas bajas y repartido alrededor según su lado.
    const { grupo: regalo, tamano } = colocarModelo(dato.tipo);
    const { base, radio } = follaje(config);
    const x = mundoX(dato.x);
    let borde = 0;
    for (let a = 0; a < 6.28; a += 0.4) borde = Math.max(borde, radio(base + 0.15, a));
    const libre = borde * 0.82 + Math.max(tamano.x, tamano.z) / 2;
    const fondo = Math.abs(x) < libre ? Math.sqrt(libre * libre - x * x) : 0;
    regalo.position.set(x, follaje(config).base > 1 && Math.hypot(x, fondo) < 1.2 ? 0.8 : 0.008, Math.max(fondo, 1 + (dato.y - 560) / 100));
    regalo.rotation.y = radianes(dato.giro ?? 0);
    grupo = new Group().add(regalo);
    grupo.rotation.y = radianes(dato.a ?? 0);
    grupo.userData.centro = regalo.position.clone().setY(regalo.position.y + tamano.y / 2);
  } else {
    const talla = tallaDe(dato.id, dato.y);
    const { grupo: modelo, tamano } = colocarModelo(dato.tipo, talla);
    grupo = colgar(modelo, dato, tamano.y, Math.max(tamano.x, tamano.z), config);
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
  const grupo = new Group().add(figura);
  grupo.userData.punta = encendido;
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

/** Cuelga de su pinza: el origen es el punto de sujeción. */
function polaroid(foto: Foto): Group {
  const carton = new Mesh(CARTON, CARTON_MATERIAL);
  carton.castShadow = true;
  // Sin iluminación: la foto conserva sus colores aunque se oscurezca la sala.
  const cara = new Mesh(CARA, new MeshBasicMaterial({ map: retrato(foto), toneMapped: false }));
  cara.position.z = 0.01;
  carton.position.y = cara.position.y = -0.26;
  const pinza = new Mesh(PINZA, PINZA_MATERIAL);
  pinza.position.set(0, -0.06, 0.012);
  const grupo = new Group().add(carton, cara, pinza);
  grupo.add(segmento(new Vector3(0, 0, 0), new Vector3(0, -0.04, 0.012), 0.004, HILO));
  return grupo;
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

function guirnalda({ estilo, puntos, a = 0 }: Omit<Trazo, "id">, config: Config): Objeto {
  const modelo = GUIRNALDA_MODELOS[estilo];
  const n = modelo.eslabones.length;
  const grosor = modelo.eslabones[0].largo;
  const linea = trayectoria(puntos, a, config, Math.min(0.06, grosor) + 0.02, modelo.caida);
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
const CASQUILLO_MATERIAL = new MeshStandardMaterial({ color: "#1d3a28", roughness: 0.6 });

/** Separación entre bombillas a lo largo del cable. */
const ENTRE_LUCES = 0.17;

function luces({ estilo, puntos, a = 0 }: Omit<Trazo, "id">, config: Config, encendido: boolean): Objeto {
  const { colores } = ESTILOS_LUZ[estilo];
  const linea = trayectoria(puntos, a, config, 0.035, 0.07);
  const puestos = repartirEnLinea(linea, () => ENTRE_LUCES);
  const grupo = new Group().add(cordel("#163222", 0.003, linea));
  const abajo = (p: Puesto, d: number) =>
    new Matrix4().makeTranslation(p.pos.x + p.fuera.x * 0.004, p.pos.y - d, p.pos.z + p.fuera.z * 0.004);
  grupo.add(sarta(CASQUILLO, CASQUILLO_MATERIAL, puestos.map((p) => abajo(p, 0.01)), false));
  const material = new MeshBasicMaterial({ toneMapped: false });
  const focos = sarta(BOMBILLA, material, puestos.map((p) => abajo(p, 0.036)), false);
  grupo.add(focos);

  const base = puestos.map((_, i) => new Color(colores[i % colores.length]));
  const [grupos, ritmo] = estilo === "secuencia" ? [3, 2.6] : [5, 1.2];
  const tono = new Color();
  const animar = (t: number) => {
    base.forEach((c, i) => {
      const onda = 0.5 + 0.5 * Math.sin(t * ritmo - ((i % grupos) * Math.PI * 2) / grupos);
      // Por encima de 1 el bloom las recoge; apagadas quedan tenues.
      focos.setColorAt(i, tono.copy(c).multiplyScalar(encendido ? 0.95 + 0.75 * onda : 0.4 + 0.2 * onda));
    });
    if (focos.instanceColor) focos.instanceColor.needsUpdate = true;
  };
  animar(0);
  return { grupo, animar };
}

export function tramo(dato: Omit<Trazo, "id"> & { id?: string }, config: Config, encendido: boolean): Objeto {
  const objeto = dato.clase === "luz" ? luces(dato, config, encendido) : guirnalda(dato, config);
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
