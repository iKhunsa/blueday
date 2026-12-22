// Lo que no se toca: la escena de fondo y el árbol con su falda.
import type { Config } from "@/lib/arbol/estado";
import { ALTO, ALTURA_MESA, ANCHO, type Escala } from "@/lib/arbol/geometria";
import { ESTILOS_FALDA } from "./catalogo";

export function Fondo({ escena }: { escena: Config["escena"] }) {
  if (escena === "noche") {
    return (
      <g>
        <defs>
          <linearGradient id="cielo-noche" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#030a1c" />
            <stop offset="1" stopColor="#1d4a7a" />
          </linearGradient>
        </defs>
        <rect width={ANCHO} height={ALTO} fill="url(#cielo-noche)" />
        <circle cx="505" cy="95" r="34" fill="#f5f0d8" />
        {Array.from({ length: 70 }, (_, i) => (
          <circle key={i} cx={(i * 137) % ANCHO} cy={(i * 89) % 560} r={(i % 3) * 0.7 + 1} fill="#fff" opacity="0.7" />
        ))}
        <path d={`M0 590 Q150 550 300 590 T${ANCHO} 575 V${ALTO} H0Z`} fill="#eef4ff" />
      </g>
    );
  }
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#5a1c2b" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={i * 52} width="14" height="580" fill="#fff" opacity="0.04" />
      ))}
      <g transform="translate(30 130)">
        <rect width="120" height="170" rx="4" fill="#14254d" stroke="#e9d9b8" strokeWidth="9" />
        <path d="M60 0 V170 M0 85 H120" stroke="#e9d9b8" strokeWidth="6" />
        <circle cx="90" cy="40" r="16" fill="#f5f0d8" />
      </g>
      <g transform="translate(445 380)">
        <rect width="140" height="200" fill="#8a5a43" />
        <rect x="-10" y="-14" width="160" height="22" fill="#e9d9b8" />
        <path d="M25 200 V90 q45 -50 90 0 V200Z" fill="#1a0f0c" />
        <path d="M70 195 c-34 -6 -28 -40 -8 -62 c2 22 14 22 14 4 c24 18 26 54 -6 58Z" fill="#ff9a2e" />
      </g>
      <rect y="580" width={ANCHO} height={ALTO - 580} fill="#6b4427" />
      <path d={`M0 615 H${ANCHO} M0 660 H${ANCHO} M0 705 H${ANCHO}`} stroke="#4f3019" strokeWidth="2" />
    </g>
  );
}

const PISOS = [
  "M300 96 L372 215 H228Z", "M300 165 L400 325 H200Z", "M300 250 L435 440 H165Z",
  "M300 335 L470 540 H130Z", "M300 415 L505 610 Q300 640 95 610Z",
];
const BORDES_NEVADOS = [[228, 215], [200, 325], [165, 440], [130, 540], [95, 610]];

export function Arbol({ config, escala }: { config: Config; escala: Escala }) {
  const falda = ESTILOS_FALDA[config.falda];
  const verdes = config.forma === "azul" ? ["#2f6d70", "#24585c"] : ["#1f7a4a", "#17603a"];
  const { sx, sy, base } = escala;
  return (
    <g>
      {config.forma === "mesa" ? (
        <g>
          <rect x="190" y={base + 25} width="220" height="16" rx="4" fill="#8a5a33" />
          <path d={`M210 ${base + 41} v${ALTURA_MESA - 10} M390 ${base + 41} v${ALTURA_MESA - 10}`} stroke="#6b4427" strokeWidth="14" />
          <path d={`M262 ${base - 8} H338 L326 ${base + 25} H274Z`} fill={falda.tela} stroke={falda.borde} strokeWidth="4" />
        </g>
      ) : (
        <g>
          <rect x="280" y="585" width="40" height="65" fill="#6b4427" />
          <ellipse cx="300" cy="645" rx={165 * sx} ry="34" fill={falda.tela} stroke={falda.borde} strokeWidth="10"
            strokeDasharray={falda.puntada} strokeLinecap="round" />
        </g>
      )}
      <g transform={`translate(300 ${base}) scale(${sx} ${sy}) translate(-300 -610)`}>
        {[...PISOS].reverse().map((d, i) => (
          <path key={d} d={d} fill={verdes[i % 2]} stroke="#0e3d26" strokeWidth="2" strokeLinejoin="round" />
        ))}
        {config.forma === "nevado" &&
          BORDES_NEVADOS.map(([x, y]) => (
            <path key={y} d={`M${x} ${y} Q300 ${y - 34} ${600 - x} ${y}`} fill="none" stroke="#f4f8ff" strokeWidth="11"
              strokeLinecap="round" strokeDasharray="30 14" />
          ))}
      </g>
    </g>
  );
}
