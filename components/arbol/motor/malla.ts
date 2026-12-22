// De vóxeles a malla: solo caras visibles, con oclusión ambiental por vértice y
// fusión voraz de las caras planas iguales. El acabado (rugosidad, metal, brillo)
// viaja en cada vértice: un solo material para todo lo voxel.
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial } from "three";
import { LUZ_ARBOL } from "./luzArbol";
import { clave, type Material, type Rejilla } from "@/lib/arbol/voxel/rejilla";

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

/** Cuánto suma a la clave avanzar un vóxel en cada eje: el vecino es una suma. */
const PASO = [clave(1, 0, 0), clave(0, 1, 0), clave(0, 0, 1)].map((k) => k - clave(0, 0, 0));

export function geometria({ celdas, lado }: Rejilla): BufferGeometry {
  // Este bucle domina la carga de la escena: sin listas temporales por cara.
  const posiciones: number[] = [], normales: number[] = [], colores: number[] = [], acabados: number[] = [], indices: number[] = [];
  const voxeles = [...celdas.values()];
  const claves = voxeles.map((v) => clave(v.x, v.y, v.z));
  const llenas = new Set(claves);
  const tintas = new Map<string, Color>();
  const tinta = (c: string) => {
    let color = tintas.get(c);
    if (!color) tintas.set(c, (color = new Color(c)));
    return color;
  };
  const p = [0, 0, 0], normal = [0, 0, 0];

  for (const [n, s, ejeU, ejeV] of CARAS) {
    const dn = s * PASO[n], du = PASO[ejeU], dv = PASO[ejeV];
    // Caras visibles en esta dirección, agrupadas por plano.
    const planos = new Map<number, Map<number, Cara>>();
    for (let i = 0; i < voxeles.length; i++) {
      const fuera = claves[i] + dn;
      if (llenas.has(fuera)) continue;
      const vox = voxeles[i];
      const ao = [0, 0, 0, 0];
      for (let e = 0; e < 4; e++) {
        const u = ESQUINAS[e][0] ? du : -du, v = ESQUINAS[e][1] ? dv : -dv;
        const x = llenas.has(fuera + u), y = llenas.has(fuera + v);
        ao[e] = x && y ? 0 : 3 - Number(x) - Number(y) - Number(llenas.has(fuera + u + v));
      }
      // Solo se funden caras de sombra uniforme: así el degradado no se deforma.
      const llave = ao[0] === ao[1] && ao[0] === ao[2] && ao[0] === ao[3] ? `${vox.c}|${vox.m}|${ao[0]}` : null;
      p[0] = vox.x;
      p[1] = vox.y;
      p[2] = vox.z;
      let plano = planos.get(p[n]);
      if (!plano) planos.set(p[n], (plano = new Map()));
      plano.set(p[ejeU] + 4096 * p[ejeV], { u: p[ejeU], v: p[ejeV], c: vox.c, m: vox.m, ao, llave });
    }

    normal[0] = normal[1] = normal[2] = 0;
    normal[n] = s;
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
        const color = tinta(cara.c), acabado = ACABADOS[cara.m];
        for (let e = 0; e < 4; e++) {
          p[n] = (nivel + s * 0.5) * lado;
          p[ejeU] = (cara.u - 0.5 + ESQUINAS[e][0] * ancho) * lado;
          p[ejeV] = (cara.v - 0.5 + ESQUINAS[e][1] * alto) * lado;
          posiciones.push(p[0], p[1], p[2]);
          normales.push(normal[0], normal[1], normal[2]);
          const k = SOMBRA_ESQUINA[cara.ao[e]];
          colores.push(color.r * k, color.g * k, color.b * k);
          acabados.push(acabado[0], acabado[1], acabado[2]);
        }
        // La diagonal se gira según la sombra para que no se vea "doblada".
        if (cara.ao[0] + cara.ao[2] > cara.ao[1] + cara.ao[3]) indices.push(inicio, inicio + 1, inicio + 2, inicio, inicio + 2, inicio + 3);
        else indices.push(inicio + 1, inicio + 2, inicio + 3, inicio + 1, inicio + 3, inicio);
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
