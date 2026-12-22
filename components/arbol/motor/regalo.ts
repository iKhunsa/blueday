// El regalo que se abre: caja, tapa con lazo y, dentro, su foto o un detalle.
// Ocupa el sitio del regalo del árbol mientras dura la animación.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from "three";
import { urlFoto } from "@/lib/arbol/imagen";
import { colocarModelo } from "./colgantes";

/** Papel y cinta de cada regalo del catálogo. */
const PAPEL: Record<string, [string, string]> = {
  "regalo-rojo": ["#a3232b", "#e4d5b8"], "regalo-verde": ["#285a43", "#c6a15b"], "regalo-azul": ["#2d4658", "#e4d5b8"],
  "regalo-dorado": ["#c6a15b", "#8a171d"], "regalo-rayas": ["#b3232b", "#f2ead8"], "regalo-morado": ["#4f2d5e", "#c6a15b"],
  sombrerera: ["#7d5a86", "#e4d5b8"], bolsa: ["#8a6a42", "#a3232b"],
};

export function cajaRegalo(tipo: string, ancho: number, alto: number, fotoId?: string) {
  const [color, cinta] = PAPEL[tipo] ?? PAPEL["regalo-rojo"];
  const papel = new MeshStandardMaterial({ color, roughness: 0.55 });
  const lazo = new MeshStandardMaterial({ color: cinta, roughness: 0.35, metalness: 0.2 });
  const pieza = (w: number, h: number, d: number, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => {
    const caja = new Mesh(new BoxGeometry(w, h, d), m);
    caja.position.set(x, y, z);
    return caja;
  };
  const g = 0.02, mitad = ancho / 2;
  const fondo = new Group().add(
    pieza(ancho, g, ancho, papel, 0, g / 2),
    ...[-1, 1].flatMap((s) => [
      pieza(ancho, alto, g, papel, 0, alto / 2, s * (mitad - g / 2)),
      pieza(g, alto, ancho, papel, s * (mitad - g / 2), alto / 2),
      pieza(ancho * 0.18, alto, g / 2, lazo, 0, alto / 2, s * mitad),
      pieza(g / 2, alto, ancho * 0.18, lazo, s * mitad, alto / 2),
    ]),
  );
  const tapa = new Group().add(
    pieza(ancho * 1.08, alto * 0.18, ancho * 1.08, papel),
    pieza(ancho * 1.09, alto * 0.19, ancho * 0.18, lazo),
    pieza(ancho * 0.18, alto * 0.19, ancho * 1.09, lazo),
    ...[-1, 1].map((s) => {
      const hoja = pieza(ancho * 0.3, alto * 0.1, ancho * 0.14, lazo, s * ancho * 0.14, alto * 0.18);
      hoja.rotation.z = s * 0.55;
      return hoja;
    }),
  );
  // Lo que sale: una Polaroid con la foto, o un adorno de recuerdo.
  const sorpresa = new Group();
  if (fotoId) {
    const cartulina = new Mesh(new PlaneGeometry(0.34, 0.4), new MeshStandardMaterial({ color: "#f6f1e6", roughness: 0.7 }));
    const textura = new TextureLoader().load(urlFoto(fotoId));
    textura.colorSpace = SRGBColorSpace;
    const imagen = new Mesh(new PlaneGeometry(0.3, 0.3), new MeshStandardMaterial({ map: textura, roughness: 0.6 }));
    imagen.position.set(0, 0.03, 0.003);
    sorpresa.add(cartulina, imagen);
  } else {
    const adorno = colocarModelo("estrella-fieltro").grupo;
    adorno.scale.setScalar(1.6);
    adorno.position.y = 0.15;
    sorpresa.add(adorno);
  }
  const grupo = new Group().add(fondo, tapa, sorpresa);
  grupo.traverse((o) => (o.raycast = () => {}));

  /** `abierta` 0..1 aparta la tapa; `sube` 0..1 saca lo de dentro. */
  function abrir(abierta: number, sube: number) {
    tapa.position.set(-abierta * ancho * 0.75, alto + Math.sin(abierta * Math.PI) * 0.28 - abierta * alto * 0.55, -abierta * ancho * 0.7);
    tapa.rotation.z = abierta * 0.5;
    sorpresa.visible = abierta > 0.3;
    sorpresa.position.y = alto * 0.3 + sube * (alto * 0.7 + 0.24);
    sorpresa.scale.setScalar(0.4 + 0.6 * sube);
    sorpresa.rotation.y = (1 - sube) * 2.5;
  }
  abrir(0, 0);
  return { grupo, tapa, abrir, ancho, alto };
}
