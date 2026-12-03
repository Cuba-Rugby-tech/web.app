// Tests de los KPIs del Inicio con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { asistenciaDelMes, asistenciaJugadoresDelMes, jugadoresEnRiesgo, listasPendientes, mesAnterior, pct, resumenEncuesta } from "../src/lib/kpis.ts";

describe("KPIs", () => {
  test("mes anterior", () => {
    assert.equal(mesAnterior("2026-12"), "2026-11");
    assert.equal(mesAnterior("2027-01"), "2026-12");
  });

  test("asistencia del mes de la división", () => {
    const js = { a: { porMes: { "2026-12": { sesiones: 4, presentes: 3 } } }, b: { porMes: { "2026-12": { sesiones: 4, presentes: 1 }, "2026-11": { sesiones: 2, presentes: 2 } } } };
    const c = asistenciaDelMes(js, "2026-12");
    assert.deepEqual(c, { sesiones: 8, presentes: 4 });
    assert.equal(pct(c), 50);
    assert.equal(pct({ sesiones: 0, presentes: 0 }), null);
    const d = asistenciaJugadoresDelMes({ ...js, c: { porMes: { "2026-11": { sesiones: 1, presentes: 1 } } } }, "2026-12", "m15");
    assert.deepEqual(d.map((x) => [x.jugadorId, x.porcentaje, x.divisionId]), [["b", 25, "m15"], ["a", 75, "m15"]]);
  });

  test("jugadores en riesgo: menos de 60% con al menos 2 sesiones", () => {
    const s = (fecha, asistencia) => ({ id: fecha, divisionId: "m15", fecha, hora: "19:00", asistencia, tomada: true });
    const r = jugadoresEnRiesgo([
      s("2026-11-10", { a: { estado: "presente" }, b: { estado: "ausente" }, c: { estado: "ausente" } }),
      s("2026-11-12", { a: { estado: "presente" }, b: { estado: "justificado" } }),
      s("2026-11-17", { a: { estado: "ausente" }, b: { estado: "presente" } }),
    ]);
    assert.deepEqual(r.map((x) => [x.jugadorId, x.porcentaje, x.ultimoPresente]), [["b", 33, "2026-11-17"]]);
  });

  test("riesgo: la ausencia por lesión no cuenta", () => {
    const s = (fecha, asistencia) => ({ id: fecha, divisionId: "m15", fecha, hora: "19:00", asistencia, tomada: true });
    const lesion = { estado: "justificado", motivo: "Lesión", lesion: true };
    const r = jugadoresEnRiesgo([
      s("2026-11-10", { a: { estado: "presente" } }),
      s("2026-11-12", { a: lesion }),
      s("2026-11-17", { a: lesion }),
      s("2026-11-19", { a: { estado: "presente" } }),
    ]);
    assert.deepEqual(r, []); // 2 de 2 que cuentan
  });

  test("listas pendientes: programadas, ya empezadas y sin lista", () => {
    // 2026-12-02 es miércoles
    const ahora = new Date(2026, 11, 2, 20, 0);
    const hs = { m15: [{ dia: 1, hora: "19:00", lugar: "Núñez" }, { dia: 3, hora: "19:00", lugar: "Núñez" }, { dia: 3, hora: "21:00", lugar: "Núñez" }] };
    const p = listasPendientes(hs, new Set(["m15_2026-11-30_19-00"]), ahora);
    assert.deepEqual(p.map((x) => x.id), ["m15_2026-12-02_19-00"]); // el lunes 30 ya tiene lista; el de las 21 no empezó
  });

  test("encuesta: la más reciente", () => {
    const r = resumenEncuesta([
      { fecha: "2026-11-26", estado: "noEstoy", zona: "Hombro" },
      { fecha: "2026-12-01", estado: "bien" },
      { fecha: "2026-12-01", estado: "tocado", zona: "Rodilla" },
      { fecha: "2026-12-01", estado: "noEstoy", zona: "Rodilla" },
    ]);
    assert.deepEqual(r, { fecha: "2026-12-01", bien: 1, tocado: 1, noEstoy: 1, zonas: [{ zona: "Rodilla", cantidad: 2 }] });
    assert.equal(resumenEncuesta([]), null);
  });
});

import { sesionesDeLosUltimosDias } from "../src/lib/kpis.ts";

describe("sesiones de los últimos días", () => {
  test("programadas (aunque no haya lista) + existentes, sin repetir", () => {
    const ahora = new Date(2026, 11, 3, 10, 0); // jueves
    const hs = { m19: [{ dia: 4, hora: "19:30", lugar: "Núñez" }] };
    const r = sesionesDeLosUltimosDias(hs, [
      { id: "m19_2026-11-26_19-30", divisionId: "m19", fecha: "2026-11-26" }, // fuera de la semana
      { id: "m19_2026-12-01_20-00", divisionId: "m19", fecha: "2026-12-01" }, // sesión extra
      { id: "m19_2026-12-03_19-30", divisionId: "m19", fecha: "2026-12-03" },
    ], ahora);
    assert.deepEqual(r.map((s) => s.id).sort(), ["m19_2026-12-01_20-00", "m19_2026-12-03_19-30"]);
  });
});
