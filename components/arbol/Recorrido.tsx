"use client";

// El lugar en primera persona, a pantalla completa: se camina y se mira, no se edita.
import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import type { Paso } from "@/lib/arbol/caminar";
import { REGALOS, type Estado } from "@/lib/arbol/estado";
import { useMando } from "./useMando";
import { bajarDelTrineo, crearCaminante, crearMotor, girarVista, levantarse, saltar, type Motor } from "./motor/motor";
import {
  aterrizaje, casetera, chimenea, estaCallado, golpecito, interruptorClic, paso, porDistancia, ronroneo, salto,
  sentarse, silenciar, sorbo,
  brillo, brisa, cascabeles, toctoc, pisadaLadron, musicaDuendes, cerilla, soplo, abrirPuerta, cerrarPuerta, crac, estallido, jojojo, lena, madera, marcha, pagina, tallar, tela,
} from "@/lib/arbol/sonido";
import { ANIMACIONES, NOMBRES_ANIMACION, NOMBRES_RITMO, RITMOS, type Animacion } from "@/lib/arbol/animacion";
import CuadroFoto from "./CuadroFoto";
import BotonPantalla from "./BotonPantalla";
import { BAILE, enPulso, PULSO } from "./motor/duendes";
import { PASOS_LADRON } from "./motor/ladron";
import type { Dia } from "@/lib/arbol/libros";
import PapaNoel from "./PapaNoel";
import { acercarRadio, pausarRadio, silenciarRadio } from "@/lib/arbol/radio";
import Radio from "./Radio";
import VistaFoto from "./VistaFoto";

const TECLAS: Record<string, Paso> = {
  w: "adelante", arrowup: "adelante",
  s: "atras", arrowdown: "atras",
  a: "izquierda", arrowleft: "izquierda",
  d: "derecha", arrowright: "derecha",
};
const BOTONES: [Paso, string, string, string][] = [
  ["adelante", "▲", "Avanzar", "col-start-2"],
  ["izquierda", "◀", "Izquierda", "col-start-1 row-start-2"],
  ["atras", "▼", "Retroceder", "col-start-2 row-start-2"],
  ["derecha", "▶", "Derecha", "col-start-3 row-start-2"],
];
const TOQUE = 6;

type Props = {
  estado: Estado;
  alSalir: () => void;
  alPulsarLuz: () => void;
  alMeterCinta: (n: 0 | 1) => void;
  alVerPelicula: () => void;
  /** Hay una ventana encima (película o casetes): el cuerpo se queda quieto. */
  pausado: boolean;
  /** Cambios que comparten todos: lámpara, fotos de los cuadros, regalo. */
  alConfigurar: (cambios: Partial<Estado["config"]>) => void;
  /** El vecino dejó un regalo: se suma a los del árbol. */
  alRecibirRegalo: () => void;
};

export default function Recorrido({ estado, alSalir, alPulsarLuz, alMeterCinta, alVerPelicula, pausado, alConfigurar, alRecibirRegalo }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [caminante] = useState(crearCaminante);
  const [motor, setMotor] = useState<Motor | null>(null);
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const [ajustes, setAjustes] = useState({ sensibilidad: 1, invertirY: false, balanceo: true });
  const [capturado, setCapturado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [radio, setRadio] = useState(false);
  const [sentado, setSentado] = useState(false);
  const [cuadro, setCuadro] = useState<string | null>(null);
  const [noel, setNoel] = useState(false);
  const [regalo, setRegalo] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  /** El texto de las páginas, para lectores de pantalla. */
  const [enVoz, setEnVoz] = useState("");
  const [frases, setFrases] = useState<Dia[]>([]);
  const [tercera, setTercera] = useState(false);
  const [sonido, setSonido] = useState(() => !estaCallado());
  const quieto = useRef(false);
  /** En el trineo. */
  const [volando, setVolando] = useState(false);
  // Volando suenan los cascabeles (el aire ya sopla fuera).
  useEffect(() => {
    if (!volando) return;
    cascabeles();
    const tintineo = window.setInterval(() => cascabeles(), 3600);
    return () => {
      window.clearInterval(tintineo);
    };
  }, [volando]);
  /** Tab deja la vista limpia, sin botones. */
  const [limpio, setLimpio] = useState(false);
  /** Las teclas apretadas, para hundir su botón en pantalla. */
  const [pulsadas, setPulsadas] = useState<ReadonlySet<Paso | "salto">>(new Set());
  const marcar = (cual: Paso | "salto", si: boolean) =>
    setPulsadas((antes) => {
      if (antes.has(cual) === si) return antes;
      const ahora = new Set(antes);
      if (si) ahora.add(cual);
      else ahora.delete(cual);
      return ahora;
    });
  const puesta = estado.cine?.puesta ?? null;
  const arrastre = useRef<{ x: number; y: number; recorrido: number } | null>(null);
  const foto = estado.fotos.find((f) => f.id === fotoAbierta);
  // Referencia estable: el motor avisa más tarde, con el estado que haya entonces.
  const recibir = useRef(alRecibirRegalo);
  useEffect(() => {
    recibir.current = alRecibirRegalo;
  }, [alRecibirRegalo]);

  useEffect(() => {
    dialogo.current?.showModal();
    const nuevo = crearMotor(lienzo.current!, caminante);
    nuevo.conTalla(tallar);
    nuevo.conRegalo(estallido);
    nuevo.conVisita(() => recibir.current());
    setMotor(nuevo);
    return nuevo.destruir;
  }, [caminante]);

  // Las frases de cada día, para llenar los libros.
  const cargarFrases = useCallback(async () => {
    try {
      const respuesta = await fetch("/api/arbol/libros", { cache: "no-store" });
      if (respuesta.ok) setFrases(await respuesta.json());
    } catch (error) {
      console.error("No se pudieron traer las frases:", error);
    }
  }, []);
  useEffect(() => {
    void cargarFrases();
  }, [cargarFrases]);
  useEffect(() => {
    motor?.ponerFrases(frases);
  }, [motor, frases]);

  useEffect(() => {
    motor?.actualizar({ estado, seleccion: null, arrastrada: null, borrador: null });
  }, [motor, estado]);

  // La tele se ve encendida mientras haya un casete puesto, lo pusiera quien lo pusiera.
  useEffect(() => {
    motor?.encenderTele(puesta !== null);
  }, [motor, puesta, estado]);

  // Con un panel abierto se pierden los "soltar tecla": sin esto seguiría andando solo.
  const detenido = pausado || radio || noel || regalo !== null || cuadro !== null || fotoAbierta !== null;
  useEffect(() => {
    quieto.current = detenido;
    if (!detenido) return;
    caminante.pasos.clear();
    setPulsadas(new Set());
  }, [detenido, caminante]);

  useEffect(() => {
    // El secreto de las ventanas no se anuncia: se descubre.
    caminante.alSonar = (que) => {
      if (que === "paso") return paso();
      if (que === "salio" || que === "entro") return setFuera(que === "salio");
      aterrizaje();
      if (que === "aterriza") setVolando(false);
    };
  }, [caminante]);

  // El botón calla todo lo del juego: fuego, pisadas, efectos, gato y radio.
  useEffect(() => {
    silenciar(!sonido);
    silenciarRadio(!sonido);
  }, [sonido]);

  // Al salir, si estaba callado, la radio no debe volver a oírse de golpe.
  useEffect(() => () => {
    if (estaCallado()) pausarRadio();
    silenciar(false);
    silenciarRadio(false);
    acercarRadio(1);
  }, []);

  // Fuego y radio se oyen según la distancia. El fuego calla durante la película.
  useEffect(() => {
    if (pausado) return void acercarRadio(0);
    const fuego = chimenea();
    const ajustar = window.setInterval(() => {
      const { x, z } = caminante.asiento ?? caminante.postura;
      fuego.volumen(0.6 * porDistancia(Math.hypot(x - 3, z + 2.2)));
      acercarRadio(porDistancia(Math.hypot(x - 6.4, z - 2.2)));
    }, 150);
    return () => {
      window.clearInterval(ajustar);
      fuego.parar();
    };
  }, [pausado, caminante]);

  // La brisa: fuera sopla siempre; dentro, solo con alguna ventana abierta y
  // más fuerte cuanto más cerca.
  const abiertas = estado.config.ventanas ?? 0;
  const [fuera, setFuera] = useState(false);
  useEffect(() => {
    if ((!abiertas && !fuera) || pausado) return;
    const viento = brisa();
    const donde: [number, number][] = [[-2.85, -2.6], [-6.9, 1.2], [-6.9, 6.6]];
    const ajustar = window.setInterval(() => {
      const { x, z } = caminante.asiento ?? caminante.postura;
      const cerca = Math.max(0, ...donde.map(([vx, vz], i) => (abiertas & (1 << i) ? porDistancia(Math.hypot(x - vx, z - vz)) : 0)));
      viento.volumen(fuera ? 0.09 : 0.026 + 0.105 * cerca);
    }, 200);
    return () => {
      window.clearInterval(ajustar);
      viento.parar();
    };
  }, [abiertas, fuera, pausado, caminante]);

  // Leyendo, las flechas pasan las hojas y Escape cierra el libro.
  const hojear = (sentido: 1 | -1) => {
    const paso = motor?.pasarHoja(sentido);
    if (paso) pagina();
    if (paso === "libro") madera();
    if (motor) setEnVoz(motor.textoALaVista());
  };
  const cerrarLibro = () => {
    motor?.cerrarLibro();
    setLeyendo(false);
    setEnVoz("");
  };
  const mandos = useRef({ hojear, cerrarLibro });
  useEffect(() => {
    mandos.current = { hojear, cerrarLibro };
  });
  useEffect(() => {
    if (!leyendo) return;
    // En captura: llega antes que las teclas de caminar.
    const alTeclear = (e: KeyboardEvent) => {
      const tecla = e.key.toLowerCase();
      if (tecla === "arrowright" || tecla === "d") mandos.current.hojear(1);
      else if (tecla === "arrowleft" || tecla === "a") mandos.current.hojear(-1);
      else if (tecla === "escape") mandos.current.cerrarLibro();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, [leyendo]);

  const alternarTercera = () => {
    caminante.tercera = !tercera;
    setTercera(!tercera);
  };

  const brincar = () => {
    if (saltar(caminante)) salto();
    setSentado(false);
  };

  useEffect(() => {
    if (!aviso) return;
    const espera = window.setTimeout(() => setAviso(""), 3500);
    return () => window.clearTimeout(espera);
  }, [aviso]);

  useEffect(() => {
    Object.assign(caminante, ajustes);
  }, [caminante, ajustes]);

  useEffect(() => {
    const alTeclear = (activo: boolean) => (e: KeyboardEvent) => {
      const hacia = TECLAS[e.key.toLowerCase()];
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Shift") caminante.corre = activo;
      // Soltar siempre cuenta; pulsar, solo si no hay un panel delante.
      if (!activo) {
        if (e.key === " ") marcar("salto", false);
        if (hacia) {
          caminante.pasos.delete(hacia);
          marcar(hacia, false);
        }
        return;
      }
      if (quieto.current) return;
      if (e.key.toLowerCase() === "e") return bajarDelTrineo(caminante);
      if (e.key === "Tab") {
        e.preventDefault();
        if (!e.repeat) setLimpio((antes) => !antes);
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        marcar("salto", true);
        if (!e.repeat) brincar();
        return;
      }
      if (!hacia) return;
      e.preventDefault();
      setSentado(false);
      caminante.pasos.add(hacia);
      marcar(hacia, true);
    };
    const soltar = () => {
      caminante.pasos.clear();
      caminante.corre = false;
      setPulsadas(new Set());
    };
    const bajar = alTeclear(true);
    const subir = alTeclear(false);
    // Con el puntero capturado (opcional en escritorio) se mira sin arrastrar.
    const alMoverRaton = (e: MouseEvent) => {
      if (document.pointerLockElement === lienzo.current) girarVista(caminante, e.movementX, e.movementY);
    };
    const alCapturar = () => setCapturado(document.pointerLockElement === lienzo.current);
    window.addEventListener("keydown", bajar);
    window.addEventListener("keyup", subir);
    window.addEventListener("blur", soltar);
    document.addEventListener("mousemove", alMoverRaton);
    document.addEventListener("pointerlockchange", alCapturar);
    return () => {
      window.removeEventListener("keydown", bajar);
      window.removeEventListener("keyup", subir);
      window.removeEventListener("blur", soltar);
      document.removeEventListener("mousemove", alMoverRaton);
      document.removeEventListener("pointerlockchange", alCapturar);
    };
  }, [caminante]);

  const alBajar = (e: EventoPuntero) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: 0 };
  };
  const alMover = (e: EventoPuntero) => {
    const previo = arrastre.current;
    if (!previo || capturado) return;
    const dx = e.clientX - previo.x;
    const dy = e.clientY - previo.y;
    girarVista(caminante, dx, dy);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: previo.recorrido + Math.hypot(dx, dy) };
  };
  const alSoltar = (e: EventoPuntero) => {
    const fue = arrastre.current;
    arrastre.current = null;
    if (fue && fue.recorrido <= TOQUE) usar(e.clientX, e.clientY);
  };

  /** Lo que hace un toque en ese punto de la pantalla. */
  const usar = (x: number, y: number) => {
    if (motor?.leyendo()) {
      const sentido = motor.tocarLibro(x, y);
      return sentido ? hojear(sentido) : cerrarLibro();
    }
    const cosa = motor?.tocar(x, y);
    if (cosa === "interruptor") {
      interruptorClic();
      return alPulsarLuz();
    }
    if (cosa === "radio") return setRadio(true);
    if (cosa === "sofa") {
      if (!motor!.sentarse(x, y)) return setAviso("Acércate un poco más");
      // Suena al tocar el cojín, no al pulsar.
      window.setTimeout(sentarse, 1150);
      setSentado(true);
      return;
    }
    if (cosa === "tele" || (cosa === "video" && puesta !== null)) {
      if (puesta !== null) return alVerPelicula();
      return setAviso("Coge un casete y mételo en la videocasetera");
    }
    if (cosa) {
      if (cosa === "video") casetera();
      void motor!.usar(cosa).then(({ aviso: pista, cinta, hecho, cambio, cuadro: elegido }) => {
        if (pista) setAviso(pista);
        if (hecho === "abrir" || hecho === "cerrar") setAviso(hecho === "abrir" ? "Que respire la casa" : "Ventana cerrada");
        if (cambio) {
          if (hecho === "abrir" || hecho === "cerrar") madera();
          else if (hecho === "prender") cerilla();
          else if (hecho === "apagar") soplo();
          else interruptorClic();
          alConfigurar(cambio);
        }
        if (elegido) {
          madera();
          // Se deja ver el balanceo antes de abrir.
          window.setTimeout(() => setCuadro(elegido), 900);
        }
        if (hecho === "puerta") {
          toctoc();
          window.setTimeout(abrirPuerta, 900);
          window.setTimeout(() => {
            cascabeles();
            setAviso("«¡Feliz Navidad! Les traje una cosita.»");
          }, 3200);
          window.setTimeout(() => setAviso("El regalo ya está bajo el árbol"), 7000);
          window.setTimeout(cerrarPuerta, 8500);
        }
        if (hecho === "estrella") brillo();
        if (hecho === "trineo") setVolando(true);
        if (hecho === "muneco") {
          // Solo sus pisadas, cuando cada pie llega al suelo (calla si está parado).
          for (let n = 0; n < 30; n++) {
            const s = (Math.PI / 2 + n * Math.PI) / PASOS_LADRON;
            if ((s > 3.4 && s < 7.2) || (s > 8.8 && s < 12.2) || (s > 13.4 && s < 16.8)) window.setTimeout(pisadaLadron, s * 1000);
          }
        }
        if (hecho === "duendes") {
          const luego = (s: number, que: () => void) => void window.setTimeout(que, s * 1000);
          musicaDuendes();
          abrirPuerta();
          // Sus pisadas y saltos son los tuyos, más fuertes para oírse sobre la música.
          const FUERTE = 3.2;
          /** Una pisada en cada pulso entre esos dos momentos. */
          const pisar = (desde: number, hasta: number) => {
            for (let n = Math.ceil((desde - enPulso(0)) / PULSO); enPulso(n) < hasta; n++) luego(enPulso(n), () => paso(FUERTE));
          };
          const brincar = (desde: number, pulsos: number) => {
            luego(desde, () => salto(FUERTE));
            luego(desde + pulsos * PULSO, () => aterrizaje(FUERTE));
          };
          pisar(1, BAILE.ola);
          // En la ola salta uno en cada pulso.
          for (let n = 11; enPulso(n) < BAILE.ronda; n++) brincar(enPulso(n), 2);
          pisar(BAILE.ronda, BAILE.final);
          brincar(BAILE.solo(0), 3);
          brincar(BAILE.solo(3) + PULSO, 2);
          brincar(BAILE.final, 2);
          brincar(BAILE.final + PULSO * 2, 2);
          pisar(BAILE.salen, BAILE.dura - 1.5);
          [1, BAILE.ola, BAILE.ronda + 1.6, BAILE.solo(1), BAILE.solo(3), BAILE.final].forEach((t) => luego(t, () => cascabeles(0.22)));
          luego(4.6, cerrarPuerta);
          luego(BAILE.salen - 0.6, abrirPuerta);
          luego(BAILE.dura - 0.4, cerrarPuerta);
        }
        if (hecho === "billete") window.setTimeout(pagina, 1000);
        if (hecho === "libro") {
          madera();
          window.setTimeout(pagina, 1700);
          // Si antes falló la carga, se reintenta.
          if (!frases.length) void cargarFrases();
          setLeyendo(true);
          window.setTimeout(() => setEnVoz(motor!.textoALaVista()), 2000);
        }
        // Suena cuando el leño toca las brasas.
        if (hecho === "fuego") window.setTimeout(lena, 1750);
        if (hecho === "perchero") {
          tela();
          window.setTimeout(tela, 2600);
        }
        if (hecho === "cascanueces") {
          marcha();
          window.setTimeout(crac, 560);
        }
        if (hecho === "santa") {
          if (cosa === "media") {
            cascabeles();
            window.setTimeout(jojojo, 950);
          }
          window.setTimeout(() => setNoel(true), cosa === "media" ? 3200 : 0);
        }
        if (hecho === "gato") ronroneo();
        // Suena cuando la taza llega a la boca.
        if (hecho === "taza") window.setTimeout(sorbo, 3900);
        if (cosa!.startsWith("cinta")) golpecito();
        if (cinta !== undefined) {
          alMeterCinta(cinta as 0 | 1);
        }
      });
      return;
    }
    const id = motor?.localizar(x, y).pieza;
    if (estado.fotos.some((f) => f.id === id)) return setFotoAbierta(id!);
    const tipo = estado.items.find((i) => i.id === id)?.tipo;
    if (tipo && (REGALOS as readonly string[]).includes(tipo)) {
      const pista = motor!.abrirRegalo(id!);
      if (pista === "¡Sorpresa!") {
        tela();
        // Cuando ya se ha visto lo de dentro, se puede guardar otra foto.
        window.setTimeout(() => setRegalo(id!), 4600);
      }
      if (pista) setAviso(pista);
    }
  };

  const conMando = useMando({
    pulsar: (boton) => {
      // Con un panel abierto, el mando solo sirve para cerrarlo.
      if (detenido) {
        if (boton === "circulo") [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].filter((d) => d !== dialogo.current).at(-1)?.close();
        return;
      }
      if (boton === "equis") brincar();
      else if (boton === "cuadrado") usar(window.innerWidth / 2, window.innerHeight / 2);
      else if (boton === "triangulo") alternarTercera();
      else if (boton === "options") setLimpio((v) => !v);
      else if (boton === "l1" || boton === "r1") {
        if (leyendo) hojear(boton === "r1" ? 1 : -1);
      } else if (boton === "circulo") {
        if (leyendo) return cerrarLibro();
        if (volando) return bajarDelTrineo(caminante);
        if (sentado) {
          levantarse(caminante);
          setSentado(false);
        }
      }
    },
    mirar: (dx, dy) => {
      if (!detenido) girarVista(caminante, dx, dy);
    },
    andar: (pasos, corre) => {
      if (detenido) return;
      caminante.corre = corre;
      if (pasos.size) setSentado(false);
      caminante.pasos.clear();
      pasos.forEach((paso) => caminante.pasos.add(paso));
    },
  });

  return (
    <dialog ref={dialogo}
      onCancel={(e) => {
        if (!leyendo || e.target !== e.currentTarget) return;
        e.preventDefault();
        cerrarLibro();
      }}
      // Cerrar la radio o una foto de dentro no debe sacarte del recorrido.
      onClose={(e) => e.target === e.currentTarget && alSalir()} aria-label="Recorrer el lugar" data-limpio={limpio}
      className="m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0 text-[var(--texto)] outline-none">
      <canvas ref={lienzo} className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} />

      {/* Con mando se actúa sobre lo que queda en el centro. */}
      {conMando && !leyendo && <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/60 bg-white/90" />}

      <button onClick={() => dialogo.current?.close()} className="boton-arbol absolute left-4 top-[calc(env(safe-area-inset-top)+1rem)]">
        ← Salir
      </button>
      <BotonPantalla className="absolute left-32 top-[calc(env(safe-area-inset-top)+1rem)]" />
      <button onClick={alPulsarLuz} aria-pressed={estado.config.luz !== false}
        className="boton-arbol absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4">
        💡 Luz
      </button>
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] right-4 flex flex-col items-end gap-2">
        <details className="relative">
          <summary className="boton-arbol list-none">✨ Luces del árbol</summary>
          <div className="absolute bottom-0 right-full mr-2 flex w-56 flex-col gap-2 rounded-2xl border border-white/15 bg-[#040d24]/95 p-3 text-sm">
            <button className="boton-arbol" aria-pressed={estado.config.encendido}
              onClick={() => {
                interruptorClic();
                alConfigurar({ encendido: !estado.config.encendido });
              }}>
              {estado.config.encendido ? "Encendidas" : "Apagadas"}
            </button>
            <label className="flex flex-col gap-1">
              Cómo alumbran
              <select value={estado.config.animacion ?? "respiran"} onChange={(e) => alConfigurar({ animacion: e.target.value as Animacion })}
                className="min-h-11 rounded-xl border border-white/20 bg-[#040d24] px-2">
                {ANIMACIONES.map((a) => <option key={a} value={a}>{NOMBRES_ANIMACION[a]}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              Ritmo
              <select value={estado.config.ritmo ?? 1} onChange={(e) => alConfigurar({ ritmo: Number(e.target.value) })}
                className="min-h-11 rounded-xl border border-white/20 bg-[#040d24] px-2">
                {RITMOS.map((v) => <option key={v} value={v}>{NOMBRES_RITMO[v]}</option>)}
              </select>
            </label>
          </div>
        </details>
        <button onClick={() => setSonido(!sonido)} aria-pressed={sonido} className="boton-arbol">{sonido ? "🔊" : "🔇"} Sonido del juego</button>
        {volando && <button className="boton-arbol" onClick={() => bajarDelTrineo(caminante)}>🛷 Bajar del trineo</button>}
        <button onClick={brincar} className="boton-arbol" data-pulsado={pulsadas.has("salto")}>{volando ? "⤒ Subir" : "⤒ Saltar"}</button>
        <button className="boton-arbol" aria-pressed={tercera} onClick={alternarTercera}>
          👤 Tercera persona
        </button>
        {sentado && (
          <button className="boton-arbol" onClick={() => { levantarse(caminante); setSentado(false); }}>Levantarse</button>
        )}
      </div>
      <details className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] max-w-56 text-right text-xs">
        <summary className="boton-arbol list-none">Controles</summary>
        <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#040d24]/90 p-3 text-left">
          <p>Arrastra para mirar. Camina con WASD, las flechas o los botones; con Shift corres; salta con la barra espaciadora; Tab oculta los botones. Toca el gato, la taza, los casetes, la radio, un sofá, el perchero, los cuadros, los regalos, el fuego, el tocón, los libros, las ventanas, la puerta, la copa del árbol o el interruptor, las velas, las plantas, el muñeco. Fuera, el trineo: mira arriba o abajo para subir o bajar, W/S velocidad, A/D virar; toca el suelo o pulsa E para aterrizar. Y mira las medias de la chimenea.</p>
          <p>Mando de PS4: palanca izquierda camina (L2 o R2 corren) y la derecha mira; ✕ salta, □ usa lo que está en el punto del centro, △ tercera persona, ○ cierra o se levanta, L1 y R1 pasan las hojas y Options oculta los botones.</p>
          <label className="flex flex-col gap-1">
            Sensibilidad
            <input type="range" min="0.4" max="2" step="0.1" value={ajustes.sensibilidad}
              onChange={(e) => setAjustes({ ...ajustes, sensibilidad: Number(e.target.value) })} />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ajustes.invertirY} onChange={(e) => setAjustes({ ...ajustes, invertirY: e.target.checked })} />
            Invertir vertical
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ajustes.balanceo} onChange={(e) => setAjustes({ ...ajustes, balanceo: e.target.checked })} />
            Balanceo al andar
          </label>
          <button className="boton-arbol" onClick={() => void lienzo.current?.requestPointerLock()}>
            Mirar con el ratón (Esc suelta)
          </button>
        </div>
      </details>

      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-4 grid grid-cols-3 gap-2">
        {BOTONES.map(([paso, signo, nombre, sitio]) => (
          <button key={paso} aria-label={nombre} data-pulsado={pulsadas.has(paso)} className={`boton-arbol h-14 w-14 select-none touch-none ${sitio}`}
            onPointerDown={() => caminante.pasos.add(paso)}
            onPointerUp={() => caminante.pasos.delete(paso)}
            onPointerLeave={() => caminante.pasos.delete(paso)}
            onPointerCancel={() => caminante.pasos.delete(paso)}
            onContextMenu={(e) => e.preventDefault()}>
            {signo}
          </button>
        ))}
      </div>

      {leyendo && (
        <p className="pointer-events-none absolute inset-x-0 top-20 text-center text-xs text-[var(--texto-suave)]">
          Toca la página derecha para avanzar, la izquierda para volver y fuera del libro para cerrarlo.
        </p>
      )}
      <p aria-live="polite" className="sr-only">{enVoz}</p>
      <p role="status" className="pointer-events-none absolute inset-x-0 bottom-28 text-center">
        {aviso && <span className="rounded-full bg-black/65 px-4 py-2 text-sm">{aviso}</span>}
      </p>

      {regalo !== null && (
        <CuadroFoto
          titulo="🎁 Dentro del regalo"
          fotoId={estado.config.regalos?.[regalo] || estado.config.regalo}
          fija={!estado.config.regalos?.[regalo] && Boolean(estado.config.regalo)}
          alGuardar={(fotoId) => {
            const regalos = { ...estado.config.regalos };
            if (fotoId) regalos[regalo] = fotoId;
            else delete regalos[regalo];
            alConfigurar({ regalos });
          }}
          alCerrar={() => setRegalo(null)}
        />
      )}
      {cuadro !== null && (
        <CuadroFoto
          titulo="🖼️ Cuadro"
          fotoId={estado.config.cuadros?.[cuadro]}
          alGuardar={(fotoId) => {
            const cuadros = { ...estado.config.cuadros };
            if (fotoId) cuadros[cuadro] = fotoId;
            else delete cuadros[cuadro];
            alConfigurar({ cuadros });
          }}
          alCerrar={() => setCuadro(null)}
        />
      )}
      {noel && (
        <PapaNoel
          fotoId={estado.config.regalo}
          alElegirFoto={(regalo) => alConfigurar({ regalo })}
          alCerrar={() => {
            setNoel(false);
            motor?.despedirSanta();
            cascabeles();
          }}
        />
      )}
      {radio && <Radio alCerrar={() => setRadio(false)} />}
      {foto && <VistaFoto foto={foto} alCerrar={() => setFotoAbierta(null)} />}
    </dialog>
  );
}
