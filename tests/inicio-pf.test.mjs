// Tests del Inicio del PF con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { citasProximas, noCumplenSeguidas, rutinasDeLaSemana, sinTestsTemporada, textoDias, vencenEstaSemana } from "../src/lib/inicioPF.ts";

const cita = (x) => ({ id: x.id, tipo: "test", divisionId: "m19", jugadorId: null, jugadorNombre: null, hora: "19:00", lugar: "Gimnasio", nota: "", ...x });
const rutina = (x) => ({ divisionId: "m19", temporada: "2026", grupo: "todos", dias: [1, 3], ejercicios: [], ...x });

describe("inicio del PF", () => {
  test("citas de hoy a 14 días, ordenadas", () => {
    const cs = [cita({ id: "a", fecha: "2026-12-30" }), cita({ id: "b", fecha: "2026-12-18" }), cita({ id: "c", fecha: "2026-12-19", hora: "08:00" }), cita({ id: "d", fecha: "2027-01-10" })];
    assert.deepEqual(citasProximas(cs, "2026-12-19").map((c) => c.id), ["c", "a"]);
  });

  test("días abreviados", () => assert.equal(textoDias([5, 1, 3]), "Lun-Mié-Vie"));

  test("rutinas por división con la semana del plan", () => {
    const r = rutinasDeLaSemana(
      [
        rutina({ id: "1", nombre: "Fuerza B", semanas: 6, inicio: "2026-11-30" }),
        rutina({ id: "2", nombre: "Fuerza A" }),
        rutina({ id: "3", nombre: "Sin días", dias: [] }),
        rutina({ id: "4", nombre: "Futura", divisionId: "m17", semanas: 4, inicio: "2027-01-04" }),
      ],
      "2026-12-14",
    );
    assert.deepEqual(r.m19.map((x) => [x.nombre, x.plan]), [["Fuerza A", null], ["Fuerza B", "sem 3/6"]]);
    assert.equal(r.m17[0].plan, "empieza el 04/01");
  });

  test("sin tests en la temporada", () => {
    const js = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const res = { a: { salto: { "2026-03-01": 40 } }, b: { salto: { "2025-10-01": 38 } } };
    assert.deepEqual(sinTestsTemporada(js, res, 2026), ["b", "c"]);
  });

  test("no cumplen dos semanas seguidas", () => {
    const js = [{ id: "a", divisionId: "m19" }, { id: "b", divisionId: "m19" }, { id: "c", divisionId: "m19" }];
    const s1 = { a: { sesiones: 1 }, b: { sesiones: 3 } };
    const s2 = { a: { sesiones: 2 }, b: { sesiones: 1 } };
    const r = noCumplenSeguidas(js, [s1, s2], { m19: 3 });
    assert.deepEqual(r.map((f) => [f.jugadorId, f.sesiones]), [["a", [1, 2]], ["c", [0, 0]]]);
  });

  test("individuales que vencen esta semana", () => {
    const rs = [{ id: "1", hasta: "2026-12-20" }, { id: "2", hasta: "2026-12-18" }, { id: "3", hasta: null }, { id: "4", hasta: "2026-12-21" }];
    assert.deepEqual(vencenEstaSemana(rs, "2026-12-19", "2026-12-14").map((r) => r.id), ["1"]);
  });
});
