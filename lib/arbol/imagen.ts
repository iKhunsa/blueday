// Imágenes en el navegador: subir una foto y descargar la del árbol.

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

export function descargar(png: Blob) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(png);
  enlace.download = "nuestro-arbol.png";
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
