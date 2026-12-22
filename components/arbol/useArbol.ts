"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MARGEN_ARRANQUE } from "@/lib/arbol/cine";
import { LIMITES, aplicarTodas, estadoVacio, invertir, type Estado, type Operacion } from "@/lib/arbol/estado";

const RUTA = "/api/arbol/estado";
const ESPERA_GUARDADO = 3000;
// Con la película puesta hay que enterarse de una pausa enseguida.
const REFRESCO_CINE = 2500;
const REFRESCO = 10_000;
const MAX_DESHACER = 50;

export type Conexion = "cargando" | "sin-sesion" | "guardado" | "pendiente" | "error";

/**
 * El árbol compartido: los cambios se pintan al momento y se envían agrupados
 * como operaciones, para no pisar lo que haga la otra persona.
 */
export function useArbol() {
  const [estado, setEstado] = useState<Estado>(estadoVacio);
  const [conexion, setConexion] = useState<Conexion>("cargando");
  const [pasos, setPasos] = useState<Operacion[][]>([]);
  /** Lo deshecho, por si se quiere rehacer. */
  const [futuros, setFuturos] = useState<Operacion[][]>([]);
  const actual = useRef(estado);
  const pendientes = useRef<Operacion[]>([]);
  const enviando = useRef(false);
  const reloj = useRef(0);
  /** Reloj del servidor menos el de este equipo. */
  const desfase = useRef(0);
  const mejorViaje = useRef(Infinity);

  const mostrar = useCallback((nuevo: Estado) => {
    actual.current = nuevo;
    setEstado(nuevo);
  }, []);

  // Referencia estable para que el temporizador siempre llame a la última sincronización.
  const alVencer = useRef<() => void>(() => {});
  const programar = useCallback((espera = ESPERA_GUARDADO) => {
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => alVencer.current(), espera);
  }, []);

  const sincronizar = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    window.clearTimeout(reloj.current);
    // El servidor rechaza lotes mayores: lo acumulado sin conexión va por partes.
    const lote = pendientes.current.splice(0, LIMITES.operaciones);
    try {
      const salida = Date.now();
      const respuesta = lote.length
        ? await fetch(RUTA, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ops: lote }),
          })
        : await fetch(RUTA, { cache: "no-store" });
      if (respuesta.status === 401) {
        pendientes.current = [...lote, ...pendientes.current];
        setConexion("sin-sesion");
        return;
      }
      if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
      const hora = Number(respuesta.headers.get("x-ahora"));
      // Solo se fía de las respuestas rápidas: las lentas descuadran el reloj.
      const viaje = Date.now() - salida;
      if (hora && viaje < mejorViaje.current + 200) {
        mejorViaje.current = Math.min(viaje, mejorViaje.current);
        desfase.current = hora - (salida + viaje / 2);
      }
      // Lo que se cambió mientras viajaba la petición se vuelve a aplicar encima.
      mostrar(aplicarTodas(await respuesta.json(), pendientes.current));
      setConexion(pendientes.current.length ? "pendiente" : "guardado");
      // Las órdenes de la película no esperan.
      if (pendientes.current.length) programar(pendientes.current.some((op) => op.t === "cine" || op.t === "listo") ? 0 : undefined);
    } catch (error) {
      console.error("No se pudo sincronizar el árbol:", error);
      pendientes.current = [...lote, ...pendientes.current];
      setConexion("error");
      if (pendientes.current.length) programar();
    } finally {
      enviando.current = false;
    }
  }, [mostrar, programar]);

  useEffect(() => {
    alVencer.current = sincronizar;
  }, [sincronizar]);

  const enviar = useCallback(
    (ops: Operacion[]) => {
      mostrar(aplicarTodas(actual.current, ops));
      pendientes.current.push(...ops);
      setConexion("pendiente");
      programar();
    },
    [mostrar, programar],
  );

  /** Un cambio del usuario: un solo paso de "Deshacer", aunque sean muchas operaciones. */
  const cambiar = useCallback(
    (ops: Operacion[]) => {
      if (!ops.length) return;
      const inversas = invertir(actual.current, ops);
      setPasos((p) => [...p.slice(1 - MAX_DESHACER), inversas]);
      setFuturos([]);
      enviar(ops);
    },
    [enviar],
  );

  /** Una orden de la película: sale ya y no entra en "Deshacer". */
  const emitir = useCallback(
    (cambios: Partial<Estado["cine"]>) => {
      // Sello provisional hasta que el servidor ponga el suyo.
      const sello = cambios.pos === undefined ? {} : { desde: Date.now() + desfase.current + (cambios.play ? MARGEN_ARRANQUE : 0) };
      enviar([{ t: "cine", cambios: { ...cambios, ...sello } }]);
      programar(0);
    },
    [enviar, programar],
  );

  const presencia = useCallback(
    (id: string, esta: boolean) => {
      enviar([{ t: "listo", id, esta, a: Date.now() + desfase.current }]);
      programar(0);
    },
    [enviar, programar],
  );

  /** Aplica el último paso de una pila y deja su inverso en la otra. */
  const mover = (de: Operacion[][], quitar: typeof setPasos, poner: typeof setPasos) => {
    const paso = de.at(-1);
    if (!paso) return;
    const inverso = invertir(actual.current, paso);
    quitar(de.slice(0, -1));
    poner((p) => [...p.slice(1 - MAX_DESHACER), inverso]);
    enviar(paso);
  };
  const deshacer = () => mover(pasos, setPasos, setFuturos);
  const rehacer = () => mover(futuros, setFuturos, setPasos);

  useEffect(() => {
    void sincronizar();
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") void sincronizar();
      // Al salir, mandar lo que falte aunque se cierre la pestaña.
      else if (pendientes.current.length) {
        const lote = pendientes.current.slice(0, LIMITES.operaciones);
        const body = new Blob([JSON.stringify({ ops: lote })], { type: "application/json" });
        if (navigator.sendBeacon(RUTA, body)) pendientes.current.splice(0, lote.length);
      }
    };
    let consultado = Date.now();
    const intervalo = window.setInterval(() => {
      const cada = (actual.current.cine?.puesta ?? null) === null ? REFRESCO : REFRESCO_CINE;
      if (document.visibilityState !== "visible" || Date.now() - consultado < cada - 500) return;
      consultado = Date.now();
      void sincronizar();
    }, 1000);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      window.clearInterval(intervalo);
      window.clearTimeout(reloj.current);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      if (pendientes.current.length) void sincronizar();
    };
  }, [sincronizar]);

  return { estado, conexion, emitir, presencia, desfase, cambiar, deshacer, rehacer, puedeDeshacer: pasos.length > 0, puedeRehacer: futuros.length > 0, sincronizar };
}
