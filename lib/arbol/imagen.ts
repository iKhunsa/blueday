// Imágenes en el navegador: subir una foto y exportar el árbol a PNG.

const LADO_MAXIMO = 1600;

export const urlFoto = (fotoId: string) => `/api/arbol/foto?id=${fotoId}`;

function lienzo(ancho: number, alto: number) {
  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  return canvas;
}

const aBlob = (canvas: HTMLCanvasElement, tipo: string, calidad?: number) =>
  new Promise<Blob>((resolver, rechazar) =>
    canvas.toBlob((b) => (b ? resolver(b) : rechazar(new Error("No se pudo generar la imagen"))), tipo, calidad),
  );

async function comprimir(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const canvas = lienzo(Math.round(imagen.width * escala), Math.round(imagen.height * escala));
  canvas.getContext("2d")!.drawImage(imagen, 0, 0, canvas.width, canvas.height);
  return aBlob(canvas, "image/jpeg", 0.82);
}

export async function subirFoto(archivo: File): Promise<string> {
  const respuesta = await fetch("/api/arbol/foto", { method: "POST", body: await comprimir(archivo) });
  if (!respuesta.ok) throw new Error(`No se pudo subir la foto (${respuesta.status})`);
  return (await respuesta.json()).fotoId;
}

async function comoDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolver) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result as string);
    lector.readAsDataURL(blob);
  });
}

async function svgAPng(svg: SVGSVGElement): Promise<Blob> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.viewBox.baseVal;
  copia.setAttribute("width", String(width * 2));
  copia.setAttribute("height", String(height * 2));
  copia.querySelectorAll("[data-no-exportar]").forEach((n) => n.remove());
  // Un SVG cargado como imagen no puede pedir recursos: las fotos van incrustadas.
  await Promise.all(
    [...copia.querySelectorAll("image")].map(async (img) => {
      img.setAttribute("href", await comoDataUrl(img.getAttribute("href")!));
    }),
  );
  const imagen = new Image();
  imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`;
  await imagen.decode();
  const canvas = lienzo(width * 2, height * 2);
  canvas.getContext("2d")!.drawImage(imagen, 0, 0);
  return aBlob(canvas, "image/png");
}

export async function guardarImagen(svg: SVGSVGElement) {
  const archivo = new File([await svgAPng(svg)], "nuestro-arbol.png", { type: "image/png" });
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = archivo.name;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
