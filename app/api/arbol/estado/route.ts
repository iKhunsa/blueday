import { tieneSesion } from "@/lib/arbol/acceso";
import { escribir, leerJson } from "@/lib/arbol/almacen";
import { MARGEN_ARRANQUE } from "@/lib/arbol/cine";
import { LIMITES, aplicarTodas, estadoVacio, validarOperacion, type Estado, type Operacion } from "@/lib/arbol/estado";

const RUTA = "arbol/estado.json";
const INTENTOS = 4;

const noAutorizado = () => new Response(null, { status: 401 });
const leerEstado = async () => {
  const guardado = await leerJson<Estado>(RUTA);
  return { estado: { ...estadoVacio(), ...guardado?.valor }, etag: guardado?.etag };
};

// Mientras se ve una película se consulta cada pocos segundos: la lectura se
// reutiliza un instante para no gastar operaciones del almacén.
const FRESCO = 1500;
let ultimo: { estado: Estado; a: number } | null = null;

/** La hora del servidor viaja con el estado, para que todos sincronicen con la misma. */
const responder = (estado: Estado) => Response.json(estado, { headers: { "x-ahora": String(Date.now()) } });

export async function GET() {
  if (!(await tieneSesion())) return noAutorizado();
  if (!ultimo || Date.now() - ultimo.a > FRESCO) ultimo = { estado: (await leerEstado()).estado, a: Date.now() };
  return responder(ultimo.estado);
}

export async function POST(request: Request) {
  if (!(await tieneSesion())) return noAutorizado();

  const cuerpo = await request.json().catch(() => null);
  const recibidas: unknown = cuerpo?.ops;
  if (!Array.isArray(recibidas) || recibidas.length > LIMITES.operaciones) {
    return new Response(null, { status: 400 });
  }
  const ops = recibidas.map(validarOperacion).filter((op): op is Operacion => op !== null);
  // El instante de cada orden de reproducción lo pone el servidor.
  for (const op of ops) {
    if (op.t === "listo") op.a = Date.now();
    if (op.t === "cine" && op.cambios.pos !== undefined) op.cambios.desde = Date.now() + (op.cambios.play ? MARGEN_ARRANQUE : 0);
  }

  // Si la otra persona guardó entre la lectura y la escritura, se vuelve a aplicar.
  for (let intento = 1; ; intento++) {
    const { estado, etag } = await leerEstado();
    const nuevo = aplicarTodas(estado, ops);
    try {
      await escribir(RUTA, JSON.stringify(nuevo), "application/json", etag);
      ultimo = { estado: nuevo, a: Date.now() };
      return responder(nuevo);
    } catch (error) {
      if (intento === INTENTOS) throw error;
    }
  }
}
