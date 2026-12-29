// Tests de disponibilidad y aptitud con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  condicionesDe, detalleLesion, disponibilidad, disponibilidadDe, estadoApto, estadoPorLesiones, lesionesDeResumen, mismoResumen, puedeCompetir,
  puedeEntrenar, resumenCompleto, resumenDeLesiones, resumenDisponibilidad, textoDetalle, validarApto,
} from "../src/lib/disponibilidad.ts";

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
    assert.deepEqual(r.porEstado, { lesionado: 1, recuperacion: 1, noApto: 0, tocado: 0, revisar: 0, disponible: 2 });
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

describe("resumen de disponibilidad (para el PF)", () => {
  test("estado por lesiones abiertas: lesionado > recuperación > a revisar", () => {
    assert.equal(estadoPorLesiones([]), null);
    assert.equal(estadoPorLesiones([l("a", "alta")]), null);
    assert.equal(estadoPorLesiones([l("a", "avisada"), l("a", "activa", "recuperacion")]), "recuperacion");
    assert.equal(estadoPorLesiones([l("a", "activa", "recuperacion"), l("a", "activa")]), "lesionado");
    assert.equal(estadoPorLesiones([l("a", "avisada")]), "revisar");
  });

  test("el resumen da la misma disponibilidad que las lesiones, sin datos de salud", () => {
    const ls = [l("a", "activa", "baja"), l("b", "activa", "recuperacion"), l("c", "avisada"), l("d", "alta")];
    const r = resumenDeLesiones(ls);
    assert.deepEqual(r, { a: "lesionado", b: "recuperacion", c: "revisar" });
    const js = ["a", "b", "c", "d"].map((id) => ({ id, divisionActual: "plantel", aptoHasta: "2027-06-01" }));
    const desdeResumen = disponibilidadDe(js, lesionesDeResumen("plantel", r), HOY).map((f) => [f.jugadorId, f.estado]);
    const desdeLesiones = disponibilidadDe(js, ls, HOY).map((f) => [f.jugadorId, f.estado]);
    assert.deepEqual(desdeResumen, desdeLesiones);
    assert.ok(lesionesDeResumen("plantel", r).every((x) => x.zona === "" && x.fecha === ""));
  });

  test("mismoResumen compara claves y valores", () => {
    assert.ok(mismoResumen({ a: "lesionado" }, { a: "lesionado" }));
    assert.ok(!mismoResumen({ a: "lesionado" }, { a: "revisar" }));
    assert.ok(!mismoResumen({}, { a: "revisar" }));
  });
});

describe("jugador tocado (lesión 'apto para jugar')", () => {
  const VIGENTE = "2027-06-01";
  const apto = (jid, condicion) => ({ ...l(jid, "activa", "apto"), condicion });

  test("solo con 'apto': tocado y convocable (compite y entrena)", () => {
    const d = disponibilidad([apto("a", "con vendaje funcional en tobillo")], VIGENTE, HOY);
    assert.equal(d.estado, "tocado");
    assert.equal(d.lesion.condicion, "con vendaje funcional en tobillo");
    assert.ok(puedeCompetir("tocado"));
    assert.ok(puedeEntrenar("tocado"));
  });

  test("'apto' + otra lesión en baja → lesionado; + recuperación → recuperación", () => {
    assert.equal(disponibilidad([apto("a"), l("a", "activa", "baja")], VIGENTE, HOY).estado, "lesionado");
    assert.equal(disponibilidad([apto("a"), l("a", "activa", "recuperacion")], VIGENTE, HOY).estado, "recuperacion");
  });

  test("apto médico vencido + 'apto' → no apto; 'apto' + aviso → tocado", () => {
    assert.equal(disponibilidad([apto("a")], "2026-12-01", HOY).estado, "noApto");
    assert.equal(disponibilidad([apto("a"), l("a", "avisada")], VIGENTE, HOY).estado, "tocado");
  });

  test("resumen del PF: 'tocado', sin zona ni condición", () => {
    const ls = [apto("a", "con vendaje"), l("b", "activa", "baja")];
    const r = resumenDeLesiones(ls);
    assert.deepEqual(r, { a: "tocado", b: "lesionado" });
    assert.equal(estadoPorLesiones([apto("a"), l("a", "avisada")]), "tocado");
    const js = ["a", "b"].map((id) => ({ id, divisionActual: "plantel", aptoHasta: VIGENTE }));
    const desdeResumen = disponibilidadDe(js, lesionesDeResumen("plantel", r), HOY);
    assert.deepEqual(desdeResumen.map((f) => [f.jugadorId, f.estado]), disponibilidadDe(js, ls, HOY).map((f) => [f.jugadorId, f.estado]));
    assert.deepEqual(condicionesDe(desdeResumen), {});
    assert.deepEqual(condicionesDe(disponibilidadDe(js, ls, HOY)), { a: "con vendaje" });
  });

  test("orden: tocado entre no apto y a revisar; no cuenta como disponible", () => {
    const js = ["a", "b", "c"].map((id) => ({ id, divisionActual: "plantel", aptoHasta: VIGENTE }));
    const filas = disponibilidadDe(js, [l("c", "avisada"), apto("b")], HOY);
    assert.deepEqual(filas.map((f) => f.estado), ["tocado", "revisar", "disponible"]);
    const r = resumenDisponibilidad(filas);
    assert.equal(r.porEstado.tocado, 1);
    assert.equal(r.porEstado.disponible, 1);
  });
});

describe("lo básico de la lesión para el PF (resumen.detalle)", () => {
  const VIGENTE = "2027-06-01";
  const les = (jugadorId, extra) => ({ ...l(jugadorId, "activa", "baja"), comentario: "secreto", condicion: "con tobillera", ...extra });

  test("tipo + zona + lado, sin comentario, condición ni fechas", () => {
    assert.equal(detalleLesion({ tipo: "ligamentaria", zona: "Tobillo / pie", lado: "der" }), "Ligamentaria / articular · Tobillo / pie (der.)");
    assert.equal(detalleLesion({ tipo: null, zona: "Rodilla", lado: "ambos" }), "Rodilla (ambos)");
    assert.equal(detalleLesion({ tipo: "muscular", zona: "Muslo" }), "Muscular · Muslo");
    assert.ok(detalleLesion({ tipo: "otra", zona: "x".repeat(200) }).length <= 80);
  });

  test("el detalle es el de la lesión que define el estado (todos los estados con lesión abierta)", () => {
    const ls = [
      les("a", { etapa: "apto", zona: "Tobillo / pie", tipo: "ligamentaria", lado: "izq" }),
      les("a", { etapa: "baja", zona: "Hombro", tipo: "osea" }),
      les("b", { etapa: "apto", zona: "Tobillo / pie", tipo: "ligamentaria", lado: "der" }),
      { ...l("c", "avisada"), zona: "Espalda" },
      { ...les("d", { zona: "Muslo" }), estado: "alta" },
    ];
    const r = resumenCompleto(ls);
    assert.deepEqual(r.jugadores, { a: "lesionado", b: "tocado", c: "revisar" });
    assert.deepEqual(r.detalle, { a: "Ósea · Hombro", b: "Ligamentaria / articular · Tobillo / pie (der.)", c: "Espalda" });
    assert.ok(!JSON.stringify(r).includes("secreto") && !JSON.stringify(r).includes("tobillera") && !JSON.stringify(r).includes("2026"));
  });

  test("el PF lo ve desde el resumen (y tolera resúmenes viejos sin detalle)", () => {
    const js = [{ id: "b", divisionActual: "plantel", aptoHasta: VIGENTE }];
    const [f] = disponibilidadDe(js, lesionesDeResumen("plantel", { b: "tocado" }, { b: "Ligamentaria / articular · Tobillo / pie (der.)" }), VIGENTE);
    assert.equal(f.estado, "tocado");
    assert.equal(textoDetalle(f), "Ligamentaria / articular · Tobillo / pie (der.)");
    const [viejo] = disponibilidadDe(js, lesionesDeResumen("plantel", { b: "tocado" }), VIGENTE);
    assert.equal(viejo.estado, "tocado");
    assert.equal(textoDetalle(viejo), null);
  });

  test("quien ve las lesiones: detalle + condición si está tocado", () => {
    const [f] = disponibilidadDe([{ id: "b", divisionActual: "plantel", aptoHasta: VIGENTE }],
      [les("b", { etapa: "apto", zona: "Tobillo / pie", tipo: "ligamentaria", lado: "der" })], VIGENTE);
    assert.equal(textoDetalle(f), "Ligamentaria / articular · Tobillo / pie (der.) · con tobillera");
  });
});
