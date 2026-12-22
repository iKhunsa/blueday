"use client";

// El editor: barra superior, categorías, visor, inventario y barra de ambiente.
// En pantallas estrechas el inventario sube desde abajo.
import Link from "next/link";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, useSyncExternalStore } from "react";
import {
  ArrowLeft, Camera, Candy, CircleDot, Clapperboard, Copy, Eye, Footprints, Gauge, Gift, Image as IconoFoto, Lamp,
  Lightbulb, Maximize, Minimize, Minus, MoreHorizontal, Music, PanelRightClose, PanelRightOpen, Plus, Printer,
  LocateFixed, Redo2, RotateCcw, RotateCw, Sparkles, Star, Trash2, TreePine, Undo2, Volume2, VolumeX, Waves, X,
} from "lucide-react";
import {
  colgarPieza, empezarDeNuevo, envolverArbol, nuevaFoto, nuevoTrazo, sorprender,
} from "@/lib/arbol/acciones";
import { ESFERAS, esFoto, type Estado, type Item, type Operacion } from "@/lib/arbol/estado";
import { descargar, subirFoto } from "@/lib/arbol/imagen";
import { brillo, campanita, golpecito } from "@/lib/arbol/sonido";
import { alternarRadio, cargarPistas, elegirPista, escucharRadio, leerRadio, pausarRadio } from "@/lib/arbol/radio";
import { NOMBRES_PIEZA } from "@/lib/arbol/voxel/modelos";
import Escenario, { type ControlEscenario, type Seleccion } from "./Escenario";
import Inventario, { ELECCION_INICIAL, Miniatura, PESTANAS, piezaDe, pincelDe, type Pestana } from "./Inventario";
import { calidadGuardada, sinTarjeta, type Calidad } from "./motor/motor";
import VistaFoto from "./VistaFoto";

const ICONOS: Record<Pestana, typeof Star> = {
  esferas: CircleDot, clasicos: Candy, puntas: Star, regalos: Gift, luces: Lightbulb, guirnaldas: Waves, arbol: TreePine, fotos: IconoFoto,
};

type Props = {
  estado: Estado;
  cambiar: (ops: Operacion[]) => void;
  deshacer: () => void;
  rehacer: () => void;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  /** "Guardado", "Guardando…" o el aviso de conexión. */
  aviso: string;
  hayPelicula: boolean;
  /** Título de la película que está puesta y aún no se está viendo aquí. */
  enCartel: string | null;
  alRecorrer: () => void;
  alPelicula: () => void;
};

/** Botón de solo icono, con su nombre al pasar por encima y para lectores. */
function Accion({ nombre, children, tip = "abajo", ...resto }: {
  nombre: string; children: ReactNode; tip?: "arriba" | "abajo" | "derecha" | "izquierda";
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={nombre} data-tip={nombre} data-lado={tip} className="icono" {...resto}>
      {children}
    </button>
  );
}

export default function Editor(props: Props) {
  const { estado, cambiar, deshacer, rehacer } = props;
  const [pestana, setPestana] = useState<Pestana>("esferas");
  const [eleccion, setEleccion] = useState(ELECCION_INICIAL);
  const [seleccion, setSeleccion] = useState<Seleccion>(null);
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const [sonido, setSonido] = useState(true);
  const radio = useSyncExternalStore(escucharRadio, leerRadio, leerRadio);
  const [canciones, setCanciones] = useState(false);
  const [calidad, setCalidad] = useState<Calidad>(calidadGuardada);
  const [lento] = useState(sinTarjeta);
  const [disfrutar, setDisfrutar] = useState(false);
  // En pantallas pequeñas el inventario empieza plegado para dejar ver el árbol.
  const [panel, setPanel] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [menu, setMenu] = useState(false);
  const [completa, setCompleta] = useState(false);
  const escenario = useRef<ControlEscenario>(null);

  const pincel = pincelDe(pestana, eleccion);
  const foto = estado.fotos.find((f) => f.id === fotoAbierta);
  const elegida = piezaDe(pestana, eleccion);
  const item = seleccion?.coleccion === "items" ? estado.items.find((i) => i.id === seleccion.id) : undefined;
  const trazo = seleccion?.coleccion === "trazos" ? estado.trazos.find((t) => t.id === seleccion.id) : undefined;

  const hacer = (ops: Operacion[], efecto: () => void = campanita) => {
    const hayLuces = ops.some((op) => op.t === "poner" && op.coleccion === "trazos" && "clase" in op.valor && op.valor.clase === "luz");
    cambiar(hayLuces ? [...ops, { t: "config", cambios: { encendido: true } }] : ops);
    if (sonido) efecto();
  };
  const ponerItem = (valor: Item) => hacer([{ t: "poner", coleccion: "items", valor }], golpecito);
  const quitarSeleccion = () => {
    if (!seleccion) return;
    hacer([{ t: "quitar", ...seleccion }], golpecito);
    setSeleccion(null);
  };
  const girarPieza = () => item && ponerItem({ ...item, giro: ((item.giro ?? 0) + 45) % 360 });
  const duplicar = () => {
    if (!item) return;
    const id = crypto.randomUUID();
    // Al lado y un poco más abajo, en busca de su propia rama.
    ponerItem({ ...item, id, r: undefined, x: item.x + (item.x > 300 ? -34 : 34), y: item.y + 14 });
    setSeleccion({ coleccion: "items", id });
  };
  const guardarFoto = async () => {
    try {
      descargar(await escenario.current!.capturar());
    } catch (error) {
      console.error(error);
      alert("No se pudo guardar la foto.");
    }
  };

  useEffect(() => void cargarPistas(), []);

  useEffect(() => {
    const alCambiar = () => setCompleta(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", alCambiar);
    return () => document.removeEventListener("fullscreenchange", alCambiar);
  }, []);

  // Disfrutar: sin herramientas, con música y el árbol girando muy despacio.
  useEffect(() => {
    if (!disfrutar) return;
    const callada = !leerRadio().sonando;
    if (callada) alternarRadio();
    setSeleccion(null);
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const giro = quieto ? 0 : window.setInterval(() => escenario.current?.girar(0.004), 50);
    return () => {
      window.clearInterval(giro);
      if (callada) pausarRadio();
    };
  }, [disfrutar]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const mando = e.ctrlKey || e.metaKey;
      const tecla = e.key.toLowerCase();
      if (mando && (tecla === "y" || (tecla === "z" && e.shiftKey))) rehacer();
      else if (mando && tecla === "z") deshacer();
      else if (mando) return;
      else if (tecla === "delete" || tecla === "backspace") quitarSeleccion();
      else if (tecla === "escape") {
        setSeleccion(null);
        setMenu(false);
        setDisfrutar(false);
      } else if (tecla === "r") girarPieza();
      else if (tecla === "d") duplicar();
      else if (tecla === "h") setPanel((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  const elegirPestana = (p: Pestana) => {
    // Tocar otra vez la categoría abierta pliega el panel.
    setPanel(p === pestana ? !panel : true);
    setPestana(p);
    setSeleccion(null);
  };
  const pantalla = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  const elegirCalidad = (v: Calidad) => {
    localStorage.setItem("arbol-calidad", v);
    setCalidad(v);
  };
  const delMenu = (accion: () => void) => () => {
    setMenu(false);
    accion();
  };

  return (
    <div className="estudio" data-disfrutar={disfrutar} data-panel={panel}>
      <header className="barra barra-arriba no-imprimir">
        <Link href="/" aria-label="Volver" data-tip="Volver" data-lado="derecha" className="icono"><ArrowLeft size={18} /></Link>
        <h1 className="titulo">Nuestro árbol</h1>
        <p role="status" className="estado-guardado">{props.aviso}</p>
        <span className="flex-1" />
        <Accion nombre="Deshacer (Ctrl+Z)" disabled={!props.puedeDeshacer} onClick={deshacer}><Undo2 size={18} /></Accion>
        <Accion nombre="Rehacer (Ctrl+Y)" disabled={!props.puedeRehacer} onClick={rehacer}><Redo2 size={18} /></Accion>
        <span className="divisor" />
        <button type="button" className="boton" aria-label="Recorrer" onClick={props.alRecorrer}><Footprints size={16} /><span className="rotulo">Recorrer</span></button>
        <button type="button" className="boton" aria-label="Disfrutar" onClick={() => setDisfrutar(true)}><Eye size={16} /><span className="rotulo">Disfrutar</span></button>
        <button type="button" className="boton boton-principal solo-ancho" onClick={guardarFoto}><Camera size={16} />Guardar foto</button>
        <div className="relative">
          <Accion nombre="Más acciones" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={18} /></Accion>
          {menu && (
            <div role="menu" className="menu">
              <button role="menuitem" className="solo-estrecho" onClick={delMenu(guardarFoto)}><Camera size={16} />Guardar foto</button>
              <button role="menuitem" onClick={delMenu(props.alPelicula)}><Clapperboard size={16} />{props.hayPelicula ? "Ver película" : "Casetes"}</button>
              <button role="menuitem" onClick={delMenu(() => window.print())}><Printer size={16} />Imprimir</button>
              <button role="menuitem" className="peligro" onClick={delMenu(() => hacer(empezarDeNuevo(estado), golpecito))}>
                <RotateCcw size={16} />Empezar de nuevo
              </button>
            </div>
          )}
        </div>
      </header>

      <nav aria-label="Categorías" className="categorias no-imprimir">
        {(Object.keys(PESTANAS) as Pestana[]).map((p) => {
          const Icono = ICONOS[p];
          return (
            <button key={p} type="button" aria-current={p === pestana && panel} onClick={() => elegirPestana(p)} className="categoria">
              <Icono size={18} />
              <span>{PESTANAS[p]}</span>
            </button>
          );
        })}
      </nav>

      <div className="visor">
        <Escenario
          ref={escenario}
          calidad={calidad}
          estado={estado}
          alAbrirFoto={(f) => setFotoAbierta(f.id)}
          edicion={disfrutar ? undefined : {
            seleccion,
            pincel,
            alTocar: (punto, lado) => {
              if (seleccion) setSeleccion(null);
              else if (elegida) hacer(colgarPieza(estado, elegida, punto, lado));
            },
            alTocarPieza: (pieza) => setSeleccion({ coleccion: "items", id: pieza.id }),
            alTocarTrazo: (id) => setSeleccion({ coleccion: "trazos", id }),
            alMover: (pieza) => hacer([{ t: "poner", coleccion: esFoto(pieza) ? "fotos" : "items", valor: pieza }], golpecito),
            alDibujar: (puntos, lado, apoyos) => pincel && hacer([nuevoTrazo(pincel.clase, pincel.estilo, puntos, lado, apoyos)]),
          }}
        />
        <div className="camara no-imprimir" role="toolbar" aria-label="Cámara">
          <Accion tip="izquierda" nombre="Girar a la izquierda" onClick={() => escenario.current?.girar(-Math.PI / 6)}><RotateCcw size={16} /></Accion>
          <Accion tip="izquierda" nombre="Girar a la derecha" onClick={() => escenario.current?.girar(Math.PI / 6)}><RotateCw size={16} /></Accion>
          <Accion tip="izquierda" nombre="Acercar" onClick={() => escenario.current?.acercar(0.85)}><Plus size={16} /></Accion>
          <Accion tip="izquierda" nombre="Alejar" onClick={() => escenario.current?.acercar(1.18)}><Minus size={16} /></Accion>
          <Accion tip="izquierda" nombre="Restablecer la cámara" onClick={() => escenario.current?.restablecer()}><LocateFixed size={16} /></Accion>
          <Accion tip="izquierda" nombre={completa ? "Salir de pantalla completa" : "Pantalla completa"} onClick={pantalla}>
            {completa ? <Minimize size={16} /> : <Maximize size={16} />}
          </Accion>
        </div>
        {props.enCartel !== null && !disfrutar && (
          <button type="button" className="boton boton-principal en-cartel no-imprimir" onClick={props.alPelicula}>
            <Clapperboard size={16} />En la tele: «{props.enCartel}» · Ver aquí
          </button>
        )}
        {lento && !disfrutar && (
          <p role="status" className="aviso-lento no-imprimir">
            Este navegador no está usando la tarjeta gráfica. Activa la «aceleración de gráficos» en sus ajustes y reinícialo para que vaya fluido.
          </p>
        )}
        {disfrutar && (
          <button type="button" className="boton volver-a-decorar" onClick={() => setDisfrutar(false)}><X size={16} />Volver a decorar</button>
        )}

        {(item || trazo) && (
          <div className="contextual no-imprimir" role="group" aria-label="Objeto seleccionado">
            <strong>{item ? NOMBRES_PIEZA[item.tipo] : trazo!.clase === "luz" ? "Tira de luces" : "Guirnalda"}</strong>
            {item && (ESFERAS as readonly string[]).includes(item.tipo) && (
              <div className="colores" role="group" aria-label="Color de la esfera">
                {ESFERAS.map((tipo) => (
                  <button key={tipo} type="button" aria-label={NOMBRES_PIEZA[tipo]} aria-pressed={tipo === item.tipo} title={NOMBRES_PIEZA[tipo]}
                    onClick={() => ponerItem({ ...item, tipo })}>
                    <Miniatura clave={tipo} />
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-1">
              {item && <Accion tip="arriba" nombre="Girar (R)" onClick={girarPieza}><RotateCw size={16} /></Accion>}
              {item && <Accion tip="arriba" nombre="Duplicar (D)" onClick={duplicar}><Copy size={16} /></Accion>}
              <Accion tip="arriba" nombre="Eliminar (Supr)" onClick={quitarSeleccion}><Trash2 size={16} color="var(--peligro)" /></Accion>
              <Accion tip="arriba" nombre="Cerrar (Esc)" onClick={() => setSeleccion(null)}><X size={16} /></Accion>
            </div>
            {item && <p className="nota">Arrástralo sobre el árbol para cambiarlo de sitio.</p>}
          </div>
        )}
      </div>

      <aside className="panel no-imprimir" aria-label={PESTANAS[pestana]} hidden={!panel}>
        <div className="panel-titulo">
          <h2>{PESTANAS[pestana]}</h2>
          <Accion tip="izquierda" nombre="Plegar el inventario (H)" onClick={() => setPanel(false)}><PanelRightClose size={16} /></Accion>
        </div>
        <div className="panel-cuerpo">
          <Inventario
            pestana={pestana}
            eleccion={eleccion}
            alElegir={setEleccion}
            config={estado.config}
            alConfigurar={(cambios) => hacer([{ t: "config", cambios }])}
            alEnvolver={(modo, vueltas) => pincel && hacer(envolverArbol(pincel.clase, pincel.estilo, modo, vueltas), brillo)}
            cuantasFotos={estado.fotos.length}
            alSubirFoto={async (archivo, texto) => {
              const fotoId = await subirFoto(archivo);
              hacer([nuevaFoto(fotoId, texto, estado.fotos.length, escenario.current?.lado())], brillo);
            }}
          />
        </div>
      </aside>

      <footer className="barra barra-abajo no-imprimir" aria-label="Ambiente">
        <Accion tip="arriba" nombre={estado.config.encendido ? "Apagar las luces del árbol" : "Encender las luces del árbol"} aria-pressed={estado.config.encendido}
          onClick={() => hacer([{ t: "config", cambios: { encendido: !estado.config.encendido } }], brillo)}><Lightbulb size={18} /></Accion>
        <Accion tip="arriba" nombre="Luz de la habitación" aria-pressed={estado.config.luz !== false}
          onClick={() => hacer([{ t: "config", cambios: { luz: estado.config.luz === false } }], golpecito)}><Lamp size={18} /></Accion>
        <Accion tip="arriba" nombre="Sonidos al decorar" aria-pressed={sonido} onClick={() => setSonido(!sonido)}>
          {sonido ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </Accion>
        <div className="relative">
          <Accion tip="arriba" nombre="Música" aria-expanded={canciones} aria-pressed={radio.sonando} onClick={() => setCanciones(!canciones)}><Music size={18} /></Accion>
          {canciones && (
            <div role="menu" className="menu menu-arriba">
              {radio.pistas.map((pista, i) => (
                <button key={pista.archivo} role="menuitemradio" aria-checked={radio.sonando && radio.indice === i}
                  onClick={() => { elegirPista(i); setCanciones(false); }}>
                  <Music size={16} />{pista.titulo}
                </button>
              ))}
              {radio.sonando && (
                <button role="menuitem" onClick={() => { pausarRadio(); setCanciones(false); }}><VolumeX size={16} />Apagar la música</button>
              )}
            </div>
          )}
        </div>
        <span className="divisor" />
        <label className="selector" data-tip="Calidad gráfica" data-lado="arriba">
          <Gauge size={16} />
          <span className="sr-only">Calidad gráfica</span>
          <select value={calidad} onChange={(e) => elegirCalidad(e.target.value as Calidad)}>
            <option value="cpu">Solo CPU</option>
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
          </select>
        </label>
        <span className="divisor" />
        <button type="button" className="boton" aria-label="Sorpréndeme" onClick={() => hacer(sorprender(estado), brillo)}><Sparkles size={16} /><span className="rotulo">Sorpréndeme</span></button>
        <span className="flex-1" />
        {!panel && <Accion tip="arriba" nombre="Mostrar el inventario (H)" onClick={() => setPanel(true)}><PanelRightOpen size={18} /></Accion>}
      </footer>

      {foto && (
        <VistaFoto
          foto={foto}
          alCerrar={() => setFotoAbierta(null)}
          alQuitar={() => {
            hacer([{ t: "quitar", coleccion: "fotos", id: foto.id }], golpecito);
            setFotoAbierta(null);
          }}
        />
      )}
    </div>
  );
}
