// Tests del calendario con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { entrenamientosDeFecha, esLibre, semanasDelMes, validarMotivo } from "../src/lib/calendario.ts";
import { listasPendientes, sesionesDeLosUltimosDias } from "../src/lib/kpis.ts";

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
});
