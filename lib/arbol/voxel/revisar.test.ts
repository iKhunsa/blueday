// Geometría de los modelos: medidas, conexión y pivotes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASICOS, ESFERAS, PUNTAS, REGALOS } from "../estado.ts";
import { aCm } from "../unidades.ts";
import { DIAMETRO, esEsfera } from "./esferas.ts";
import { modeloDe } from "./modelos.ts";
import { componentes, medidas } from "./rejilla.ts";

const TODOS = [...ESFERAS, ...CLASICOS, ...REGALOS, ...PUNTAS];

test("cada modelo es una sola pieza conectada, sin valores raros", () => {
  for (const id of TODOS) {
    const { rejilla, anclaje } = modeloDe(id);
    assert.ok(rejilla.celdas.size > 0, id);
    const sueltos = componentes(rejilla).slice(1);
    assert.deepEqual(sueltos, [], `${id} tiene piezas sueltas`);
    assert.ok([...anclaje, ...medidas(rejilla).tamano].every(Number.isFinite), id);
  }
});

test("las esferas miden su talla y cuelgan de arriba", () => {
  for (const id of ESFERAS.filter(esEsfera))
    for (const talla of ["p", "m", "g"] as const) {
      const { rejilla, anclaje } = modeloDe(id, talla);
      const { tamano, centro, max } = medidas(rejilla);
      assert.ok(Math.abs(tamano[0] - DIAMETRO[talla]) <= rejilla.lado * 1.5, `${id} ${talla}: ${tamano[0]}`);
      assert.ok(Math.abs(centro[0]) < 1e-9, `${id}: pivote descentrado`);
      assert.ok(Math.abs(anclaje[1] - max[1]) < 0.02, `${id}: el anclaje no está arriba`);
    }
});

test("medidas físicas dentro de lo pedido", () => {
  // [mínimo, máximo] en centímetros, sobre el eje indicado (0 ancho, 1 alto).
  const RANGOS: Record<string, [number, number, number]> = {
    baston: [1, 10, 17], campana: [1, 8, 16], copo: [0, 8, 14], pina: [1, 7, 12], corazon: [0, 8, 13],
    lazo: [0, 10, 16], caramelo: [0, 6, 11], corona: [0, 10, 16], carambano: [1, 10, 17], pepinillo: [1, 8, 14],
    "estrella-oro": [0, 25, 35], "estrella-rubi": [0, 25, 35], "regalo-rayas": [0, 15, 21], "regalo-verde": [0, 40, 50],
    galleta: [1, 8, 14], muneco: [1, 9, 16], bota: [1, 8, 13], cascabel: [0, 6, 10], casita: [0, 7, 11],
    farolillo: [1, 8, 13], muerdago: [0, 6, 12], "estrella-cristal": [0, 22, 35], luna: [0, 22, 32],
    "corazon-punta": [0, 18, 32], "gorro-punta": [1, 20, 34], "regalo-rosa": [0, 20, 28], "regalo-noche": [0, 25, 34],
    reno: [1, 8, 14], pinguino: [1, 9, 14], gatito: [1, 9, 14], tambor: [0, 6, 10], miton: [1, 8, 13], vela: [1, 8, 14],
    carta: [0, 8, 12], hongo: [1, 8, 13], nochebuena: [0, 22, 36], "estrella-polar": [1, 30, 45], "corona-punta": [0, 15, 24],
    "regalo-largo": [0, 40, 52], "caja-corazon": [0, 26, 42],
  };
  for (const [id, [eje, min, max]] of Object.entries(RANGOS)) {
    const valor = aCm(medidas(modeloDe(id).rejilla).tamano[eje]);
    assert.ok(valor >= min && valor <= max, `${id}: ${valor.toFixed(1)} cm fuera de ${min}-${max}`);
  }
});

test("puntas y regalos apoyan en su anclaje", () => {
  for (const id of [...PUNTAS, ...REGALOS]) {
    const { rejilla, anclaje, montaje } = modeloDe(id);
    const { min, centro } = medidas(rejilla);
    assert.ok(montaje !== "colgante", id);
    assert.ok(Math.abs(min[1] - anclaje[1]) <= rejilla.lado, `${id}: base ${min[1]} vs ${anclaje[1]}`);
    if (id !== "lazo-punta") assert.ok(Math.abs(centro[0]) <= rejilla.lado, `${id}: descentrado ${centro[0]}`);
  }
});
