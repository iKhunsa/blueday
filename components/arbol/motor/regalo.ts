// El regalo que se abre es el mismo modelo voxel que está bajo el árbol: se le
// separa la tapa (con su lazo) y se ahueca la base. Dentro va su foto o un
// detalle. El origen es el centro de la base.
import { Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { urlFoto } from "@/lib/arbol/imagen";
import { modeloDe } from "@/lib/arbol/voxel/modelos";
import { clave, type Rejilla, type Voxel } from "@/lib/arbol/voxel/rejilla";
import { colocarModelo } from "./colgantes";
import { geometria, malla } from "./malla";

/** A qué altura (de 0 a 1 del cuerpo) se separa la tapa; la bolsa ya está abierta. */
const CORTE: Record<string, [altoCuerpo: number, corte: number]> = {
  "regalo-rojo": [0.46, 0.8], "regalo-verde": [0.38, 0.8], "regalo-azul": [0.62, 0.8], "regalo-dorado": [0.24, 0.78],
  "regalo-rayas": [0.28, 0.8], "regalo-morado": [0.3, 0.85], sombrerera: [0.34, 0.78], bolsa: [0.4, 2],
  "regalo-rosa": [0.4, 0.8], "regalo-celeste": [0.5, 0.8], "regalo-kraft": [0.3, 0.85], "regalo-noche": [0.54, 0.8],
  "regalo-lila": [0.34, 0.8], "regalo-largo": [0.2, 0.78], "caja-corazon": [0.2, 0.68],
};
/** Grosor de las paredes, en vóxeles. */
const PARED = 2;

/** Quita el relleno de la base y oscurece lo que queda a la vista por dentro. */
function ahuecar(celdas: Map<number, Voxel>): Map<number, Voxel> {
  const hay = (x: number, y: number, z: number) => celdas.has(clave(x, y, z));
  const dentro = (v: Voxel) =>
    v.y > PARED && hay(v.x - PARED, v.y, v.z) && hay(v.x + PARED, v.y, v.z) && hay(v.x, v.y, v.z - PARED) && hay(v.x, v.y, v.z + PARED);
  const huecos = new Set([...celdas].filter(([, v]) => dentro(v)).map(([k]) => k));
  const oscuro = new Color();
  return new Map(
    [...celdas]
      .filter(([k]) => !huecos.has(k))
      .map(([k, v]) => {
        const porDentro = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].some(([x, y, z]) => huecos.has(clave(v.x + x, v.y + y, v.z + z)));
        return [k, porDentro ? { ...v, c: `#${oscuro.set(v.c).multiplyScalar(0.55).getHexString()}` } : v];
      }),
  );
}

export function cajaRegalo(tipo: string, fotoId?: string) {
  const { rejilla } = modeloDe(CORTE[tipo] ? tipo : "regalo-rojo");
  const [altoCuerpo, corte] = CORTE[tipo] ?? CORTE["regalo-rojo"];
  const { lado, celdas } = rejilla;
  const altura = altoCuerpo * corte;
  const arriba = new Map<number, Voxel>(), abajo = new Map<number, Voxel>();
  let ancho = 0;
  for (const [k, v] of celdas) {
    (v.y * lado >= altura ? arriba : abajo).set(k, v);
    ancho = Math.max(ancho, Math.abs(v.x) * lado * 2);
  }
  const pieza = (parte: Map<number, Voxel>) => malla(geometria({ lado, celdas: parte } satisfies Rejilla), false);
  // El modelo apoya en el suelo con medio vóxel de desfase.
  const base = pieza(corte > 1 ? abajo : ahuecar(abajo));
  base.position.y = lado / 2;
  const tapa = new Group();
  const cubierta = arriba.size ? pieza(arriba) : null;
  const bisagra = arriba.size ? altura : altoCuerpo;
  if (cubierta) {
    cubierta.position.y = lado / 2 - bisagra;
    tapa.add(cubierta);
  }

  // Lo que sale: una Polaroid con la foto, o un adorno de recuerdo.
  const sorpresa = new Group();
  if (fotoId) {
    // La Polaroid toma la forma de la foto: una vertical no se estira.
    const cartulina = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: "#f6f1e6", roughness: 0.7 }));
    // Sin sombreado, como las páginas de los libros: se ve aun con la sala a oscuras.
    const imagen = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: "#e6e0d4" }));
    const encajar = (ancho: number, alto: number) => {
      imagen.scale.set(ancho, alto, 1);
      cartulina.scale.set(ancho + 0.04, alto + 0.1, 1);
    };
    encajar(0.3, 0.3);
    const textura = new TextureLoader().load(urlFoto(fotoId), ({ image }) => {
      const forma = (image as HTMLImageElement).width / (image as HTMLImageElement).height;
      encajar(Math.min(0.42, 0.46 * forma), Math.min(0.46, 0.42 / forma));
    });
    textura.colorSpace = SRGBColorSpace;
    imagen.material.map = textura;
    imagen.position.set(0, 0.03, 0.003);
    sorpresa.add(cartulina, imagen);
  } else {
    const adorno = colocarModelo("estrella-fieltro").grupo;
    adorno.scale.setScalar(1.6);
    adorno.position.y = 0.15;
    sorpresa.add(adorno);
  }
  const grupo = new Group().add(base, tapa, sorpresa);
  grupo.traverse((o) => (o.raycast = () => {}));

  const bolsa = corte > 1;
  /** `abierta` 0..1 aparta la tapa; `sube` 0..1 saca lo de dentro. */
  function abrir(abierta: number, sube: number) {
    tapa.position.set(-abierta * ancho * 0.85, bisagra + Math.sin(abierta * Math.PI) * 0.28 - abierta * bisagra * 0.8, -abierta * ancho * 0.6);
    tapa.rotation.z = abierta * 0.45;
    sorpresa.visible = bolsa ? sube > 0 : abierta > 0.3;
    sorpresa.position.y = altoCuerpo * 0.3 + sube * (altoCuerpo * (bolsa ? 1.1 : 0.7) + 0.24);
    sorpresa.scale.setScalar(0.4 + 0.6 * sube);
    // De la bolsa sale en la mano, sin dar vueltas.
    sorpresa.rotation.y = bolsa ? 0 : (1 - sube) * 2.5;
  }
  const soltar = () => [base, cubierta].forEach((m) => m?.geometry.dispose());
  abrir(0, 0);
  /** Por donde se coge lo de dentro: su borde de arriba, en el mundo. */
  const agarre = () => sorpresa.localToWorld(new Vector3(0, 0.19, 0));
  return { grupo, tapa, abrir, soltar, bolsa, agarre, ancho, alto: altoCuerpo };
}
