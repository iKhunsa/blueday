"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LIMITES, aplicarTodas, estadoVacio, invertir, type Estado, type Operacion } from "@/lib/arbol/estado";

const RUTA = "/api/arbol/estado";
const ESPERA_GUARDADO = 3000;
const REFRESCO = 30_000;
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
  const actual = useRef(estado);
  const pendientes = useRef<Operacion[]>([]);
  const enviando = useRef(false);
  const reloj = useRef(0);

  const mostrar = useCallback((nuevo: Estado) => {
    actual.current = nuevo;
    setEstado(nuevo);
  }, []);

  // Referencia estable para que el temporizador siempre llame a la última sincronización.
  const alVencer = useRef<() => void>(() => {});
  const programar = useCallback(() => {
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => alVencer.current(), ESPERA_GUARDADO);
  }, []);

  const sincronizar = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    window.clearTimeout(reloj.current);
    // El servidor rechaza lotes mayores: lo acumulado sin conexión va por partes.
    const lote = pendientes.current.splice(0, LIMITES.operaciones);
    try {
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
      // Lo que se cambió mientras viajaba la petición se vuelve a aplicar encima.
      mostrar(aplicarTodas(await respuesta.json(), pendientes.current));
      setConexion(pendientes.current.length ? "pendiente" : "guardado");
      if (pendientes.current.length) programar();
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
      enviar(ops);
    },
    [enviar],
  );

  const deshacer = () => {
    const paso = pasos.at(-1);
    if (!paso) return;
    setPasos(pasos.slice(0, -1));
    enviar(paso);
  };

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
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") void sincronizar();
    }, REFRESCO);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      window.clearInterval(intervalo);
      window.clearTimeout(reloj.current);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      if (pendientes.current.length) void sincronizar();
    };
  }, [sincronizar]);

  return { estado, conexion, cambiar, deshacer, puedeDeshacer: pasos.length > 0, sincronizar };
}
