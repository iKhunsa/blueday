// Miniaturas del inventario: el mismo modelo voxel que se cuelga, fotografiado en
// tres cuartos. Un solo renderizador para todas; cada imagen se guarda.
import { AmbientLight, BufferGeometry, DirectionalLight, Mesh, OrthographicCamera, Scene, Sphere, SRGBColorSpace, Vector3, WebGLRenderer } from "three";
import type { Rejilla } from "@/lib/arbol/voxel/rejilla";
import { geometria, MATERIAL_VOXEL } from "./malla";

const LADO = 128;
const hechas = new Map<string, string>();
let taller: { render: WebGLRenderer; escena: Scene; camara: OrthographicCamera } | null = null;
let cerrar = 0;

function abrirTaller() {
  if (taller) return taller;
  const render = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  render.setSize(LADO, LADO, false);
  render.outputColorSpace = SRGBColorSpace;
  const escena = new Scene();
  const sol = new DirectionalLight("#fff1dc", 2.4);
  sol.position.set(-2, 3, 4);
  escena.add(new AmbientLight("#cfd6e6", 1.5), sol);
  return (taller = { render, escena, camara: new OrthographicCamera(-1, 1, 1, -1, 0.01, 40) });
}

/** La imagen (data URL) del modelo; se hace una sola vez por `clave`. */
export function miniatura(clave: string, rejilla: () => Rejilla): string {
  const previa = hechas.get(clave);
  if (previa !== undefined) return previa;
  let imagen = "";
  let geo: BufferGeometry | null = null;
  try {
    const { render, escena, camara } = abrirTaller();
    geo = geometria(rejilla());
    const malla = new Mesh(geo, MATERIAL_VOXEL);
    const esfera = geo.boundingSphere ?? new Sphere(new Vector3(), 1);
    const r = esfera.radius * 0.86;
    Object.assign(camara, { left: -r, right: r, top: r, bottom: -r });
    camara.position.set(0.55, 0.35, 1).normalize().multiplyScalar(10).add(esfera.center);
    camara.lookAt(esfera.center);
    camara.updateProjectionMatrix();
    escena.add(malla);
    render.render(escena, camara);
    imagen = render.domElement.toDataURL("image/png");
    escena.remove(malla);
  } catch (error) {
    console.error("No se pudo hacer la miniatura:", error);
  } finally {
    geo?.dispose();
  }
  hechas.set(clave, imagen);
  // Cuando deja de pedirse, el contexto se libera para el visor.
  window.clearTimeout(cerrar);
  cerrar = window.setTimeout(() => {
    taller?.render.dispose();
    taller?.render.forceContextLoss();
    taller = null;
  }, 4000);
  return imagen;
}
