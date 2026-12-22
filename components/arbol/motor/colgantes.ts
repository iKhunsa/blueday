// Lo que la gente cuelga: piezas, guirnaldas, luces y Polaroids.
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Sprite, SpriteMaterial, Vector3,
} from "three";
import { esFoto, type Foto, type Pieza, type Punto, type Trazo } from "@/lib/arbol/estado";
import { aPantalla, enSuelo, marcoDe, repartir, type Escala } from "@/lib/arbol/geometria";
import { urlFoto } from "@/lib/arbol/imagen";
import { GUIRNALDA_MODELOS } from "@/lib/arbol/voxel/guirnaldas";
import { ESTILOS_LUZ, PIEZAS } from "@/lib/arbol/voxel/modelos";
import type { Voxel } from "@/lib/arbol/voxel/voxel";
import { MATERIAL_METAL, MATERIAL_VOXEL, geometria, malla } from "./malla";
import { mundoX, radioArbol, sobreArbol, zDeSuelo } from "./mundo";

const LADO_PIEZA = 0.026;
const LADO_REGALO = 0.0375;
const radianes = (grados: number) => (grados * Math.PI) / 180;

// Las geometrías de catálogo se construyen una vez y se reutilizan.
const geometrias = new Map<string | Voxel[], BufferGeometry>();

function deCatalogo(clave: string | Voxel[], voxeles: Voxel[], lado: number): BufferGeometry {
  let geo = geometrias.get(clave);
  if (!geo) {
    geometrias.set(clave, (geo = geometria(voxeles, lado)));
    geo.computeBoundingBox();
  }
  return geo;
}

export const mallaPieza = (tipo: string, lado = LADO_PIEZA): Mesh =>
  malla(deCatalogo(`${tipo}:${lado}`, PIEZAS[tipo].voxeles, lado));

// Volumen invisible para agarrar piezas finas sin que el clic pase por sus huecos.
const AGARRE = new BoxGeometry(1, 1, 1);
const AGARRE_MATERIAL = new MeshBasicMaterial({ visible: false });

function conAgarre(dibujo: Mesh) {
  const caja = dibujo.geometry.boundingBox!;
  const tamano = caja.getSize(new Vector3());
  const agarre = new Mesh(AGARRE, AGARRE_MATERIAL);
  agarre.scale.copy(tamano).max(new Vector3(0.28, 0.28, 0.1));
  caja.getCenter(agarre.position);
  return { objeto: new Group().add(dibujo, agarre), tamano };
}

function regalo(tipo: string, x: number, y: number, escala: Escala): Group {
  const { objeto } = conAgarre(mallaPieza(tipo, LADO_REGALO));
  // Nunca metido entre las ramas bajas: se empuja hasta quedar fuera del follaje.
  const borde = radioArbol(escala.base - 30 * escala.sy, 0, escala) + 0.35;
  const dentro = Math.abs(x) < borde ? Math.sqrt(borde * borde - x * x) : 0;
  objeto.position.set(x, 0.02, Math.max(zDeSuelo(y), dentro));
  return objeto;
}

export function pieza(dato: Pieza, escala: Escala): Group {
  let objeto: Group;
  if (!esFoto(dato) && enSuelo(dato.tipo)) {
    objeto = regalo(dato.tipo, mundoX(dato.x), dato.y, escala);
    objeto.rotation.y = radianes(dato.giro ?? 0);
  } else {
    const punto = aPantalla([dato.x, dato.y], marcoDe(dato, escala));
    const armado = esFoto(dato)
      ? { objeto: polaroid(dato), tamano: new Vector3(0.66, 0.84, 0.08) }
      : conAgarre(mallaPieza(dato.tipo));
    const { x, y, z } = armado.tamano;
    objeto = armado.objeto;
    objeto.position.set(...sobreArbol(punto, x / 2, y / 2, z / 2, 0, escala));
    objeto.rotation.z = -radianes(dato.giro ?? 0);
  }
  objeto.userData.pieza = dato.id;
  return objeto;
}

const retratos = new Map<string, CanvasTexture>();

function retrato({ fotoId, texto }: Foto): CanvasTexture {
  const clave = `${fotoId}:${texto}`;
  const guardado = retratos.get(clave);
  if (guardado) return guardado;

  const lienzo = document.createElement("canvas");
  lienzo.width = 512;
  lienzo.height = 608;
  const ctx = lienzo.getContext("2d")!;
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  ctx.fillStyle = "#fbf7ee";
  ctx.fillRect(0, 0, 512, 608);
  ctx.fillStyle = "#3a2a20";
  ctx.font = "italic 48px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(texto.slice(0, 20), 256, 560, 472);

  const imagen = new Image();
  imagen.onload = () => {
    const lado = Math.min(imagen.width, imagen.height);
    ctx.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 40, 40, 432, 432);
    textura.needsUpdate = true;
  };
  imagen.src = urlFoto(fotoId);
  retratos.set(clave, textura);
  return textura;
}

const CARTON = new BoxGeometry(0.66, 0.78, 0.04);
const CARTON_MATERIAL = new MeshStandardMaterial({ color: "#f3eee2", roughness: 0.9 });
const CARA = new PlaneGeometry(0.64, 0.76);
const PINZA = new BoxGeometry(0.1, 0.14, 0.08);
const PINZA_MATERIAL = new MeshStandardMaterial({ color: "#c98f2c", roughness: 0.4, metalness: 0.5 });

function polaroid(foto: Foto): Group {
  const carton = new Mesh(CARTON, CARTON_MATERIAL);
  carton.castShadow = true;
  // Sin iluminación: la foto se ve con sus colores aunque se oscurezca la sala.
  const cara = new Mesh(CARA, new MeshBasicMaterial({ map: retrato(foto), toneMapped: false }));
  cara.position.z = 0.022;
  const pinza = new Mesh(PINZA, PINZA_MATERIAL);
  pinza.position.y = 0.42;
  return new Group().add(carton, cara, pinza);
}

let halo: CanvasTexture | null = null;

function texturaHalo(): CanvasTexture {
  if (halo) return halo;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext("2d")!;
  const degradado = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  degradado.addColorStop(0, "rgba(255,255,255,0.8)");
  degradado.addColorStop(0.3, "rgba(255,255,255,0.22)");
  degradado.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, 64, 64);
  return (halo = new CanvasTexture(lienzo));
}

/** Repite una geometría en varios sitios con una sola llamada de dibujo. */
function sarta(geo: BufferGeometry, material: MeshStandardMaterial, lugares: Object3D[]): InstancedMesh {
  const salida = new InstancedMesh(geo, material, lugares.length);
  lugares.forEach((lugar, i) => {
    lugar.updateMatrix();
    salida.setMatrixAt(i, lugar.matrix);
  });
  salida.castShadow = true;
  salida.receiveShadow = true;
  return salida;
}

const CUBITO = new BoxGeometry(1, 1, 1);
const hilos = new Map<string, MeshStandardMaterial>();

function cordel(color: string, puntos: Vector3[], grosor: number): InstancedMesh {
  let material = hilos.get(color);
  if (!material) hilos.set(color, (material = new MeshStandardMaterial({ color, roughness: 0.8 })));
  const lugares = puntos.slice(1).map((fin, i) => {
    const lugar = new Object3D();
    const inicio = puntos[i];
    lugar.position.addVectors(inicio, fin).multiplyScalar(0.5);
    lugar.scale.set(inicio.distanceTo(fin), grosor, grosor);
    lugar.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), new Vector3().subVectors(fin, inicio).normalize());
    return lugar;
  });
  return sarta(CUBITO, material, lugares);
}

const FESTON = 74;

/** El trazo sobre la superficie del árbol, colgando un poco entre enganches como un hilo real. */
function recorrido(puntos: Punto[], paso: number, separar: number, escala: Escala): Vector3[] {
  return repartir(puntos, paso).map(([x, y], i) => {
    const caida = 11 * Math.abs(Math.sin((Math.PI * i * paso) / FESTON));
    return new Vector3(...sobreArbol([x, y + caida], 0.05, 0.05, separar, 0, escala));
  });
}

export type Tramo = { grupo: Group; animar: (t: number) => void };

function guirnalda(estilo: string, puntos: Punto[], escala: Escala): Tramo {
  const modelo = GUIRNALDA_MODELOS[estilo];
  const lugares = recorrido(puntos, modelo.paso, 0.08, escala);
  const grupo = new Group();
  if (modelo.hilo && lugares.length > 1) grupo.add(cordel(modelo.hilo, lugares, 0.022));

  modelo.eslabones.forEach((voxeles, variante) => {
    const propios = lugares.flatMap((posicion, i) => {
      if (i % modelo.eslabones.length !== variante) return [];
      const antes = lugares[Math.max(0, i - 1)];
      const despues = lugares[Math.min(lugares.length - 1, i + 1)];
      const lugar = new Object3D();
      lugar.position.copy(posicion);
      lugar.rotation.z = Math.atan2(despues.y - antes.y, despues.x - antes.x);
      lugar.rotateX(modelo.vuelta(i));
      return [lugar];
    });
    if (!propios.length) return;
    const geo = deCatalogo(voxeles, voxeles, modelo.lado);
    grupo.add(sarta(geo, modelo.metalica ? MATERIAL_METAL : MATERIAL_VOXEL, propios));
  });
  return { grupo, animar: () => {} };
}

const FOCO = new BoxGeometry(0.055, 0.085, 0.055);
const CASQUILLO = new BoxGeometry(0.045, 0.035, 0.045);
const CASQUILLO_MATERIAL = new MeshStandardMaterial({ color: "#1d3a28", roughness: 0.7 });

function luces(estilo: string, puntos: Punto[], escala: Escala, encendido: boolean): Tramo {
  const { colores } = ESTILOS_LUZ[estilo];
  const cable = recorrido(puntos, 7, 0.04, escala);
  const grupo = new Group();
  if (cable.length > 1) grupo.add(cordel("#163222", cable, 0.014));

  const focos = cable.filter((_, i) => i % 3 === 0).map((posicion, i) => {
    const color = colores[i % colores.length];
    const casquillo = new Mesh(CASQUILLO, CASQUILLO_MATERIAL);
    casquillo.position.set(posicion.x, posicion.y - 0.03, posicion.z + 0.02);
    const bombilla = new Mesh(FOCO, new MeshBasicMaterial({ color, toneMapped: false }));
    bombilla.position.set(posicion.x, posicion.y - 0.085, posicion.z + 0.03);
    const brillo = new Sprite(
      new SpriteMaterial({ map: texturaHalo(), color, blending: AdditiveBlending, transparent: true, depthWrite: false }),
    );
    brillo.position.set(posicion.x, posicion.y - 0.085, posicion.z + 0.08);
    brillo.scale.setScalar(encendido ? 0.4 : 0.17);
    brillo.raycast = () => {}; // el halo no debe robar toques
    grupo.add(casquillo, bombilla, brillo);
    return brillo;
  });
  const [grupos, ritmo] = estilo === "secuencia" ? [3, 3.2] : [5, 1.8];

  return {
    grupo,
    animar: (t) =>
      focos.forEach((foco, i) => {
        const onda = 0.5 + 0.5 * Math.sin(t * ritmo - ((i % grupos) * Math.PI * 2) / grupos);
        foco.material.opacity = (encendido ? 0.5 : 0.25) + 0.45 * onda;
      }),
  };
}

export function tramo({ clase, estilo, puntos, a = 0 }: Omit<Trazo, "id">, escala: Escala, encendido: boolean): Tramo {
  const enPantalla = puntos.map((p) => aPantalla(p, escala));
  const salida = clase === "luz" ? luces(estilo, enPantalla, escala, encendido) : guirnalda(estilo, enPantalla, escala);
  // Se arma de frente y se gira a su lado del árbol.
  salida.grupo.rotation.y = radianes(a);
  return salida;
}
