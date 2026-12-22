// Primera persona: teclado o botones para andar, arrastrar para mirar.
import type { PerspectiveCamera } from "three";
import type { Escenario3D } from "./decorado";

export const APERTURA_CAMINANDO = 68;
const OJOS = 2.9;
const VELOCIDAD = 3.2; // unidades por segundo
const GIRO_POR_PIXEL = 0.0045;

export type Paso = "adelante" | "atras" | "izquierda" | "derecha";

export function crearCaminante() {
  const pasos = new Set<Paso>();
  const posicion = { x: 0, z: 8 };
  let rumbo = 0;
  let cabeceo = -0.05;
  let balanceo = 0;

  return {
    pisar: (paso: Paso, activo: boolean) => void (activo ? pasos.add(paso) : pasos.delete(paso)),
    soltar: () => pasos.clear(),
    mirar(dx: number, dy: number) {
      rumbo += dx * GIRO_POR_PIXEL;
      cabeceo = Math.max(-1, Math.min(1, cabeceo + dy * GIRO_POR_PIXEL));
    },
    /** Avanza `dt` segundos sin atravesar paredes ni el árbol y coloca la cámara. */
    avanzar(camara: PerspectiveCamera, dt: number, limites: Escenario3D["limites"], tronco: number, quieto: boolean) {
      const frente = Number(pasos.has("adelante")) - Number(pasos.has("atras"));
      const lado = Number(pasos.has("derecha")) - Number(pasos.has("izquierda"));
      const largo = Math.hypot(frente, lado) || 1;
      const tramo = (VELOCIDAD * dt) / largo;
      let x = posicion.x + (-Math.sin(rumbo) * frente + Math.cos(rumbo) * lado) * tramo;
      let z = posicion.z + (-Math.cos(rumbo) * frente - Math.sin(rumbo) * lado) * tramo;
      x = Math.max(-limites.x, Math.min(limites.x, x));
      z = Math.max(limites.zMin, Math.min(limites.zMax, z));
      const distancia = Math.hypot(x, z);
      if (distancia < tronco) {
        x *= tronco / (distancia || 1);
        z *= tronco / (distancia || 1);
      }
      posicion.x = x;
      posicion.z = z;
      if ((frente || lado) && !quieto) balanceo += dt * 9;
      camara.position.set(x, OJOS + Math.sin(balanceo) * 0.05, z);
      camara.rotation.set(cabeceo, rumbo, 0, "YXZ");
    },
  };
}

export type Caminante = ReturnType<typeof crearCaminante>;
