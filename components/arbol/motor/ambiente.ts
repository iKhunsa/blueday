// La luz que no sale de ninguna lámpara concreta: el rebote cálido de la sala
// (mapa de entorno propio, sin HDRI que descargar) y el etalonaje final.
import {
  BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, Texture, WebGLRenderer,
} from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/** Cuánta luz rebotada hay: sube para sombras más abiertas, baja para más contraste. */
export const INTENSIDAD_INDIRECTA = 0.55;

/** Una habitación en miniatura: techo tenue, suelo de madera, fuego y una ventana fría. */
export function entornoCalido(render: WebGLRenderer): Texture {
  const cuarto = new Scene();
  const tono = (color: string, fuerza = 1) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza) });
  const caja = new Mesh(new BoxGeometry(10, 8, 10), tono("#4a2c22"));
  caja.material.side = BackSide;
  cuarto.add(caja);
  const panel = (color: string, fuerza: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), tono(color, fuerza));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    cuarto.add(m);
  };
  panel("#ffd2a1", 1.5, 6, 6, 0, 3.9, 0); // techo, 3200 K
  panel("#8a5a38", 0.9, 9, 9, 0, -3.9, 0); // rebote del suelo
  panel("#ff8f3c", 2.2, 2, 1.6, 3, -1.5, -4.9); // chimenea, 2000 K
  panel("#9db8ff", 0.9, 1.8, 2.2, -4.9, 0.4, 0); // noche por la ventana
  const pmrem = new PMREMGenerator(render);
  const textura = pmrem.fromScene(cuarto, 0.06).texture;
  pmrem.dispose();
  cuarto.traverse((o) => o instanceof Mesh && (o.geometry.dispose(), (o.material as MeshBasicMaterial).dispose()));
  return textura;
}

/** Noche de película: luces doradas, sombras algo frías y nunca negras del todo. */
export const etalonaje = () =>
  new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float luz = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(luz), c, 0.93);
        c += (1.0 - smoothstep(0.0, 0.45, luz)) * vec3(0.006, 0.01, 0.024);
        c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.94), smoothstep(0.35, 0.95, luz));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.1);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
