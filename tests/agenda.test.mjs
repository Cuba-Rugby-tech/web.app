// Tests de la agenda del jugador con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { proximasActividades } from "../src/lib/agenda.ts";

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
