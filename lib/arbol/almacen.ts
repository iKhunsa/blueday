// Guardado del árbol (solo servidor): Vercel Blob privado. En desarrollo sin
// credenciales cae a una carpeta local ignorada por git.
import { get, put } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const CARPETA_LOCAL = path.join(process.cwd(), ".arbol-local");

const hayBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

function rutaLocal(ruta: string): string {
  if (process.env.NODE_ENV === "production") throw new Error("Falta conectar el store de Blob");
  return path.join(CARPETA_LOCAL, ruta);
}

export async function leer(ruta: string): Promise<{ datos: Buffer; etag?: string } | null> {
  if (!hayBlob()) {
    try {
      return { datos: await readFile(rutaLocal(ruta)) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  const resultado = await get(ruta, { access: "private", useCache: false });
  if (resultado?.statusCode !== 200) return null;
  const datos = Buffer.from(await new Response(resultado.stream).arrayBuffer());
  // La descarga puede llegar comprimida y entonces su ETag viene marcado como
  // débil (W/"…"); así ningún `ifMatch` coincide y no se guardaría nada.
  return { datos, etag: resultado.blob.etag.replace(/^W\//, "") };
}

/** Sin `etag` solo crea; con `etag` solo reemplaza esa versión. Si no se cumple, lanza. */
export async function escribir(ruta: string, datos: Buffer | string, tipo: string, etag?: string) {
  if (!hayBlob()) {
    const destino = rutaLocal(ruta);
    await mkdir(path.dirname(destino), { recursive: true });
    await writeFile(destino, datos);
    return;
  }
  await put(ruta, datos, {
    access: "private",
    contentType: tipo,
    allowOverwrite: Boolean(etag),
    ifMatch: etag,
  });
}

export async function leerJson<T>(ruta: string): Promise<{ valor: T; etag?: string } | null> {
  const leido = await leer(ruta);
  return leido && { valor: JSON.parse(leido.datos.toString("utf-8")) as T, etag: leido.etag };
}
