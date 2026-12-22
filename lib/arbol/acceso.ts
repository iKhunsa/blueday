// Clave compartida (solo servidor). La crea quien entra primero; se guarda
// únicamente su hash. Para cambiarla: borrar arbol/acceso.json del store.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { escribir, leerJson } from "./almacen";

const RUTA = "arbol/acceso.json";
const COOKIE = "arbol";
const UN_ANIO = 60 * 60 * 24 * 365;

export const CLAVE_MINIMA = 6;
export const CLAVE_MAXIMA = 100;

type Acceso = { sal: string; hash: string };

const derivar = promisify(scrypt) as (clave: string, sal: string, largo: number) => Promise<Buffer>;
const hashDe = async (clave: string, sal: string) => (await derivar(clave, sal, 32)).toString("hex");

// En memoria para no leer el Blob en cada petición: la clave no cambia en caliente.
let guardado: Acceso | null = null;

async function leerAcceso(): Promise<Acceso | null> {
  guardado ??= (await leerJson<Acceso>(RUTA))?.valor ?? null;
  return guardado;
}

const tokenDe = (acceso: Acceso) => createHmac("sha256", acceso.hash).update("sesion").digest("hex");

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function estadoAcceso() {
  const acceso = await leerAcceso();
  const token = (await cookies()).get(COOKIE)?.value;
  return {
    configurado: acceso !== null,
    dentro: acceso !== null && token !== undefined && iguales(token, tokenDe(acceso)),
  };
}

export const tieneSesion = async () => (await estadoAcceso()).dentro;

/** Crea la clave si no existe o la comprueba; si vale, abre la sesión. */
export async function entrar(clave: string): Promise<boolean> {
  let acceso = await leerAcceso();
  if (!acceso) {
    const sal = randomBytes(16).toString("hex");
    acceso = { sal, hash: await hashDe(clave, sal) };
    await escribir(RUTA, JSON.stringify(acceso), "application/json");
    guardado = acceso;
  } else if (!iguales(await hashDe(clave, acceso.sal), acceso.hash)) {
    // ponytail: freno fijo a la fuerza bruta; usar el firewall de Vercel si hiciera falta más.
    await new Promise((resolver) => setTimeout(resolver, 1000));
    return false;
  }
  (await cookies()).set(COOKIE, tokenDe(acceso), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/arbol",
    maxAge: UN_ANIO,
  });
  return true;
}
