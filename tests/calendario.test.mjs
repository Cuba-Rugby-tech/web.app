// Tests del calendario con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { enReceso, entrenamientosDeFecha, esLibre, semanasDelMes, validarMotivo, validarRango } from "../src/lib/calendario.ts";
import { listasPendientes, sesionesDeLosUltimosDias } from "../src/lib/kpis.ts";
import { sesionesDelMes } from "../src/lib/entrenamientos.ts";

const horarios = [{ dia: 2, hora: "19:00", lugar: "Núñez" }, { dia: 4, hora: "19:00", lugar: "Núñez" }];

describe("calendario", () => {
  test("semanas del mes de lunes a domingo", () => {
    const s = semanasDelMes(2026, 12); // 1/12/2026 es martes
    assert.equal(s[0][0], null);
    assert.equal(s[0][1], "2026-12-01");
    assert.equal(s.at(-1).filter(Boolean).at(-1), "2026-12-31");
    assert.ok(s.every((w) => w.length === 7));
  });

  test("un día libre no tiene entrenamientos", () => {
    assert.equal(entrenamientosDeFecha(horarios, {}, "2026-12-01").length, 1);
    assert.equal(entrenamientosDeFecha(horarios, { "2026-12-01": "Feriado" }, "2026-12-01").length, 0);
    assert.ok(esLibre({ "2026-12-01": "" }, "2026-12-01"));
    assert.ok(!esLibre(undefined, "2026-12-01"));
  });

  test("motivo hasta 60 caracteres", () => {
    assert.equal(validarMotivo("Feriado"), null);
    assert.match(validarMotivo("x".repeat(61)), /60/);
  });

  test("los días libres no cuentan como listas pendientes ni para QR", () => {
    const ahora = new Date(2026, 11, 4, 12, 0); // viernes 4/12
    const libres = { plantel: { "2026-12-01": "Descanso" } };
    assert.deepEqual(listasPendientes({ plantel: horarios }, new Set(), ahora).map((p) => p.fecha), ["2026-12-01", "2026-12-03"]);
    assert.deepEqual(listasPendientes({ plantel: horarios }, new Set(), ahora, undefined, libres).map((p) => p.fecha), ["2026-12-03"]);
    assert.deepEqual(sesionesDeLosUltimosDias({ plantel: horarios }, [], ahora, undefined, libres).map((p) => p.fecha), ["2026-12-03"]);
  });

  test("receso: fuera del inicio–fin de su año no hay entrenamientos; sin fechas, todo el año", () => {
    const t = { 2027: { inicio: "2027-03-01", fin: "2027-11-30" } };
    assert.equal(enReceso(t, "2027-02-28"), true);
    assert.equal(enReceso(t, "2027-03-01"), false);
    assert.equal(enReceso(t, "2027-11-30"), false);
    assert.equal(enReceso(t, "2027-12-01"), true);
    assert.equal(enReceso(t, "2026-12-15"), false); // 2026 sin fechas
    assert.equal(enReceso(undefined, "2027-01-10"), false);
    assert.deepEqual(entrenamientosDeFecha(horarios, {}, "2027-02-02", t), []); // martes de receso
    assert.equal(entrenamientosDeFecha(horarios, {}, "2027-03-02", t).length, 1); // martes en temporada
    assert.equal(sesionesDelMes("plantel", horarios, {}, "2027-02", undefined, t).length, 0);
    assert.ok(sesionesDelMes("plantel", horarios, {}, "2027-03", undefined, t).length > 0);
  });

  test("receso: no cuenta como lista pendiente ni para QR", () => {
    const ahora = new Date(2026, 11, 4, 12, 0); // viernes 4/12
    const t = { plantel: { 2026: { inicio: "2026-03-01", fin: "2026-12-02" } } };
    assert.deepEqual(listasPendientes({ plantel: horarios }, new Set(), ahora, undefined, {}, t).map((p) => p.fecha), ["2026-12-01"]);
    assert.deepEqual(sesionesDeLosUltimosDias({ plantel: horarios }, [], ahora, undefined, {}, t).map((p) => p.fecha), ["2026-12-01"]);
  });

  test("valida el rango de temporada", () => {
    assert.equal(validarRango("2027", { inicio: "2027-03-01", fin: "2027-11-30" }), null);
    assert.match(validarRango("2027", { inicio: "", fin: "2027-11-30" }), /dos fechas/);
    assert.match(validarRango("2027", { inicio: "2026-03-01", fin: "2027-11-30" }), /2027/);
    assert.match(validarRango("2027", { inicio: "2027-12-01", fin: "2027-11-30" }), /antes/);
  });
});
