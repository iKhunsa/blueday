// El libro que se saca de la estantería: dos tapas que se abren por el lomo,
// páginas escritas y una hoja que pasa. 1 u ≈ 55 cm. El lomo está en el eje Y.
import {
  BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
} from "three";

const ANCHO = 0.26, ALTO = 0.38;

const PAGINAS = [
  ["Cuento de Navidad", "", "Había una vez una casa", "con la chimenea encendida,", "un gato dormido", "y un árbol lleno de luces."],
  ["Capítulo uno", "", "Aquella noche nevaba", "tan despacio que daba", "tiempo a pedir un deseo", "por cada copo."],
  ["", "Alguien colgó una foto,", "otro puso la estrella,", "y la sala entera", "se volvió de los dos.", ""],
  ["Fin", "", "(o casi:", "todavía falta", "abrir los regalos)", ""],
];

const texturas = new Map<number, CanvasTexture>();

function pagina(n: number): CanvasTexture {
  let t = texturas.get(n);
  if (t) return t;
  const lienzo = document.createElement("canvas");
  lienzo.width = 256;
  lienzo.height = 374;
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#f4ead4";
  ctx.fillRect(0, 0, 256, 374);
  ctx.fillStyle = "#3a2a20";
  ctx.textAlign = "center";
  PAGINAS[n].forEach((linea, i) => {
    ctx.font = i === 0 ? "bold 24px Georgia, serif" : "19px Georgia, serif";
    ctx.fillText(linea, 128, 74 + i * 40, 230);
  });
  ctx.fillStyle = "#b3232b";
  ctx.fillText("❦", 128, 340);
  texturas.set(n, (t = new CanvasTexture(lienzo)));
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function libro(color: string, inicio: number) {
  const tapa = new MeshStandardMaterial({ color, roughness: 0.7 });
  const canto = new MeshStandardMaterial({ color: "#e9dcc0", roughness: 0.9 });
  const hoja = (n: number) => new MeshStandardMaterial({ map: pagina(n % PAGINAS.length), roughness: 0.85 });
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
  const izquierda = mitad(-1, inicio), derecha = mitad(1, inicio + 1);
  // La hoja suelta que pasa de derecha a izquierda.
  const suelta = new Group();
  const anverso = new Mesh(new PlaneGeometry(ANCHO - 0.02, ALTO - 0.03), hoja(inicio + 1));
  anverso.position.x = (ANCHO - 0.02) / 2;
  const reverso = new Mesh(anverso.geometry, hoja(inicio + 2));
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
    if (pasada >= 0.5) (derecha.children[2] as Mesh<PlaneGeometry, MeshStandardMaterial>).material.map = pagina((inicio + 3) % PAGINAS.length);
    if (pasada >= 1) (izquierda.children[2] as Mesh<PlaneGeometry, MeshStandardMaterial>).material.map = pagina((inicio + 2) % PAGINAS.length);
  }
  abrir(0, 0);
  return { grupo, abrir };
}
