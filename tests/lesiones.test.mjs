// Tests de lesiones con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { diasDe, diasDeBaja, gravedad, ordenarLesiones, textoZona, validarLesion } from "../src/lib/lesiones.ts";

describe("lesiones", () => {
  test("días de baja", () => {
    assert.equal(diasDeBaja("2026-11-01", "2026-11-08"), 7);
    assert.equal(diasDeBaja("2026-11-01", null, "2026-12-01"), 30);
    assert.equal(diasDeBaja("2026-12-05", null, "2026-12-01"), 0);
    assert.equal(diasDeBaja("2026-03-28", "2026-03-30"), 2);
  });

  test("gravedad por días: leve 1–7, moderada 8–28, grave +28", () => {
    assert.equal(gravedad(0), "leve");
    assert.equal(gravedad(7), "leve");
    assert.equal(gravedad(8), "moderada");
    assert.equal(gravedad(28), "moderada");
    assert.equal(gravedad(29), "grave");
  });

  test("días de una lesión según su estado", () => {
    assert.equal(diasDe({ estado: "avisada", fecha: "2026-11-01" }, "2026-12-01"), null);
    assert.equal(diasDe({ estado: "activa", fecha: "2026-11-21" }, "2026-12-01"), 10);
    assert.equal(diasDe({ estado: "alta", fecha: "2026-11-01", fechaAlta: "2026-11-05" }, "2026-12-01"), 4);
    assert.equal(diasDe({ estado: "alta", fecha: "2026-11-01", fechaAlta: "2026-11-05", diasBaja: 6 }), 6);
  });

  test("orden: avisadas, activas y de alta; más recientes primero", () => {
    const r = ordenarLesiones([
      { id: "a", estado: "alta", fecha: "2026-11-10" },
      { id: "b", estado: "activa", fecha: "2026-10-01" },
      { id: "c", estado: "avisada", fecha: "2026-11-01" },
      { id: "d", estado: "activa", fecha: "2026-11-20" },
    ]);
    assert.deepEqual(r.map((x) => x.id), ["c", "d", "b", "a"]);
  });

  test("zona con lado", () => {
    assert.equal(textoZona({ zona: "Rodilla", lado: "izq" }), "Rodilla (izq.)");
    assert.equal(textoZona({ zona: "Espalda", lado: null }), "Espalda");
    assert.equal(textoZona({ zona: "Tobillo / pie", lado: "ambos" }), "Tobillo / pie");
  });

  test("validación del formulario", () => {
    const hoy = "2026-12-03";
    const ok = { fecha: "2026-12-01", zona: "Rodilla", contexto: "partido", estado: "activa" };
    assert.equal(validarLesion(ok, hoy), null);
    assert.ok(validarLesion({ ...ok, fecha: "" }, hoy));
    assert.ok(validarLesion({ ...ok, fecha: "2026-12-10" }, hoy));
    assert.ok(validarLesion({ ...ok, zona: "" }, hoy));
    assert.ok(validarLesion({ ...ok, contexto: null }, hoy));
    assert.ok(validarLesion({ ...ok, estado: "alta" }, hoy));
    assert.ok(validarLesion({ ...ok, estado: "alta", fechaAlta: "2026-11-30" }, hoy));
    assert.equal(validarLesion({ ...ok, estado: "alta", fechaAlta: "2026-12-02" }, hoy), null);
    assert.ok(validarLesion({ ...ok, comentario: "x".repeat(501) }, hoy));
  });
});
