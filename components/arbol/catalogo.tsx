// Dibujos originales, centrados en (0,0). El aspecto va en atributos SVG (no en
// clases) para que la imagen exportada se vea igual que en pantalla.
import type { ReactNode } from "react";
import type { Config } from "@/lib/arbol/estado";

const ORO = "#f4c35a";
const ROJO = "#d7263d";
const VERDE = "#2e8b57";
const BLANCO = "#fdfdff";

const gancho = (
  <g>
    <rect x="-5" y="-22" width="10" height="7" rx="2" fill="#d9a83e" />
    <path d="M-3 -22 q3 -8 6 0" fill="none" stroke="#d9a83e" strokeWidth="1.6" />
  </g>
);

const esfera = (color: string, adorno?: ReactNode) => (
  <g>
    {gancho}
    <circle r="17" fill={color} />
    {adorno}
    <ellipse cx="-6" cy="-6" rx="5" ry="3.5" fill="#fff" opacity="0.65" transform="rotate(-35 -6 -6)" />
  </g>
);

const estrella = (r: number, puntas: number, color: string, interior = 0.45) => (
  <polygon
    points={Array.from({ length: puntas * 2 }, (_, i) => {
      const radio = i % 2 ? r * interior : r;
      const a = (Math.PI * i) / puntas - Math.PI / 2;
      return `${(radio * Math.cos(a)).toFixed(1)},${(radio * Math.sin(a)).toFixed(1)}`;
    }).join(" ")}
    fill={color}
    stroke="#fff"
    strokeOpacity="0.5"
  />
);

const baston = (raya: string) => (
  <g fill="none" strokeLinecap="round" strokeWidth="7">
    <path d="M6 20 V-8 a8 8 0 0 0 -16 0" stroke={BLANCO} />
    <path d="M6 20 V-8 a8 8 0 0 0 -16 0" stroke={raya} strokeDasharray="5 8" />
  </g>
);

const lazo = (color: string) => (
  <g fill={color}>
    <path d="M0 0 L-20 -12 Q-25 0 -20 10 Z M0 0 L20 -12 Q25 0 20 10 Z" />
    <path d="M-2 2 L-12 22 L-6 19 L-3 24 L1 4 Z M2 2 L12 22 L6 19 L3 24 L-1 4 Z" />
    <circle r="5.5" />
  </g>
);

const copo = (color: string) => (
  <g stroke={color} strokeWidth="2.6" strokeLinecap="round" fill="none">
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <path key={a} transform={`rotate(${a})`} d="M0 0 V-18 M0 -11 l-5 -5 M0 -11 l5 -5" />
    ))}
  </g>
);

const regalo = (caja: string, cinta: string, rayas = false) => (
  <g>
    <rect x="-30" y="-44" width="60" height="44" rx="3" fill={caja} />
    {rayas && [-22, -8, 16].map((x) => <rect key={x} x={x} y="-44" width="6" height="44" fill="#fff" opacity="0.5" />)}
    <rect x="-34" y="-52" width="68" height="12" rx="3" fill={caja} stroke="#000" strokeOpacity="0.15" />
    <rect x="-5" y="-52" width="10" height="52" fill={cinta} />
    <g transform="translate(0 -58) scale(0.8)">{lazo(cinta)}</g>
  </g>
);

export const PIEZAS: Record<string, { nombre: string; dibujo: ReactNode }> = {
  roja: { nombre: "Roja", dibujo: esfera(ROJO) },
  dorada: { nombre: "Dorada", dibujo: esfera("#e8a921") },
  azul: { nombre: "Azul", dibujo: esfera("#2f6fdb") },
  verde: { nombre: "Verde", dibujo: esfera("#1f9d63") },
  plateada: { nombre: "Plateada", dibujo: esfera("#b9c4d4") },
  morada: { nombre: "Morada", dibujo: esfera("#8b4fd0") },
  rosa: { nombre: "Rosa", dibujo: esfera("#ec5f9b") },
  naranja: { nombre: "Naranja", dibujo: esfera("#ef7d22") },
  turquesa: { nombre: "Turquesa", dibujo: esfera("#1aa9b0") },
  cobre: { nombre: "Cobre", dibujo: esfera("#b56a3c") },
  nevada: {
    nombre: "Nevada",
    dibujo: esfera("#7fa8d8", <path d="M-17 -2 q6 8 11 1 q6 9 12 0 q5 7 11 -1 A17 17 0 0 0 -17 -2Z" fill={BLANCO} />),
  },
  brillante: {
    nombre: "Brillante",
    dibujo: esfera(
      "#c2185b",
      <g fill="#ffe9a8">
        {[[-8, 6], [3, 10], [9, -3], [-2, -10], [1, 0], [-11, -2], [8, 8]].map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="1.6" />
        ))}
      </g>,
    ),
  },
  rayada: { nombre: "Rayada", dibujo: esfera(ROJO, <path d="M-16 -5 H16 M-16 6 H16" stroke={BLANCO} strokeWidth="4" />) },
  "plata-antigua": {
    nombre: "Plata antigua",
    dibujo: esfera("#9aa0a8", <circle r="9" fill="none" stroke="#e9ecf2" strokeWidth="3" strokeDasharray="3 3" />),
  },
  gota: {
    nombre: "Gota",
    dibujo: (
      <g>
        {gancho}
        <path d="M0 -16 C6 -4 15 4 15 13 a15 15 0 0 1 -30 0 C-15 4 -6 -4 0 -16Z" fill="#2f6fdb" />
        <ellipse cx="-5" cy="8" rx="3" ry="6" fill="#fff" opacity="0.6" />
      </g>
    ),
  },
  finial: {
    nombre: "Finial",
    dibujo: (
      <g fill={ROJO}>
        {gancho}
        <circle cy="-5" r="11" />
        <path d="M-7 4 L0 30 L7 4Z" />
        <circle cy="7" r="7" fill={ORO} />
      </g>
    ),
  },
  "campana-vidrio": {
    nombre: "Campana de vidrio",
    dibujo: (
      <g>
        {gancho}
        <path d="M0 -16 C14 -16 10 8 18 14 H-18 C-10 8 -14 -16 0 -16Z" fill="#1f9d63" />
        <circle cy="17" r="4" fill={ORO} />
      </g>
    ),
  },

  baston: { nombre: "Bastón", dibujo: baston(ROJO) },
  "baston-menta": { nombre: "Bastón menta", dibujo: baston("#1f9d63") },
  campana: {
    nombre: "Campana",
    dibujo: (
      <g fill={ORO}>
        <path d="M0 -15 C13 -15 9 8 18 14 H-18 C-9 8 -13 -15 0 -15Z" />
        <circle cy="18" r="5" fill="#c98f1c" />
        <g transform="translate(0 -16) scale(0.6)">{lazo(ROJO)}</g>
      </g>
    ),
  },
  lazo: { nombre: "Lazo", dibujo: lazo(ROJO) },
  copo: { nombre: "Copo", dibujo: copo(BLANCO) },
  carambano: {
    nombre: "Carámbano",
    dibujo: <path d="M-6 -20 H6 L3 2 L6 4 L0 24 L-4 4 L-2 2Z" fill="#cfeaff" stroke={BLANCO} />,
  },
  pina: {
    nombre: "Piña",
    dibujo: (
      <g fill="#8a5a33" stroke="#5c3a1e">
        {[[0, -11], [-7, -3], [7, -3], [0, 3], [-6, 9], [6, 9], [0, 15]].map(([x, y]) => (
          <ellipse key={`${x},${y}`} cx={x} cy={y} rx="7.5" ry="5.5" />
        ))}
      </g>
    ),
  },
  corazon: { nombre: "Corazón", dibujo: <path d="M0 18 C-28 -2 -14 -24 0 -9 C14 -24 28 -2 0 18Z" fill={ROJO} /> },
  "estrella-fieltro": { nombre: "Estrella de fieltro", dibujo: estrella(19, 5, "#e8a921", 0.5) },
  "arbol-fieltro": {
    nombre: "Arbolito",
    dibujo: (
      <g fill={VERDE}>
        <path d="M0 -20 L13 -2 H7 L17 14 H-17 L-7 -2 H-13Z" />
        <rect x="-3" y="14" width="6" height="7" fill="#8a5a33" />
        <circle cx="-4" cy="6" r="2.5" fill={ORO} />
        <circle cx="5" cy="-4" r="2.5" fill={ROJO} />
      </g>
    ),
  },
  caramelo: {
    nombre: "Caramelo",
    dibujo: (
      <g>
        <circle r="16" fill={BLANCO} />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M0 0 C6 -5 8 -11 4 -15.5 L11 -11 C11 -6 6 -2 0 0Z" fill={ROJO} />
        ))}
      </g>
    ),
  },
  pepinillo: {
    nombre: "Pepinillo",
    dibujo: (
      <g transform="rotate(20)">
        {gancho}
        <rect x="-9" y="-17" width="18" height="40" rx="9" fill="#5f9e3a" />
        {[[-3, -8], [4, 0], [-4, 8], [3, 15]].map(([x, y]) => (
          <circle key={y} cx={x} cy={y} r="1.8" fill="#3f7026" />
        ))}
      </g>
    ),
  },
  corona: {
    nombre: "Corona",
    dibujo: (
      <g>
        <circle r="14" fill="none" stroke={VERDE} strokeWidth="9" />
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cy="-14" r="2.6" fill={ROJO} transform={`rotate(${a})`} />
        ))}
        <g transform="translate(0 14) scale(0.5)">{lazo(ROJO)}</g>
      </g>
    ),
  },

  "regalo-rojo": { nombre: "Rojo", dibujo: regalo(ROJO, ORO) },
  "regalo-verde": { nombre: "Verde", dibujo: regalo(VERDE, BLANCO) },
  "regalo-azul": { nombre: "Azul", dibujo: regalo("#2f6fdb", "#cfeaff") },
  "regalo-dorado": { nombre: "Dorado", dibujo: regalo("#e8a921", ROJO) },
  "regalo-rayas": { nombre: "Rayas", dibujo: regalo(ROJO, VERDE, true) },
  "regalo-morado": { nombre: "Morado", dibujo: regalo("#8b4fd0", ORO) },
  sombrerera: {
    nombre: "Sombrerera",
    dibujo: (
      <g>
        <path d="M-26 -36 V-4 a26 7 0 0 0 52 0 V-36Z" fill="#ec5f9b" />
        <ellipse cy="-36" rx="30" ry="9" fill="#f58ab8" />
        <g transform="translate(0 -44) scale(0.8)">{lazo(BLANCO)}</g>
      </g>
    ),
  },
  bolsa: {
    nombre: "Bolsa",
    dibujo: (
      <g>
        <path d="M-12 -46 q0 -16 12 -16 q12 0 12 16" fill="none" stroke={ORO} strokeWidth="3" />
        <path d="M-24 -48 H24 L29 0 H-29Z" fill="#1aa9b0" />
        <g transform="translate(0 -24) scale(0.7)">{estrella(18, 5, BLANCO)}</g>
      </g>
    ),
  },

  "estrella-oro": { nombre: "Estrella dorada", dibujo: estrella(36, 5, ORO) },
  "estrella-norte": { nombre: "Estrella del norte", dibujo: estrella(42, 8, "#fff2bf", 0.3) },
  "estrella-rubi": { nombre: "Estrella rubí", dibujo: estrella(36, 5, ROJO) },
  destello: { nombre: "Destello", dibujo: estrella(40, 14, ORO, 0.35) },
  "copo-punta": { nombre: "Copo", dibujo: <g transform="scale(1.9)">{copo("#cfeaff")}</g> },
  "lazo-punta": { nombre: "Lazo", dibujo: <g transform="scale(1.5)">{lazo(ROJO)}</g> },
  angel: {
    nombre: "Ángel",
    dibujo: (
      <g>
        <path d="M-4 -4 C-36 -28 -42 8 -8 8Z M4 -4 C36 -28 42 8 8 8Z" fill={BLANCO} />
        <path d="M0 -10 L18 32 H-18Z" fill="#cfeaff" />
        <circle cy="-16" r="10" fill="#f2c9a5" />
        <ellipse cy="-31" rx="10" ry="3" fill="none" stroke={ORO} strokeWidth="2.5" />
      </g>
    ),
  },
};

type EstiloGuirnalda = {
  nombre: string;
  color: string;
  ancho: number;
  trazo?: string;
  /** Segunda pasada encima: color, patrón y ancho. */
  encima?: [string, string, number];
};

export const ESTILOS_GUIRNALDA: Record<string, EstiloGuirnalda> = {
  "oropel-oro": { nombre: "Oropel dorado", color: "#f4c35a", ancho: 9, encima: ["#fff0bd", "2 6", 14] },
  "oropel-plata": { nombre: "Oropel plateado", color: "#b9c4d4", ancho: 9, encima: ["#ffffff", "2 6", 14] },
  "oropel-rojo": { nombre: "Oropel rojo", color: ROJO, ancho: 9, encima: ["#ff8a95", "2 6", 14] },
  palomitas: { nombre: "Palomitas y arándanos", color: "#fff6dd", ancho: 12, trazo: "0 14", encima: ["#b0173a", "0 42", 11] },
  "cuentas-oro": { nombre: "Cuentas doradas", color: ORO, ancho: 11, trazo: "0 13" },
  perlas: { nombre: "Perlas", color: "#fdf8f0", ancho: 10, trazo: "0 11" },
  "cinta-roja": { nombre: "Cinta roja", color: ROJO, ancho: 12 },
  "cadena-papel": { nombre: "Cadena de papel", color: VERDE, ancho: 10, trazo: "12 12", encima: [ROJO, "0 12 12 0", 10] },
};

export const ESTILOS_LUZ: Record<string, { nombre: string; colores: string[] }> = {
  multicolor: { nombre: "Multicolor", colores: ["#ff5a5f", "#ffd166", "#59d68a", "#8ab8ff"] },
  calida: { nombre: "Blanco cálido", colores: ["#ffe3a3"] },
  azulada: { nombre: "Blanco azulado", colores: ["#dcebff", "#8ab8ff"] },
  secuencia: { nombre: "En secuencia", colores: ["#ff5a5f", "#59d68a", BLANCO] },
};

export const NOMBRES_FORMA: Record<Config["forma"], string> = {
  clasico: "Pino clásico",
  nevado: "Nevado",
  azul: "Abeto azul",
  alto: "Alto y delgado",
  mesa: "De mesa",
};
export const NOMBRES_TAMANO: Record<Config["tamano"], string> = { grande: "Grande", mediano: "Mediano" };
export const ESTILOS_FALDA: Record<Config["falda"], { nombre: string; tela: string; borde: string; puntada?: string }> = {
  roja: { nombre: "Roja y peluche", tela: "#b81f36", borde: BLANCO },
  escocesa: { nombre: "Escocesa", tela: "#8d1f2d", borde: "#1f6b45" },
  blanca: { nombre: "Blanca nieve", tela: "#eef4ff", borde: "#cfe0f5" },
  verde: { nombre: "Terciopelo verde", tela: "#14603f", borde: ORO },
  estrellas: { nombre: "Estrellas", tela: "#14254d", borde: ORO, puntada: "3 16" },
  rayas: { nombre: "Caramelo", tela: BLANCO, borde: ROJO, puntada: "14 14" },
};
