import { CLAVE_MAXIMA, CLAVE_MINIMA, entrar, estadoAcceso } from "@/lib/arbol/acceso";

// ponytail: el recuento vive en la memoria de cada instancia; si alguna vez
// hiciera falta un límite estricto, se pone en el firewall de Vercel.
const INTENTOS = 10, VENTANA = 15 * 60_000;
const fallos = new Map<string, { n: number; desde: number }>();

export async function GET() {
  return Response.json(await estadoAcceso());
}

export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  const clave: unknown = cuerpo?.clave;
  if (typeof clave !== "string" || clave.length < CLAVE_MINIMA || clave.length > CLAVE_MAXIMA) {
    return new Response(null, { status: 400 });
  }
  // Vercel pone la dirección real en este encabezado.
  const quien = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for") ?? "?";
  const previo = fallos.get(quien);
  const cuenta = previo && Date.now() - previo.desde < VENTANA ? previo : { n: 0, desde: Date.now() };
  if (cuenta.n >= INTENTOS) return new Response(null, { status: 429 });
  // Se apunta antes de comprobar: así no sirve lanzar muchos a la vez.
  cuenta.n++;
  fallos.set(quien, cuenta);
  const vale = await entrar(clave);
  if (vale) fallos.delete(quien);
  return new Response(null, { status: vale ? 204 : 401 });
}
