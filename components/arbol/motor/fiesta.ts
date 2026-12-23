// La fiesta de los peluches, alrededor del árbol de casa. Es una escena aparte,
// así que al terminar todo sigue donde estaba.
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  Points, PointsMaterial, Scene, Vector3, type Material, type Object3D,
} from "three";
import { ruido } from "@/lib/arbol/voxel/rejilla";
import { DURA_FIESTA, PULSO, bailarGigante, bailarPequeno, suave } from "./baile";
import { paraje } from "./paraje";
import { ARCOIRIS, corazon, peluche, type Pelaje } from "./peluche";

/** Un velo blanco delante de la cámara: el fogonazo al cambiar de lugar. */
export function velo(camara: PerspectiveCamera) {
  const plano = new Mesh(new PlaneGeometry(4, 4), new MeshBasicMaterial({ color: "#fff6ee", transparent: true, depthTest: false }));
  plano.position.z = -0.2;
  plano.renderOrder = 999;
  camara.add(plano);
  return (cuanto: number) => {
    plano.visible = cuanto > 0.001;
    plano.material.opacity = Math.min(1, cuanto);
  };
}

export function crearFiesta(sombra: number) {
  const escena = new Scene();
  const camara = new PerspectiveCamera(50, 1, 0.1, 300);
  const lugar = paraje(sombra);
  escena.add(camara, lugar.grupo);
  const fogonazo = velo(camara);

  const copos = new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(
      Array.from({ length: 900 }, (_, i) => [(ruido(i, 1, 9) - 0.5) * 40, ruido(i, 2, 9) * 18, (ruido(i, 3, 9) - 0.5) * 36]).flat(), 3)),
    new PointsMaterial({ color: "#eef4ff", size: 0.07 }),
  );
  escena.add(copos);

  const chicos = ARCOIRIS.map((pelaje) => peluche(pelaje));
  // Los dos grandes son negros; sus ojos, claros para que se vean.
  const negro: Pelaje = ["#3a3f52", "#2b2f3f", "#9fe6ff"];
  const gigantes = [peluche(negro), peluche(negro)];
  escena.add(...chicos.map((c) => c.grupo), ...gigantes.map((g) => g.grupo));

  const grande = corazon();
  const suspiros = Array.from({ length: 16 }, () => corazon());
  escena.add(grande, ...suspiros);

  const mira = new Vector3();

  function animar(t: number, formato: number) {
    fogonazo(Math.max(1 - t / 0.9, suave((t - (DURA_FIESTA - 0.8)) / 0.8)));
    lugar.animar(t);
    copos.position.y = -((t * 0.7) % 5);

    chicos.forEach((c, i) => bailarPequeno(c, i, chicos.length, t));
    gigantes.forEach((g, i) => bailarGigante(g, i ? 1 : -1, t));

    // El corazón nace cuando se tocan los hocicos.
    const late = suave((t - 26.6) / 1.1);
    grande.visible = late > 0;
    grande.position.set(0, 12.2 + late * 0.6 + Math.sin(t * 1.7) * 0.2, -8);
    grande.scale.setScalar(2.6 * (late + Math.sin(late * Math.PI) * 0.35) * (1 + Math.max(0, Math.sin((t / PULSO) * Math.PI * 2)) * 0.1));
    grande.rotation.y = Math.sin(t * 1.4) * 0.3;
    suspiros.forEach((c, i) => {
      const k = t > 26.6 ? ((t - 26.6) * 0.32 + i / suspiros.length) % 1 : 0;
      c.visible = k > 0;
      c.position.set(Math.sin(i * 2.4) * (1.5 + k * 7) + Math.sin(k * 7 + i) * 0.4, 7 + k * 9, -7 + Math.cos(i * 1.7) * 3);
      c.scale.setScalar(Math.sin(k * Math.PI) * 0.8);
      c.rotation.z = Math.sin(k * 6 + i) * 0.25;
    });

    // Cerca de los pequeños al principio; se abre para recibir a los grandes.
    camara.aspect = formato;
    camara.updateProjectionMatrix();
    const lejos = suave((t - 9) / 8), acerca = suave((t - 24) / 6);
    // En pantallas altas (el móvil) hace falta retirarse más para que quepan.
    const ancho = Math.max(1, 1.35 / formato);
    camara.position.set(Math.sin(t * 0.2) * 3 * (1 - acerca), 4.4 + lejos * 2.2 - acerca * 0.8, (14 + lejos * 10 - acerca * 3) * ancho);
    mira.set(0, 2.2 + lejos * 3 + acerca * 0.8, -1 - lejos * 2.5);
    camara.lookAt(mira);
  }

  return {
    escena,
    camara,
    animar,
    liberar() {
      // Los peluches y corazones comparten geometría guardada: esa no se suelta.
      const guardados = new Set<Object3D>();
      [...chicos, ...gigantes].forEach((p) => p.grupo.traverse((o) => guardados.add(o)));
      [grande, ...suspiros].forEach((o) => guardados.add(o));
      escena.traverse((o) => {
        if (guardados.has(o) || !(o instanceof Mesh || o instanceof Points)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
        if (o instanceof InstancedMesh) o.dispose();
      });
    },
  };
}
