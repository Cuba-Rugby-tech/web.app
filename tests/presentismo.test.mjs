// Tests de presentismo con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { deltaJugador, deltaVacio, fechaLocal, idSesion, mesDe, porcentaje, totalesSesion } from "../src/lib/presentismo.ts";

describe("sesión", () => {
  test("id fijo por división, fecha y hora", () => assert.equal(idSesion("plantel", "2026-12-08", "19:30"), "plantel_2026-12-08_19-30"));
  test("fecha local (no UTC)", () => assert.equal(fechaLocal(new Date(2026, 11, 8, 23, 30)), "2026-12-08"));
  test("mes", () => assert.equal(mesDe("2026-12-08"), "2026-12"));
  test("totales: la justificada cuenta como ausencia", () =>
    assert.deepEqual(
      totalesSesion({ a: { estado: "presente" }, b: { estado: "ausente" }, c: { estado: "justificado", motivo: "Estudio" } }, ["a", "b", "c", "d"]),
      { presentes: 1, ausentes: 2, justificados: 1, sinMarcar: 1 },
    ));
});

describe("totales del jugador", () => {
  test("marcar por primera vez", () => {
    assert.deepEqual(deltaJugador(undefined, "presente"), { sesiones: 1, presentes: 1, justificados: 0 });
    assert.deepEqual(deltaJugador(undefined, "justificado"), { sesiones: 1, presentes: 0, justificados: 1 });
  });
  test("cambiar de estado no suma sesiones", () => {
    assert.deepEqual(deltaJugador("presente", "ausente"), { sesiones: 0, presentes: -1, justificados: 0 });
    assert.deepEqual(deltaJugador("ausente", "justificado"), { sesiones: 0, presentes: 0, justificados: 1 });
  });
  test("desmarcar resta la sesión", () => assert.deepEqual(deltaJugador("presente", undefined), { sesiones: -1, presentes: -1, justificados: 0 }));
  test("sin cambios", () => assert.ok(deltaVacio(deltaJugador("ausente", "ausente"))));
  test("%: presentes ÷ sesiones (la justificada es falta)", () => {
    assert.equal(porcentaje(9, 10), 90);
    assert.equal(porcentaje(0, 0), null);
  });
});
