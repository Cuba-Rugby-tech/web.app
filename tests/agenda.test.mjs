// Tests de la agenda del jugador con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { proximasActividades, proximosPartidos } from "../src/lib/agenda.ts";

const horarios = [{ dia: 2, hora: "19:00", lugar: "Núñez" }, { dia: 4, hora: "19:00", lugar: "Núñez" }];
const partido = (x) => ({ id: "p", divisionId: "m19", equipoId: null, hora: "15:30", rival: "CASI", condicion: "local", lugar: null, estado: "programado", ...x });

describe("agenda del jugador", () => {
  test("entrenamientos de los próximos días, sin días libres", () => {
    // 2026-12-14 es lunes: martes 15 y jueves 17; el 17 es libre
    const a = proximasActividades({ hoy: "2026-12-14", dias: 7, horarios, libres: { "2026-12-17": "" }, partidos: [] });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-15"]);
    assert.equal(a[0].texto, "Entrenamiento");
  });

  test("partidos ordenados con los entrenamientos y dentro del rango", () => {
    const a = proximasActividades({
      hoy: "2026-12-14",
      dias: 7,
      horarios,
      partidos: [partido({ fecha: "2026-12-19" }), partido({ fecha: "2026-12-13" }), partido({ fecha: "2026-12-21" })],
    });
    assert.deepEqual(a.map((x) => `${x.fecha} ${x.tipo}`), ["2026-12-15 entrenamiento", "2026-12-17 entrenamiento", "2026-12-19 partido"]);
    assert.equal(a[2].texto, "CUBA vs. CASI");
  });

  test("sin suspendidos y solo los de su equipo (o sin equipo)", () => {
    const partidos = [
      partido({ fecha: "2026-12-19", equipoId: "a" }),
      partido({ fecha: "2026-12-19", equipoId: "b", rival: "SIC" }),
      partido({ fecha: "2026-12-19", rival: "Hindú" }),
      partido({ fecha: "2026-12-20", estado: "suspendido" }),
    ];
    const a = proximasActividades({ hoy: "2026-12-14", dias: 7, horarios: [], partidos, equipoId: "a" });
    assert.deepEqual(a.map((x) => x.texto), ["CUBA vs. CASI", "CUBA vs. Hindú"]);
    const todos = proximasActividades({ hoy: "2026-12-14", dias: 7, horarios: [], partidos });
    assert.equal(todos.length, 3);
  });
});

describe("agenda del jugador: gimnasio", () => {
  // 2026-12-21 es lunes
  const base = { hoy: "2026-12-18", dias: 14, horarios: [], partidos: [] };
  test("los días de la rutina, sin hora, aunque la división esté en receso", () => {
    const a = proximasActividades({ ...base, temporadas: { 2026: { inicio: "2026-03-01", fin: "2026-12-10" } }, rutinas: [{ nombre: "Fuerza", dias: [1] }] });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-21", "2026-12-28"]);
    assert.equal(a[0].tipo, "gimnasio");
    assert.equal(a[0].texto, "Gimnasio · Fuerza");
    assert.equal(a[0].hora, "");
  });
  test("lleva a la rutina en Mi gimnasio", () => {
    const a = proximasActividades({ ...base, rutinas: [{ id: "r1", nombre: "Fuerza", dias: [1] }, { nombre: "Sin id", dias: [1] }] });
    assert.equal(a[0].href, "/gimnasio/mio/?rutina=r1");
    assert.equal(a[1].href, undefined);
  });
  test("la individual no sale después de vencer", () => {
    const a = proximasActividades({ ...base, rutinas: [{ nombre: "Rehab", dias: [1], hasta: "2026-12-25" }] });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-21"]);
  });
  test("el plan en semanas no sale después de terminar", () => {
    // Empieza el lunes 14, dos semanas: termina el domingo 27
    const a = proximasActividades({ ...base, rutinas: [{ nombre: "Plan", dias: [1], semanas: 2, inicio: "2026-12-14" }] });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-21"]);
  });
});

describe("próximos partidos", () => {
  test("los 3 siguientes de su equipo, aunque falte mucho, sin suspendidos ni pasados", () => {
    const ps = [
      partido({ id: "a", fecha: "2027-03-14" }),
      partido({ id: "b", fecha: "2026-12-10" }),
      partido({ id: "c", fecha: "2026-12-19", equipoId: "m19-b" }),
      partido({ id: "d", fecha: "2026-12-27", estado: "suspendido" }),
      partido({ id: "e", fecha: "2026-12-19", equipoId: "m19-a" }),
      partido({ id: "f", fecha: "2027-04-01" }),
      partido({ id: "g", fecha: "2027-05-01" }),
    ];
    assert.deepEqual(proximosPartidos(ps, "2026-12-18", "m19-a").map((x) => x.id), ["e", "a", "f"]);
  });
});

describe("tope por tipo", () => {
  test("como máximo 3 de cada cosa", () => {
    const a = proximasActividades({
      hoy: "2026-12-14",
      horarios: [{ dia: 2, hora: "19:00", lugar: "Núñez" }, { dia: 4, hora: "19:00", lugar: "Núñez" }],
      partidos: [],
      rutinas: [{ nombre: "Fuerza", dias: [1, 3, 5] }],
      citas: [1, 2, 3, 4].map((d) => ({ tipo: "test", fecha: `2026-12-1${d + 4}`, hora: "10:00", lugar: null, nota: "" })),
    });
    const n = (t) => a.filter((x) => x.tipo === t).length;
    assert.deepEqual([n("entrenamiento"), n("gimnasio"), n("cita")], [3, 3, 3]);
    assert.deepEqual(a.filter((x) => x.tipo === "entrenamiento").map((x) => x.fecha), ["2026-12-15", "2026-12-17", "2026-12-22"]);
  });
});

describe("agenda del jugador: citas y devolución", () => {
  const base = { hoy: "2026-12-18", dias: 14, horarios: [], partidos: [] };
  const c = (fecha, extra = {}) => ({ tipo: "medica", fecha, hora: "09:00", lugar: "Consultorio", nota: "", ...extra });
  test("las próximas abren su detalle", () => {
    const a = proximasActividades({ ...base, citas: [c("2026-12-20", { creadaPorNombre: "Dr. Pérez" })] });
    assert.equal(a[0].cita.creadaPorNombre, "Dr. Pérez");
  });
  test("las pasadas siguen 7 días solo si tienen devolución", () => {
    const a = proximasActividades({
      ...base,
      citas: [c("2026-12-17"), c("2026-12-16", { devolucion: "Todo bien" }), c("2026-12-10", { devolucion: "Vieja" })],
    });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-16"]);
  });
});
