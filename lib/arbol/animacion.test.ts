import assert from "node:assert/strict";
import { test } from "node:test";
import { ANIMACIONES, brillo, media } from "./animacion.ts";
import { validarOperacion } from "./estado.ts";

test("ninguna animación se sale de rango ni cambia de golpe", () => {
  for (const modo of ANIMACIONES)
    for (let i = 0; i < 12; i++)
      for (let t = 0; t < 8; t += 1 / 60) {
        const [ahora, luego] = [brillo(modo, t, i, i / 12), brillo(modo, t + 1 / 60, i, i / 12)];
        assert.ok(ahora >= 0 && ahora <= 2.2, `${modo}: ${ahora}`);
        assert.ok(Math.abs(luego - ahora) < 0.2, `${modo} salta ${luego - ahora}`);
        assert.ok(media(modo, t, 0) >= 0 && media(modo, t, 0) <= 1.2);
      }
});

test("la luz que desprenden cambia con la animación", () => {
  for (const modo of ["respiran", "fundido", "intermitentes", "ola"] as const) {
    const valores = Array.from({ length: 600 }, (_, k) => media(modo, k / 30, 0));
    assert.ok(Math.max(...valores) - Math.min(...valores) > 0.4, `${modo} apenas cambia`);
  }
});

test("el servidor solo admite animaciones y ritmos conocidos", () => {
  const con = (cambios: object) => validarOperacion({ t: "config", cambios });
  assert.ok(con({ animacion: "ola", ritmo: 1.8 }));
  assert.equal(con({ animacion: "estroboscopio" }), null);
  assert.equal(con({ ritmo: 40 }), null);
});
