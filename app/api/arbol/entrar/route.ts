import { CLAVE_MAXIMA, CLAVE_MINIMA, entrar, estadoAcceso } from "@/lib/arbol/acceso";

export async function GET() {
  return Response.json(await estadoAcceso());
}

export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  const clave: unknown = cuerpo?.clave;
  if (typeof clave !== "string" || clave.length < CLAVE_MINIMA || clave.length > CLAVE_MAXIMA) {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: (await entrar(clave)) ? 204 : 401 });
}
