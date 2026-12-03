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
      { presentes: 1, ausentes: 2, justificados: 1, lesionados: 0, sinMarcar: 1 },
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
  test("justificado por lesión: no cuenta", () => {
    const lesion = { estado: "justificado", motivo: "Lesión", lesion: true };
    assert.deepEqual(deltaJugador(undefined, lesion), { sesiones: 0, presentes: 0, justificados: 0 });
    assert.deepEqual(deltaJugador({ estado: "ausente" }, lesion), { sesiones: -1, presentes: 0, justificados: 0 });
    assert.deepEqual(deltaJugador(lesion, { estado: "justificado", motivo: "Lesión" }), { sesiones: 1, presentes: 0, justificados: 1 });
    assert.deepEqual(deltaJugador(lesion, "presente"), { sesiones: 1, presentes: 1, justificados: 0 });
    assert.ok(deltaVacio(deltaJugador(lesion, undefined)));
    assert.deepEqual(
      totalesSesion({ a: { estado: "presente" }, b: lesion, c: { estado: "justificado" } }, ["a", "b", "c"]),
      { presentes: 1, ausentes: 1, justificados: 1, lesionados: 1, sinMarcar: 0 },
    );
  });
  test("%: presentes ÷ sesiones (la justificada es falta)", () => {
    assert.equal(porcentaje(9, 10), 90);
    assert.equal(porcentaje(0, 0), null);
  });
});

import { encuestaValida, preguntaEncuesta, sesionEnVentana, usaQR } from "../src/lib/presentismo.ts";

describe("presente por QR", () => {
  // 2026-12-08 es martes
  const hs = [
    { dia: 2, hora: "19:30", lugar: "Núñez" },
    { dia: 4, hora: "19:30", lugar: "Núñez" },
  ];
  test("QR por defecto de M17 en adelante", () => {
    assert.equal(usaQR("m17"), true);
    assert.equal(usaQR("m16"), false);
    assert.equal(usaQR("plantel", false), false);
    assert.equal(usaQR("m15", true), true);
  });
  test("ventana: 1 h antes hasta 2 h después", () => {
    assert.equal(sesionEnVentana(hs, new Date(2026, 11, 8, 18, 29)), null);
    assert.equal(sesionEnVentana(hs, new Date(2026, 11, 8, 18, 30))?.hora, "19:30");
    assert.equal(sesionEnVentana(hs, new Date(2026, 11, 8, 21, 30))?.hora, "19:30");
    assert.equal(sesionEnVentana(hs, new Date(2026, 11, 8, 21, 31)), null);
    assert.equal(sesionEnVentana(hs, new Date(2026, 11, 9, 19, 30)), null); // miércoles
  });
  test("encuesta todos los días (martes y jueves con su pregunta)", () => {
    assert.equal(preguntaEncuesta(new Date(2026, 11, 8)), "¿Cómo terminaste el partido?");
    assert.equal(preguntaEncuesta(new Date(2026, 11, 10)), "¿Cómo llegás al sábado?");
    assert.equal(preguntaEncuesta(new Date(2026, 11, 9)), "¿Cómo estás hoy?");
  });
  test("encuesta válida", () => {
    assert.equal(encuestaValida({ estado: "bien" }, true), true);
    assert.equal(encuestaValida({ estado: "tocado" }, true), false); // falta zona
    assert.equal(encuestaValida({ estado: "tocado", zona: "Rodilla" }, true), true);
    assert.equal(encuestaValida(null, true), false);
    assert.equal(encuestaValida(null, false), true);
  });
});

import { grupoDePuesto, ordenarParaLista } from "../src/lib/presentismo.ts";

describe("lista: orden y grupos", () => {
  test("forwards 1-8, backs 9-15", () => {
    assert.equal(grupoDePuesto(1), "forwards");
    assert.equal(grupoDePuesto(8), "forwards");
    assert.equal(grupoDePuesto(9), "backs");
    assert.equal(grupoDePuesto(15), "backs");
    assert.equal(grupoDePuesto(null), null);
    assert.equal(grupoDePuesto(16), null);
  });
  test("sin marcar primero, presentes al final, orden estable", () => {
    const js = ["a", "b", "c", "d"].map((id) => ({ id }));
    const orden = ordenarParaLista(js, { a: { estado: "presente" }, c: { estado: "ausente" } }).map((j) => j.id);
    assert.deepEqual(orden, ["b", "d", "c", "a"]);
  });
});

import { asistenciaPorJugador } from "../src/lib/presentismo.ts";

describe("asistencia por jugador", () => {
  test("suma las divisiones y se queda con la de más sesiones", () => {
    const r = asistenciaPorJugador([
      { divisionId: "m19", jugadores: { a: { sesiones: 2, presentes: 1, justificados: 1, porMes: { "2026-11": { sesiones: 2, presentes: 1 } } } } },
      { divisionId: "m22", jugadores: { a: { sesiones: 5, presentes: 4, justificados: 0, porMes: { "2026-11": { sesiones: 1, presentes: 1 }, "2026-12": { sesiones: 4, presentes: 3 } } }, b: { sesiones: 1, presentes: 0 } } },
    ]);
    assert.deepEqual(r.find((x) => x.jugadorId === "a"), {
      jugadorId: "a", divisionId: "m22", sesiones: 7, presentes: 5, justificados: 1,
      porMes: { "2026-11": { sesiones: 3, presentes: 2 }, "2026-12": { sesiones: 4, presentes: 3 } },
    });
    assert.equal(r.length, 2);
  });
});
