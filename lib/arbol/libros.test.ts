import assert from "node:assert/strict";
import { test } from "node:test";
import { tomoDe, velar } from "./libros.ts";

test("los libros reparten todos los días, en orden y sin repetir", () => {
  const dias = Array.from({ length: 176 }, (_, i) => i);
  for (const total of [30, 47, 60]) {
    const tomos = Array.from({ length: total }, (_, n) => tomoDe(dias, n, total));
    assert.deepEqual(tomos.flat(), dias);
    assert.ok(tomos.every((t) => t.length >= 1));
    assert.equal(tomos.at(-1)!.at(-1), 175);
  }
});

test("lo que aún no llega no sale del servidor, pero conserva su página", () => {
  const dia = (fecha: string) => ({ fecha, fechaLarga: fecha, texto: "secreto", videoId: "abc" });
  const [ayer, hoy, navidad] = velar([dia("2026-12-21"), dia("2026-12-22"), dia("2026-12-25")], "2026-12-22");
  assert.equal(ayer.texto, "secreto");
  assert.equal(hoy.texto, "secreto");
  assert.equal(navidad.fecha, "2026-12-25");
  assert.ok(!navidad.texto.includes("secreto"));
  assert.equal(navidad.videoId, undefined);
});
