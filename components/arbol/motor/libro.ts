// El libro que se lee en las manos: dos tapas que se abren por el lomo, las
// frases escritas en sus páginas y una hoja que gira de verdad al pasarlas.
// 1 u ≈ 55 cm. El lomo está en el eje Y.
import {
  BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
} from "three";

export const ANCHO_PAGINA = 0.26;
const ALTO = 0.38;
/** La hoja escrita es algo menor que la tapa. */
const HOJA_ANCHO = ANCHO_PAGINA - 0.02, HOJA_ALTO = ALTO - 0.03;

export type Hoja = { titulo: string; texto: string };

/** Dibuja una página; la letra encoge solo lo necesario para que todo quepa. */
function escribir(hoja: Hoja | undefined, numero: number): CanvasTexture {
  const lienzo = document.createElement("canvas");
  lienzo.width = 768;
  lienzo.height = 1122;
  const ctx = lienzo.getContext("2d")!;
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = "#f4ead4";
  ctx.fillRect(0, 0, 512, 748);
  ctx.textAlign = "center";
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 16;
  if (!hoja) return textura;

  const partir = (frase: string) =>
    frase.split("\n").flatMap((parrafo) => {
      const lineas: string[] = [""];
      for (const palabra of parrafo.split(/\s+/)) {
        const junta = lineas.at(-1) ? `${lineas.at(-1)} ${palabra}` : palabra;
        if (ctx.measureText(junta).width > 450 && lineas.at(-1)) lineas.push(palabra);
        else lineas[lineas.length - 1] = junta;
      }
      return lineas;
    });

  ctx.fillStyle = "#6b4a2c";
  ctx.font = "italic bold 32px Georgia, serif";
  const cabecera = partir(hoja.titulo);
  cabecera.forEach((l, i) => ctx.fillText(l, 256, 70 + i * 40));
  const desde = 90 + cabecera.length * 40 + 24;

  ctx.fillStyle = "#2b1c12";
  let letra = 44, lineas: string[] = [];
  for (; letra >= 18; letra -= 2) {
    ctx.font = `${letra}px Georgia, serif`;
    lineas = partir(hoja.texto);
    if (desde + lineas.length * letra * 1.32 < 690) break;
  }
  lineas.forEach((l, i) => ctx.fillText(l, 256, desde + i * letra * 1.32));
  ctx.fillStyle = "#8a6a42";
  ctx.font = "22px Georgia, serif";
  ctx.fillText(`~ ${numero + 1} ~`, 256, 724);
  return textura;
}

/** `paginas` en orden; cada apertura muestra dos: la 2n a la izquierda y la 2n+1 a la derecha. */
export function libro(color: string, paginas: Hoja[]) {
  const tapa = new MeshStandardMaterial({ color, roughness: 0.7 });
  const canto = new MeshStandardMaterial({ color: "#e9dcc0", roughness: 0.9 });
  const texturas = new Map<number, CanvasTexture>();
  const textura = (n: number) => {
    let t = texturas.get(n);
    if (!t) texturas.set(n, (t = escribir(paginas[n], n)));
    return t;
  };
  // Sin sombreado: se lee igual con la sala a oscuras, sin llegar a resplandecer.
  const papel = () => new MeshBasicMaterial({ color: "#dcd6c8", map: textura(0) });
  const plano = new PlaneGeometry(HOJA_ANCHO, HOJA_ALTO);
  const bloque = (w: number, h: number, d: number, m: MeshStandardMaterial, x: number, z: number) => {
    const caja = new Mesh(new BoxGeometry(w, h, d), m);
    caja.position.set(x, 0, z);
    return caja;
  };
  /** Media tapa con su taco de páginas; `lado` -1 izquierda, 1 derecha. */
  const mitad = (lado: number) => {
    const cara = new Mesh(plano, papel());
    cara.position.set((lado * HOJA_ANCHO) / 2, 0, 0.0095);
    const grupo = new Group().add(
      bloque(ANCHO_PAGINA, ALTO, 0.016, tapa, (lado * ANCHO_PAGINA) / 2, -0.028),
      bloque(HOJA_ANCHO, HOJA_ALTO, 0.028, canto, (lado * HOJA_ANCHO) / 2, -0.006),
      cara,
    );
    return { grupo, cara };
  };
  const izquierda = mitad(-1), derecha = mitad(1);

  // La hoja que gira: anverso a la derecha y reverso al caer a la izquierda.
  const anverso = new Mesh(plano, papel()), reverso = new Mesh(plano, papel());
  anverso.position.x = reverso.position.x = HOJA_ANCHO / 2;
  reverso.rotation.y = Math.PI;
  const suelta = new Group().add(anverso, reverso);
  suelta.position.z = 0.012;
  const grupo = new Group().add(izquierda.grupo, derecha.grupo, suelta, bloque(0.02, ALTO, 0.03, tapa, 0, -0.022));

  const poner = (malla: Mesh<PlaneGeometry, MeshBasicMaterial>, n: number) => (malla.material.map = textura(n));

  /** El libro a la altura de la apertura `n`, con `k` (0..1) de la hoja hacia la siguiente. */
  function hojear(n: number, k: number) {
    const girando = k > 0.001 && k < 0.999;
    const base = k >= 0.999 ? n + 1 : n;
    poner(izquierda.cara, base * 2);
    poner(derecha.cara, girando ? (n + 1) * 2 + 1 : base * 2 + 1);
    suelta.visible = girando;
    if (!girando) return;
    poner(anverso, n * 2 + 1);
    poner(reverso, (n + 1) * 2);
    suelta.rotation.y = -Math.PI * k;
  }

  /** 0 cerrado, 1 abierto. */
  function abrir(apertura: number) {
    izquierda.grupo.rotation.y = (1 - apertura) * (Math.PI / 2 - 0.02);
    derecha.grupo.rotation.y = -(1 - apertura) * (Math.PI / 2 - 0.02);
  }

  const soltar = () => texturas.forEach((t) => t.dispose());
  abrir(0);
  hojear(0, 0);
  return { grupo, abrir, hojear, soltar };
}
