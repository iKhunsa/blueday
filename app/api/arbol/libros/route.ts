import { tieneSesion } from "@/lib/arbol/acceso";
import { ULTIMO_DIA, sinMarcas, velar, type Dia } from "@/lib/arbol/libros";
import { FECHA_INICIO } from "@/lib/config";
import { getFechaHoy, getFrases } from "@/lib/frases";

/** Las frases diarias hasta Navidad, de la más antigua a la última. */
export async function GET() {
  if (!(await tieneSesion())) return new Response(null, { status: 401 });
  const dias: Dia[] = [...getFrases().values()]
    // Desde el primer día de verdad: lo anterior son entradas de prueba.
    .filter((f) => f.fecha >= FECHA_INICIO && f.fecha <= ULTIMO_DIA)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(({ fecha, fechaLarga, texto, videoId }) => ({ fecha, fechaLarga, texto: sinMarcas(texto), videoId }));
  return Response.json(velar(dias, getFechaHoy()));
}
