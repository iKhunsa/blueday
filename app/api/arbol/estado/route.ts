import { tieneSesion } from "@/lib/arbol/acceso";
import { escribir, leerJson } from "@/lib/arbol/almacen";
import { LIMITES, aplicarTodas, estadoVacio, validarOperacion, type Estado, type Operacion } from "@/lib/arbol/estado";

const RUTA = "arbol/estado.json";
const INTENTOS = 4;

const noAutorizado = () => new Response(null, { status: 401 });
const leerEstado = async () => {
  const guardado = await leerJson<Estado>(RUTA);
  return { estado: guardado?.valor ?? estadoVacio(), etag: guardado?.etag };
};

export async function GET() {
  if (!(await tieneSesion())) return noAutorizado();
  return Response.json((await leerEstado()).estado);
}

export async function POST(request: Request) {
  if (!(await tieneSesion())) return noAutorizado();

  const cuerpo = await request.json().catch(() => null);
  const recibidas: unknown = cuerpo?.ops;
  if (!Array.isArray(recibidas) || recibidas.length > LIMITES.operaciones) {
    return new Response(null, { status: 400 });
  }
  const ops = recibidas.map(validarOperacion).filter((op): op is Operacion => op !== null);

  // Si la otra persona guardó entre la lectura y la escritura, se vuelve a aplicar.
  for (let intento = 1; ; intento++) {
    const { estado, etag } = await leerEstado();
    const nuevo = aplicarTodas(estado, ops);
    try {
      await escribir(RUTA, JSON.stringify(nuevo), "application/json", etag);
      return Response.json(nuevo);
    } catch (error) {
      if (intento === INTENTOS) throw error;
    }
  }
}
