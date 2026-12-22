import { tieneSesion } from "@/lib/arbol/acceso";
import { escribir, leer } from "@/lib/arbol/almacen";

const MAX_BYTES = 1_500_000;
const UUID = /^[0-9a-f-]{36}$/;
const rutaDe = (id: string) => `arbol/fotos/${id}.jpg`;

const esJpeg = (datos: Buffer) => datos[0] === 0xff && datos[1] === 0xd8 && datos[2] === 0xff;
const responder = (status: number) => new Response(null, { status });

export async function GET(request: Request) {
  if (!(await tieneSesion())) return responder(401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const foto = UUID.test(id) ? await leer(rutaDe(id)) : null;
  if (!foto) return responder(404);
  return new Response(new Uint8Array(foto.datos), {
    headers: {
      "Content-Type": "image/jpeg",
      // Cada id es una foto que no cambia: el navegador no vuelve a pedirla.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export async function POST(request: Request) {
  if (!(await tieneSesion())) return responder(401);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return responder(413);

  const datos = Buffer.from(await request.arrayBuffer());
  if (datos.length > MAX_BYTES) return responder(413);
  if (!esJpeg(datos)) return responder(415);

  const fotoId = crypto.randomUUID();
  await escribir(rutaDe(fotoId), datos, "image/jpeg");
  return Response.json({ fotoId });
}
