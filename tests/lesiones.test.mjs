// Tests de lesiones con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { diasDe, diasDeBaja, gravedad, gravedadDe, ordenarLesiones, resumenLesiones, superoEstimado, textoZona, validarLesion, vueltaEstimada } from "../src/lib/lesiones.ts";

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
  test("resumen para el Inicio", () => {
    const l = (id, estado, fecha, zona, contexto, extra = {}) => ({ id, jugadorId: id, divisionId: "m19", temporada: "2026", fecha, zona, contexto, estado, ...extra });
    const r = resumenLesiones(
      [
        l("a", "activa", "2026-11-21", "Rodilla", "partido"), // 10 días
        l("b", "activa", "2025-10-01", "Hombro", "partido", { temporada: "2025" }), // abierta de otra temporada
        l("c", "alta", "2026-05-01", "Rodilla", "entrenamiento", { fechaAlta: "2026-05-05", diasBaja: 4 }),
        l("d", "alta", "2026-06-01", "Tobillo / pie", "fuera", { fechaAlta: "2026-07-11", diasBaja: 40 }),
        l("e", "avisada", "2026-11-30", "Muslo", "partido"),
        l("f", "alta", "2025-05-01", "Muslo", "partido", { temporada: "2025", diasBaja: 3 }),
      ],
      "2026",
      "2026-12-01",
    );
    assert.deepEqual(r.activas.map((x) => [x.id, x.dias]), [["b", 426], ["a", 10]]);
    assert.equal(r.avisadas.length, 1);
    assert.deepEqual(r.temporada.map((x) => x.id), ["a", "d", "c"]);
    assert.equal(r.total, 3);
    assert.deepEqual(r.porGravedad, { leve: 1, moderada: 1, grave: 1 });
    assert.equal(r.promedioDias, 22);
    assert.deepEqual(r.porContexto, { partido: 1, entrenamiento: 1, fuera: 1 });
    assert.deepEqual(r.zonas, [{ zona: "Rodilla", cantidad: 2 }, { zona: "Tobillo / pie", cantidad: 1 }]);
    assert.equal(resumenLesiones([], "2026").promedioDias, null);
  });
  test("tiempo estimado: vuelta, gravedad y si se pasó", () => {
    const a = { estado: "activa", fecha: "2026-11-21", diasEstimados: 21 };
    assert.equal(vueltaEstimada(a), "2026-12-12");
    assert.equal(vueltaEstimada({ fecha: "2026-11-21" }), null);
    assert.equal(gravedadDe(a, "2026-11-22"), "moderada"); // lleva 1 día, estimado 21
    assert.equal(gravedadDe({ ...a, diasEstimados: 42 }, "2026-11-22"), "grave");
    assert.equal(gravedadDe({ estado: "alta", fecha: "2026-11-01", diasBaja: 5, diasEstimados: 42 }), "leve"); // de alta: lo real
    assert.equal(gravedadDe({ estado: "avisada", fecha: "2026-11-01" }), null);
    assert.equal(superoEstimado(a, "2026-12-12"), false);
    assert.equal(superoEstimado(a, "2026-12-13"), true);
    assert.equal(superoEstimado({ estado: "activa", fecha: "2026-11-21" }, "2027-01-01"), false);
    const base = { fecha: "2026-11-01", zona: "Rodilla", contexto: "partido", estado: "activa" };
    assert.equal(validarLesion({ ...base, diasEstimados: 14 }, "2026-12-01"), null);
    assert.ok(validarLesion({ ...base, diasEstimados: 0 }, "2026-12-01"));
    assert.ok(validarLesion({ ...base, diasEstimados: 400 }, "2026-12-01"));
  });
});
