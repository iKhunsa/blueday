// El árbol: follaje, tronco con corteza, falda con pliegues (o mesa).
import { Group } from "three";
import type { Config } from "@/lib/arbol/estado";
import { follaje } from "@/lib/arbol/voxel/follaje";
import { caja, capsula, curva, tubo } from "@/lib/arbol/voxel/formas";
import { ESTILOS_FALDA } from "@/lib/arbol/voxel/modelos";
import { clave, ruido, voxelizar, type Parte, type Rejilla, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometriaDe, malla } from "./malla";

const corteza = (x: number, y: number, z: number) =>
  ["#3a241a", "#4d3020", "#60412b"][Math.floor(ruido(Math.round(Math.atan2(x, z) * 7), Math.round(y * 9), 3) * 3)];

const cache = new Map<string, Rejilla[]>();

/** Tronco ligeramente cónico con raíces, y la falda o la mesa que lo sostiene. */
function pie(config: Config): Rejilla[] {
  const id = [config.forma, config.tamano, config.falda].join();
  const guardado = cache.get(id);
  if (guardado) return guardado;
  const { base } = follaje(config);
  const falda = ESTILOS_FALDA[config.falda];
  const suelo = config.forma === "mesa" ? 0.8 : 0;
  const tronco: Parte[] = [{ f: tubo(curva((t): Vec3 => [0, suelo + 0.03 + t * (base - suelo + 0.5), 0], 6), (t) => 0.17 - 0.07 * t), c: corteza }];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4;
    tronco.push({ f: capsula([0, suelo + 0.2, 0], [Math.sin(a) * 0.27, suelo + 0.05, Math.cos(a) * 0.27], 0.07, 0.035), c: corteza });
  }
  const rejillas = [voxelizar(0.035, tronco)];

  if (config.forma === "mesa") {
    rejillas.push(voxelizar(0.05, [
      { f: caja([0, 0.74, 0], [1.15, 0.06, 0.75], 0.02), c: (x) => (Math.floor(x * 4 + 40) % 2 ? "#643c2d" : "#6e4432"), m: "satinado" },
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Parte => ({ f: caja([sx, 0.34, sz * 0.62], [0.06, 0.34, 0.06]), c: "#43251f" }))),
      { f: caja([0, 0.81, 0], [0.7, 0.012, 0.5]), c: falda.tela, m: "tela" },
    ]));
  } else {
    // Disco con pliegues radiales, borde ondulado y ribete.
    const radio = config.forma === "alto" ? 1.2 : 1.55;
    const lado = 0.035;
    const tela: Rejilla = { lado, celdas: new Map() };
    const n = Math.ceil((radio * 1.1) / lado);
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++) {
        const x = i * lado, z = k * lado, d = Math.hypot(x, z), a = Math.atan2(x, z);
        const borde = radio * (1 + 0.035 * Math.sin(a * 22));
        if (d > borde) continue;
        const pliegue = Math.sin(a * 16) * (d / radio);
        const esBorde = d > borde - 0.11;
        const altura = esBorde ? 2 : 1 + (pliegue > 0.35 ? 1 : 0);
        for (let j = 0; j <= altura; j++)
          tela.celdas.set(clave(i, j, k), {
            x: i, y: j, z: k, m: "tela",
            c: esBorde ? falda.borde : pliegue < -0.35 ? falda.pliegue : falda.tela,
          });
      }
    rejillas.push(tela);
  }
  cache.set(id, rejillas);
  return rejillas;
}

export function arbol(config: Config): Group {
  const hojas = malla(geometriaDe(follaje(config).rejilla));
  hojas.name = "arbol";
  return new Group().add(hojas, ...pie(config).map((r) => malla(geometriaDe(r))));
}
