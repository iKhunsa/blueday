import assert from "node:assert/strict";
import { test } from "node:test";
import { CINE_INICIAL, cambiosDeCine, idYouTube, posicion, urlValida, idOk } from "./cine.ts";
import { aplicar, estadoVacio, invertir, validarOperacion } from "./estado.ts";

test("la posición avanza solo mientras se reproduce", () => {
  const base = { ...CINE_INICIAL, pos: 100, desde: 1_000 };
  assert.equal(posicion({ ...base, play: false }, 61_000), 100);
  assert.equal(posicion({ ...base, play: true }, 61_000), 160);
});

test("reconoce enlaces de YouTube y solo admite https", () => {
  for (const url of ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3"])
    assert.equal(idYouTube(url), "dQw4w9WgXcQ");
  assert.equal(idYouTube("https://ejemplo.com/peli.mp4"), null);
  assert.equal(urlValida("javascript:alert(1)"), false);
  assert.equal(urlValida("https://ejemplo.com/peli.mp4"), true);
});

test("el servidor valida la sesión de cine y no entra en Deshacer", () => {
  const op = { t: "cine", cambios: { puesta: 1, play: true, pos: 0 } };
  const valida = validarOperacion(op);
  assert.ok(valida);
  assert.equal(validarOperacion({ t: "cine", cambios: { puesta: 7 } }), null);
  assert.equal(cambiosDeCine({ cintas: [{ titulo: "a", url: "http://x" }, { titulo: "b", url: "" }] }), false);
  assert.equal(aplicar(estadoVacio(), valida).cine.puesta, 1);
  assert.deepEqual(invertir(estadoVacio(), [valida]), []);
});

test("reconoce los enlaces de ok.ru", () => {
  assert.equal(idOk("https://ok.ru/video/4772245342851"), "4772245342851");
  assert.equal(idOk("https://m.ok.ru/videoembed/12"), "12");
  assert.equal(idOk("https://notok.ru/video/12"), null);
});
