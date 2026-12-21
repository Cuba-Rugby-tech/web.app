// Tests de los resultados en vivo para las familias (datos ficticios).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { anotacionesPublicas, fasePublica, idResultados, ordenPublico, partidoPublico, partidosDelDiaPublicos } from "../src/lib/resultados.ts";

const nombreEquipo = (id) => ({ "m15-a": "M15-A", "m15-b": "M15-B" })[id];
const base = { id: "p1", equipoId: "m15-a", fecha: "2026-12-20", hora: "10:00", rival: "CASI", rivalId: "casi", condicion: "local", estado: "programado" };
const eventos = [
  { id: "e2", tipo: "conversiones", equipo: "propio", jugadorId: "40111222", periodo: 1, minuto: 5, momento: 2 },
  { id: "e1", tipo: "tries", equipo: "propio", jugadorId: "40111222", periodo: 1, minuto: 5, momento: 1 },
  { id: "e3", tipo: "amarilla", equipo: "propio", jugadorId: "40333444", periodo: 1, minuto: 8 },
  { id: "e4", tipo: "cambio", equipo: "propio", jugadorId: "40333444", entraId: "40555666", periodo: 1, minuto: 9 },
  { id: "e5", tipo: "lesion", equipo: "propio", jugadorId: "40555666", periodo: 1, minuto: 10 },
  { id: "e6", tipo: "penales", equipo: "rival", periodo: 1, minuto: 12 },
];

describe("resultados en vivo", () => {
  test("id: uno por división y día", () => {
    assert.equal(idResultados("m15", "2026-12-20"), "m15_2026-12-20");
  });

  test("anotaciones públicas: sin jugadores, sin tarjetas, cambios ni lesiones, en orden", () => {
    const a = anotacionesPublicas(eventos);
    assert.deepEqual(a, [
      { tipo: "tries", equipo: "propio", minuto: 5 },
      { tipo: "conversiones", equipo: "propio", minuto: 5 },
      { tipo: "penales", equipo: "rival", minuto: 12 },
    ]);
    assert.ok(!JSON.stringify(a).includes("401"));
  });

  test("partido en vivo: marcador de los eventos y nada de la planilla", () => {
    const p = partidoPublico({ ...base, reloj: { duracion: 35, marcas: [1] }, planilla: { "40111222": { camiseta: 9 } } }, nombreEquipo, eventos);
    assert.equal(p.favor, 7);
    assert.equal(p.contra, 3);
    assert.equal(p.equipo, "M15-A");
    assert.ok(!("planilla" in p));
    assert.ok(!JSON.stringify(p).includes("401"));
  });

  test("sin empezar: sin marcador; jugado a mano: el resultado cargado", () => {
    assert.equal(partidoPublico(base, nombreEquipo, []).favor, null);
    const j = partidoPublico({ ...base, estado: "jugado", puntosFavor: 24, puntosContra: 10 }, nombreEquipo);
    assert.deepEqual([j.favor, j.contra], [24, 10]);
  });

  test("el día conserva lo que publicó el partido en vivo y saca los partidos que ya no están", () => {
    const vivo = partidoPublico({ ...base, reloj: { duracion: 35, marcas: [1] } }, nombreEquipo, eventos);
    const dia = partidosDelDiaPublicos(
      [{ ...base, hora: "10:05", reloj: { duracion: 35, marcas: [1] } }, { ...base, id: "p2", equipoId: "m15-b", hora: "09:00" }],
      nombreEquipo,
      { p1: vivo, viejo: vivo },
    );
    assert.deepEqual(Object.keys(dia), ["p2", "p1"]);
    assert.equal(dia.p1.favor, 7);
    assert.equal(dia.p1.hora, "10:05");
    assert.equal(dia.p1.anotaciones.length, 3);
  });

  test("fase y orden: primero lo que se juega, después por jugar y al final los terminados", () => {
    const p = (estado, marcas, hora) => ({ ...partidoPublico({ ...base, estado, hora, reloj: marcas ? { duracion: 35, marcas } : null }, nombreEquipo, []) });
    assert.equal(fasePublica(p("programado", null)), "porJugar");
    assert.equal(fasePublica(p("programado", [1])), "jugando");
    assert.equal(fasePublica(p("programado", [1, 2])), "entretiempo");
    assert.equal(fasePublica(p("programado", [1, 2, 3, 4])), "final");
    assert.equal(fasePublica(p("jugado", null)), "final");
    assert.equal(fasePublica(p("suspendido", null)), "suspendido");
    const orden = ordenPublico({ a: p("jugado", null, "08:00"), b: p("programado", null, "12:00"), c: p("programado", [1], "10:00") });
    assert.deepEqual(orden.map(([id]) => id), ["c", "b", "a"]);
  });
});
