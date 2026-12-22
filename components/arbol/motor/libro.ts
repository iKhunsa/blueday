// El libro que se saca de la estantería: dos tapas que se abren por el lomo,
// páginas escritas y una hoja que pasa. 1 u ≈ 55 cm. El lomo está en el eje Y.
import {
  BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
} from "three";

const ANCHO = 0.26, ALTO = 0.38;

/** Una página: título y texto. La letra encoge hasta que todo cabe. */
export type Hoja = { titulo: string; texto: string };

function pagina({ titulo, texto }: Hoja): CanvasTexture {
  const lienzo = document.createElement("canvas");
  lienzo.width = 512;
  lienzo.height = 748;
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#f4ead4";
  ctx.fillRect(0, 0, 512, 748);
  ctx.fillStyle = "#3a2a20";
  ctx.textAlign = "center";
  const partir = (frase: string) => {
    const lineas: string[] = [];
    for (const parrafo of frase.split("\n")) {
      let linea = "";
      for (const palabra of parrafo.split(/\s+/)) {
        const junta = linea ? `${linea} ${palabra}` : palabra;
        if (ctx.measureText(junta).width > 440 && linea) {
          lineas.push(linea);
          linea = palabra;
        } else linea = junta;
      }
      lineas.push(linea);
    }
    return lineas;
  };
  ctx.font = "bold 34px Georgia, serif";
  const cabecera = partir(titulo);
  cabecera.forEach((l, i) => ctx.fillText(l, 256, 90 + i * 42));
  const desde = 110 + cabecera.length * 42;
  let letra = 36, lineas: string[] = [];
  for (; letra >= 18; letra -= 2) {
    ctx.font = `${letra}px Georgia, serif`;
    lineas = partir(texto);
    if (desde + lineas.length * letra * 1.35 < 690) break;
  }
  lineas.forEach((l, i) => ctx.fillText(l, 256, desde + i * letra * 1.35));
  ctx.fillStyle = "#b3232b";
  ctx.fillText("❦", 256, 720);
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

export function libro(color: string, hojas: Hoja[]) {
  const tapa = new MeshStandardMaterial({ color, roughness: 0.7 });
  const canto = new MeshStandardMaterial({ color: "#e9dcc0", roughness: 0.9 });
  const texturas = Array.from({ length: 4 }, (_, n) => pagina(hojas[n] ?? { titulo: "", texto: "" }));
  const hoja = (n: number) => new MeshStandardMaterial({ map: texturas[n], roughness: 0.85 });
  const bloque = (w: number, h: number, d: number, m: MeshStandardMaterial, x: number, z: number) => {
    const caja = new Mesh(new BoxGeometry(w, h, d), m);
    caja.position.set(x, 0, z);
    return caja;
  };
  /** Media tapa con su taco de páginas; `lado` -1 izquierda, 1 derecha. */
  const mitad = (lado: number, n: number) => {
    const g = new Group().add(
      bloque(ANCHO, ALTO, 0.016, tapa, (lado * ANCHO) / 2, -0.028),
      bloque(ANCHO - 0.02, ALTO - 0.03, 0.028, canto, (lado * (ANCHO - 0.02)) / 2, -0.006),
    );
    const cara = new Mesh(new PlaneGeometry(ANCHO - 0.02, ALTO - 0.03), hoja(n));
    cara.position.set((lado * (ANCHO - 0.02)) / 2, 0, 0.0095);
    g.add(cara);
    return g;
  };
  const izquierda = mitad(-1, 0), derecha = mitad(1, 1);
  // La hoja suelta que pasa de derecha a izquierda.
  const suelta = new Group();
  const anverso = new Mesh(new PlaneGeometry(ANCHO - 0.02, ALTO - 0.03), hoja(1));
  anverso.position.x = (ANCHO - 0.02) / 2;
  const reverso = new Mesh(anverso.geometry, hoja(2));
  reverso.position.copy(anverso.position);
  reverso.rotation.y = Math.PI;
  suelta.add(anverso, reverso);
  suelta.position.z = 0.013;
  const grupo = new Group().add(izquierda, derecha, suelta, bloque(0.02, ALTO, 0.03, tapa, 0, -0.022));

  /** `apertura` 0 cerrado, 1 abierto; `pasada` 0..1, la hoja que se pasa. */
  function abrir(apertura: number, pasada: number) {
    izquierda.rotation.y = (1 - apertura) * (Math.PI / 2 - 0.02);
    derecha.rotation.y = -(1 - apertura) * (Math.PI / 2 - 0.02);
    suelta.visible = apertura > 0.95 && pasada > 0 && pasada < 1;
    suelta.rotation.y = -Math.PI * pasada;
    if (pasada >= 0.5) (derecha.children[2] as Mesh<PlaneGeometry, MeshStandardMaterial>).material.map = texturas[3];
    if (pasada >= 1) (izquierda.children[2] as Mesh<PlaneGeometry, MeshStandardMaterial>).material.map = texturas[2];
  }
  abrir(0, 0);
  return { grupo, abrir };
}
