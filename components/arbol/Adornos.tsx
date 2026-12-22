// Guirnaldas, luces y Polaroids tal como cuelgan en el árbol.
import type { Foto, Punto, Trazo } from "@/lib/arbol/estado";
import { enCadena, repartir } from "@/lib/arbol/geometria";
import { urlFoto } from "@/lib/arbol/imagen";
import { ESTILOS_GUIRNALDA, ESTILOS_LUZ } from "./catalogo";

const LINEA = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Guirnalda({ estilo, puntos }: { estilo: string; puntos: Punto[] }) {
  const e = ESTILOS_GUIRNALDA[estilo];
  const d = enCadena(puntos);
  return (
    <g {...LINEA}>
      <polyline points={d} stroke={e.color} strokeWidth={e.ancho} strokeDasharray={e.trazo} />
      {e.encima && <polyline points={d} stroke={e.encima[0]} strokeDasharray={e.encima[1]} strokeWidth={e.encima[2]} />}
    </g>
  );
}

function Luces({ estilo, puntos, encendido }: { estilo: string; puntos: Punto[]; encendido: boolean }) {
  const { colores } = ESTILOS_LUZ[estilo];
  const [grupos, desfase] = estilo === "secuencia" ? [3, 0.5] : [5, 0.3];
  return (
    <g>
      <polyline points={enCadena(puntos)} stroke="#10261c" strokeWidth="2.5" {...LINEA} />
      {repartir(puntos, 24).map(([x, y], i) => {
        const color = colores[i % colores.length];
        return (
          <g key={i} className={encendido ? "foco" : undefined} style={{ animationDelay: `${(i % grupos) * desfase}s` }}>
            {encendido && <circle cx={x} cy={y} r="13" fill={color} opacity="0.3" />}
            <circle cx={x} cy={y} r="5" fill={color} opacity={encendido ? 1 : 0.75} />
          </g>
        );
      })}
    </g>
  );
}

type TramoProps = { clase: Trazo["clase"]; estilo: string; puntos: Punto[]; encendido?: boolean };

/** `puntos` ya en coordenadas de pantalla. */
export function Tramo({ clase, estilo, puntos, encendido = false }: TramoProps) {
  return clase === "luz" ? (
    <Luces estilo={estilo} puntos={puntos} encendido={encendido} />
  ) : (
    <Guirnalda estilo={estilo} puntos={puntos} />
  );
}

export function Polaroid({ foto }: { foto: Foto }) {
  return (
    <g transform={`rotate(${foto.giro})`}>
      <path d="M0 -40 V-52" stroke="#d9a83e" strokeWidth="2" />
      <rect x="-32" y="-40" width="64" height="76" rx="2" fill="#fdfaf3" stroke="#000" strokeOpacity="0.25" />
      <image href={urlFoto(foto.fotoId)} x="-27" y="-35" width="54" height="54" preserveAspectRatio="xMidYMid slice" />
      <text y="30" textAnchor="middle" fontSize="8" fontFamily="Georgia, serif" fill="#3a2a20">
        {foto.texto.slice(0, 16)}
      </text>
    </g>
  );
}
