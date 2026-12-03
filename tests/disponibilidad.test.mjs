// Tests de disponibilidad y aptitud con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { disponibilidad, disponibilidadDe, estadoApto, puedeCompetir, resumenDisponibilidad, validarApto } from "../src/lib/disponibilidad.ts";

const HOY = "2026-12-03";
const l = (jugadorId, estado, etapa) => ({ id: `${jugadorId}-${estado}-${etapa}`, jugadorId, divisionId: "plantel", estado, etapa, fecha: "2026-11-20", zona: "Rodilla" });

describe("disponibilidad", () => {
  test("apto: vigente, por vencer (30 días), vencido y sin cargar", () => {
    assert.equal(estadoApto("2027-06-01", HOY), "vigente");
    assert.equal(estadoApto("2027-01-02", HOY), "porVencer");
    assert.equal(estadoApto(HOY, HOY), "porVencer");
    assert.equal(estadoApto("2026-12-02", HOY), "vencido");
    assert.equal(estadoApto(null, HOY), "sinCargar");
  });

  test("prioridad: lesionado > recuperación > no apto > a revisar > disponible", () => {
    assert.equal(disponibilidad([], "2027-06-01", HOY).estado, "disponible");
    assert.equal(disponibilidad([], null, HOY).estado, "disponible"); // sin apto cargado no bloquea
    assert.equal(disponibilidad([], "2026-01-01", HOY).estado, "noApto");
    assert.equal(disponibilidad([l("a", "avisada")], "2027-06-01", HOY).estado, "revisar");
    assert.equal(disponibilidad([l("a", "avisada")], "2026-01-01", HOY).estado, "noApto");
    assert.equal(disponibilidad([l("a", "activa", "recuperacion")], "2026-01-01", HOY).estado, "recuperacion");
    assert.equal(disponibilidad([l("a", "activa")], null, HOY).estado, "lesionado"); // sin etapa = baja
    assert.equal(disponibilidad([l("a", "activa", "recuperacion"), l("a", "activa", "baja")], null, HOY).estado, "lesionado");
    assert.equal(disponibilidad([l("a", "alta")], null, HOY).estado, "disponible");
    assert.ok(puedeCompetir("disponible") && !puedeCompetir("recuperacion"));
  });

  test("por jugador, ordenado del peor al mejor, y resumen", () => {
    const js = [
      { id: "a", divisionActual: "plantel", aptoHasta: "2027-06-01" },
      { id: "b", divisionActual: "plantel", aptoHasta: "2027-01-01" },
      { id: "c", divisionActual: "m22" },
      { id: "d", divisionActual: "m22", aptoHasta: "2027-06-01" },
    ];
    const filas = disponibilidadDe(js, [l("c", "activa"), l("d", "activa", "recuperacion"), l("a", "alta")], HOY);
    assert.deepEqual(filas.map((f) => f.jugadorId), ["c", "d", "a", "b"]);
    const r = resumenDisponibilidad(filas);
    assert.deepEqual(r.porEstado, { lesionado: 1, recuperacion: 1, noApto: 0, revisar: 0, disponible: 2 });
    assert.equal(r.pctDisponible, 50);
    assert.equal(r.aptoPorVencer, 1);
    assert.equal(r.aptoSinCargar, 1);
    assert.equal(resumenDisponibilidad([]).pctDisponible, null);
  });

  test("validar fecha del apto", () => {
    assert.equal(validarApto("2027-12-01", HOY), null);
    assert.match(validarApto("", HOY), /fecha/);
    assert.match(validarApto("2030-01-01", HOY), /lejana/);
  });
});
