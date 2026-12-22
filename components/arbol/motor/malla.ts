// De vóxeles a malla: solo caras visibles, con oclusión ambiental por vértice y
// fusión voraz de las caras planas iguales. El acabado (rugosidad, metal, brillo)
// viaja en cada vértice: un solo material para todo lo voxel.
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial } from "three";
import { LUZ_ARBOL } from "./luzArbol";
import { clave, type Material, type Rejilla, type Voxel } from "@/lib/arbol/voxel/rejilla";

/** rugosidad, metalidad, emisión */
const ACABADOS: Record<Material, [number, number, number]> = {
  mate: [0.85, 0, 0],
  satinado: [0.45, 0.05, 0],
  metal: [0.34, 0.6, 0.05],
  vidrio: [0.08, 0.35, 0],
  nacar: [0.22, 0.25, 0.06],
  tela: [0.95, 0, 0],
  nieve: [0.7, 0, 0.04],
  luz: [0.5, 0, 0.9],
};

function material(realce: number) {
  const m = new MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.75 });
  // Cuánto brilla por sí mismo, además de sus vóxeles de luz.
  m.userData.realce = { value: realce };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LUZ_ARBOL, { realce: m.userData.realce });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 acabado;\nvarying vec3 vAcabado;\nvarying vec3 vMundoLuz;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAcabado = acabado;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 mundoLuz = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mundoLuz = instanceMatrix * mundoLuz;
        #endif
        vMundoLuz = (modelMatrix * mundoLuz).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vAcabado;
        varying vec3 vMundoLuz;
        uniform highp sampler3D luzVol;
        uniform float luzGiro, luzFuerza, realce, luzOla, luzFase;
        uniform vec2 luzTurnos;
        uniform vec3 luzMin, luzTam;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vAcabado.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vAcabado.y;")
      .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += diffuseColor.rgb * (vAcabado.z + realce);
        if (luzFuerza > 0.001) {
          float c = cos(luzGiro), s = sin(luzGiro);
          vec3 local = vec3(c * vMundoLuz.x - s * vMundoLuz.z, vMundoLuz.y, s * vMundoLuz.x + c * vMundoLuz.z);
          vec3 uvw = (local - luzMin) / luzTam;
          if (all(greaterThan(uvw, vec3(0.0))) && all(lessThan(uvw, vec3(1.0)))) {
            vec4 celda = texture(luzVol, uvw);
            // La luz proyectada hace lo mismo que las bombillas que la dan.
            float turno = mix(luzTurnos.y, luzTurnos.x, celda.a);
            if (luzOla > 0.5) {
              float o = clamp(0.5 + 0.8 * sin(luzFase * 2.4 - local.y / 7.0 * 8.0), 0.0, 1.0);
              turno = 0.14 + o * o * (3.0 - 2.0 * o);
            }
            vec3 bombillas = celda.rgb;
            totalEmissiveRadiance += (diffuseColor.rgb * 1.4 + 0.045) * bombillas * bombillas * luzFuerza
              + diffuseColor.rgb * bombillas * luzFuerza * 0.6;
            totalEmissiveRadiance -= (1.0 - turno) * ((diffuseColor.rgb * 1.4 + 0.045) * bombillas * bombillas + diffuseColor.rgb * bombillas * 0.6) * luzFuerza;
          }
        }`);
  };
  m.customProgramCacheKey = () => "voxel";
  return m;
}

export const MATERIAL_VOXEL = material(0);
/** Resalta lo elegido sin recuadros alrededor. */
export const MATERIAL_ELEGIDO = material(0.35);
/** La punta del árbol: el motor la enciende y apaga con las luces. */
export const MATERIAL_ESTRELLA = material(0);

const SOMBRA_ESQUINA = [0.5, 0.68, 0.84, 1];
const ESQUINAS: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
// Eje normal, sentido y los dos ejes del plano (u × v = normal).
const CARAS: [number, 1 | -1, number, number][] = [
  [0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0],
];

type Cara = { u: number; v: number; c: string; m: Material; ao: number[]; llave: string | null };

export function geometria({ celdas, lado }: Rejilla): BufferGeometry {
  const posiciones: number[] = [], normales: number[] = [], colores: number[] = [], acabados: number[] = [], indices: number[] = [];
  const color = new Color();
  const hay = (p: number[]) => (celdas.has(clave(p[0], p[1], p[2])) ? 1 : 0);
  const voxeles = [...celdas.values()];
  const coord = (v: Voxel) => [v.x, v.y, v.z];

  for (const [n, s, ejeU, ejeV] of CARAS) {
    // Caras visibles en esta dirección, agrupadas por plano.
    const planos = new Map<number, Map<number, Cara>>();
    for (const vox of voxeles) {
      const p = coord(vox);
      const fuera = [...p];
      fuera[n] += s;
      if (hay(fuera)) continue;
      const ao = ESQUINAS.map(([a, b]) => {
        const l1 = [...fuera], l2 = [...fuera], esq = [...fuera];
        l1[ejeU] += a * 2 - 1;
        l2[ejeV] += b * 2 - 1;
        esq[ejeU] += a * 2 - 1;
        esq[ejeV] += b * 2 - 1;
        const x = hay(l1), y = hay(l2);
        return x && y ? 0 : 3 - x - y - hay(esq);
      });
      // Solo se funden caras de sombra uniforme: así el degradado no se deforma.
      const llave = ao.every((v) => v === ao[0]) ? `${vox.c}|${vox.m}|${ao[0]}` : null;
      let plano = planos.get(p[n]);
      if (!plano) planos.set(p[n], (plano = new Map()));
      plano.set(p[ejeU] + 4096 * p[ejeV], { u: p[ejeU], v: p[ejeV], c: vox.c, m: vox.m, ao, llave });
    }

    for (const [nivel, plano] of planos) {
      const orden = [...plano.values()].sort((a, b) => a.v - b.v || a.u - b.u);
      for (const cara of orden) {
        if (!plano.delete(cara.u + 4096 * cara.v)) continue;
        let ancho = 1, alto = 1;
        if (cara.llave) {
          const igual = (u: number, v: number) => plano.get(u + 4096 * v)?.llave === cara.llave;
          while (igual(cara.u + ancho, cara.v)) ancho++;
          for (;;) {
            let fila = true;
            for (let i = 0; i < ancho; i++) if (!igual(cara.u + i, cara.v + alto)) { fila = false; break; }
            if (!fila) break;
            alto++;
          }
          for (let i = 0; i < ancho; i++)
            for (let j = 0; j < alto; j++) plano.delete(cara.u + i + 4096 * (cara.v + j));
        }
        const inicio = posiciones.length / 3;
        color.set(cara.c);
        ESQUINAS.forEach(([a, b], i) => {
          const p = [0, 0, 0];
          p[n] = (nivel + s * 0.5) * lado;
          p[ejeU] = (cara.u - 0.5 + a * ancho) * lado;
          p[ejeV] = (cara.v - 0.5 + b * alto) * lado;
          posiciones.push(...p);
          const normal = [0, 0, 0];
          normal[n] = s;
          normales.push(...normal);
          const k = SOMBRA_ESQUINA[cara.ao[i]];
          colores.push(color.r * k, color.g * k, color.b * k);
          acabados.push(...ACABADOS[cara.m]);
        });
        // La diagonal se gira según la sombra para que no se vea "doblada".
        const q = cara.ao[0] + cara.ao[2] > cara.ao[1] + cara.ao[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
        for (const i of q) indices.push(inicio + i);
      }
    }
  }

  const salida = new BufferGeometry();
  salida.setAttribute("position", new BufferAttribute(new Float32Array(posiciones), 3));
  salida.setAttribute("normal", new BufferAttribute(new Float32Array(normales), 3));
  salida.setAttribute("color", new BufferAttribute(new Float32Array(colores), 3));
  salida.setAttribute("acabado", new BufferAttribute(new Float32Array(acabados), 3));
  salida.setIndex(indices);
  salida.computeBoundingBox();
  salida.computeBoundingSphere();
  return salida;
}

// Las geometrías de catálogo se construyen una vez y se comparten.
const cache = new WeakMap<Rejilla, BufferGeometry>();

export function geometriaDe(rejilla: Rejilla): BufferGeometry {
  let g = cache.get(rejilla);
  if (!g) cache.set(rejilla, (g = geometria(rejilla)));
  return g;
}

export function malla(geo: BufferGeometry, sombra = true): Mesh {
  const salida = new Mesh(geo, MATERIAL_VOXEL);
  salida.castShadow = sombra;
  salida.receiveShadow = true;
  return salida;
}
